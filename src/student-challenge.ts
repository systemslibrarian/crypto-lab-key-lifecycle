import starter from '../python/starters/who_can_read.py?raw';
import solution from '../python/solutions/who_can_read.py?raw';
import { mountScenarioPanel } from './challenge/panel';
import { LEAST, RECORDS, createWhoCanReadGame } from './challenge/who-can-read';
import { INFO_LIMIT, listsOfAnswers } from './challenge/scenario-game';

const COUNT = RECORDS.length;

export function mountKeyLifecycleChallenge(panel: HTMLElement): void {
  mountScenarioPanel<boolean>(panel, {
    lab: 'key-lifecycle',
    level: 'Intermediate',
    goal: 'Predict which archived records an attacker can still read after keys were rotated, records were re-encrypted and old keys were deleted.',
    intro:
      'In the incident above, one copied key stayed useful after the rotation. Now you get longer histories, and you write the rule that says which records are lost. Then the lab replays the history with real encryption, gives the attacker every key and every copy it took, and lets it try all of them. Your rule is right only if it agrees with what the attacker could really open.',
    rules:
      `Every game is a new history with ${COUNT} records. At least ${LEAST} of them can be read by the attacker and at least ${LEAST} cannot. There are ${listsOfAnswers(COUNT, LEAST)} possible lists of answers and all are equally likely, so guessing wins about 1 game in ${listsOfAnswers(COUNT, LEAST)}. You win a game when all ${COUNT} predictions are right. An exception, a wrong return type or a timeout stops the run as an error, and an error is never counted as a win.`,
    exercise: {
      id: 'who-can-read',
      label: 'Follow the keys and the copies',
      description:
        'A library keeps six records in storage. Over time it writes records, makes new keys, seals old records again under the new key, and deletes keys. An attacker copies a key or the whole storage at some moments. Your program must decide for each record whether the attacker can read it at the end.',
      inputHint: `Return a list of ${COUNT} answers, in the order of the records: True if the attacker can read the record, False if not.`,
      apiHint:
        'def predict(scenario) -> list[bool]. Call scenario.info() with nothing between the parentheses. It returns a dictionary with "first_key", the number of the key in use at the start, with "records", the list of record names, and with "history", a list of steps in the order in which they happened. Each step is a dictionary with "event", and with "record" or "key" where one is meant. The events are "write", "rotate", "reencrypt", "delete_key", "steal_key" and "copy_storage".',
      explanation:
        'The success rate is the percentage of fresh histories for which all your predictions were right. The result is about the histories of this lab, where a stolen key or copy stays with the attacker for ever. It says nothing about how likely a theft is.',
      card: {
        construction:
          'Every record is sealed with AES-256-GCM, exactly as in the incident above. "write" seals a new record under the active key. "rotate" makes the key with the given number and uses it from then on. "reencrypt" opens the stored record, seals it under the active key and replaces the copy in storage. "delete_key" deletes the library’s own copy of a key.',
        game: 'The attacker takes something at two kinds of steps. "steal_key" copies the key with the given number. "copy_storage" copies everything that is in storage at that moment. The attacker never loses what it took.',
        budget: `Reading the history is free, and you may do it up to ${INFO_LIMIT} times. You get one list of answers per game.`,
        predict:
          'Suppose that a program looks only at the copies that are in storage at the end. Before you run anything, decide whether it names too many lost records, too few, or both.',
        notes: [
          'A copy opens only with the key that sealed that copy. A newer copy of the same record does not help or hurt.',
          'It does not matter whether the key or the storage was copied first.',
        ],
        links: [
          { href: 'https://doi.org/10.6028/NIST.SP.800-57pt1r5', label: 'NIST SP 800-57 Part 1: key states, cryptoperiods and compromise' },
        ],
      },
      starter,
      solution,
      solutionTitle: 'Keep two lists for the attacker',
      prediction: 'Every fresh game is won: 100% success.',
      solutionExplanation:
        'The program follows the library and the attacker at the same time. For the library it remembers which key seals the copy in storage. For the attacker it keeps the stolen keys, and for every copied record the key that sealed that copy. At the end a record is lost when the attacker holds one copy together with the key of that same copy. Rotation protects only what is written later. Re-encryption changes the copy in storage, but it cannot reach a copy that the attacker already has. Deleting a key at the library does not delete the attacker’s copy of it. A program that looks only at the final storage is wrong in every game here: it misses records that were copied before they were re-encrypted, or it names records that were never copied under a stolen key.',
      createGame: () => createWhoCanReadGame(),
    },
    returnShape: `In this lab, <code>predict(scenario)</code> returns a list of ${COUNT} answers, for example <code>return [True, False, False, True, False, False]</code>.`,
    classroom: {
      steps: [
        'Run the starter without changing it. It prints the history of each game. Take one history and work out on paper what the attacker holds after every step.',
        'Write down your six answers for that history before you change the program.',
        'Finish the program and compare your measured success with your prediction.',
        'Change the solution so that it looks only at the copies in storage at the end. Find a record that it gets wrong and say which step explains it.',
        'Suppose that the library learns of a theft. Say which of rotation, re-encryption and deleting the old key still helps, and for which records.',
      ],
      handIn: 'Hand in your program, the exported results and your answers to the last two steps.',
    },
  });
}
