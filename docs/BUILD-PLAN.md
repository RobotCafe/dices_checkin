# BUILD-PLAN: Redesign and new screens for dices_checkin

Read `docs/HANDOFF.md` and `CLAUDE.md` first. This plan is the next body of work: it turns the design mockups into
the real app, one step at a time, and each step ships on its own. Written with Claude Desktop, reviewed and revised in
Claude Code on 2026-11-29 with Nicolas's answers folded in.

**The mockups are the design.** `docs/design-mockups/` holds one `.dc.html` file per screen (plain HTML and CSS with
sample data; open them in a browser). Match their layout, spacing, colours, sizes, wording and navigation. This plan
adds what a picture can't say: data, rules, behaviour and edge cases. Where a mockup shows behaviour this plan says
is out (staff-written notes, see section 3), the plan wins; otherwise build what the mockup shows. All names and
numbers in the mockups are samples, except Growing Up Denman's prices and session dates.

The new design is a whole app, not a new home page: Today, Session, Programs, Calendar, People and Reports, with
the admin tools folded into those screens (section 4), plus a public calendar for dices.ca.

| Mockup | Screen | Step |
|---|---|---|
| Main | Today | 1 |
| Session, SessionPhone | Check-in and check-out for one program | 1 (route), 2 (design), 3 (phone) |
| ChildInfo, ChildInfoPhone | Info panel for one child | 2 |
| Calendar | Internal calendar, all programs | 4 |
| Program | Programs page with calendar and tabs | 5 |
| (none: follow the mockups' style) | Login, People, Review | 0, 6 |
| PublicCalendar, PublicCalendarPhone | Public calendar embedded on dices.ca | 7 |

## 0. Ground rules (every step)

- **Branches and previews.** One branch per step (`design/step-N-name`), PR into `staging`. Vercel serves the
  `staging` branch at a fixed address (`dices-checkin-git-staging-<team>.vercel.app`); add that one domain to
  Firebase > Authentication > Settings > Authorized domains once (the list has no wildcards, so per-branch preview
  URLs can't sign in). Nicolas reviews on staging, then staging merges to `main`. Every push to `main` deploys to
  production, which staff use.
- **Previews use the live Firebase project** (same environment variables). Looking around is fine; don't create
  test check-ins or records there.
- **Never test against live Firestore.** Use the emulators (`npm run test:rules`). Turn the emulator UI on in
  `firebase.json` for manual checks (it is off now).
- Every step: a `docs/CHANGELOG.md` "Unreleased" entry in the same commit, and `npm test`, `npm run test:rules`,
  `npm run typecheck`, `npm run build` pass. Update `docs/HANDOFF.md` (screens, data model, routes) as you go.
- **Pass rules don't change:** season > punch > drop-in > pay-what-you-can; one punch per person per day (none under
  the program's free age); coming back the same day is free (a visit with `returnOf`); check-out once per visit.
- Headcount programs never store names.
- BC time only (UTC-7, no daylight saving) through `src/lib/time.ts`. Dates are `YYYY-MM-DD` strings; no
  `new Date()` arithmetic on local time.
- Accessibility: 44 px minimum tap targets, visible focus ring, status never shown by colour alone, contrast 4.5:1.
- Devices: a Chromebook (main, wide) and staff's own phones (narrow). Every screen works on both without
  horizontal scrolling.
- **Privacy:** only signed-in staff and admins see anything about a child or caregiver; program leads only for their
  programs. Nothing personal on public pages, in URLs, logs or analytics (BC PIPA; these are minors).

## 1. Design tokens (taken from the mockups)

Font: Figtree 400/500/600/700/800 via `next/font/google` in `layout.tsx` (served from the app, so no layout jump and
it works offline), fallback `system-ui`. Put the tokens in CSS variables in `globals.css`.

| Token | Value |
|---|---|
| ink | #1E2A26 |
| ground (page) | #F6F4EE |
| surface | #FFFFFF |
| primary | #1F6B57 (dark #14493B, tint #E1EFE9, edge #B7D8CB) |
| line | #DAD6CB (soft #E7E3D8) |
| muted text | #5A6862 |
| control border | #B9B4A6 |
| ok | bg #DDF1E5, ink #0F4A2A |
| warn | bg #FCEBC8, ink #5C3800 |
| bad | bg #F9DDDA, ink #7A1F1F, solid #A32D2D |
| focus | 3 px #2D6BA8 outline |

Program colours: each program has a `color`. Unset = a stable pick from a hash of the program id over #1F6B57,
#B34E14, #2D6BA8, #6B4FA3, #8A6A00, #A33A5C, #1B7F8A, #5F6B1F. Pills use a light tint with dark text, as in the
Calendar mockup (e.g. Growing Up Denman #E1EFE9 / #14493B). Suggested: Growing Up Denman #1F6B57, After School Arts
#B34E14, Teen Night #6B4FA3, adult programs #2D6BA8, food bank #8A6A00.

Shapes: cards radius 14-18 px, 1 px line border, no shadows; buttons radius 10-12 px, 44 px high (52 px for "Open
session" and "Check in"); page max width about 1216 px.

## 2. Data model changes

All additive; existing documents keep working. Update `src/lib/types.ts`, `firestore.rules`, rules tests, `test/`.

**Program** gains:
- `color?`, `imageUrl?`, `imageAlt?`, `location?`, `description?`, `leadName?` (shown on the Today card: "Lead: Sam
  Taylor"), `zeffyUrl?` (public campaign link, for "Take payment in Zeffy" and "Register on Zeffy"), `moreUrl?`
  ("Read more about this program" on dices.ca), `publicListed?: boolean`.
- `schedule?: { weekly: { weekday: 0-6 (0 = Sunday), start: "HH:MM", end: "HH:MM" }[], skip: string[], extra:
  { date, start, end, note? }[] }`.
- `questions` gains `notes` (comma-separated pieces of Zeffy question text whose answers become registration notes,
  e.g. "Other dietary, suggestion") and `guardian` (piece of the caregiver checkbox question, e.g. "caregiver").
- `PassTypeConfig` gains `priceCents?` (public calendar).

**Pass** gains, filled by the Zeffy webhook only (from that purchase's answers):
- `notes?: { question: string, answer: string }[]`
- `guardianConfirmed?: boolean`

**Visit** gains `createdAt` (server timestamp, for Undo) and, for overrides, `override.resolvedBy?` /
`override.resolvedAt?` (admin marks the follow-up done).

**Schedule logic** (pure functions in `src/lib/schedule.ts`, unit-tested):
- A weekly rule makes a session on its weekday when the date is within `seasonStart..seasonEnd` (inclusive; a blank
  end = open) and not in `skip`. `extra` always makes a session, even outside the season or on a skipped date.
  Archived or unscheduled programs make none.
- Status against now (BC time): starts in N minutes / open now / finished.
- Editing as plain text: weekly rules one per line (`Fri 09:00-12:00`), skip dates as a list, one-offs one per line
  (`2026-12-12 10:00-14:00 Holiday workshop`), with clear errors (bad weekday, end before start, bad date).
- Test with real data: Fridays 9:00-12:00, 2026-11-27 to 2027-06-25 = 25 sessions, skipping 2026-12-25,
  2027-01-01, 2027-03-19, 2027-03-26, 2027-05-21. Test the BC boundaries (08:00 BC = 15:00 UTC; midnight).

**Shared definitions** (put them in `src/lib/` with tests, use them everywhere):
- *Here now:* today's visits, not voided, not checked out.
- *Attended:* today's visits, not voided, without `returnOf`.
- *Expected:* people in the program with a usable pass today (season, punch card with punches left). Drop-in and
  pay-what-you-can count only on the date bought for, if the Zeffy payload carries the chosen occurrence date
  (check after the test purchases); otherwise leave them out. *Still to arrive* = expected minus attended.
- *Running low:* punch cards with 2 or fewer punches left.

**Rules** (with tests): only the webhook (Admin SDK) writes pass notes and `guardianConfirmed`; admin can edit
person and household details; whoever checked a person in may undo it (set `voided`, `voidedBy`, `voidReason:
"undo"`) within 10 minutes of `createdAt`; only admin resolves overrides.

## 3. Notes come from Zeffy, not from staff

Notes are the answers given in the Zeffy form when buying a drop-in, punch card or Year Supporter pass, nothing
else. Staff don't write notes in the app. So:
- The webhook copies the answers to the questions in `program.questions.notes` onto the pass it creates, and the
  caregiver checkbox (`program.questions.guardian`) into `guardianConfirmed`. Answers to "Other dietary
  restrictions" also become dietary chips.
- The info panel shows the notes from that person's passes in this program, newest purchase first, labelled "From
  registration · Nov 20", duplicates removed; and "Confirmed at registration: caregiver stays and takes part" when
  `guardianConfirmed` is true.
- Drop the mockup's "Add a note", "Save note" and the staff name under a note (ChildInfo and ChildInfoPhone).
- Passes created before this step have no notes. Optionally, an admin script fills them from the raw payloads in
  `payments/`.

## 4. Admin is folded into the app

There is no separate Admin screen. The admin uses the same screens as staff and sees extra controls:
- **Navigation** (as in the mockups): Today, Programs, Calendar, People, Reports. Program leads and staff see
  Today, Programs, Calendar and People, limited to their programs. Reports is admin only.
- Programs > Settings: create and edit programs (everything now in the Admin programs form plus the new fields).
- People > Staff: invite and remove staff, set role and programs, write the invite email.
- People > Families: edit person and household details, merge duplicates.
- Review page: payments needing review and overrides to follow up (reached from Today's "Needs attention").
- `/admin` goes away at the end of step 6 (redirect to `/people`).

## 5. The steps

### Step 0: Login screen and program images

**Login screen** (the `Gate` when signed out). The mockups' style:
- A centered card on the ground colour.
- The DICES logo (Nicolas supplies it; store it in `public/`; the "D" tile as fallback), "DICES check-in" and "Staff only".
- A 52 px "Sign in with Google" button with Google's mark. No other way to sign in.
- "Use the Google account your admin invited."
- **Not on the staff list:** the same card, showing the email that signed in, asking them to contact the admin, with Sign out.
- **Loading:** the logo and a quiet "Loading…", with no layout jump.
- **Phone:** full width with 16 px margins.
- Keep Gate's logic.

**Program images** (Blaze is on as of 2026-11-29):
- **Storage:** Firebase Storage in a **US location, us-west1 (Oregon)**, which the no-cost allowance covers. These are public
  marketing images with no personal data; Firestore stays in Montréal.
  - If the console only offers the Firestore location for the default bucket, add a second bucket in us-west1
    and point the app at it.
  - Set a $1 budget alert in Google Cloud billing.
- **Path:** `program-images/{programId}`. jpg/png/webp, 2 MB max. Public read, admin-only write
  (`storage.rules`). Add the Storage emulator to `firebase.json` and rules tests.
- **Ways to set an image:**
  - an upload in the program settings
  - "Paste a link"
  - "Use Zeffy image", if Zeffy's API returns the campaign image (check first). This keeps the image the same as
    the Zeffy campaign.
- **Where it shows:** the session page banner (about 1200x300, centre-cropped), the Today card, and the public
  calendar detail card. If no image is set, show the colour stripe.
- **Alt text:** defaults to the program name. Use a fixed aspect ratio so nothing jumps while loading.

### Step 1: App shell, schedules, Today, session route
- **Shell** (inside `Gate`, used by every signed-in page):
  - The header and nav as in the Main mockup. On the right: name (Google profile, else email), "Signed in · Admin /
    Program lead / Staff" (lead = staff with `programIds`), the initials avatar and Sign out.
  - The current page is highlighted; Today stays highlighted on session pages.
  - Nav items for screens not built yet stay hidden until their step.
  - Phone: the header shrinks to the logo, avatar and a menu.
  - `/reports` and `/admin` move into the shell.
- **Today (`/`)**, as in Main:
  - The long BC date, and "N programs running today. Tap one to open its session."
  - One card per session today, by start time. Each card has a colour stripe, name, time and location, a status
    pill, and the lead.
  - Tracked programs show "here now", "expected", a progress bar and "N punch cards running low".
  - Headcount programs show today's count with −1 / +1 right on the card.
  - "Open session" is filled when the session is open, outlined otherwise.
  - Below: "Coming up this week" (next 7 days, max 6).
  - Admins only: "Needs attention" (payments needing review, overrides to follow up), linking to the Review
    page; until step 6 it links to `/admin`.
  - Programs with no session today are still reachable (Programs page, or a short "Other programs" list), so
    catch-up days work.
  - The clock re-checks every minute.
- **Session route `/session/[programId]`:**
  - The current check-in and headcount screens move here unchanged in behaviour; the program `<select>` and
    `localStorage` go away.
  - Header as in Session: "‹ Today", the program name with a "switch ▾" menu (programs in scope), the date and
    time, "N here · N expected · N still to arrive". If nothing is scheduled today: "No session scheduled
    today. You can still check people in."
  - Out of scope: a polite message and a link back.
- **Schedule editing:** add colour, location and the three schedule text boxes to the existing program form (it
  moves to Programs > Settings in step 5), with inline errors.
- **Done when:**
  - Today matches the mockup with seeded schedules.
  - Check-in and check-out behave exactly as before.
  - Leads see only their programs and no Reports.
  - The schedule tests pass.

### Step 2: Session design, info panel, registration notes, Undo
- **Session (Chromebook)**, as in the Session mockup:
  - "New family? Take payment in Zeffy ↗" (`zeffyUrl`).
  - A big search box (child or caregiver), autofocused, with a match count.
  - Tabs "Expected today · N" and "Everyone · N".
  - Result cards with text status:
    - valid pass with punches left
    - "No valid pass · reason" with "Override…" (a proper dialog with a reason field, not `prompt`)
    - "here since 9:04" with Check out
  - The "Here now" list with times, "+ N more · show all", and "Close session · check everyone out".
- **Undo:** after a check-in, a "Bo checked in · 6 punches left · Undo" bar. Undo voids that visit (rules above).
- **Info panel** (ChildInfo; a 460 px right drawer):
  - Pass status: kind, punches left, valid to, bought on, visits and last visit.
  - The child: full name, birth date and age, and dietary as prominent chips (dietary is a safety item).
  - The caregiver: name, phone (a tap-to-call link), email, and "Confirmed at registration…".
  - Same household: siblings, with "under 3, no punch used".
  - Registration notes (section 3), plus Check in and "Edit details (admin)".
  - "Only staff of this program can see this."
  - Opens from the "i" on every card and every Here now row. Focus stays in the panel; Escape closes it; it opens
    offline from cache.
- **Webhook:** saves pass notes and `guardianConfirmed` (section 3), with tests on spec-shaped payloads.

### Step 3: Phone layouts
- At about 720 px and below, follow SessionPhone and ChildInfoPhone:
  - stacked cards, with the search box sticky at the top
  - a program dropdown in the header
  - the info panel as a bottom sheet (no household list; notes read-only, as everywhere)
- Bottom bar: Check in / Here now (with the count) / Calendar. The Calendar tab appears once step 4 ships.
- Test on a real phone and a Chromebook-sized window.

### Step 4: Calendar
- **The month-grid component**, used here and in step 5.
- **`/calendar`**, as in the Calendar mockup:
  - Month and Week views, ‹ › and Today.
  - Program filter chips.
  - Program-coloured pills with times.
  - Attendance counts on past days (headcount for headcount programs). Today is highlighted.
  - A side panel for the selected day: its sessions with live counts and "Open session", plus "Next: …".
- Clicking a past session shows who attended.
- Sessions come from `schedule.ts`; counts come from visits and headcounts.

### Step 5: Programs page
- **Layout**, as in the Program mockup:
  - A side list of programs with colour dots. Admin gets "+ Add a program". The note "Program leads only see
    their own programs here."
  - The program header: name, mode, the schedule summary with skipped dates, "Open session" and "Edit schedule".
- **Tabs:**
  - **Overview:** sessions held, check-ins, active passes, description, Zeffy link.
  - **People:** everyone with a pass, searchable, opening the info panel.
  - **Passes:** filters for active, used up, expired, voided.
  - **Sessions:** two months of the month grid; a selected day shows who came, with "Export attendance (CSV)"
    for the day or the season.
  - **Settings** (admin; leads read-only):
    - everything from the old program form
    - colour, image, location, description, lead name
    - schedule, pass types with prices
    - Zeffy campaign id and URL, the "more" link, public listing
    - the question pieces for name, birth, dietary, notes and guardian
- **Phone:** the side list becomes a dropdown.

### Step 6: People and Review (the rest of Admin)
- **People > Families** (all staff, scoped):
  - Search children and caregivers.
  - Rows open the info panel.
  - Admin can also edit details and merge duplicates (moved from `/admin`).
- **People > Staff** (admin only):
  - The staff list with role and programs; Remove.
  - **Invite staff:**
    1. The admin enters a Google email, a role and programs.
    2. Saving creates the `staff/{email}` doc, as now.
    3. An "Invite email" dialog opens with the email already written:
       - the app link
       - "sign in with Google using this address"
       - which programs they'll see
       - who invited them
    4. "Open in email" (a `mailto:` link, which opens the admin's own mail program) and "Copy text". No email
       service is needed. The admin can edit the text before sending.
- **Review** (admin):
  - Payments needing review, with the reason and a link to the raw payment (moved from `/admin`).
  - Overrides to follow up, with "Mark followed up" (sets `override.resolvedBy/At`).
- Remove `/admin` (redirect to `/people`).

### Step 7: Public calendar for dices.ca
- `/public/calendar`, no sign-in, as in PublicCalendar and PublicCalendarPhone:
  - "What's on at DICES".
  - Month/List toggle and program filter chips; a month grid on wide screens, a list by date on phones.
  - A detail card: name, time, place, description, price tiers, "Register on Zeffy ↗" and "Read more about this
    program".
- `/api/public/programs` returns **only**:
  - name, colour, description, location, schedule, season dates, tier names and prices, image, Zeffy URL, more
    link
  - only for `publicListed` programs
  - built server-side with the Admin SDK and cached for a few minutes
  - with a test that fails if any other field appears
- Embedded on a dices.ca page with an iframe. CSP `frame-ancestors` allows only dices.ca and www.dices.ca on this route;
  the rest of the app stays unframeable. The iframe reports its height to the parent page (`postMessage` and a small
  script snippet for WordPress).
- Needs the `checkin` CNAME and the Firebase authorized domain first.

## 6. Cross-cutting
- **Firestore reads:** Today and Calendar must not load every visit and pass. Query today's visits (one listener
  across programs) and active passes; check read counts in the emulator.
- **Offline:** the persistent cache keeps working; every screen renders from cache.
- **Roles:** admin sees everything; staff with `programIds` see only those programs on every screen and in every
  search.

## 7. Open questions for Nicolas (ask before the step that needs them)
1. **Step 0:** the logo file.
2. **Step 2:** which Zeffy questions count as notes for Growing Up Denman? Suggested: "Other dietary restrictions"
   and "suggestions". The cost acknowledgment checkbox isn't a note.
3. **Step 7:** which programs are public; prices typed into the app, or read from Zeffy?
4. **Anytime:** retention: how long to keep visits and raw Zeffy payloads (including their answers).

Settled on 2026-11-29 (see HANDOFF decisions):
- Coming back the same day is free.
- Only staff and admins see child and caregiver data.
- Notes come only from Zeffy.
- Navigation follows the mockups, with admin folded in.
- Year Supporter is a season pass for one program.
- Images go in US Storage (Blaze is on).

## 8. Not part of this redesign (from HANDOFF)
- Zeffy test purchases and checking the real payload.
- Whether manual cash/e-transfer entries fire the webhook.
- CNAME and the Firebase authorized domain.
- Revenue and break-even reports.
- A screen to void visits.
- PWA install.
- Deleting the empty `default-canada` database and the old key file.
