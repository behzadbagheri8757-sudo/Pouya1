# DIA SANAT Finance • V2.0.6-F6

Private single-owner Persian ledger. Release candidate based on F5.1 eda08ecb5ffd4024a9e6d349351edb5b3efc1426. See DEPLOY.md for installation and cutover. The portable build works without ChatGPT, OpenAI or a domain purchase.

## Build and verify

Use Node 24 and npm from this directory.

```sh
npm ci
npm run build:owner
npm run build
RUN_WORKER=1 npm test
```

The first build produces dist/owner/index.js and two SQL migrations. The second also builds a compatibility adapter for regression tests. RUN_WORKER=1 runs Cloudflare workerd locally and needs loopback access. Other tests exercise the application, local SQLite, DOM forms and PDF logic. Browser layout, Safari and remote Cloudflare require separate verification. Never deploy dist/server, npm run dev, a test fixture, or an identity-header proxy to the public Internet. The portable distribution replaces the legacy account hash with a fixture and excludes hosting metadata.

## Structure

* cloudflare/owner.mjs gates the single origin and private API. Sessions live separately from the journal. worker.mjs retains the legacy adapter for compatibility tests only. The standalone build has no assistant endpoint.
* app.mjs provides the common Persian shell, same-origin POST API and read/import/live mode gates. archive.mjs exports a canonical SHA-256 checked journal and verifies a contiguous history before atomic append. A digest detects corruption. Only import a trusted owner file.
* ledger.mjs validates and serializes journal writes by head, request key and revision. Posted corrections append revisions. Inventory replays by effective Jalali date and original posting position. Resolve downstream dependencies before an edit that would make prior stock negative. Drafts have no effect.
* amounts.mjs uses integer rials, quantities to six decimals and proportional allocation with deterministic rounding. Fiscal reporting uses recognition dates. Open accounts span years. A mixed sale has separate delivery and service approval dates. Enter the service date through correction when approved later. Connect staff work to a salary slip to leave the unused amount in overhead. Record the payment separately. Supplier invoices record liabilities. A standalone warehouse receipt only affects stock, so never record the same receipt again as a physical purchase.
* client.mjs and style.css provide manual forms, recoverable browser storage and history. invoice.mjs and pdf.mjs group mixed invoices in the existing A4 layout. The Persian font and license are in public.
* The single financial table is finance_journal. No scheduled tasks, telemetry jobs or automatic backups are configured. Export regularly and keep copies offline. Unsaved device drafts are private browser state and cannot transfer across origins. Use an owner-only device, finish or save unfinished forms before moving, and remove local forms before sharing a device.

## راهنمای کوتاه مالک

از «اطلاعات دفتر» خروجی کامل JSON بگیرید. CSV برای مطالعه است. بازیابی تنها در حالت انتقال انجام می‌شود. پیش از جابه‌جایی، فرم‌های محلی را ذخیره و ثبت در دفتر قدیمی و دستیار را متوقف کنید. تا تطبیق نسخه‌ها، کاردکس و مانده‌ها، دفتر جدید باید فقط خواندنی بماند. گذرواژه تولیدشده را در مدیر رمز ذخیره کنید. فایل مالی و گذرواژه را در مخزن یا پیام عمومی قرار ندهید.
