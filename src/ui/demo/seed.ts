// Made-up programs, families and history for the demo. No real people. Deterministic, so every visit looks the same.
import { decideCheckIn } from "@/lib/passes";
import { addDays, bcInstant, sessionsBetween, toMinutes } from "@/lib/schedule";
import type { Household, Pass, PassKind, Person, Program, Visit } from "@/lib/types";
import type { Store } from "../store";

/** The demo's "now": Friday, February 19, 2027, 10:15 am BC time. */
export const DEMO_NOW = bcInstant("2027-02-19", "10:15");

const GUD_BANNER =
  "https://res.cloudinary.com/hxn9dbuhd/image/upload/c_fill,w_1400,h_350/v1795737492/organizations/4/4/8/3/4483a1ea-c4db-46c8-9619-693d32265f0c/0ed8c380-7d92-41cd-9275-4b4ab93c501f.png";

const PASS_TYPES_GUD = [
  { label: "Drop-in", kind: "dropin" as const, priceCents: 500 },
  { label: "Punch card", kind: "punch" as const, punches: 10, priceCents: 4000 },
  { label: "Year Supporter", kind: "season" as const, priceCents: 17500 },
  { label: "Pay what you can", kind: "pwyc" as const, priceCents: 0 },
];
const Q = { name: "Child's Name", birth: "Child's Birth date", dietary: "Dietary" };

export const DEMO_PROGRAMS: Program[] = [
  {
    id: "gud", shortName: "Growing Up", name: "Growing Up Denman", mode: "tracked", color: "#1F6B57",
    zeffyCampaignId: "67328e79-bef7-4ffe-9bba-630ae75f35cc", zeffyUrl: "https://www.zeffy.com/ticketing/growing-up-denman",
    seasonStart: "2026-11-27", seasonEnd: "2027-06-25", freeUnderAge: 3, passTypes: PASS_TYPES_GUD, questions: Q,
    location: "Community School", leadName: "Sam Taylor", imageUrl: GUD_BANNER, imageAlt: "Growing Up Denman",
    description: "A caregiver-participation morning for children 3 and up (younger siblings welcome): story time in the library, crafts and snacks in the community room, then play time in the gym.",
    publicListed: true, moreUrl: "https://dices.ca",
    schedule: {
      weekly: [{ weekday: 5, start: "09:00", end: "12:00" }],
      skip: ["2026-12-25", "2027-01-01", "2027-02-26", "2027-03-19", "2027-03-26", "2027-05-21"],
      extra: [],
    },
  },
  {
    id: "arts", shortName: "Arts and Rec", name: "After School Arts and Rec", mode: "tracked", color: "#B34E14", zeffyCampaignId: null,
    zeffyUrl: "https://www.zeffy.com", seasonStart: "2026-09-11", seasonEnd: "2027-06-18", freeUnderAge: null,
    passTypes: PASS_TYPES_GUD.slice(0, 3), questions: Q, location: "Community School", leadName: "Sam Taylor",
    description: "Art, games and outdoor play after school for ages 6 to 11.", publicListed: true,
    schedule: { weekly: [{ weekday: 5, start: "15:15", end: "17:00" }], skip: ["2026-12-25", "2027-01-01", "2027-03-19", "2027-03-26"], extra: [] },
  },
  {
    id: "teen", shortName: "Teen Night", name: "Teen Night", mode: "tracked", color: "#6B4FA3", zeffyCampaignId: null, zeffyUrl: "https://www.zeffy.com",
    seasonStart: "2026-09-16", seasonEnd: "2027-06-16", freeUnderAge: null,
    passTypes: [{ label: "Drop-in", kind: "dropin", priceCents: 300 }, { label: "Pay what you can", kind: "pwyc", priceCents: 0 }],
    questions: { ...Q, name: "Name" }, location: "Community Hall", leadName: "Riley Chen",
    description: "Games, music and food for ages 13 to 18.", publicListed: true,
    schedule: { weekly: [{ weekday: 3, start: "18:00", end: "21:00" }], skip: ["2026-12-23", "2026-12-30"], extra: [] },
  },
  {
    id: "volley", shortName: "Volleyball", name: "Adult Recreation: volleyball", mode: "tracked", color: "#2D6BA8", zeffyCampaignId: null,
    zeffyUrl: "https://www.zeffy.com", seasonStart: "2026-09-12", seasonEnd: "2027-05-29", freeUnderAge: null,
    passTypes: [{ label: "Drop-in", kind: "dropin", priceCents: 500 }, { label: "Punch card", kind: "punch", punches: 10, priceCents: 4000 }],
    questions: { ...Q, name: "" }, location: "Community School gym", publicListed: true,
    description: "Friendly drop-in volleyball for adults. All levels.",
    schedule: { weekly: [{ weekday: 6, start: "19:00", end: "21:00" }], skip: [], extra: [] },
  },
  {
    id: "pottery", shortName: "Pottery", name: "Adult Education: pottery", mode: "tracked", color: "#1B7F8A", zeffyCampaignId: null,
    zeffyUrl: "https://www.zeffy.com", seasonStart: "2027-01-11", seasonEnd: "2027-04-26", freeUnderAge: null,
    passTypes: [{ label: "Term pass", kind: "season", priceCents: 12000 }], questions: { ...Q, name: "" },
    location: "Arts room", publicListed: true, description: "Hand-building and wheel basics. Clay included.",
    schedule: { weekly: [{ weekday: 1, start: "18:30", end: "20:30" }], skip: [], extra: [] },
  },
  {
    id: "food", shortName: "Food bank", name: "Food bank", mode: "headcount", color: "#8A6A00", zeffyCampaignId: null,
    seasonStart: "2026-01-01", seasonEnd: "", freeUnderAge: null, passTypes: [], questions: Q,
    location: "Community Hall", leadName: "Riley Chen", publicListed: false,
    schedule: { weekly: [{ weekday: 5, start: "11:00", end: "13:00" }], skip: ["2026-12-25", "2027-01-01"], extra: [] },
  },
  {
    id: "hampers", shortName: "Hampers", name: "Holiday hampers", mode: "headcount", color: "#A33A5C", zeffyCampaignId: null,
    seasonStart: "", seasonEnd: "", freeUnderAge: null, passTypes: [], questions: Q, location: "Community Hall",
    publicListed: false, schedule: { weekly: [], skip: [], extra: [{ date: "2026-12-19", start: "10:00", end: "14:00", note: "Hamper pick-up" }] },
  },
];

// ---------- a small seeded random generator ----------
function rng(seed: number) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const KIDS = ["Ada", "Bo", "Cleo", "Dev", "Eli", "Freya", "Gus", "Hana", "Isla", "Jonah", "Kai", "Lena", "Milo", "Nora", "Otis", "Pia", "Quinn", "Rosa", "Sami", "Tova", "Uma", "Vince", "Wren", "Xavi", "Yara", "Zane", "Arlo", "Bea", "Cyrus", "Daisy", "Ezra", "Fern", "Gemma", "Hugo", "Ivy", "Jude", "Kit", "Luca", "Maeve", "Nico", "Olive", "Pax", "Rumi", "Sage", "Theo", "Willa"];
const ADULTS = ["Priya", "Jo", "Mina", "Chidi", "Sofia", "Tom", "Aiko", "Ben", "Carmen", "Dana", "Erik", "Fatima", "Glen", "Helen", "Ian", "Jess", "Karim", "Laura", "Mark", "Nadia", "Owen", "Petra", "Raj", "Sara", "Tariq", "Vera", "Will", "Yusuf", "Zoe", "Alma", "Bruno", "Cora"];
const SURNAMES = ["Lindqvist", "Kowalski", "Reyes", "Okafor", "Moreau", "Patel", "Nakamura", "Brennan", "Haddad", "Larsen", "MacLeod", "Novak", "Osei", "Fraser", "Silva", "Tremblay", "Wong", "Abrams", "Becker", "Costa", "Dube", "Engel", "Fournier", "Gill", "Holm", "Ito", "Jansen", "Keller", "Lund", "Mendes"];
const DIETS = ["Vegetarian", "Vegan", "Gluten-free", "No nuts", "No sesame", "Dairy-free"];
const NOTES = [
  "Likes the sandbox; reminder about a sunhat.",
  "Shy at first, warms up after story time.",
  "Allergic to bees: EpiPen in the blue backpack.",
  "Grandma usually brings him on Fridays.",
  "Please call if she gets upset; she settles quickly with a story.",
  "Loves the gym part best.",
];

export function buildDemo(): Store {
  const r = rng(20270219);
  const pick = <T,>(xs: T[]) => xs[Math.floor(r() * xs.length)];
  const chance = (p: number) => r() < p;
  const today = "2027-02-19";
  const nowMin = toMinutes("10:15");

  const households: Household[] = [];
  const people: Person[] = [];
  const passes: Pass[] = [];
  const visits: Visit[] = [];
  let n = 0;
  const id = (p: string) => `${p}${++n}`;
  const usedKid = new Set<string>();
  const kidName = () => {
    let k = pick(KIDS);
    for (let i = 0; usedKid.has(k) && i < 20; i++) k = pick(KIDS);
    usedKid.add(k);
    return k;
  };

  const household = (programIds: string[]) => {
    const surname = pick(SURNAMES);
    const first = pick(ADULTS);
    const h: Household = {
      id: id("h"), contactName: `${first} ${surname}`, email: `${first.toLowerCase()}.${surname.toLowerCase()}@example.com`,
      phone: chance(0.85) ? `250 555 0${100 + Math.floor(r() * 899)}` : null, programIds, mergedInto: null,
    };
    households.push(h);
    return { h, surname };
  };
  const person = (name: string, birthDate: string, h: Household, programIds: string[]) => {
    const p: Person = {
      id: id("p"), name, birthDate, householdId: h.id, programIds, mergedInto: null,
      dietary: chance(0.3) ? [pick(DIETS), ...(chance(0.3) ? [pick(DIETS)] : [])].filter((v, i, a) => a.indexOf(v) === i) : [],
    };
    people.push(p);
    return p;
  };
  const birth = (minAge: number, maxAge: number) => {
    const y = 2027 - minAge - Math.floor(r() * (maxAge - minAge + 1));
    return `${y}-${String(1 + Math.floor(r() * 12)).padStart(2, "0")}-${String(1 + Math.floor(r() * 28)).padStart(2, "0")}`;
  };

  type Plan = { person: Person; programId: string; kind: PassKind; attend: number };
  const plans: Plan[] = [];
  const makePass = (pl: Plan, day: string, program: Program): Pass => {
    const t = program.passTypes.find((x) => x.kind === pl.kind)!;
    const pass: Pass = {
      id: id("pass"), programId: pl.programId, kind: pl.kind, personId: pl.person.id, householdId: pl.person.householdId,
      zeffyPaymentId: `zp${n}`, purchasedAt: bcInstant(addDays(day, -Math.floor(r() * 4)), "08:00").toISOString(),
      validFrom: program.seasonStart || day, validThrough: program.seasonEnd || addDays(day, 365),
      punchesTotal: pl.kind === "punch" ? t.punches ?? 10 : null, status: "active",
      ...(program.id === "gud" ? { guardianConfirmed: true } : {}),
      ...(chance(0.25) ? { notes: [{ question: "Other notes", answer: pick(NOTES) }] } : {}),
    };
    if (pl.kind === "dropin" || pl.kind === "pwyc") pass.validFrom = pass.validThrough = day;
    passes.push(pass);
    return pass;
  };

  // Growing Up Denman: 18 families, 1-3 children each, some under 3.
  for (let f = 0; f < 18; f++) {
    const { h, surname } = household(["gud"]);
    const kids = 1 + (chance(0.4) ? 1 : 0) + (chance(0.12) ? 1 : 0);
    const kind = pick<PassKind>(["punch", "punch", "punch", "season", "dropin", "pwyc"]);
    for (let k = 0; k < kids; k++) {
      const p = person(`${kidName()} ${surname}`, birth(k === 1 && chance(0.6) ? 1 : 3, k === 1 ? 2 : 5), h, ["gud"]);
      plans.push({ person: p, programId: "gud", kind, attend: 0.6 + r() * 0.35 });
    }
  }
  // After School Arts: 12 children.
  for (let f = 0; f < 10; f++) {
    const { h, surname } = household(["arts"]);
    for (let k = 0; k < (chance(0.2) ? 2 : 1); k++) {
      const p = person(`${kidName()} ${surname}`, birth(6, 11), h, ["arts"]);
      plans.push({ person: p, programId: "arts", kind: pick<PassKind>(["punch", "punch", "season", "dropin"]), attend: 0.55 + r() * 0.4 });
    }
  }
  // Teen Night: 11 teens.
  for (let f = 0; f < 11; f++) {
    const { h, surname } = household(["teen"]);
    const p = person(`${kidName()} ${surname}`, birth(13, 17), h, ["teen"]);
    plans.push({ person: p, programId: "teen", kind: chance(0.75) ? "dropin" : "pwyc", attend: 0.4 + r() * 0.5 });
  }
  // Adults: volleyball and pottery (the adult is the attendee).
  for (let f = 0; f < 12; f++) {
    const { h } = household([]);
    const prog = f < 8 ? "volley" : "pottery";
    h.programIds = [prog];
    const p = person(h.contactName, "", h, [prog]);
    plans.push({ person: p, programId: prog, kind: prog === "pottery" ? "season" : pick<PassKind>(["punch", "dropin"]), attend: 0.5 + r() * 0.4 });
  }

  // Season passes up front; others are bought as needed.
  const byId = Object.fromEntries(DEMO_PROGRAMS.map((p) => [p.id, p]));
  for (const pl of plans) if (pl.kind === "season") makePass(pl, byId[pl.programId].seasonStart, byId[pl.programId]);
  for (const pl of plans) if (pl.kind === "punch") makePass(pl, byId[pl.programId].seasonStart, byId[pl.programId]);

  const tracked = DEMO_PROGRAMS.filter((p) => p.mode === "tracked");
  const sessions = sessionsBetween(tracked, "2026-09-01", today);
  const overrideReasons = ["Forgot to buy, will pay next week", "Card used up, paying cash today", "New family, registering tonight"];

  for (const s of sessions) {
    const program = byId[s.programId];
    const isToday = s.date === today;
    if (isToday && nowMin < toMinutes(s.start)) continue;
    const span = toMinutes(s.end) - toMinutes(s.start);
    for (const pl of plans.filter((x) => x.programId === s.programId)) {
      if (!chance(pl.attend)) continue;
      const arrive = toMinutes(s.start) + Math.floor(r() * Math.min(70, span / 2));
      if (isToday && (arrive > nowMin - 2 || chance(0.35))) continue; // about a third haven't arrived yet
      let d = decideCheckIn(pl.person, program, passes, visits, s.date);
      if (d.kind === "no-pass" && (pl.kind === "dropin" || pl.kind === "pwyc")) {
        makePass(pl, s.date, program);
        d = decideCheckIn(pl.person, program, passes, visits, s.date);
      } else if (d.kind === "no-pass" && pl.kind === "punch" && chance(0.75)) {
        makePass(pl, s.date, program);
        d = decideCheckIn(pl.person, program, passes, visits, s.date);
      }
      const hhmm = `${String(Math.floor(arrive / 60)).padStart(2, "0")}:${String(arrive % 60).padStart(2, "0")}`;
      const base = {
        id: id("v"), programId: s.programId, personId: pl.person.id, sessionDate: s.date,
        checkInAt: bcInstant(s.date, hhmm).toISOString(), checkInBy: program.leadName === "Riley Chen" ? "riley.example@gmail.com" : "sam.example@gmail.com",
      };
      let v: Visit;
      if (d.kind === "ok") v = { ...base, passId: d.pass.id, punchCost: d.punchCost };
      else if (d.kind === "no-pass" && chance(0.5)) v = { ...base, passId: null, punchCost: 0, override: { reason: pick(overrideReasons) } };
      else continue;
      if (!isToday) {
        const out = toMinutes(s.end) - Math.floor(r() * 25);
        const auto = chance(0.08);
        v.checkOutAt = bcInstant(s.date, auto ? s.end : `${String(Math.floor(out / 60)).padStart(2, "0")}:${String(out % 60).padStart(2, "0")}`).toISOString();
        v.checkOutBy = base.checkInBy;
        if (auto) v.checkOutAuto = true;
      }
      visits.push(v);
    }
  }
  // Two recent overrides for the admin to follow up (people whose pass had run out), the rest already followed up.
  for (const [date, who] of [["2027-02-12", 0], ["2027-02-05", 1]] as const) {
    const gudProgram = byId.gud;
    const missing = plans.filter((pl) => pl.programId === "gud" && !visits.some((v) => v.personId === pl.person.id && v.sessionDate === date)
      && decideCheckIn(pl.person, gudProgram, passes.filter((p) => p.purchasedAt < bcInstant(date, "09:00").toISOString()), visits, date).kind === "no-pass");
    const pl = missing[who] ?? missing[0];
    if (pl) visits.push({ id: id("v"), programId: "gud", personId: pl.person.id, passId: null, punchCost: 0, sessionDate: date,
      checkInAt: bcInstant(date, "09:20").toISOString(), checkInBy: "sam.example@gmail.com", checkOutAt: bcInstant(date, "11:50").toISOString(),
      checkOutBy: "sam.example@gmail.com", override: { reason: overrideReasons[who] } });
  }
  for (const v of visits) if (v.override && v.sessionDate < "2027-02-01") v.override = { ...v.override, resolvedBy: "alex.example@gmail.com", resolvedAt: v.checkInAt };

  const headcounts = sessionsBetween(DEMO_PROGRAMS.filter((p) => p.mode === "headcount"), "2026-09-01", addDays(today, -1)).map((s) => ({
    id: `${s.programId}_${s.date}`, programId: s.programId, sessionDate: s.date,
    count: s.programId === "hampers" ? 64 : 22 + Math.floor(r() * 18),
    updatedAt: bcInstant(s.date, s.end).toISOString(), updatedBy: "riley.example@gmail.com",
  }));

  return {
    programs: DEMO_PROGRAMS,
    households,
    people,
    passes,
    visits,
    headcounts,
    staff: [
      { email: "alex.example@gmail.com", name: "Alex Morgan", role: "admin", programIds: null },
      { email: "sam.example@gmail.com", name: "Sam Taylor", role: "staff", programIds: ["gud", "arts"], invitedBy: "alex.example@gmail.com", invitedAt: "2026-11-20T18:00:00Z", lastInviteAt: "2026-11-20T18:00:00Z" },
      { email: "riley.example@gmail.com", name: "Riley Chen", role: "staff", programIds: ["teen", "food", "hampers"], invitedBy: "alex.example@gmail.com", invitedAt: "2026-11-21T18:00:00Z", lastInviteAt: "2026-11-21T18:00:00Z" },
      { email: "jamie.example@gmail.com", name: "Jamie Fraser", role: "staff", programIds: ["volley", "pottery"], invitedBy: "alex.example@gmail.com", invitedAt: "2027-02-17T18:00:00Z", lastInviteAt: "2027-02-17T18:00:00Z" },
    ],
    reviews: [
      { id: "r1", date: "2027-02-16", title: "Payment · Punch card · Growing Up Denman", reason: "Birth date couldn't be read (“03/04/22”)" },
      { id: "r2", date: "2027-02-12", title: "Payment · Drop-in · Teen Night", reason: "Refunded in Zeffy" },
    ],
    inviteTemplate: {
      subject: "You're invited to DICES check-in",
      body: "Hi {name},\n\n{inviter} has added you to DICES check-in for {programs}.\n\nOpen {link} and choose “Sign in with Google” using {email}.\n\nThanks for helping run DICES programs!",
    },
  };
}
