import {newKey, seal, open, copiedKey, type SealedRecord,hex} from '../crypto/aead.ts';
export type Incident={message:string;authenticated:boolean;confidentialityLost:boolean};
export class KeyLifecycle{
  keys=new Map<number,CryptoKey>();
  used=new Set<string>();
  records:SealedRecord[]=[];
  archived?:SealedRecord;
  attackerKey?:CryptoKey;
  epoch=0;
  compromised=false;
  revoked=false;
  log:string[]=[];
  get copyStatus(): string {
    return this.attackerKey && this.archived
      ? 'The independently held Key A and captured epoch-1 ciphertext remain together.'
      : 'No external key and ciphertext copy was captured in this scenario.';
  }
  get ready(){return this.epoch!==0;}
  get rotated(){return this.epoch>1;}
  private preparing = false;
  private rotating = false;

  async prepare() {
    if (this.ready || this.preparing) throw new Error('Scenario already prepared or preparation in progress');
    this.preparing = true;
    try {
      const key = await newKey();
      const used = new Set<string>();
      const records: SealedRecord[] = [];
      for (const id of ['Aisle-17', 'Archive-42', 'Hold-23']) {
        records.push(await seal(key, id, 1, used));
      }
      this.keys.set(1, key);
      this.used = used;
      this.records = records;
      this.epoch = 1;
      this.log.push('Three fictional records encrypted with active Key A (epoch 1).');
    } finally {
      this.preparing = false;
    }
  }

  async rotate() {
    if (!this.ready) throw new Error('Prepare records first');
    if (this.rotated || this.rotating) throw new Error('Active writer key already rotated or rotation in progress');
    this.rotating = true;
    try {
      const nextKey = await newKey();
      const newRecord = await seal(nextKey, 'New-arrival', 2, this.used);
      this.keys.set(2, nextKey);
      this.epoch = 2;
      this.records.push(newRecord);
      this.log.push('New-arrival encrypted with fresh Key B. The three older ciphertexts remain under Key A.');
    } finally {
      this.rotating = false;
    }
  }
  async compromise(){if(!this.rotated)throw new Error('Rotate Key B first');if(this.attackerKey)throw new Error('Attacker already holds a copied key');
    const key=this.keys.get(1);if(!key)throw new Error('Historical key unavailable');
    const historical = this.records.find(record => record.epoch === 1);
    if (!historical) throw new Error('No epoch-1 ciphertext remains to copy in this scenario.');
    this.attackerKey = await copiedKey(key);
    this.archived = { ...historical, iv: historical.iv.slice(), aad: historical.aad.slice(), ciphertext: historical.ciphertext.slice() };
    this.compromised=true;this.log.push('Attacker captured Key A and an old ciphertext; captured copies cannot be recalled.');
  }
  async attackDecrypt():Promise<Incident>{if(!this.attackerKey||!this.archived)throw new Error('No copied key and ciphertext');
    const message=await open(this.attackerKey,this.archived);
    this.log.push('Attacker actually decrypted captured epoch-1 data. AES-GCM authenticated correctly.');
    return {message,authenticated:true,confidentialityLost:true};
  }
  async reencrypt(){if(!this.rotated)throw new Error('Rotate first');let n=0;
    const result:SealedRecord[]=[];
    for(const rec of this.records){
      if (rec.epoch === this.epoch) {
        result.push(rec);
        continue;
      }
      const old=this.keys.get(rec.epoch);if(!old)throw new Error('Missing historical key; re-encryption stopped');
      const original=await open(old,rec); // authenticates actual original, fail-closed
      result.push(await seal(this.keys.get(2)!,rec.id,2,this.used,original));n++;
    }
    this.records=result;this.log.push(n+' remaining records re-encrypted under Key B. '+this.copyStatus);
  }
  async retire(){if(!this.rotated)throw new Error('Rotate before retirement');this.keys.delete(1);this.revoked=true;this.log.push('Key A discarded from the training model. '+this.copyStatus);}
  async read(rec:SealedRecord){const key=this.keys.get(rec.epoch);if(!key)throw new Error('Historical key unavailable');return open(key,rec);}
  async tamperTrial(){if(!this.ready)throw new Error('Prepare first');const rec=this.records[0]!;
    if(!this.keys.has(rec.epoch))throw new Error('Historical key unavailable: tamper check cannot run');
    // Authenticate the untouched record first. A missing key or already-invalid record
    // must not be misreported as a successful tamper rejection.
    await this.read(rec);
    const altered={...rec,ciphertext:rec.ciphertext.slice()};altered.ciphertext[0]=(altered.ciphertext[0]??0)^1;
    try{await this.read(altered);return false;}catch(error){
      if((error as Error)?.name==='OperationError')return true;
      throw error;
    }
  }
  view(){return this.records.map(r=>({id:r.id,epoch:r.epoch,cipherBytes:r.ciphertext.length,iv:hex(r.iv).slice(0,12),readable:this.keys.has(r.epoch)}));}
}
