# Owner-controlled Cloudflare deployment

Use the owner's own Cloudflare Free account with an enabled workers.dev subdomain. Select that account in Wrangler. The operator needs Workers Scripts Edit and D1 Edit on that account, with account read access for discovery. Use dashboard access to enable the free subdomain if needed. No domain, zone, paid plan, R2, Access, external identity provider or subscription is required by this build. Stop on any billing prompt. Free-tier capacity for actual traffic has not been measured. This is a small-ledger implementation which reads and replays the current book in memory.

## First install

Use a private local terminal with Node 24. Keep all credentials and exports outside the source tree. The distributed ZIP includes the compiled Worker and SQL. To rebuild and deploy, run the following from the extracted directory.

```sh
npm ci
npm run build:owner
npx wrangler@4 login
npx wrangler@4 whoami
npx wrangler@4 d1 create dia-sanat-finance
cp wrangler.example.toml wrangler.toml
```

Create the empty D1 database only once. Decline automatic config editing. If the account already has a Worker or database under this name, stop and verify ownership and contents before continuing. Set database_id to the new UUID. Keep binding DB and migrations_dir unchanged. Replace REPLACE in APP_ORIGIN with your workers.dev subdomain. Use the exact HTTPS Worker origin with no slash, path or query. Keep LEDGER_MODE = "verify". Leave preview_urls disabled. The real private ledger has no URL token.

```sh
npx wrangler@4 deploy --dry-run
npx wrangler@4 d1 migrations apply dia-sanat-finance --remote
npx wrangler@4 deploy
node scripts/generate-owner.mjs
npx wrangler@4 secret put OWNER_KEY_SHA256
```

The first deploy fails closed until the secret is provisioned. Store the generated 43-character owner password in a password manager. Paste only the 64-character verifier at Wrangler's secret prompt. Use the generated random 256-bit key exactly. Never use a human-chosen password with this verifier. Rotate by generating a new pair and replacing the secret. Rotation invalidates previous sessions. Clear the terminal. No credentials belong in chat, TOML or Git.

Open the exact origin in a private browser without a ChatGPT session. Verify the Persian password form, rejection of a wrong password, successful login, read-only status and logout. The Secure HttpOnly host-only cookie expires after 12 hours. Do not enter synthetic transactions in the migration target. Use the packaged local tests for write scenarios.

## Restore, compare and switch over once

1. Keep the original site private. Until cutover it is the only writable book. Finish device drafts. Stop all source writes including assistant drafts for the final export. A freeze requires the operator's cooperation because this code cannot lock the old host. If the source changes, repeat the export and reconciliation. Do not import into a populated unrelated book.
2. For F5.1 obtain the complete raw row array from an authorized read-only source export using the following query. Verify the count against the source head. An F6 JSON export from اطلاعات دفتر also works. A spreadsheet, CSV or list of current objects is insufficient.

```sql
SELECT seq,req,hash,actor,via,at,obj,action,body FROM finance_journal ORDER BY seq;
```

3. Run a local restore drill on the trusted file. Use a new secure output path. The script rejects overwriting a file. It calculates a digest for raw rows and checks the supplied digest for versioned JSON. It runs independent in-memory SQLite databases, compares versions, balances, stock, party effects and profit, then checks the re-export and repeated restore. With no extra argument it uses the current engine on each side. The development comparison additionally used the archived F5.1 Worker and its matching legacy identity binding.

```sh
npm run build
umask 077
mkdir -p ../private
DIA_PRIVATE_EXPORT=../private/checked.json node scripts/reconcile.mjs < ../private/source.json
```

4. Only on a successful drill, change LEDGER_MODE to "import" and run `npx wrangler@4 deploy`. Ordinary writes remain blocked. In اطلاعات دفتر select بررسی فایل بازیابی and checked.json, inspect the counts, and select تأیید بازیابی. Only an empty ledger or an identical journal prefix can be extended. Repeating a completed restore adds zero rows. Change back to "verify" and deploy again. Download خروجی کامل JSON as ../private/target.json. Check the end-to-end comparison.

```sh
DIA_COMPARE=../private/target.json node scripts/reconcile.mjs < ../private/checked.json
```

5. Compare the source head again, review actual stock quantities and values, open accounts, drafts and document histories on the phone. Confirm the old book and Jojo will remain unused for writes. Only after owner verification set LEDGER_MODE to "live" and deploy once. This mode blocks restore. The optional legacy assistant cannot reach this Worker. Never reactivate a stale source. If the old host cannot be kept idle, stay in verify.
6. Before any future migration, take and verify a fresh full export. For rollback before cutover leave the target in verify and continue using the original. After cutover freeze writes, export the latest journal and reconcile in an empty replacement DB before switching bindings. Do not revert a live F6 ledger to an older schema reader or drop history.

The two ordered migrations set up the unchanged finance table and an independent session table. Sessions, login secrets and device-only local storage are excluded from exports. The current single-request importer rejects payloads of 16 MB or more. D1 value, execution and free-tier limits can be lower. A failed import must be rechecked by export before any switch. No scheduled protection or disaster-recovery SLA is implied.

## Single-use owner setup

Migration 0003_owner.sql adds a separate owner_access table. Keep OWNER_KEY_SHA256 bound. A Cloudflare account administrator can issue a code by generating 18 random bytes encoded as unpadded base64url, hashing the resulting 24 ASCII characters with SHA-256 and binding only the hexadecimal digest to this D1 statement.

```sql
INSERT INTO owner_access(id,setup_hash,setup_until) VALUES(1,?,unixepoch()+1200)
ON CONFLICT(id) DO UPDATE SET setup_hash=excluded.setup_hash, setup_until=excluded.setup_until;
```

Deliver the code privately and separately from the /setup URL. The link alone cannot change credentials. Consumption replaces the active verifier atomically, disables the old bootstrap key and invalidates previous sessions. After setup, rotating the Worker secret alone revokes sessions but does not replace the chosen password. Reissue a code for recovery. Never roll back to the bootstrap-only Worker after enrollment. Account recovery state is intentionally excluded from financial exports. For a fresh recovery database provision new credentials before allowing access.
