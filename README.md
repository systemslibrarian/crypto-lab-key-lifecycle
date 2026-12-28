# Key Lifecycle

**Status:** working interactive teaching implementation with automated checks. Passing CI or successful publication is not a formal security audit. GitHub Pages publication includes an explicit source-SHA check against served bytes.

## What It Is

A browser-only incident-response demonstration using genuine WebCrypto AES-256-GCM. Encrypt three fictional library records with Key A, rotate future writes to Key B, give an attacker a real copy of Key A, and watch the attacker authenticate and decrypt an archived record. Keys and records are synthetic, created in browser memory, and never uploaded. This is not a production key manager.

In the **Challenge**, students write a Python rule that predicts which archived records an attacker can still read after a longer history of rotations, re-encryptions, deletions and thefts. The lab then replays the history with real AES-256-GCM and lets the attacker try every key on every copy it took.

## Exhibits

1. **Encrypt:** create three AES-GCM records with fresh 96-bit IVs, 128-bit tags, and record/epoch-bound additional authenticated data.
2. **Rotate:** generate independent Key B and encrypt the New-arrival record under it. The three existing records retain their original ciphertext and epoch until migration.
3. **Compromise:** copy the original Key A and archived ciphertext, then actually decrypt and authenticate with the attacker-held key.
4. **Respond:** re-encrypt the library's current copies, retire its reference to Key A, and check why the archived stolen snapshot remains exposed.
5. **Tamper:** flip a ciphertext bit and require the genuine GCM decrypt to reject it; a missing old key is not misreported as an integrity success.
6. **Challenge:** predict in Python which records the attacker can read, and measure how often all six predictions are right. See below.

## Challenge: Predict What the Attacker Can Still Read

The [Challenge panel](https://systemslibrarian.github.io/crypto-lab-key-lifecycle/#challenge) lets students write and run Python in the page. It has one exercise, at intermediate level.

| The program receives | It must return |
| --- | --- |
| six record names and a history of `write`, `rotate`, `reencrypt`, `delete_key`, `steal_key` and `copy_storage` steps | a list of six answers, in the order of the records: `True` if the attacker can read the record at the end |

A game is won only when all six answers agree with the lab. The lab computes no outcome before it has the answers. It then replays the history with the same AES-256-GCM code as the incident above, and the attacker tries every stolen key on every copy of storage that it took.

| Program | Predicted wins | Why |
| --- | --- | --- |
| The worked solution | every game | A record can be read exactly when one copy and the key of that same copy were both taken. |
| The starter, which answers `False` for every record | none | In every game at least two records can be read. |
| A program that looks only at the copies in storage at the end | none | Every history has a record for which this gives the wrong answer. |
| The best guess without the history | 1 in 50 | The answers are drawn first. The 50 lists with at least two `True` and two `False` are equally likely. |

The page counts wins over 10 to 20 fresh games and shows the success rate with a 95% interval. An exception, a wrong return type or a timeout stops the run as an error and is never counted as a win. The result is about these histories only. It does not say how likely a theft is.

The rules of the game are in `src/challenge/who-can-read.ts`. Python runs in the browser with Pyodide, which is served from this site and is loaded only after the first run.

**Python kit.** The panel links to `key-lifecycle-python-kit.zip`, which plays the same game on your own computer. It needs Python 3.10 or newer and nothing else, so it seals the records with HMAC-SHA-256 instead of AES-GCM. Its source is in [`python/`](python/), with its own [README](python/README.md).

## Guided lifecycle path

The optional [ten-stage journey](https://systemslibrarian.github.io/crypto-lab-key-lifecycle/#guided-path) connects generation, transfer and verification, purpose-specific use, rotation, protected storage, backup and recovery, compromise response, key lifetimes, destruction and public-key trust. Each stage gives a concrete library scenario, two choices with separate explanations, and a deeper exhibit or primary reference. Learners can compare alternatives and revisit stages.

These decisions are teaching scenarios: they do not implement key transfer, persistent storage, backup, revocation or secure erasure. The existing AES-GCM incident experiment remains the executable cryptographic component. References: [NIST SP 800-57 Part 1 Rev. 5](https://csrc.nist.gov/pubs/sp/800/57/pt1/r5/final) and [SP 800-88 Rev. 2](https://csrc.nist.gov/pubs/sp/800/88/r2/final).

The [Applied Cryptography reading path](https://crypto-lab.systemslibrarian.dev/learn/applied-cryptography/) connects this exhibit to Chapter 8 and the rest of the collection.

## When to Use It

Authenticated decryption establishes integrity under the supplied key; it does not establish who has copies of that key. Key rotation protects new encryption, not pre-existing ciphertext already exposed with a compromised old key.

**Do not use:** This code with real keys, credentials, signatures, records or adversaries. The experiment isolates one mechanism; it is not a deployable cryptographic service.

## Live Demo

[Open Key Lifecycle](https://systemslibrarian.github.io/crypto-lab-key-lifecycle/). Publication is performed through GitHub Actions. The deploy job checks that the page serves the exact source commit before reporting a successful deployment. If this check fails, the public site must be treated as **unverified** even if an earlier artifact was published.

## What Can Go Wrong

Key loss can make historical ciphertext unreadable; a copied key can still decrypt archived ciphertext after retirement. Neither deleting an in-memory reference nor completing re-encryption means secure erasure of an adversary's data.

## Real-World Usage

NIST SP 800-38D (AES-GCM); NIST SP 800-57 (key management). Related: [Envelope KMS](https://systemslibrarian.github.io/crypto-lab-envelope-kms/), [PQ Rotation](https://systemslibrarian.github.io/crypto-lab-pq-rotation/), [Ghost Commit](https://systemslibrarian.github.io/crypto-lab-ghost-commit/).

## How to Run Locally

Install with `npm ci`, run `npm test`, `npm run build`, and `npm run test:a11y` before using `npm run dev`. Browser tests serve a freshly rebuilt production artifact. Do not skip the accessibility or correctness gate.

## Build & Verify

The suite covers the all-zero AES-256-GCM known-answer tag (test case 13 in McGrew and Viega's GCM specification), authenticated round trips, wrong keys, tag and AAD tampering, lifecycle transitions, captured-key decryption and missing-key failure. Playwright exercises the actual incident path and accessibility at desktop and mobile widths.

The Challenge adds:

- 11 unit tests: histories worked out by hand and replayed with real AES-GCM, the win and lose check, fresh histories, and every refused answer.
- 14 tests of the Python kit, which run with `npm test` and need only Python 3.
- 13 browser tests that run real Python in the page, with an axe check of the finished panel at three widths.
- `npm run test:challenge-mutations`, which makes 5 deliberate mistakes in the rules, one at a time, and requires a named test to fail for each. The record is `mutation-evidence-challenge.json`.

CI runs Vitest and Playwright, checks the production build, and refuses deployment on failures. After the Pages publish step, a fresh HTTP GET must return `deployment.json` identifying the exact `GITHUB_SHA` and GitHub repository, and a second GET must return HTML containing the app mount. The hosted source SHA is **deployed build identity evidence**, not a cryptographic security proof. Full negative-claim and mutation-test compliance remains subject to independent review.

## Further reading

<!-- BEGIN GENERATED FURTHER READING -->

The research papers and specifications behind this lab: where each construction comes from, the attacks and analyses that test it, and the standards it follows. Each note says what that source adds to this lab.

- **Key-management lifecycle.** Elaine Barker. Recommendation for Key Management: Part 1 – General. NIST SP 800-57 Part 1, Revision 5, 2020. [doi:10.6028/NIST.SP.800-57pt1r5](https://doi.org/10.6028/NIST.SP.800-57pt1r5). The final Revision 5 key-management guidance used by the guided lifecycle path.
- **Key rotation for encrypted storage.** Adam Everspaugh, Kenneth G. Paterson, Thomas Ristenpart, Sam Scott. Key Rotation for Authenticated Encryption. Advances in Cryptology – CRYPTO 2017, Springer, 2017. [doi:10.1007/978-3-319-63697-9_4](https://doi.org/10.1007/978-3-319-63697-9_4). Studies key rotation for authenticated encryption, that is, moving data already encrypted under an old key to a new key: the step the Rotate exhibit starts and the Respond exhibit completes by re-encrypting the library's remaining records under Key B.
- **GCM authenticated encryption.** Morris J. Dworkin. Recommendation for Block Cipher Modes of Operation: Galois/Counter Mode (GCM) and GMAC. NIST SP 800-38D, 2007. [doi:10.6028/NIST.SP.800-38D](https://doi.org/10.6028/NIST.SP.800-38D). The GCM specification for the encrypted record layer.
- **Original GCM paper.** David A. McGrew, John Viega. The Security and Performance of the Galois/Counter Mode (GCM) of Operation. Progress in Cryptology – INDOCRYPT 2004, Springer, 2004. [doi:10.1007/978-3-540-30556-9_27](https://doi.org/10.1007/978-3-540-30556-9_27). Analyses GCM, which encrypts with a counter and authenticates with universal hashing built on multiplication in a binary finite field, and gives a security proof in the standard model of concrete security: the mode that seals every record here, and the tag check that rejects the altered ciphertext byte in the Tamper exhibit.
- **Nonce reuse in deployed AES-GCM.** Hanno Böck, Aaron Zauner, Sean Devlin, Juraj Somorovsky, Philipp Jovanovic. Nonce-Disrespecting Adversaries: Practical Forgery Attacks on GCM in TLS. USENIX Workshop on Offensive Technologies (WOOT), 2016. [IACR ePrint 2016/475](https://eprint.iacr.org/2016/475). An Internet-wide scan finds 184 HTTPS servers that repeat AES-GCM nonces, which fully breaks the authenticity of their connections: the failure that the lab's duplicate-IV check guards against by refusing, within one session, to reuse an IV under the same key.
- **AES block-cipher component.** National Institute of Standards and Technology (US). Advanced Encryption Standard (AES). FIPS 197, updated edition, NIST, 2023. [doi:10.6028/NIST.FIPS.197-upd1](https://doi.org/10.6028/NIST.FIPS.197-upd1). Defines AES, the block cipher instantiated by the lab’s WebCrypto AES-256-GCM record encryption. GCM supplies authentication and framing; key lifecycle and destruction are covered by the separate management and sanitization guidance.
- **Media sanitization and key destruction.** Ramaswamy Chandramouli, Eric Hibbard. Guidelines for Media Sanitization. NIST SP 800-88, Revision 2, 2025. [doi:10.6028/NIST.SP.800-88r2](https://doi.org/10.6028/NIST.SP.800-88r2). The final Revision 2 guidance for the guided path’s destruction stage. Deleting a browser key reference does not establish media sanitization.
- **Keys that survive in memory.** J. Alex Halderman, Seth D. Schoen, Nadia Heninger, William Clarkson, William Paul, Joseph A. Calandrino, Ariel J. Feldman, Jacob Appelbaum, Edward W. Felten. Lest We Remember: Cold Boot Attacks on Encryption Keys. 17th USENIX Security Symposium, 2008. [USENIX Security 2008 paper](https://www.usenix.org/conference/17th-usenix-security-symposium/lest-we-remember-cold-boot-attacks-encryption-keys). Shows that DRAM keeps its contents for seconds after power is lost, long enough to copy encryption keys out of a memory image and break disk encryption: why the destruction stage says that discarding a key reference is not secure erasure.

<!-- END GENERATED FURTHER READING -->

## Related demos

<!-- BEGIN GENERATED RELATED DEMOS -->

- [Envelope KMS](https://systemslibrarian.github.io/crypto-lab-envelope-kms/)
- [PQ Rotation](https://systemslibrarian.github.io/crypto-lab-pq-rotation/)
- [Ghost Commit](https://systemslibrarian.github.io/crypto-lab-ghost-commit/)
- [Cold Boot](https://systemslibrarian.github.io/crypto-lab-cold-boot/)
- [Nonce Guard](https://systemslibrarian.github.io/crypto-lab-nonce-guard/)

<!-- END GENERATED RELATED DEMOS -->

The page and these two lists share `src/reading.json` and `src/related.json`. Run `npm run reading:write` in the application directory after editing either; the build runs `npm run reading:check`. [The verification record](docs/doi-verification.json) records bibliographic metadata and editions. Existing cryptographic code and dated research claims are unchanged.

---

*One of the browser demos in the [Crypto Lab](https://crypto-lab.systemslibrarian.dev/) suite.*

*"So whether you eat or drink or whatever you do, do it all for the glory of God." — 1 Corinthians 10:31*
