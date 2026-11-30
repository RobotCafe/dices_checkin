# Handoff: DICES check-in

Written 2026-11-26 from a claude.ai chat, for Claude Code; updated at the end of the first Claude Code session
(2026-11-26, late evening), when the app went live, and on 2026-11-29 when the redesign plan arrived (docs now
live in `docs/`; the next body of work is `docs/BUILD-PLAN.md`). Owner: Nicolas (Denman Island, BC), who runs this for
DICES (Denman Island Community Education Society, a registered charity). He builds in Next.js + Firebase and has a
similar app, GreenRaven Ops, to match in style (master admin plus staff invites).

## Goal
Programs like Growing Up Denman had no way to collect payment at registration or to track who has paid. Plan:
- **Zeffy** (free for nonprofits) takes payments: card online; cash and e-transfer entered by staff as manual payments.
- **This app** (staff-only) reads payments from Zeffy and handles **check-in and check-out** for punch-card and
  season-pass holders, for liability and record keeping, plus usage reports per program.
- It will serve **many DICES programs**: Growing Up Denman, After School Arts and Rec, Adult Education, Adult
  Recreation (soccer, volleyball, basketball), Teen Night, school food, spring break and summer camps, food bank,
  holiday hampers, market coupons, school support.
- **Live at https://dices-checkin.vercel.app** (Nicolas has signed in as admin). Planned home:
  https://checkin.dices.ca (subdomain of the WordPress site dices.ca; one CNAME at the DNS host, not added yet).
- GitHub: https://github.com/RobotCafe/dices_checkin

## Decisions already made (don't re-ask)
- Payments via Zeffy only. Cash/e-transfer = Zeffy manual payment (Payments > Add payment > Add manually).
- Tiers (Growing Up Denman): Drop-in $5, Punch card 10 sessions $40, Year Supporter, Pay what you can ($0 ticket,
  also used for subsidy). Sessions are Fridays 9:00 am, Nov 27 2026 to Jun 25 2027.
- **Year Supporter** is a season pass for one specific program (`kind: "season"`), not an all-programs pass. It is
  really a way for families who want to give more to pay extra without making a separate donation; no refunds.
  Treat it like any season pass at check-in.
- **A punch card belongs to one program.** Programs are simple: each has its own passes, schedule and Zeffy
  campaign; nothing is shared across programs. Keep the program screens simple to match.
- Devices: staff use a **Chromebook** (main, wide screen) and **their own phones**. (Earlier notes said "tablet".)
- One punch per person per visit, **except under age 3 (per-program rule, `freeUnderAge`)**: they use no punch but
  still need a valid pass.
- **Coming back the same day is free** (decided 2026-11-29): each program runs once a day, so a person who checks
  out and returns that day gets a new visit with `returnOf` = the day's first visit, `punchCost` 0 and no pass
  check. Reports count it as one attendance.
- **Who sees child and caregiver data:** only signed-in staff and admins (program leads only for their programs).
  Nothing personal on public pages, in URLs or in logs. This is what `firestore.rules` already enforces.
- **No access until the admin clears you.** Anyone can complete Google sign-in, but the database itself (Firestore
  rules, enforced on Google's servers, not in the app) refuses every read and write unless `staff/{email}` exists,
  and only the admin can create that. Tested for strangers, unverified emails and signed-out visitors on every
  collection. Refused or removed accounts are signed out at once. The app is online only and stores nothing on the
  device (in-memory cache; leftovers from 0.2.0's offline copy are deleted on load). Any server route that uses the Admin SDK bypasses the rules, so it
  must check the caller itself (the webhook checks Zeffy's signature; future admin routes verify the ID token).
- **Notes come only from Zeffy:** the per-ticket (attendee information) question "Other notes", answered when
  buying a pass. Staff don't write notes.
- **Online only, no offline check-in** (2026-11-29): there is always internet at the sites.
- **The redesign follows the mockups** in `docs/design-mockups/` for visuals and navigation (Today, Programs,
  Calendar, People, Reports), plus an **Admin page** (admin only, modelled on GreenRaven's Settings page) where
  the admin invites staff (emails sent through **Resend**, the same pattern as GreenRaven), edits the invite
  email and controls which programs each staff member can see.
- Check-in **and** check-out are recorded. "Close session" checks out everyone left, flagged as automatic.
- Duplicate people can be merged (admin). Staff-only login: one master admin, staff by invite (Google sign-in).
  Invited staff can be limited to specific programs (program leads).
- Children's data kept minimal (name, birth date, dietary, caregiver contact); security rules locked down; a
  retention period still to be decided.
- **Free programs (food bank, hampers, coupons) are headcount-only: a +1/-1 counter, no names stored.**
- BC has no daylight saving; Zeffy is set to GMT-7. All dates here are BC time (`src/lib/time.ts`).
- Product name: "DICES check-in"; repo `dices_checkin`.

## State of the code (all in this repo)
Built, tested and deployed. Tests: `npm test` (24 unit), `npm run test:rules` (17 on the Firestore emulator:
security rules and the Zeffy webhook; needs Java, which is installed), `npm run typecheck`, `npm run build` (needs
the `NEXT_PUBLIC_FIREBASE_*` vars, which `.env.local` now has). **Production data is real from now on:** test
against the emulator, not the live project, and never write test records into the live Firestore.
- Fixed 2026-11-26 in Claude Code: birth dates parsed from free text or separate day/month/year answers (ambiguous
  ones flagged, not guessed); check-in writes no longer awaited (offline UI froze); headcount uses `increment()`;
  a visit can be checked out only once; headcount docs reject extra fields; composite indexes declared; webhook
  claims each payment in a transaction (simultaneous retries made duplicate passes) and keeps an earlier refund flag.
- **App layout (2026-11-29):** `src/app/(app)/` is the live staff app (unchanged screens; its own root layout and
  `globals.css`). `src/app/(demo)/demo/` is the redesign demo with its own root layout, Figtree font and
  `src/ui/ui.css`. The two never share styles. `src/app/api/` is the Zeffy webhook.
- `src/ui/`: the new design. Screens in `src/ui/screens/` read everything through one interface, `useData()`
  (`src/ui/data.tsx`). `src/ui/demo/DemoProvider.tsx` + `seed.ts` provide it from memory (made-up families; history
  generated by the real `decideCheckIn`; `npx tsx --tsconfig tsconfig.json scripts/demo-stats.ts` prints the
  numbers). Making a screen live = a Firestore provider with the same interface (BUILD-PLAN).
- `src/lib/schedule.ts`: sessions from a program's schedule, BC time, status, plain-text schedule editing (tested).
- `src/lib/types.ts`: Program, Household, Person, Pass, Visit, Headcount, StaffMember.
- `src/lib/passes.ts`: pure check-in logic (`decideCheckIn`, `statusOf`, `punchCostFor`). Punches left are
  computed from visits. Pass priority: season, punch, drop-in, pay-what-you-can.
- `src/lib/zeffy.ts`: maps a Zeffy payment to tickets, following Zeffy's documented schema (see below).
- `src/lib/zeffyApi.ts`: read-only `GET /v1/payments/:id` (used for `payment.updated`).
- `src/lib/webhookSignature.ts`: verifies `Zeffy-Signature`.
- `src/lib/programConfig.ts`: pass-type text parsing and the Growing Up Denman preset.
- `src/app/api/zeffy/webhook/route.ts`: one webhook for all programs; checks the URL token and Zeffy's signature;
  program found by Zeffy campaign id; idempotent per payment id (transactional claim); stores the raw payload in
  `payments/` and flags problems for review; refunds and disputes looked up through the API and flagged; other
  events kept in `webhookEvents/`.
- `src/app/page.tsx` (check-in/out, program picker remembered per device, headcount counter; replaced by the Today screen and
  `/session/[programId]` in BUILD-PLAN step 1),
  `src/app/admin/page.tsx` (staff and scopes, programs editor, merge people, payments needing review),
  `src/app/reports/page.tsx` (usage per program, CSV export). `src/gate.tsx` is the auth gate.
- `firestore.rules`: staff = verified Google email with a doc in `staff/{email}`; admin sees all; program leads
  limited by `programIds`; headcount docs accept only their own fields; a visit is checked out once; payments and
  webhookEvents readable by admin only.
- `scripts/seed-admin.ts`: creates the master admin and an example Growing Up Denman program.
- Online only: Firestore's in-memory cache (`src/lib/firebase.ts`); a "No internet connection" screen when the
  device is offline, and a warning if a save isn't confirmed within 10 seconds.

## What is unverified or known-weak (check these first)
1. **Zeffy payload shape: documented, not yet seen live.** Zeffy's API reference is https://api.zeffy.com/api/docs
   (the OpenAPI spec is embedded in that page; extract it from the HTML). `src/lib/zeffy.ts` and the tests now
   follow it: event `{ id, type, version, dispatchedAt, data }`; Payment `created` is unix seconds; each ticket is
   its own item (`type: ticket`, `rate_title`, `questions`); answers `{ question, type, answer }`.
   `payment.updated` / `payment.deleted` carry only `{ id }`: the webhook fetches `GET /v1/payments/:id` with
   `ZEFFY_API_KEY` and flags refunds and disputes for review. Still do a test purchase of each rate and check the
   saved `payments/<id>` doc, especially how the birth date questions and the dietary multi-select come through.
1b. **Webhook signatures are verified** (strict): `Zeffy-Signature: t=<unix>,v1=<hex HMAC-SHA256 of "{t}.{rawBody}">`
   keyed with the whole `whsec_` string, 5-minute tolerance (`src/lib/webhookSignature.ts`). Bad signature = 400.
   The URL token is kept as a second check. Webhook is set up in Zeffy for payment.completed, payment.updated,
   payment.deleted. Zeffy has no "send test" button. Retries run up to 3 days.
2. **Do manual cash/e-transfer entries fire the webhook or appear in the API?** Unknown; docs say the API can filter
   payments by type online/manual/imported, and each stored payment records its `source`. If not, add a scheduled poll of the Zeffy API (Bearer key, read-only for
   payments; it can also write manual payments once Stripe verification is done).
3. How a ticket bought for one Friday occurrence relates to a season pass: Zeffy multi-date events make the buyer
   pick one date per transaction, so a Year Supporter / punch ticket is tied to one occurrence. The app ignores the
   chosen date and treats the pass as valid for the whole season.
4. Firestore rules are tested on the emulator (`test/rules.test.ts`), including program-lead scoping. The two
   composite indexes are declared; the emulator doesn't enforce indexes, so watch for index errors on first real use.
5. Revenue and break-even reporting is not built (only usage). Voiding a visit has a rule but no UI.
6. Open decisions: the raw Zeffy payload in `payments/` keeps every answer (include it in the retention decision); a refund is flagged for
   review but its passes are not voided automatically (decide whether they should be).

## Zeffy facts (read via the official Zeffy connector, read-only; nothing was changed)
- Campaign "Growing Up Denman" (event). Organization is in Canada (CAD). Rates: Drop-in $5; "Punch card: 10 sessions"
  $40; Year Supporter $175 (**the Claude Doc below says $160: unresolved, ask Nicolas**); Pay what you can $0.
  Additional donations enabled.
- Per-ticket questions: Full Name, Email, Phone (optional), Child's Name, Child's Birth date (separate text fields),
  Dietary restrictions (multi-select), Other dietary restrictions, caregiver/guardian checkbox, DICES cost
  acknowledgment checkbox, suggestions (optional), and "Other notes" (added by Nicolas 2026-11-29, in the
  attendee information, so it's asked per ticket).
- Campaign id: `67328e79-bef7-4ffe-9bba-630ae75f35cc` (paste into Admin > Programs). Checked 2026-11-26: 25 active
  Friday occurrences, Nov 27 2026 to Jun 25 2027, 9:00 to 12:00. No session (archived) on Dec 25, Jan 1, Feb 26,
  Mar 19, Mar 26 (spring break) and May 21 (Feb 26 found 2026-11-29; earlier notes missed it). Many archived duplicates from edits; ignore them. $0 raised so far.
- Zeffy connector URL (custom connector in claude.ai): https://api.zeffy.com/mcp (read-only). Zeffy has a free
  public API plus outbound webhooks (Settings > Integrations). No Zeffy sandbox: test purchases need the bank
  account attached first (Nicolas is waiting on that).
- QuickBooks syncs only electronic payouts; cash and e-transfer must be recorded there separately.

## Deployment (live since 2026-11-26)
Tools on Nicolas's Windows PC: Firebase CLI and Vercel CLI, both logged in as Nicolas. There is no Firebase
connector in Claude Code; Vercel and Zeffy (read-only) connectors are available. Secrets live only in `.env.local`
(git-ignored) and in Vercel's environment settings: never print them or commit them.

**Firebase** (project `dices-checkin`, linked in `.firebaserc`):
- Firestore `(default)` in northamerica-northeast1 (Montreal); rules and indexes deployed
  (`firebase deploy --only firestore`). Google sign-in enabled. Authorized domains: dices-checkin.vercel.app
  (add checkin.dices.ca when the CNAME is in).
- **Blaze (pay-as-you-go) plan turned on 2026-11-29**, for Storage. Program images go in a US Storage bucket
  (us-west1), which the no-cost allowance covers; set a $1 budget alert. Firestore stays in Montréal.
- Master admin: Nicolas's Google account. Growing Up Denman program created by `npm run seed-admin`, with its
  Zeffy campaign id set.
- Lesson learned: never run `firebase deploy` before the database exists; it silently creates `(default)` in the
  US (nam5). An empty database `default-canada` was created by mistake while fixing this: **delete it** in the
  console (leftover).

**Vercel** (project `dices-checkin`, account ndecosson-7337, Hobby plan):
- Connected to GitHub: every push to `main` deploys to production. The repo is public, because Hobby blocked
  deploys from the private repo (the commit author email isn't linked to the Vercel account). To make it private
  again, commit with Nicolas's GitHub noreply email.
- Environment (production and preview): `NEXT_PUBLIC_FIREBASE_API_KEY` / `_AUTH_DOMAIN` / `_PROJECT_ID` / `_APP_ID`
  (public config), `FIREBASE_SERVICE_ACCOUNT_B64`, `ZEFFY_WEBHOOK_TOKEN`, `ZEFFY_WEBHOOK_SECRET`, `ZEFFY_API_KEY`
  (secrets). Add new ones with `vercel env add NAME --environment production --type secret` (and preview).
- Preview deployments use the **same live Firebase project** as production, and Google sign-in only works on
  domains listed in Firebase (no wildcards), so random per-branch preview URLs can't sign in. See BUILD-PLAN
  section 0 for the `staging` branch approach.
- Custom domain checkin.dices.ca is added to the project but **not live**: it needs a CNAME `checkin` ->
  `bb718682fe4611b9.vercel-dns-017.com` at Canadian Web Hosting (dices.ca's DNS host; Nicolas is finding the
  login). Don't move the nameservers to Vercel: that would break the WordPress site and email.

**Zeffy**: webhook set to `https://dices-checkin.vercel.app/api/zeffy/webhook?token=<ZEFFY_WEBHOOK_TOKEN>`, events
payment.completed / updated / deleted. Switch the URL to checkin.dices.ca once that works (the vercel.app URL
keeps working regardless). API key verified (read-only use).

**Leftovers for Nicolas**: delete `default-canada`; delete the service account key file
(`dices-checkin-firebase-adminsdk-*.json`, git-ignored) from the project folder; add the CNAME and, for invite emails, Resend's DNS records (BUILD-PLAN
section 4); both need the Canadian Web Hosting login, which Nicolas is getting.

**Gotchas on this machine**: the PC clock was an hour off (Pacific zone, set by hand), which made Google reject
the service account and the Firebase CLI login; fixed by setting Windows to UTC-7 (Yukon) with automatic time.
If Google auth suddenly says "expired" or "invalid credentials", check the clock first, then `firebase login --reauth`.

## Suggested next work, in order
1. **Test purchases** (waiting on Nicolas attaching the bank account in Zeffy): one of each Growing Up Denman rate,
   starting with Pay what you can ($0). For each, check the `payments/<id>` doc, the person and pass created, and
   the check-in screen. Adjust `zeffy.ts` if the live data differs from the docs (birth date questions, dietary).
2. Find out whether manual cash/e-transfer payments fire `payment.completed`; if not, add a scheduled poll of
   `GET /v1/payments?type=manual` (limit=100; rate limit is 100 requests/minute per organization).
3. **Redesign: follow `docs/BUILD-PLAN.md`.** The look of every screen is built and clickable at `/demo` (in-memory
   data); what's left per step is the live data, rules and the server routes. (login screen and program images, then Today + session pages,
   session restyle and info panel, phone layouts, calendar, program page, public calendar for dices.ca). Mockups are
   in `docs/design-mockups/` (open the `.dc.html` files in a browser). Ask the plan's open questions before the
   step that needs them.
4. CNAME for checkin.dices.ca, then the authorized domain in Firebase and the Zeffy webhook URL (the public
   calendar step needs it).
5. Try it on the Chromebook and a phone: large tap targets, behaviour when the wifi drops.
6. Revenue and break-even per program (inputs: cost per session, revenue from passes) and a visit-void screen;
   decide what happens to passes on a refund.
7. Retention/cleanup of children's records after each season; make it an installable PWA.

## Related material
- Claude Doc "Growing Up Denman: Break-Even and Program Metrics": https://claude.ai/artifact/KwXTcDxdmvaNLSwxGiQAns
  (pricing, break-even method: at about $4.50 per visit, $100/$150/$200 per Friday needs 22/33/44 kids; tier copy;
  thank-you email copy; a "Check-in app: design draft" section that predates the multi-program refactor).
- `docs/BUILD-PLAN.md`: the redesign, step by step (written with Claude Desktop, 2026-11-29, reviewed in Claude Code).
- `docs/design-mockups/`: nine screen mockups (plain HTML/CSS with sample data), a copy of the Claude Design canvas
  "DICES check-in: design mockups" at https://claude.ai/artifact/DbsxVdtsaEpUDLQY3txNBr (the canvas is the live one).
- Board questions (claude.ai doc, private to Nicolas): https://claude.ai/artifact/1kA2TdYrJuAv49J8zRC5AA They reference a `support.js` that isn't included; they still render.
- `docs/CHANGELOG.md`: what changed and when, in plain language. Keep it updated with every change (see CLAUDE.md).
- Zeffy API reference: https://api.zeffy.com/api/docs (rate limits, webhook events and signatures, Payment schema).

## Conventions
- Emulator runs on port 8287 (8181 is taken by another app on this machine). On Windows, `firebase emulators:exec`
  can leave the emulator's java.exe running, so the next run reports "port taken": stop that java process. Don't pipe
  test output into `head`, which orphans it.
- BC time only through `src/lib/time.ts`. Keep personal data out of headcount programs. Never log or commit
  secrets. Dates are YYYY-MM-DD strings in BC time; timestamps are ISO UTC.
