import {mountJourney} from './journey.ts';
import {mountKeyLifecycleChallenge} from './student-challenge.ts';
import './styles.css';
import {KeyLifecycle} from './lifecycle/model.ts';
import {hex} from './crypto/aead.ts';
const root=document.getElementById('workbench')!;
let model=new KeyLifecycle();
root.innerHTML=`<section class="panel" id="experiment"><p class="eyebrow">One question · one experiment</p><h2>We rotated the key. Why is the old data still readable?</h2><p>Encryption hides records using a key. Replacing the key for tomorrow's records does not undo what someone learned from yesterday's key.</p><p><a href="#guided-path">Follow the full key lifecycle: ten guided decisions →</a></p><p class="small">The key-copy step uses an exportable training key. The duplicate-IV check covers this session only. Reloading clears its history, and other devices keep separate histories. All records, keys and incidents are synthetic. Nothing is uploaded or sent to a server, and the only thing stored is the dark-theme setting.</p></section>
<div class="layout" id="incident"><section class="panel" aria-labelledby="control-title"><h2 id="control-title">The library incident</h2><ol class="steps" id="timeline"></ol><div class="controls"><button id="prepare">1 · Encrypt records</button><button id="rotate" disabled>2 · Rotate to B</button><button id="capture" disabled>3 · Copy Key A</button><button id="attack" disabled>4 · Attacker decrypts</button></div><div class="controls"><button class="secondary" id="reencrypt" disabled>Re-encrypt remaining records</button><button class="secondary" id="retire" disabled>Discard library's Key A</button><button class="secondary" id="tamper" disabled>Try tampering</button><button class="secondary" id="reset">Start again</button></div><div class="status" id="outcome" role="status" aria-live="polite" data-tone="warn"><strong>Ready to begin</strong><p>Encrypt the fictional records to see their key epochs.</p></div></section>
<section class="panel" aria-labelledby="receipt-title"><h2 id="receipt-title">Ciphertext and key custody</h2><div class="stat"><b>Current write key</b><strong id="active-key">None</strong></div><div class="stat"><b>Attacker's historical copy</b><strong id="stolen-key">None</strong></div><h3>Library key history</h3><ul id="key-register"></ul><table><caption>Real AES-GCM records, synthetic plaintext</caption><thead><tr><th>Record</th><th>Encrypted under</th><th>Library can read?</th><th>Bytes</th></tr></thead><tbody id="records"><tr><td colspan="4">No data yet</td></tr></tbody></table><p class="small" id="attack-result" role="status" aria-live="polite"></p></section></div>
<section class="panel" id="why-result-matters"><h2>Why the result matters</h2><p id="negative-claim" data-claim="confidentiality">Successful authenticated decryption does not prove the key was kept confidential. Rotation changes future encryption, not the copies an attacker already holds.</p><p>Key A’s originator-usage period ends when the writer switches to Key B. Its recipient-usage period can continue while the library reads older records. Rotation protects future writes only if the new key stays under separate, uncompromised custody.</p><p>The exercise stages rotation before discovery of the copied key. A real incident can be discovered earlier or later. Retirement also leaves any plaintext someone already read in their possession.</p><p>Record IDs, epochs and byte counts stay visible even when the library retires a key. Reset clears this exercise’s history. A production audit log can outlive the key.</p><p id="explanation">Notice which key encrypts each record, then copy an old key and let the attacker use actual AES-GCM decryption.</p><details><summary>Show the actual cryptography and limits</summary><p>All encryption uses WebCrypto AES-256-GCM with a newly generated 96-bit IV per record and 128-bit authentication tag. Associated data contains the record identifier and key epoch. The displayed byte counts include the tag.</p><p>Encryption/decryption checks integrity, not whether a key was stolen. We retain the captured ciphertext separately, even if the library later re-encrypts its records. Discarding a JavaScript CryptoKey reference is NOT secure erasure of copies.</p><p id="tech"></p><a href="https://systemslibrarian.github.io/crypto-lab-envelope-kms/">Explore DEK/KEK separation in Envelope KMS</a> · <a href="https://systemslibrarian.github.io/crypto-lab-ghost-commit/">Why committed credentials persist: Ghost Commit</a></details></section>`;
const $=(id:string)=>document.getElementById(id)!;
function result(title:string,detail:string,tone:'safe'|'warn'|'danger'='warn'){const e=$('outcome');e.dataset.tone=tone;e.replaceChildren();const strong=document.createElement('strong');strong.textContent=title;const p=document.createElement('p');p.textContent=detail;e.append(strong,p);}
function draw(){const m=model;$('active-key').textContent=m.ready?'Key '+(m.epoch===1?'A':'B')+' · epoch '+m.epoch:'None';$('stolen-key').textContent=m.attackerKey?'Key A — copied externally':'None';
 $('prepare').toggleAttribute('disabled',m.ready);$('rotate').toggleAttribute('disabled',!m.ready||m.rotated);$('capture').toggleAttribute('disabled',!m.rotated||!!m.attackerKey||!m.keys.has(1)||!m.records.some(record=>record.epoch===1));$('attack').toggleAttribute('disabled',!m.attackerKey);$('reencrypt').toggleAttribute('disabled',!m.rotated||m.records.every(r=>r.epoch===2));$('retire').toggleAttribute('disabled',!m.rotated||m.revoked);$('tamper').toggleAttribute('disabled',!m.ready||!m.records.length||!m.keys.has(m.records[0]!.epoch));
 const tb=$('records');tb.replaceChildren();for(const r of m.view()){let tr=document.createElement('tr');for(const txt of [r.id,'Key '+(r.epoch===1?'A':'B')+' (epoch '+r.epoch+')',r.readable?'Yes':'No — historical key unavailable',String(r.cipherBytes)]){const td=document.createElement('td');td.textContent=txt;tr.append(td);}tb.append(tr);}if(!m.records.length)tb.innerHTML='<tr><td colspan="4">No data yet</td></tr>';
 const list=$('timeline');list.replaceChildren();for(const txt of m.log){const li=document.createElement('li');li.textContent=txt;list.append(li);}if(!m.log.length)list.innerHTML='<li>Prepare → Rotate → Copy → Decrypt → Respond</li>';
 const register = $('key-register');
 register.replaceChildren();
 const entries: string[] = [];
 if (m.ready) {
   const statusA = !m.keys.has(1) ? 'library reference discarded' : m.rotated ? 'retained for decryption' : 'active for new writes';
   entries.push('Key A · epoch 1 · generated at preparation for AES-GCM records · ' + statusA);
 }
 if (m.rotated) entries.push('Key B · epoch 2 · generated at rotation for AES-GCM records · active for new writes');
 for (const text of entries.length ? entries : ['No keys generated in this session.']) {
   const item = document.createElement('li');
   item.textContent = text;
   register.append(item);
 }
 const first = m.records[0];
 $('tech').textContent = first
   ? 'Full 96-bit IV for ' + first.id + ' (24 hex digits): ' + hex(first.iv) + '.'
   : 'Generate a record to see its 96-bit IV.';
}
let pending: KeyLifecycle | undefined;
async function run<T>(work: (incident: KeyLifecycle) => Promise<T>, publish: (value: T) => void) {
  const incident = model;
  if (pending === incident) return;
  pending = incident;
  for (const id of ['prepare','rotate','capture','attack','reencrypt','retire','tamper']) {
    ($(id) as HTMLButtonElement).disabled = true;
  }
  try {
    const value = await work(incident);
    if (model === incident) publish(value);
  } catch (error) {
    if (model === incident) result('Operation rejected', error instanceof Error ? error.message : 'Unknown failure', 'danger');
  } finally {
    if (pending === incident) pending = undefined;
    if (model === incident) draw();
  }
}
$('prepare').addEventListener('click', () => run(m => m.prepare(), () =>
  result('AUTHENTICATED — encrypted with A','Three records hold genuine AES-GCM ciphertext.','safe')));
$('rotate').addEventListener('click', () => run(m => m.rotate(), () =>
  result('ROTATED — old records still use A','The New-arrival record uses freshly generated Key B. The three earlier records still need Key A to decrypt.','warn')));
$('capture').addEventListener('click', () => run(m => m.compromise(), () =>
  result('INCIDENT — OLD KEY COPIED','The attacker has an independent Key A and an original encrypted record.','danger')));
$('attack').addEventListener('click', () => run(m => m.attackDecrypt(), incident => {
  $('attack-result').textContent='Attacker actually decrypted: '+incident.message;
  result('AUTHENTICATED — CONFIDENTIALITY LOST','AES-GCM verified the ciphertext but the adversary owns the old key. A valid tag cannot detect key theft.','danger');
  $('explanation').textContent='A genuine decrypt succeeded using the copied historical key. Cipher security and operational key secrecy are separate claims.';
}));
$('reencrypt').addEventListener('click', () => run(m => m.reencrypt(), () => {
  const captured = Boolean(model.attackerKey && model.archived);
  result(captured ? 'RE-ENCRYPTED — EARLIER COPY STILL EXPOSED' : 'RE-ENCRYPTED UNDER KEY B',
    'Library copies now use Key B. '+model.copyStatus, captured ? 'danger' : 'safe');
}));
$('retire').addEventListener('click', () => run(m => m.retire(), () =>
  result('KEY A UNAVAILABLE HERE','The library cannot use A to read any remaining epoch-1 records. '+model.copyStatus,'warn')));
$('tamper').addEventListener('click', () => run(m => m.tamperTrial(), rejected =>
  result(rejected?'TAMPERING REJECTED':'UNEXPECTED AUTHENTICATION',
    rejected?'AES-GCM rejected a modified ciphertext byte.':'A modified ciphertext was accepted; this is a defect!',rejected?'safe':'danger')));
$('reset').addEventListener('click',()=>{model=new KeyLifecycle();$('attack-result').textContent='';$('explanation').textContent='Start by encrypting fictional records.';result('Reset complete','No keys or records persisted. Memory cleanup is not guaranteed secure erasure.');draw();});draw();

mountJourney(root);

// The panel stands outside #workbench, so a repaint of the lab never touches a student's program.
mountKeyLifecycleChallenge(document.getElementById('challenge')!);
