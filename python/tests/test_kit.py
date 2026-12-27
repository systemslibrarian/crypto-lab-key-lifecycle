"""Checks for the take-home kit. Run from the kit's folder: python3 -m unittest discover -s tests"""

import json
import unittest
from collections import Counter

from kit_checks import ROOT, FrameChecks, oracle, run_game

HISTORIES = json.loads((ROOT / "fixtures" / "histories.json").read_text(encoding="utf-8"))["histories"]


class KeyLifecycleTests(FrameChecks, unittest.TestCase):
    EXERCISE = "who-can-read"
    SOLUTION = STARTER = "who_can_read.py"
    # This program looks at the copies in storage at the end, not at the copies that were taken.
    CONTROL = ("in copied for key", "in stored.items() for key")
    WRONG_ITEMS = (1, 0, "True", None, [True])

    def test_histories_worked_out_by_hand_are_reproduced(self):
        for one in HISTORIES:
            with self.subTest(one["why"]):
                self.assertEqual([outcome.answer for outcome in oracle.replay(one["history"])], one["readable"])
                self.assertEqual([reading[0] for reading in oracle.read_history(one["history"])], one["readable"])
                game = oracle.create_game(self.EXERCISE, one["history"])
                self.assertEqual(self.program()(run_game.open_oracle(game)[0]), one["readable"])

    def test_every_history_makes_sense_and_all_answers_are_equally_likely(self):
        answers = Counter()
        for _ in range(3000):
            history = oracle.draw_history()
            active, held, stored = 1, {1}, {}
            for step in history:
                event = step["event"]
                if event == "rotate":
                    active += 1
                    self.assertEqual(step["key"], active)
                    held.add(active)
                elif event == "write":
                    self.assertNotIn(step["record"], stored)
                    stored[step["record"]] = active
                elif event == "reencrypt":
                    self.assertNotEqual(stored[step["record"]], active)
                    stored[step["record"]] = active
                elif event == "delete_key":
                    self.assertNotIn(step["key"], {active, *stored.values()})
                    held.remove(step["key"])
                elif event == "steal_key":
                    self.assertIn(step["key"], held)
                else:
                    self.assertTrue(event == "copy_storage" and stored)
            self.assertEqual(set(stored), set(oracle.RECORDS))
            reading = oracle.read_history(history)
            right = tuple(one[0] for one in reading)
            self.assertTrue(any(one[0] != one[1] for one in reading) and any(one[0] != one[2] for one in reading))
            answers[right] += 1
        # C(6,2) + C(6,3) + C(6,4) = 50 lists, 60 games each on average. 8 is about one deviation.
        self.assertEqual(len(answers), 50)
        self.assertTrue(all(10 < count < 125 for count in answers.values()))

    def test_a_sealed_record_opens_only_with_its_key_and_its_name(self):
        key, other = bytes(32), bytes(31) + b"\x01"
        sealed = oracle.seal(key, "R1", "text that is longer than one block of thirty-two bytes")
        self.assertEqual(oracle.unseal(key, "R1", sealed), "text that is longer than one block of thirty-two bytes")
        self.assertIsNone(oracle.unseal(other, "R1", sealed))
        self.assertIsNone(oracle.unseal(key, "R2", sealed))


if __name__ == "__main__":
    unittest.main()
