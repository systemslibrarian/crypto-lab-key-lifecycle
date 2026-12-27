import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

import { LEAST, RECORDS, createWhoCanReadGame, drawHistory, readHistory, replay, type HistoryEvent } from './who-can-read';

/** Histories with answers worked out by hand. The Python kit reproduces the same file. */
const { histories } = JSON.parse(readFileSync(new URL('../../python/fixtures/histories.json', import.meta.url), 'utf8')) as {
  histories: { why: string; history: HistoryEvent[]; readable: boolean[] }[];
};

interface Info { first_key: number; records: string[]; history: { event: string; record?: string; key?: number }[] }

/** A student's program, written again here from the rules of the game. */
function follow(info: Info, final = false): boolean[] {
  let active = info.first_key;
  const stored = new Map<string, number>();
  const copied = new Set<string>();
  const stolen: number[] = [];
  for (const step of info.history) {
    if (step.event === 'rotate') active = step.key!;
    if (step.event === 'write' || step.event === 'reencrypt') stored.set(step.record!, active);
    if (step.event === 'steal_key') stolen.push(step.key!);
    if (step.event === 'copy_storage') stored.forEach((key, record) => copied.add(`${record}/${key}`));
  }
  return info.records.map((record) => stolen.some((key) => (final ? stored.get(record) === key : copied.has(`${record}/${key}`))));
}

describe('Who can read Challenge', () => {
  it('reproduces every history that was worked out by hand, with real AES-GCM', async () => {
    expect(histories).toHaveLength(5);
    for (const { why, history, readable } of histories) {
      expect((await replay(history)).map((one) => one.answer), why).toEqual(readable);
      expect(readHistory(history).map((one) => one.readable), why).toEqual(readable);
    }
  });

  it('gives the program the whole history and nothing about the outcome', async () => {
    const { history } = histories[1]!;
    const info = await createWhoCanReadGame(history).oracles.info!(null) as unknown as Info;
    expect(info).toEqual({ first_key: 1, records: [...RECORDS], history });
  });

  it('is won in fresh games by following keys and copies, and never by looking at the final storage', async () => {
    for (let trial = 0; trial < 25; trial += 1) {
      const history = drawHistory();
      const game = createWhoCanReadGame(history);
      const info = await game.oracles.info!(null) as unknown as Info;
      const won = await game.finish(game.parseResult(follow(info)));
      expect(won).toMatchObject({ won: true, title: 'All 6 predictions are right' });
      const careless = createWhoCanReadGame(history);
      const lost = await careless.finish(careless.parseResult(follow(info, true)));
      expect(lost.won).toBe(false);
      expect(lost.title).toMatch(/^The prediction for record R[1-6] was wrong$/);
      expect(lost.detail).toMatch(/^Your program predicted that the attacker can.* The attacker (opened a copy|holds (a|no) copy) of R[1-6]/);
    }
  });

  it('draws histories in which every list of answers can occur and both careless rules fail', () => {
    const lists = new Set<string>();
    for (let draw = 0; draw < 1500; draw += 1) {
      const history = drawHistory();
      const reading = readHistory(history);
      const answers = reading.map((one) => one.readable);
      const yes = answers.filter(Boolean).length;
      expect(yes >= LEAST && RECORDS.length - yes >= LEAST).toBe(true);
      expect(reading.some((one) => one.currentCopyOnly !== one.readable)).toBe(true);
      expect(reading.some((one) => one.orderIgnored !== one.readable)).toBe(true);
      expect(history.filter((step) => step.event === 'write')).toHaveLength(RECORDS.length);
      lists.add(answers.join());
    }
    expect(lists.size).toBe(50);
  });

  it('says which key opened which copy, and keeps that in the record', async () => {
    const [opened] = await replay(histories[0]!.history);
    expect(opened).toMatchObject({
      why: 'The attacker opened a copy of R1. It was sealed under key 1, copied from storage at step 7, and key 1 was stolen at step 11.',
      evidence: { sealed_under_key: 1, opened_with_key: 1, plaintext: 'Fictional record for R1 (epoch 1)' },
    });
    const late = await replay(histories[1]!.history);
    expect(late[0]!.why).toBe('The attacker holds a copy of R1, but AES-GCM refused every stolen key on it.');
    const never = await replay(histories[4]!.history);
    expect(never[5]!.why).toBe('The attacker holds no copy of R6, because storage was never copied while the record was in it.');
  });
});
