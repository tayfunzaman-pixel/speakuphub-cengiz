# CENGİZ SpeakUpHub

A simplified speak-up line (bildirim hattı) for Cengiz Holding and its group companies. It is a slim fork of the SpeakUpHub module of ComplyHub II (Compliance House). It is a mobile-responsive web app: reporters mostly use their phones, and the case desk works on a phone too.

**Status:** first build, 24.11.2026. Demo mode, not yet shown to the client.

## What it does

**Public reporting page** (`/`, no sign-in, no AI)
- Report a concern in three steps: privacy level → what happened (including **which group company**) → review and send.
- Privacy levels: fully anonymous, confidential (only the Etik ve Uyum Yöneticisi sees the name) or named.
- Files of any number, 10 MB each. Photo metadata (location, device) is removed in the browser before upload.
- A follow-up key (`WB-2026-XXXX-XXXX-XXXX`) is shown once. With it the reporter sees the stages and dates, exchanges messages with the compliance team, adds files, and can report retaliation linked to the original report.

**Case desk** (`#/login`, holding compliance team only)
- One central holding team sees every report from every group company. Filter by company, status and search.
- Number tiles: open cases, new unread cases, overdue cases, messages awaiting a reply.
- Case page:
  - **The report as written.** It can never be edited and is fingerprinted (SHA-256) on receipt. "Aslını okudum" (I have read the original) is logged per person.
  - **Classification.** The reporter never chooses the type. The team picks one of 31 group-wide violation types. Urgency starts at the type's level and can be raised, never lowered. The team can correct the company (the reporter's choice stays visible), and sets the owner and the stage.
  - **Acknowledgement to the reporter.** Due within 7 days.
  - **Messages to the reporter.** Signed "— Uyum Ekibi"; the reporter never sees who wrote them.
  - **Internal notes.** Numbered (WB-005-N01), fingerprinted, never edited.
  - **Evidence upload.**
  - **Integrity check.** Compares the report and every file against their fingerprints.
  - **Closing.** Needs an outcome, an internal reason and a message to the reporter. A closed case is frozen.
- Deadlines: first review 24 h / 48 h / 7 days / 30 days by urgency, acknowledgement 7 days, feedback 3 months.
- **Users** (Etik ve Uyum Yöneticisi only): add people, change roles, deactivate, set passwords. At least one active Etik ve Uyum Yöneticisi always remains.
- **Audit trail:** every action is in a SHA-256 hash chain, and the chain check shows where it breaks.

**Added for EBRD and IFC expectations** (cz-update-4, see `docs/EBRD-IFC-Uyum-Tablosu.html`)
- **Reports from other channels:** a team member records a report that came by phone, in person, by e-mail or letter, from a report box, or through a manager or HR (`#/intake`). The channel, the date the company received it and who recorded it are kept; deadlines run from that date; the same sealed/protected/named-person rules apply. The reporter can be given a tracking key.
- **Appeal:** within 30 days of closing, the reporter can appeal once with the key. The case reopens; the person who made the first decision cannot decide the appeal unless nobody else may see the case. The decision is due within 30 days.
- **Reports page** (`#/reports`): received and closed reports, acknowledgement within 7 days, average days to acknowledge and close, overdue, retaliation and appeals, broken down by company, topic, channel, reporter, privacy level, outcome and month. Printable; CSV export without names, contacts or report text. Protected-channel cases appear only in Legal Counsel's report.

**Separate routes** (cz-update-2, recipients changed in cz-update-3)
- **Sealed:** the reporter says a manager from top management or the Board is involved. Only the Etik ve Uyum Yöneticisi and the Hukuk Müşaviri see the case.
- **Protected channel:** used when either of these is true:
  - the reporter answers "yes" to "Is your report about the Etik ve Uyum Yöneticisi or the compliance team?"
  - the full name of a compliance team member appears in the report (plain text match)

  These cases are numbered KK-001…. Only the Hukuk Müşaviri sees them; the Etik ve Uyum Yöneticisi never does. The audit trail keeps only a neutral "Korumalı kanal" entry, and the case's own log is kept apart.
- **Named person excluded:** anyone on the staff whose full name appears in a report never sees that case. A report about the Hukuk Müşaviri therefore goes only to the Etik ve Uyum Yöneticisi.
- A retaliation report linked to a sealed or protected report follows the same route.

**Users and roles** (only two users, Tayfun 24.11.2026)
| Person | Role | Sees |
|---|---|---|
| Burçe Demirdağ | `cco` Etik ve Uyum Yöneticisi | ordinary and sealed cases, confidential reporters' names, users, audit trail |
| Jane Doe | `legal` Hukuk Müşaviri | ordinary and sealed cases (confidential names show as •••) **and** the protected channel, including confidential names there |

The Etik ve Uyum Yöneticisi can add Uyum Uzmanı (`co`) accounts later. The Hukuk Müşaviri's account receives the protected channel, so it can never be created, changed, reset or deactivated from the Users page. It comes from server settings (`LEGAL_EMAIL`, `LEGAL_PASSWORD`, `LEGAL_NAME`). Otherwise the Etik ve Uyum Yöneticisi could sign in as the Hukuk Müşaviri and read reports about themselves.

**Design:** the Cengiz Holding logo sits on the landing page. Accent colours come from the logo: dark blue #00416E in the light theme and light blue #14A8D5 in the dark theme. In the dark theme the logo is drawn entirely in light blue.

## Not in this version (on purpose)

- ComplAInce Assistant. See "Adding the assistant later" below.
- The 11-step investigation flow, referrals, root cause analysis and exit interviews.
- Per-company compliance officers. Tayfun decided on 24.11.2026 that one central holding team handles everything.

## Run it on the Mac

Double-click **SpeakUpHub Başlat.command** (stop it with **SpeakUpHub Durdur.command**), or run:

```bash
node server/local.js
```

Then open http://localhost:8788. Node 18 or later is needed; there are no npm packages. ComplyHub II uses 8787, so both can run at once.

**Demo sign-in** (`#/login`): one-click demo users, or e-mail plus the password `demo1234`.
- Burçe Demirdağ: Etik ve Uyum Yöneticisi (`burce.demirdag@demo.cengiz`)
- Jane Doe: Hukuk Müşaviri (`jane.doe@demo.cengiz`)

**Demo follow-up keys** (enter them on "Bildirimimi takip et"):
- `WB-2026-DEMO-KEYA-AAAA`
- `WB-2026-DEMO-KEYB-BBBB`
- `WB-2026-DEMO-KEYC-CCCC`
- `WB-2026-DEMO-KEYD-DDDD`
- `WB-2026-DEMO-KEYE-EEEE` (sealed)
- `WB-2026-DEMO-KEYF-FFFF` (protected)

All demo cases are marked KURGUSAL (fictional).

**Reset the demo data:** Denetim İzi → "Demo verisini sıfırla" (press it twice). Alternatively, stop the app and delete `data/speakuphub.json`.

## Structure

```
client.config.js          client name, landing title, the 10 group companies, demoMode
public/index.html         page shell
public/css/app.css        design from ComplyHub II + the mobile rules at the end
public/js/app.js          router: public page, sign-in, signed-in shell
public/js/core.js         helpers (texts, API, formatting, icons)
public/js/i18n.js         every UI text, TR + EN
public/js/violations.js   31 group-wide violation types and urgency levels (DRAFT)
public/js/roles.js        roles and permissions
public/js/views/report.js public reporting page (adapted from ComplyHub II safechannel.js)
public/js/views/cases.js  case desk (table on desktop, cards on phones)
public/js/views/case.js   case page
public/js/views/users.js, audit.js, password.js
src/api.js                every route: bootstrap, auth, public, cases, admin
src/speakup.js            reporting and case logic
src/seed.js               demo users and cases; first admin in client mode
src/auth.js, evidence.js, store/   from ComplyHub II unchanged (sign-in, hash chain, JSON / D1 storage)
server/local.js           local server (port 8788)
src/worker.js             Cloudflare entry
```

## Going live (checklist)

1. Tayfun approves the violation list (`public/js/violations.js`, currently a draft) and the texts.
2. Set `demoMode: false` in `client.config.js`.
3. Set both users as secrets. They are created on first run. Also set `ADMIN_NAME` and `LEGAL_NAME` the same way.
   ```bash
   npx wrangler secret put ADMIN_EMAIL
   ```
   ```bash
   npx wrangler secret put ADMIN_PASSWORD
   ```
   ```bash
   npx wrangler secret put LEGAL_EMAIL
   ```
   ```bash
   npx wrangler secret put LEGAL_PASSWORD
   ```
4. Create the D1 database, put its id in `wrangler.toml`, then deploy:
   ```bash
   npx wrangler d1 create cengiz-speakuphub
   ```
   ```bash
   npx wrangler deploy
   ```
5. **Reporter IP addresses:** the page promises that IP addresses are not kept. Cloudflare logs and analytics for this Worker must not keep them. Check this before going live.
6. **Files:** D1 holds at most 2 MB per value, so speak-up files must move to R2 before real use. Locally the JSON file has no such limit.
7. **Staff sign-in:** the public page must stay open to everyone. Protect the staff side with strong passwords. Alternatively, put Cloudflare Access on a separate staff hostname and set `TRUST_CF_ACCESS=true` there.
8. Tayfun gives the final say before anything is shown to Cengiz Holding.

## Adding the assistant later

The ComplAInce Assistant of ComplyHub II can be added if the client asks for it. Bring over `src/ai/officer.js`, `claude.js` and `prompts.js` from ComplyHub II. Call it only from the case page, on the compliance side, to suggest the type and urgency. Set `ai.enabled: true` and `ANTHROPIC_API_KEY`. The rules stay the same as in ComplyHub II: no AI on the reporter side, the assistant only proposes, urgency can be raised but never lowered, and the reporter's name and contact are never sent.
