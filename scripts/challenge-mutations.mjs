/**
 * One deliberate mistake per entry, in the code that decides who wins the Challenge.
 * check-challenge-mutations.mjs applies them one at a time and requires the named test to fail.
 */
export const sourceFile = 'src/challenge/who-can-read.ts';
export const testFile = 'src/challenge';

const frame = 'src/challenge/scenario-game.ts';
const byHand = 'reproduces every history that was worked out by hand, with real AES-GCM';

export const mutations = [
  // The win and lose check.
  { name: 'a game with a wrong prediction is won', owner: 'is won only when every prediction is right', file: frame,
    before: 'won: right === cases.length',
    after: 'won: right >= cases.length - 1' },
  { name: 'a wrong prediction counts as right', owner: 'is won only when every prediction is right', file: frame,
    before: 'prediction === answer,',
    after: 'prediction !== answer,' },
  // What the attacker can open.
  { name: 'the attacker keeps only its last copy of storage', owner: byHand,
    before: 'for (const sealed of storage.values()) taken.push(',
    after: 'taken.length = 0; for (const sealed of storage.values()) taken.push(' },
  { name: 'deleting a key also takes it from the attacker', owner: byHand,
    before: 'keys.delete(step.key);',
    after: 'keys.delete(step.key); stolen.delete(step.key);' },
  { name: 're-encryption leaves the stored copy unchanged', owner: byHand,
    before: 'storage.set(step.record, await seal(keys.get(active)!, step.record, active, used, text));',
    after: 'await seal(keys.get(active)!, step.record, active, used, text);' },
];
