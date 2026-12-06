# 📲 Sheets Bulk SMS

Send personalized, scheduled SMS campaigns to a customer list — directly from **Google Sheets**, powered by **Google Apps Script**.

No server, no database, no extra app: your team keeps the customer list in a spreadsheet and sends messages from a custom **SMS** menu. Every row gets a delivery status, so the same customer is never messaged twice.

> Originally built to send daily automated notifications to hundreds of people; generalized here as a customer-messaging tool.

## ✨ Features

- **Custom menu** inside Google Sheets (`SMS ▸ Send pending messages`)
- **Personalization** — use `{name}` in the message template
- **Scheduled sending** — put a date in `Send At` and the provider delivers it then
- **Status tracking** — each row is marked `SENT <time>` or `ERROR <reason>`; sent rows are skipped on the next run
- **Phone normalization** — `0555 111 22 33`, `+90 555…`, `555-111-2233` all work
- **Secure credentials** — API keys live in *Script Properties*, never in the code or the sheet
- Header-based columns — reorder columns freely
- Works with time-driven triggers for fully automatic daily campaigns

## 🗂 Sheet layout

| Name | Phone | Message | Send At | Status |
|---|---|---|---|---|
| Jane Smith | 5551112233 | Hi {name}, your order has been shipped. | | SENT 06.12.2026 10:02 |
| John Doe | 5554445566 | Hi {name}, our spring sale starts tomorrow! | 2026-03-01 10:00:00 | |

`SMS ▸ Create sample sheet` creates this for you.

## 🚀 Setup

1. Create a Google Sheet → **Extensions ▸ Apps Script**.
2. Paste `src/Code.gs` (and optionally replace the manifest with `src/appsscript.json`).
3. Reload the sheet — an **SMS** menu appears.
4. `SMS ▸ Setup credentials` → enter your API ID, API key and approved sender name.
5. `SMS ▸ Send test SMS to one number` to verify, then `Send pending messages`.

### Using clasp (optional)
```bash
npm i -g @google/clasp
clasp login
cp .clasp.json.example .clasp.json   # put your scriptId
clasp push
```

### Automate it
Apps Script editor → **Triggers** → add a time-driven trigger for `sendPendingMessages` (e.g. every day at 09:00).

## 🔌 SMS provider

Uses the [VatanSMS](https://www.vatansms.net) `1toN` REST endpoint. Switching providers only means rewriting `sendSms_()` — everything else is provider-agnostic.

> ⚠️ For commercial/marketing messages in Turkey, recipients must have consent registered in the national opt-in system (IYS); set `MESSAGE_CONTENT_TYPE` to `ticari` (commercial).

## 🔒 Security

- No API keys, sheet IDs or phone numbers are committed.
- Credentials are stored with `PropertiesService.getScriptProperties()`.
- The manifest asks only for the current spreadsheet, external requests and UI scopes.

## 🛠 Tech

Google Apps Script (V8) · Google Sheets · UrlFetchApp · PropertiesService · REST API

## License
MIT © Kazım Sütoğlu
