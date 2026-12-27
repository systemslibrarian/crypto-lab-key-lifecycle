# Key Lifecycle Python kit

This kit plays the same game as the
[Challenge on the page](https://systemslibrarian.github.io/crypto-lab-key-lifecycle/#challenge),
on your own computer. You need Python 3.10 or newer. There is nothing to install.

## Start here

1. Open `starters/who_can_read.py` and read it. It prints the history and follows the first two kinds of steps.
2. Run it. It says that nothing can be read, so it wins no games yet.

   ```sh
   python3 run_game.py starters/who_can_read.py
   ```

3. Handle the other steps, so that your program names exactly the records that the attacker can read.

On Windows, type `py` instead of `python3`.

## The exercise

A library keeps six records in storage. An attacker copies a key or the whole storage at some moments.
Which records can the attacker read at the end?

`scenario.info()` returns a dictionary:

| Name | Value |
| --- | --- |
| `first_key` | the number of the key in use at the start, always 1 |
| `records` | the list of the six record names |
| `history` | a list of steps, in the order in which they happened |

Each step is a dictionary with `event`, and with `record` or `key` where one is meant:

| Event | What happens |
| --- | --- |
| `write` | the library seals a new record under the active key |
| `rotate` | the library makes the key with this number and uses it from now on |
| `reencrypt` | the library seals the record again under the active key and replaces its copy in storage |
| `delete_key` | the library deletes its own copy of the key |
| `steal_key` | the attacker copies the key |
| `copy_storage` | the attacker copies everything that is in storage at this moment |

`predict(scenario)` must return a list of six answers, in the same order as `records`: `True` if the
attacker can read the record, `False` if not.

You win a game when all six answers are right. At least two records can be read and at least two
cannot. Guessing wins about 1 game in 50. You may call `scenario.info()` up to 8 times per game.

`run_game.py` prints what happened in each game, then your success rate with a 95% interval.
Add `--trials 20` to play more games.

As on the page, your program runs in its own Python process and gets only the methods of the scenario.
The keys stay in the other process, and the attacker's attempt runs only after your answer is in. Your
program may use 4 seconds for each game. An error, a broken rule or more time than that ends the whole
run, and the stopped game is not a win and not a loss.

## One difference from the page

The page seals records with AES-256-GCM. Python has no AES of its own, so this kit seals them with
HMAC-SHA-256: one part makes a keystream and another part makes a tag. A copy still opens only with the
key that sealed it, so the right answers are the same.

## What is in the kit

- `starters/`: the program for you to finish.
- `solutions/`: a worked answer. Try it yourself first.
- `oracle.py`: the histories, the encryption and the attacker.
- `run_game.py`: plays the games and counts the wins.
- `labkit/`: the frame of the game, the separate process and small helper functions. You do not need
  to read it.
- `tests/` and `fixtures/`: checks for the kit itself. Run them with
  `python3 -m unittest discover -s tests`.

This is a teaching program and nobody has audited it. Do not use it to protect real records. Real
systems should use a maintained and reviewed library.
