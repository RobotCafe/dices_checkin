# BUILD-PLAN: Redesign and new screens for dices_checkin

**Design source of truth:** `docs/design-mockups/`. Each `.dc.html` file is one screen, written in plain HTML and CSS with sample data, so Claude Code can read the exact spacing, colours, sizes and copy. Open them in a browser to see them. Where this plan and a mockup disagree on how something looks, the mockup wins; where they disagree on behaviour, this plan wins. Mockups to match: Main (Today), Session, SessionPhone, ChildInfo, ChildInfoPhone, Program, PublicCalendar, Calendar, PublicCalendarPhone, plus Login (step 0, below) once approved.

Read `docs/HANDOFF.md` and `CLAUDE.md` first. Reviewed in Claude Code on 2026-11-29; the fixes from that review are
folded in below (marked "Review:"). This plan is the next body of work. It turns the nine design mockups into the real app, one step at a time. Each step ships on its own.

## 0. Ground rules (apply to every step)

- Work on a branch per step (`design/step-N-name`). Open a PR. Merge to `main` only after Nicolas has looked at the preview. Every push to `main` deploys to production, which staff use.
- Review: previews and sign-in. Google sign-in only works on domains listed in Firebase > Authentication > Settings > Authorized domains, and that list has no wildcards, so Vercel's per-branch preview URLs can't sign in. Use one long-lived `staging` branch: merge each step branch into `staging`, which Vercel serves at its fixed branch URL (`dices-checkin-git-staging-<team>.vercel.app`); add that one domain to Firebase once. Nicolas reviews there, then `staging` (or the step PR) merges to `main`.
- Review: previews use the same live Firebase project as production (same environment variables). Looking around a preview is fine; don't create test check-ins or records there. If that becomes a problem, set up a separate staging Firebase project and give the preview environment its settings.
- Never test against live Firestore. Use the emulator (`npm run test:rules`). For manual checks, turn the emulator UI on in `firebase.json` (it is off now: `"ui": { "enabled": false }`).
- Every step adds a `docs/CHANGELOG.md` "Unreleased" entry. Run `npm test`, `npm run test:rules`, typecheck and `next build` before each commit.
- Do not change existing pass rules (season > punch > drop-in > pwyc; one punch per day except under the program's free age; coming back the same day is free, as a visit with `returnOf`; check-out only once per visit).
- Headcount programs never store names.
- All times are BC time, UTC-7, no daylight saving, via `src/lib/time.ts`. Dates are `YYYY-MM-DD` strings. Do not use `new Date()` arithmetic on local time.
- Accessibility: min 44 px tap targets, visible focus ring, never use colour alone (status always has text), contrast at least 4.5:1.
- Staff use a Chromebook (primary, wide screen) and their own phone (narrow). Design every screen for both.
- Public surfaces (step 6) must never expose personal data. Everything else stays behind sign-in.

## 1. Design tokens (from the mockups)

Font: Figtree (400/500/600/700/800), fallback `system-ui`. Review: load it with `next/font/google` in `layout.tsx`, not a Google Fonts `<link>`; Next.js then serves the font from the app itself, so there is no layout jump and it keeps working offline.

Review: the mockups and this table disagree on muted text (mockups use #5A6862). Both pass contrast on the ground colour; use the mockup value unless Nicolas says otherwise.

| Token | Value |
|---|---|
| ink | #1E2A26 |
| ground (page) | #F6F4EE |
| surface | #FFFFFF |
| primary | #1F6B57 (dark #14493B, tint #E1EFE9, edge #B7D8CB) |
| line | #DAD6CB (soft #E7E3D8) |
| muted text | #4A5651 |
| control border | #B9B4A6 |
| ok | bg #DDF1E5, ink #0F4A2A |
| warn | bg #FCEBC8, ink #5C3800 |
| bad | bg #F9DDDA, ink #7A1F1F, solid #A32D2D |
| focus | 3 px #2D6BA8 outline |

Program colours: each program gets a `color` (hex). If it is unset, pick a stable default from a hash of the program id over this palette: #1F6B57, #B34E14, #2D6BA8, #6B4FA3, #8A6A00, #A33A5C, #1B7F8A, #5F6B1F. Suggested real ones: Growing Up Denman #1F6B57, After School Arts #B34E14, Teen Night #6B4FA3, Adult programs #2D6BA8, Food bank #8A6A00.

Shapes: cards radius 14-18 px, 1 px line border, no shadows. Buttons radius 10-12 px, min height 44 px (52 px for the main "Open session" and "Check in" actions). Page max width about 1216 px on the Chromebook.

## 2. Data model changes

All additive, so existing documents keep working. Update `src/lib/types.ts`, `firestore.rules`, the rules tests and `test/`.

**Program** gains:
- `color?: string`
- `schedule?: { weekly: {weekday 0-6 (0=Sunday), start "HH:MM", end "HH:MM"}[], skip: string[] (dates), extra: {date, start, end, note?}[], location?: string }`
- `description?: string` and `publicListed?: boolean` (used in step 6)
- `zeffyUrl?: string` (the public Zeffy campaign link, used in step 6; can be derived later from the campaign id)

Schedule semantics (pure functions in `src/lib/schedule.ts`, unit-tested):
- A weekly rule produces a session on its weekday only if the date is inside `seasonStart..seasonEnd` (inclusive; either end may be blank = open) and not in `skip`.
- `extra` entries always produce a session on their date, even outside the season or on a skipped date.
- Archived or unscheduled programs produce no sessions.
- Status vs "now" in BC time: later (starts in N minutes), open, ended.
- Admin editing uses plain text: weekly rules one per line (`Fri 09:00-12:00`), skip dates as a list, one-offs one per line (`2026-12-12 10:00-14:00 Holiday workshop`). Validate with clear error messages (bad weekday, end before start, bad date).
- Test with real GUD data: Fridays 9:00-12:00, season 2026-11-27 to 2027-06-25 gives 25 sessions, skipping 2026-12-25, 2027-01-01, 2027-03-19, 2027-03-26, 2027-05-21.

**Notes** (staff-added, append-only; shows who wrote it and when). Review: store them as a sub-collection `people/{personId}/notes/{noteId}` with `{ at, by, text }`, not as an array on the person. Rules: create only (no update, no delete), `by` must equal the signed-in email and `at` must be `request.time`, staff only for programs in their scope (read the parent person's `programIds` with `get()`). An array can't be cleanly limited to "append one item" in rules, and two offline staff writing the same array would overwrite each other. Person `dietary` is already there. Decide where the "guardian confirmed" flag lives (see open question Q2).

**Household** already has `contactName`, `email`, `phone`. Make sure the Zeffy webhook fills phone and email when the buyer gave them, and that the UI handles them being blank.

**Rules:** staff may add notes only for people in programs in their scope. Nobody can rewrite or delete a note. Admin can edit person and household details. Add rules tests for each.

## 2b. Step 0: Login screen and program images (do this first)

**Login screen** (shown by `Gate` when signed out, and at `/`)
- Centered card on the ground colour: DICES logo (Nicolas supplies the file; store in `public/` as SVG or PNG, with the "D" tile as fallback), "DICES check-in", one line "Staff only", and a large "Sign in with Google" button (52 px, Google-style mark, no other sign-in methods).
- A short helper line: "Use the Google account your admin invited."
- "Not on the staff list" state: same card, shows the email that signed in, says to ask the admin, with Sign out. Loading state: logo and a quiet "Loading…", no layout jump.
- Phone: card fills the width with 16 px margins. Must be usable one-handed.
- Replace the plain `Gate` markup; keep Gate's logic unchanged.

**Program image**
- Each program has one image, used on its session page header (wide banner, about 1200x300, cropped from the centre, with a colour-stripe fallback when none is set), on its Today card (small thumbnail or top banner), and later on the public calendar detail card (step 6).
- Goal: it matches the image used in that program's Zeffy campaign.
- Data: `Program.imageUrl?: string` and optional `imageAlt?: string`.
- How it gets there, to decide with Nicolas (Q7): (a) admin uploads the file in the program form to Firebase Storage (`program-images/{programId}`), stored URL saved on the program; admin-only write, public read since these are public marketing images; limit 2 MB and jpg/png/webp; or (b) admin pastes an image URL, for example the one Zeffy already serves for the campaign. Recommended: (a) with a paste-URL fallback. Check first whether the Zeffy API/connector returns the campaign image URL; if it does, offer a "Use Zeffy image" button that reads it so the two always match.
- Firebase Storage must be enabled in the Montréal region, with storage rules (admin write only) and tests.
- Review: Firebase Storage now requires the pay-as-you-go (Blaze) plan, and its free allowance only covers US regions, so a Montréal bucket costs a little (cents a month at this size, but it means adding a card to Firebase). Recommended order instead: ship paste-URL (and "Use Zeffy image" if the API exposes it) first; add uploads only if Nicolas wants them and accepts Blaze.
- Always require alt text or default it to the program name. Use `next/image` or plain `img` with fixed aspect ratio so the page doesn't jump while loading.

## 3. Step 1: App shell, program schedules, Today screen, per-program session route

Goal: replace the single check-in page with a signed-in header and a Today home screen; move the existing check-in logic under a per-program URL.

**3.1 App shell** (component rendered inside `<Gate>`)
- Header: logo tile + "DICES check-in"; nav (Today; Reports and Admin for admins only; Programs and Calendar are added in the steps that build them). Review: the Today mockup's nav shows Today, Programs, Calendar, People, Reports and no Admin; this plan has no People screen. Ask Nicolas (Q8) before building the nav; on the right the signed-in person's name, a green dot with "Signed in · role" (Admin / Program lead / Staff, where Program lead = a staff member with `programIds` set), an initials avatar and a Sign out button.
- Nav highlights the current page. Today stays highlighted on session pages.
- Phone: header collapses to logo, avatar and a menu. A bottom bar is added in step 3.
- Name comes from the Google profile, falling back to the email.
- Update `/admin` and `/reports` to use the same shell instead of their own title bars.

**3.2 Today (`/`)**
- Title is the long date in BC time ("Sunday, November 29"). Subtitle: "N programs running today. Tap one to open its session." (wording from the mockup).
- One card per program session today, sorted by start time. Card: colour stripe, program name, time range, location, status pill (Open now / Starts in 45 min / Finished), and for tracked programs a big "here now" number, a smaller "with a valid pass" number, and a progress bar. For headcount programs show just the headcount for today and "headcount only, no names". The button reads "Open session" (filled when the session is open now, outlined otherwise).
- "Here now" = visits today, not voided, no check-out. Attendance counts skip visits with `returnOf` (same person coming back). "With a valid pass" = people for whom `decideCheckIn` says ok or already-here today.
- Below: "Other programs" (not scheduled today) as simple rows with an "Open session" link, so one-off or catch-up days still work. Show "no schedule set yet" for programs without one.
- Two panels at the bottom: "Coming up this week" (next 7 days of sessions, max 6) and, for admins only, "Needs attention" (count of payments needing review, linking to /admin).
- Each program card runs its own listeners, so keep Firestore reads in check (see section 9).
- The clock re-evaluates every minute.
- Staff only see programs in their scope (existing `usePrograms` already does this).

**3.3 Session route (`/session/[programId]`)**
- Move the current Headcount and Tracked components over unchanged in behaviour. Remove the program `<select>` and the `localStorage("programId")`, because the URL now carries the program.
- Header: "‹ Today", program colour dot + name, today's long date, today's session time(s) or "No session scheduled today. You can still check people in."
- If the program isn't in the person's scope, show a polite message and a link back.

**3.4 Admin schedule editor**
- In the program form add: colour picker (from the palette), location, weekly rules text, skip dates text, one-offs text. Show validation errors inline. Saving writes `schedule` and `color`.
- Pre-fill the form when editing; keep the existing fields as they are.

**Acceptance:** Today shows the right cards with seeded schedule data; opening a card goes to the session page; check-in and check-out behave exactly as before; admins see Reports/Admin and leads don't; schedule parse/format has unit tests including the GUD 25-session case and BC time boundaries (e.g. 08:00 BC is 15:00 UTC).

## 4. Step 2: Session screen restyle and the info panel

Matches mockups "Session" and "ChildInfo".

**Session screen**
- Large search box on top (auto-focus on Chromebook), searches children and caregiver names.
- Result cards, colour-coded and always with text: green "valid pass" (shows pass and punches left), amber "no valid pass" with an Override button (keep the existing override reason prompt, but make it a proper dialog with a reason field), grey/blue "here since 9:12" with a Check out button.
- Every child card and every "Here now" row has an "i" button that opens the info panel.
- "Here now" list with check-in times and Check out.
- "Close session" and a "Take payment in Zeffy" link (opens the program's Zeffy page in a new tab).
- Keep writes non-blocking (offline-safe), as today.

**Info panel** (right drawer 460 px on Chromebook, bottom sheet on phone)
- Contents: pass status (kind, valid dates, punches left); child full name, birth date and age, dietary as chips; caregiver name, phone (tap to call on phone), email; other children in the same household; notes list plus an "Add note" box; Check in / Save note buttons; "Edit details (admin)" link.
- Phone bottom sheet omits the household list and the note box (notes can still be read; adding is done on the Chromebook), per the mockup.
- Dietary info must be prominent: it is a safety item.
- Focus is trapped in the panel, Escape closes it, and the panel works with the keyboard.

**Acceptance:** panel opens from cards and from Here now; notes append and show author and time; rules tests prove staff outside the program's scope cannot read or write notes; offline, the panel still opens from cache.

## 5. Step 3: Phone layouts

- Responsive breakpoints at about 720 px. Phone session screen: stacked cards, big tap targets, search sticky at top.
- Bottom nav on phones: Check in / Here now / Calendar. "Check in" and "Here now" are views of the current session; "Calendar" opens the internal calendar. Review: the calendar is built in step 5, so leave the Calendar tab out (or link it to Today) until then.
- Test on a real phone and a Chromebook-sized window. Both must work without horizontal scrolling.

## 6. Step 4: Program page (admin and leads)

Review: this step reuses the month-grid component from step 5, so build that component (not the whole `/calendar` page) at the start of this step. Programs are simple and independent (each has its own passes, schedule and Zeffy campaign); keep this page lean.

New route `/programs/[id]`, reached from a side panel of programs on wide screens (list of programs with colour dots; on phone a dropdown). Tabs:
- **Overview:** numbers (sessions held, total check-ins, active passes, revenue if available), description, Zeffy link.
- **People:** everyone with a pass in the program, with a search box and a link to the info panel.
- **Passes:** pass list with status filters (active / used up / expired / voided).
- **Sessions:** month calendar for this program (see step 5 component); click a day to see who attended with a CSV export of that day or the whole season.
- **Settings:** the schedule and details editor from step 1.
- Leads only see programs in their scope; the side panel lists only those.

## 7. Step 5: Internal calendar

New route `/calendar` (all programs, monthly grid, program-coloured pills, attendance counts on past days, today highlighted, prev/next month). Reuse the same month-grid component for the program page. Clicking a day opens the day list (sessions that day with times and links to open the session). Uses `schedule.ts` only; attendance counts come from visits.

## 8. Step 6: Public calendar (the dices.ca integration)

Goal: a calendar on the dices.ca WordPress site listing every public program, each clickable to a detail card with price tiers and a "Register on Zeffy" button.

- Public route `/public/calendar` (no sign-in) plus a JSON endpoint `/api/public/programs` that returns **only** safe fields: name, color, description, location, schedule (weekly/skip/extra), season dates, tier names and prices, Zeffy URL. Only programs with `publicListed: true`. Never return people, households, visits, counts or notes. Add a test that fails if any non-allow-listed field appears in the response.
- The page is built for embedding: transparent/white background, no app header, month grid on wide screens and a date-grouped list on phones, uses `postMessage` or a fixed `iframe` height script so WordPress can size it.
- WordPress: embed with an iframe on a dices.ca page (`<iframe src="https://checkin.dices.ca/public/calendar">`). Set `X-Frame-Options`/CSP `frame-ancestors` to allow only dices.ca and www.dices.ca for this one route; keep the rest of the app unframeable.
- Prices come from the program's pass types plus a `price` field per pass type (add `priceCents?` to PassType; the mockup uses $5 drop-in, $40 punch card, $175 year supporter, pay what you can).
- Cache the JSON (a few minutes) so a busy public page doesn't hammer Firestore. Use the Admin SDK server-side, not client Firestore.
- Needs the DNS CNAME `checkin` to Vercel, adding the domain in Vercel and as a Firebase authorized domain.

## 9. Cross-cutting concerns

- **Firestore reads:** Today opens listeners per program. Prefer queries limited to today's visits and to active passes instead of every document; check read counts in the emulator. Consider one shared listener for today's visits across programs.
- **Offline:** keep the persistent cache working. Every new screen should render from cache.
- **Roles:** admin sees everything; staff with `programIds` see only those programs everywhere (Today, calendar, program page, info panel, search).
- **Privacy:** children's names, birth dates, dietary info, contact details and notes are personal information of minors (BC PIPA applies). Only signed-in staff in scope can see them. No personal data in URLs, logs or analytics.
- **Time:** all session logic in BC time; add tests around midnight and the 07:00 UTC boundary.
- **Docs:** update HANDOFF.md (screens, data model, routes) and CHANGELOG.md at each step.

## 10. Open questions for Nicolas (ask before the step that needs them)

1. **Q1, settled 2026-11-29:** coming back the same day does not use another punch (programs run once a day). Built: a return visit has `returnOf`, costs nothing and isn't a new attendance.
2. **Q2 (step 2), partly settled 2026-11-29:** caregiver phone/email, notes and all child data are visible to staff (in scope) and admins only, which the current rules already enforce. Still open: is "guardian confirmed" a per-child flag set at registration, or dropped?
3. **Q3 (step 2):** Should notes be visible on the phone sheet (read-only) or hidden entirely?
4. **Q4 (step 6):** Which programs are public, and are prices set in the app or read from Zeffy?
5. Year Supporter price: $175 on Zeffy vs $160 in the planning doc. Confirm $175. (Settled: Year Supporter is a season pass for one program, really a way to give more without a separate donation; see HANDOFF decisions.)
6. Retention: how long to keep visits, notes and raw Zeffy payloads.

7. **Q7 (step 0):** Program images: upload to Firebase Storage (needs the Blaze plan, see step 0), paste a URL, or pull from Zeffy if the API exposes it? Where is the logo file?
8. **Q8 (step 1):** Top nav: the mockup shows Today, Programs, Calendar, People, Reports (no Admin); the plan has Admin and no People screen. Which set, and is a People screen wanted?

## 11. Still open from HANDOFF (not part of this redesign)

Zeffy test purchases and checking the real webhook payload; whether manual cash/e-transfer entries fire the webhook; CNAME and Firebase authorized domain; offline tablet testing; revenue and break-even reports; visit-void screen; PWA install; delete the empty `default-canada` Firestore database and the old service-account key file.

## 12. Reference material

- Design mockups: Claude Design canvas "DICES check-in: design mockups" (nine boards: Today, Session, Session phone, Child info drawer, Child info phone sheet, Program page, Public calendar, Internal calendar, Public calendar phone). All names and numbers in them are sample data except the Growing Up Denman prices and session dates.
- Suggested order: step 1 to 6 as above. Steps 1 and 2 give staff the most value; 6 can wait until the CNAME is done.
