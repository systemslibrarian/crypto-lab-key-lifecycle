"""The Key Lifecycle game: a short history of an archive, an attacker, and six records.

Your job is to predict which records the attacker can read at the end.

This file is a separate Python version of the game on the page. The page seals every record with
AES-256-GCM. This kit uses only the Python standard library, which has no AES, so it seals records
with HMAC-SHA-256 instead: one part makes a keystream, another part makes a tag. What the attacker
can open depends only on which keys and which copies it holds, and that is the same in both.
"""

import hashlib
import hmac
import secrets

from labkit.scenario import Game, Outcome, Round, draw_answers, shuffled, yes_or_no

EXERCISES = ("who-can-read",)
RECORDS = ["R1", "R2", "R3", "R4", "R5", "R6"]
LEAST = 2  # at least this many records can be read, and at least this many cannot

RULES = yes_or_no("record", "True if the attacker can read the record, False if not.",
                  "that the attacker can read it", "that the attacker cannot read it")


# ---------- Sealing a record ----------

def _keystream(key, nonce, size):
    parts = (hmac.digest(key, b"stream" + nonce + block.to_bytes(4, "big"), "sha256") for block in range(size // 32 + 1))
    return b"".join(parts)[:size]


def seal(key, record, text):
    nonce, plain = secrets.token_bytes(12), text.encode()
    body = bytes(a ^ b for a, b in zip(plain, _keystream(key, nonce, len(plain))))
    return nonce, body, hmac.digest(key, b"tag" + record.encode() + nonce + body, hashlib.sha256)


def unseal(key, record, sealed):
    """Return the text, or None when the tag does not fit this key and this record."""
    nonce, body, tag = sealed
    if not hmac.compare_digest(tag, hmac.digest(key, b"tag" + record.encode() + nonce + body, hashlib.sha256)):
        return None
    return bytes(a ^ b for a, b in zip(body, _keystream(key, nonce, len(body)))).decode()


# ---------- Drawing a history ----------

def read_history(history):
    """Follow the history on paper. For each record: the right answer, and two careless ones."""
    active, stored, ever, taken, stolen = 1, {}, set(), set(), set()
    for step in history:
        event = step["event"]
        if event == "rotate":
            active = step["key"]
        elif event == "steal_key":
            stolen.add(step["key"])
        elif event in ("write", "reencrypt"):
            stored[step["record"]] = active
            ever.add((step["record"], active))
        elif event == "copy_storage":
            taken.update(stored.items())
    return [(any((record, key) in taken for key in stolen),
             stored[record] in stolen,
             any((record, key) in ever for key in stolen)) for record in RECORDS]


def _random_history():
    plan = shuffled([("write", record) for record in RECORDS] + [
        (event, None) for event in ["rotate"] * 2 + ["reencrypt"] * 3 + ["steal_key"] * 2 + ["copy_storage"] * 2 + ["delete_key"]])
    active, held, stolen, stored, history = 1, [1], set(), {}, []
    for event, record in plan:
        if event == "write":
            stored[record] = active
            history.append({"event": event, "record": record})
        elif event == "rotate":
            active += 1
            held.append(active)
            history.append({"event": event, "key": active})
        elif event == "reencrypt":
            old = [name for name, key in stored.items() if key != active]
            if old:
                record = secrets.choice(old)
                stored[record] = active
                history.append({"event": event, "record": record})
        elif event == "steal_key":
            left = [key for key in held if key not in stolen]
            if left:
                key = secrets.choice(left)
                stolen.add(key)
                history.append({"event": event, "key": key})
        elif event == "delete_key":
            # Only a key that seals nothing in storage any more, so the library never locks itself out.
            unused = [key for key in held if key != active and key not in stored.values()]
            if unused:
                key = secrets.choice(unused)
                held.remove(key)
                history.append({"event": event, "key": key})
        elif stored:
            history.append({"event": event})
    return history


def draw_history():
    """Draw the answers first, then a history that has them and that catches both careless answers."""
    answers = draw_answers(len(RECORDS), LEAST)
    while True:
        history = _random_history()
        reading = read_history(history)
        right = [one[0] for one in reading]
        if sum(right) != sum(answers) or right in ([one[1] for one in reading], [one[2] for one in reading]):
            continue
        yes = shuffled([record for record, answer in zip(RECORDS, answers) if answer])
        no = shuffled([record for record, answer in zip(RECORDS, answers) if not answer])
        name = {record: (yes if can_read else no).pop() for record, can_read in zip(RECORDS, right)}
        return [{**step, "record": name[step["record"]]} if "record" in step else step for step in history]


# ---------- Running it ----------

def replay(history):
    """Replay the history with real keys, then let the attacker try everything it holds."""
    active, keys, storage, stolen, taken = 1, {1: secrets.token_bytes(32)}, {}, {}, []
    for number, step in enumerate(history, 1):
        event, record = step["event"], step.get("record")
        if event == "rotate":
            active = step["key"]
            keys[active] = secrets.token_bytes(32)
        elif event == "write":
            storage[record] = (active, seal(keys[active], record, f"Fictional record for {record}"))
        elif event == "reencrypt":
            old_key, sealed = storage[record]
            storage[record] = (active, seal(keys[active], record, unseal(keys[old_key], record, sealed)))
        elif event == "delete_key":
            del keys[step["key"]]
        elif event == "steal_key":
            stolen[step["key"]] = (number, keys[step["key"]])
        elif event == "copy_storage":
            taken += [(name, number, sealed) for name, (_, sealed) in storage.items()]

    outcomes = []
    for record in RECORDS:
        copies = [(number, sealed) for name, number, sealed in taken if name == record]
        opened = [(copied, key, theft) for copied, sealed in copies for key, (theft, secret) in stolen.items()
                  if unseal(secret, record, sealed) is not None]
        if opened:
            copied, key, theft = opened[0]
            why = (f"The attacker opened a copy of {record}. It was sealed under key {key}, copied from storage "
                   f"at step {copied}, and key {key} was stolen at step {theft}.")
        elif copies:
            why = f"The attacker holds a copy of {record}, but every stolen key failed on it."
        else:
            why = f"The attacker holds no copy of {record}, because storage was never copied while the record was in it."
        outcomes.append(Outcome(bool(opened), why))
    return outcomes


def create_game(exercise, history=None):
    if exercise not in EXERCISES:
        raise ValueError(f"choose one of: {', '.join(EXERCISES)}")
    history = history or draw_history()
    info = {"first_key": 1, "records": list(RECORDS), "history": history}
    return Game(RULES, Round(info, [f"record {record}" for record in RECORDS], lambda: replay(history)))
