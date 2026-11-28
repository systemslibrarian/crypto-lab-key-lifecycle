import {expect,test,vi} from 'vitest';
import {KeyLifecycle} from './model.ts';
test('rotation does not change old ciphertext; actual attacker decrypt still succeeds after re-encryption and retirement',async()=>{
 const s=new KeyLifecycle();await s.prepare();const old=s.records[0]!.ciphertext.slice();await s.rotate();
 expect(s.records[0]!.epoch).toBe(1);expect(s.records[0]!.ciphertext).toEqual(old);
 await s.compromise();await s.reencrypt();expect(s.records.every(r=>r.epoch===2)).toBe(true);
 expect(await s.read(s.records[0]!)).toContain('epoch 1'); await s.retire();const disclosure=await s.attackDecrypt();expect(disclosure.authenticated).toBe(true);expect(disclosure.confidentialityLost).toBe(true);
 expect(disclosure.message).toContain('epoch 1');
});
test('invalid state transitions and tamper never pass silently',async()=>{const s=new KeyLifecycle();await expect(s.rotate()).rejects.toThrow();await s.prepare();
 await expect(s.prepare()).rejects.toThrow();await s.rotate();await expect(s.rotate()).rejects.toThrow();
 expect(await s.tamperTrial()).toBe(true);await s.retire();await expect(s.read(s.records[0]!)).rejects.toThrow(/Historical key/);
 await expect(s.tamperTrial()).rejects.toThrow(/Historical key unavailable/);
});

test('missing historical key cannot masquerade as successful authentication rejection',async()=>{const s=new KeyLifecycle();await s.prepare();await s.rotate();await s.retire();await expect(s.tamperTrial()).rejects.toThrow(/Historical key unavailable/);});

test('capture after migration cannot pair an old key with a new ciphertext', async () => {
  const lifecycle = new KeyLifecycle();
  await lifecycle.prepare();
  await lifecycle.rotate();
  await lifecycle.reencrypt();
  await expect(lifecycle.compromise()).rejects.toThrow('No epoch-1 ciphertext remains');
  expect(lifecycle.attackerKey).toBeUndefined();
  expect(lifecycle.archived).toBeUndefined();
});

test('rotation writes under the new key and migration preserves that record', async () => {
  const lifecycle = new KeyLifecycle();
  await lifecycle.prepare();
  const oldBytes = lifecycle.records.map(record => record.ciphertext.slice());
  await lifecycle.rotate();
  expect(lifecycle.records.map(record => record.epoch)).toEqual([1, 1, 1, 2]);
  expect(lifecycle.records.slice(0, 3).map(record => record.ciphertext)).toEqual(oldBytes);
  const fresh = lifecycle.records[3]!;
  expect(await lifecycle.read(fresh)).toBe('Fictional record for New-arrival (epoch 2)');
  await lifecycle.reencrypt();
  expect(lifecycle.records[3]).toBe(fresh);
  await lifecycle.retire();
  expect(await lifecycle.read(fresh)).toBe('Fictional record for New-arrival (epoch 2)');
});


test('failed preparation leaves an empty scenario that can be retried', async () => {
  const model = new KeyLifecycle();
  const encrypt = crypto.subtle.encrypt.bind(crypto.subtle);
  const mocked = vi.spyOn(crypto.subtle, 'encrypt')
    .mockImplementationOnce(encrypt)
    .mockRejectedValueOnce(new Error('encryption unavailable'));
  try {
    await expect(model.prepare()).rejects.toThrow('encryption unavailable');
    expect(model.ready).toBe(false);
    expect(model.records).toHaveLength(0);
    expect(model.keys.size).toBe(0);
    expect(model.used.size).toBe(0);
  } finally {
    mocked.mockRestore();
  }
  await model.prepare();
  expect(model.records).toHaveLength(3);
});

test('overlapping requests commit one set of records per epoch', async () => {
  const model = new KeyLifecycle();
  const prepared = model.prepare();
  await expect(model.prepare()).rejects.toThrow('in progress');
  await prepared;
  const rotated = model.rotate();
  await expect(model.rotate()).rejects.toThrow('in progress');
  await rotated;
  expect(model.records.map(record => record.epoch)).toEqual([1, 1, 1, 2]);
  for (const record of model.records) expect(await model.read(record)).toContain(record.id);
});
