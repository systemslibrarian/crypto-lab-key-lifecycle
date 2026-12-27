/**
 * Challenge game: predict which archived records an attacker can still read.
 *
 * Every game is a short history of one archive: records are written, the key is rotated, records are
 * re-encrypted, keys are deleted, and an attacker copies keys and storage along the way. The student
 * receives the history and predicts, for every record, whether the attacker can read it. Then the
 * lab replays the history with its own AES-256-GCM code and tries every stolen key on every copy.
 */
import type { StudentGame } from 'crypto-lab-hidden-bit/experiments';

import { copiedKey, newKey, open, seal, type SealedRecord } from '../crypto/aead';
import {
  createScenarioGame,
  drawAnswers,
  randomBelow,
  shuffled,
  yesOrNo,
  type Outcome,
  type ScenarioRound,
} from './scenario-game';

export const RECORDS = ['R1', 'R2', 'R3', 'R4', 'R5', 'R6'] as const;
/** At least this many records can be read, and at least this many cannot. */
export const LEAST = 2;

export type HistoryEvent =
  /** The library seals a new record under the active key. */
  | { readonly event: 'write'; readonly record: string }
  /** The library makes a new key and uses it for everything it writes from now on. */
  | { readonly event: 'rotate'; readonly key: number }
  /** The library seals the record again under the active key and replaces its stored copy. */
  | { readonly event: 'reencrypt'; readonly record: string }
  /** The library deletes its own copy of an old key. */
  | { readonly event: 'delete_key'; readonly key: number }
  /** The attacker copies one key. */
  | { readonly event: 'steal_key'; readonly key: number }
  /** The attacker copies everything that is in storage at this moment. */
  | { readonly event: 'copy_storage' };

export const rules = yesOrNo({
  exercise: 'who-can-read',
  noun: 'record',
  shape: 'True if the attacker can read the record, False if not.',
  yes: 'that the attacker can read it',
  no: 'that the attacker cannot read it',
});

/** What the history alone says: which key seals each copy, and what the attacker took. */
export interface Reading {
  readonly readable: boolean;
  /** Looks only at the copy that is in storage at the end. */
  readonly currentCopyOnly: boolean;
  /** Ignores the order: any key that ever sealed the record, whenever storage was copied. */
  readonly orderIgnored: boolean;
}

export function readHistory(history: readonly HistoryEvent[], records: readonly string[] = RECORDS): Reading[] {
  let active = 1;
  const stored = new Map<string, number>();
  const everUnder = new Map<string, Set<number>>();
  const taken = new Map<string, Set<number>>();
  const stolen = new Set<number>();
  for (const step of history) {
    if (step.event === 'rotate') active = step.key;
    if (step.event === 'steal_key') stolen.add(step.key);
    if (step.event === 'write' || step.event === 'reencrypt') {
      stored.set(step.record, active);
      everUnder.set(step.record, (everUnder.get(step.record) ?? new Set()).add(active));
    }
    if (step.event === 'copy_storage') {
      for (const [record, key] of stored) taken.set(record, (taken.get(record) ?? new Set()).add(key));
    }
  }
  const opens = (keys: ReadonlySet<number> | undefined): boolean => [...(keys ?? [])].some((key) => stolen.has(key));
  return records.map((record) => ({
    readable: opens(taken.get(record)),
    currentCopyOnly: stolen.has(stored.get(record)!),
    orderIgnored: opens(everUnder.get(record)),
  }));
}

/** One random history. Steps that make no sense at their moment are left out. */
function randomHistory(): HistoryEvent[] {
  const plan = shuffled([
    ...RECORDS.map((record) => ({ event: 'write' as const, record })),
    ...(['rotate', 'rotate', 'reencrypt', 'reencrypt', 'reencrypt', 'steal_key', 'steal_key', 'copy_storage', 'copy_storage', 'delete_key'] as const)
      .map((event) => ({ event })),
  ]);
  let active = 1;
  const held = new Set([1]);
  const stolen = new Set<number>();
  const stored = new Map<string, number>();
  const history: HistoryEvent[] = [];
  for (const step of plan) {
    if (step.event === 'write') {
      stored.set(step.record, active);
      history.push(step);
    } else if (step.event === 'rotate') {
      active += 1;
      held.add(active);
      history.push({ event: 'rotate', key: active });
    } else if (step.event === 'reencrypt') {
      const old = [...stored].filter(([, key]) => key !== active).map(([record]) => record);
      if (old.length === 0) continue;
      const record = old[randomBelow(old.length)]!;
      stored.set(record, active);
      history.push({ event: 'reencrypt', record });
    } else if (step.event === 'steal_key') {
      const left = [...held].filter((key) => !stolen.has(key));
      if (left.length === 0) continue;
      const key = left[randomBelow(left.length)]!;
      stolen.add(key);
      history.push({ event: 'steal_key', key });
    } else if (step.event === 'delete_key') {
      // Only a key that seals nothing in storage any more, so the library never locks itself out.
      const unused = [...held].filter((key) => key !== active && ![...stored.values()].includes(key));
      if (unused.length === 0) continue;
      const key = unused[randomBelow(unused.length)]!;
      held.delete(key);
      history.push({ event: 'delete_key', key });
    } else if (stored.size > 0) {
      history.push({ event: 'copy_storage' });
    }
  }
  return history;
}

/**
 * Draw the answers first, then a history that has them. In every history, a program that looks only
 * at the current copies is wrong somewhere, and so is a program that ignores the order of the steps.
 */
export function drawHistory(): HistoryEvent[] {
  const answers = drawAnswers(RECORDS.length, LEAST);
  const readableCount = answers.filter(Boolean).length;
  for (;;) {
    const history = randomHistory();
    const reading = readHistory(history);
    if (reading.filter((one) => one.readable).length !== readableCount) continue;
    if (!reading.some((one) => one.currentCopyOnly !== one.readable)) continue;
    if (!reading.some((one) => one.orderIgnored !== one.readable)) continue;
    // Give the records new names, so that the readable ones stand where the answers say.
    const yes = shuffled(RECORDS.filter((_, place) => answers[place]));
    const no = shuffled(RECORDS.filter((_, place) => !answers[place]));
    const name = new Map(RECORDS.map((record, place) => [record as string, (reading[place]!.readable ? yes : no).pop()!]));
    return history.map((step) => ('record' in step ? { ...step, record: name.get(step.record)! } : step));
  }
}

interface Taken { readonly step: number; readonly sealed: SealedRecord }

/** Replay the history with the lab's own encryption, then let the attacker try everything it holds. */
export async function replay(history: readonly HistoryEvent[]): Promise<Outcome<boolean>[]> {
  let active = 1;
  const used = new Set<string>();
  const keys = new Map([[1, await newKey()]]);
  const storage = new Map<string, SealedRecord>();
  const stolen = new Map<number, { readonly step: number; readonly key: CryptoKey }>();
  const taken: Taken[] = [];

  for (const [place, step] of history.entries()) {
    const number = place + 1;
    switch (step.event) {
      case 'write':
        storage.set(step.record, await seal(keys.get(active)!, step.record, active, used));
        break;
      case 'rotate':
        active = step.key;
        keys.set(active, await newKey());
        break;
      case 'reencrypt': {
        const old = storage.get(step.record)!;
        const text = await open(keys.get(old.epoch)!, old);
        storage.set(step.record, await seal(keys.get(active)!, step.record, active, used, text));
        break;
      }
      case 'delete_key':
        keys.delete(step.key);
        break;
      case 'steal_key':
        stolen.set(step.key, { step: number, key: await copiedKey(keys.get(step.key)!) });
        break;
      case 'copy_storage':
        for (const sealed of storage.values()) taken.push({ step: number, sealed });
        break;
    }
  }

  return Promise.all(RECORDS.map(async (record): Promise<Outcome<boolean>> => {
    const copies = taken.filter(({ sealed }) => sealed.id === record);
    for (const copy of copies) {
      for (const [keyNumber, thief] of stolen) {
        try {
          const text = await open(thief.key, copy.sealed);
          return {
            answer: true,
            why: `The attacker opened a copy of ${record}. It was sealed under key ${keyNumber}, copied from storage at step ${copy.step}, and key ${keyNumber} was stolen at step ${thief.step}.`,
            evidence: { sealed_under_key: copy.sealed.epoch, opened_with_key: keyNumber, plaintext: text },
          };
        } catch {
          // AES-GCM refused this key. Try the next one.
        }
      }
    }
    return {
      answer: false,
      why: copies.length === 0
        ? `The attacker holds no copy of ${record}, because storage was never copied while the record was in it.`
        : `The attacker holds a copy of ${record}, but AES-GCM refused every stolen key on it.`,
      evidence: { copies_held: copies.length, keys_tried: stolen.size },
    };
  }));
}

export function roundOf(history: readonly HistoryEvent[]): ScenarioRound<boolean> {
  return {
    info: { first_key: 1, records: [...RECORDS], history: history.map((step) => ({ ...step })) },
    names: RECORDS.map((record) => `record ${record}`),
    run: () => replay(history),
  };
}

/** One fresh game for the browser Challenge. */
export function createWhoCanReadGame(history: readonly HistoryEvent[] = drawHistory()): StudentGame<boolean[]> {
  return createScenarioGame(rules, roundOf(history));
}
