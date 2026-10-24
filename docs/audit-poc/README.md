# Audit reproductions

These are proof-of-concept reproductions for `AUDIT_REPORT.md` and `AUDIT_VERIFICATION.md`.

- They are **not** part of the test suite: `jest.config.js` only runs tests under `src/` and `jest/`.
- They use in-memory fakes for SecureStore, the file system, sharing and local authentication.
- They run the app's real service code against a `better-sqlite3` database.

| File | Runs against | What it shows |
|---|---|---|
| `head.poc.test.ts` | `cbdc898` | VLT-02: export shares every PIN and password with no auth call. VLT-08: a disk-full error after commit destroys the old vault |
| `head-vlt03.poc.test.ts`, `round1.poc.test.ts` | `cbdc898` | VLT-03: a lock during the PIN change leaves an all-zero key; a crash between the 3 writes bricks the vault. VLT-04 and VLT-05 (round 1) |
| `wt.poc.test.ts` | working tree | The same scenarios after the fixes: grant enforcement, staged restore, PIN record |
| `vlt01-dump.poc.test.ts` + `vlt01-crack.js` | either | VLT-01: offline PIN search over the real stored record with production scrypt parameters |

## Run against the working tree

```bash
npx jest --ci --config ./jest.config.js --roots ./docs/audit-poc --testPathPattern wt.poc
```

## Run against the audited commit

Extract `cbdc898` to a folder, then link `node_modules` into it:

```bash
git archive cbdc898 | tar -x -C ../vaultlet-cbdc898
```

```powershell
New-Item -ItemType Junction -Path ..\vaultlet-cbdc898\node_modules -Target .\node_modules
```

```bash
cd ../vaultlet-cbdc898 && npx jest --ci --config ./jest.config.js --roots "<repo>/docs/audit-poc" --modulePaths ./node_modules --testPathPattern "head"
```

## VLT-01 offline search

Step 1: dump a real PIN-wrap record (here for PIN 731946):

```bash
POC_PIN=731946 POC_OUT=dump.json npx jest --ci --roots ./docs/audit-poc --testPathPattern vlt01-dump
```

Step 2: search a 20,000-PIN window around it, on 14 threads:

```bash
UV_THREADPOOL_SIZE=14 node docs/audit-poc/vlt01-crack.js docs/audit-poc/dump.json 720000 20000
```
