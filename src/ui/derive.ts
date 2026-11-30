// Numbers and labels every screen shows, from plain data. Pure functions.
import { decideCheckIn, statusOf as passStatus } from "@/lib/passes";
import { ageOn } from "@/lib/time";
import type { Pass, Person, Program, Visit } from "@/lib/types";
import { PASS_LABEL, type Store } from "./store";

export const RUNNING_LOW = 2;

const live = (v: Visit) => !v.voided;

/** Visits today, not voided, not checked out. */
export const hereNow = (visits: Visit[], programId: string, date: string) =>
  visits.filter((v) => live(v) && v.programId === programId && v.sessionDate === date && !v.checkOutAt);

/** One per person per day: visits without `returnOf`. */
export const attended = (visits: Visit[], programId: string, date: string) =>
  visits.filter((v) => live(v) && v.programId === programId && v.sessionDate === date && !v.returnOf);

export const peopleIn = (s: Store, programId: string) =>
  s.people.filter((p) => !p.mergedInto && p.programIds.includes(programId));

/** People with a usable season pass or punch card today, plus anyone who has already come today (drop-ins too). */
export function expected(s: Store, program: Program, date: string): Person[] {
  const pv = s.visits.filter((v) => v.programId === program.id);
  const came = new Set(attended(s.visits, program.id, date).map((v) => v.personId));
  return peopleIn(s, program.id).filter((p) =>
    came.has(p.id) ||
    s.passes.some((pass) => pass.personId === p.id && pass.programId === program.id && (pass.kind === "season" || pass.kind === "punch") && passStatus(pass, pv, date).usable),
  );
}

/** Punch cards that are still usable but nearly used up. */
export function runningLow(s: Store, programId: string, date: string) {
  const pv = s.visits.filter((v) => v.programId === programId);
  return s.passes.filter((p) => {
    if (p.programId !== programId || p.kind !== "punch") return false;
    const st = passStatus(p, pv, date);
    return st.usable && (st.punchesLeft ?? 0) <= RUNNING_LOW;
  });
}

export type Badge = { tone: "ok" | "bad" | "here" | "plain"; text: string; detail?: string };

/** What a person's card says in a session: valid pass, no pass, or here since. */
export function badgeFor(s: Store, person: Person, program: Program, date: string, time: (iso: string) => string): Badge {
  const d = decideCheckIn(person, program, s.passes, s.visits, date);
  if (d.kind === "already-here") {
    const pass = s.passes.find((p) => p.id === d.visit.passId);
    return { tone: "here", text: `${pass ? PASS_LABEL[pass.kind] : "Override"} · here since ${time(d.visit.checkInAt)}` };
  }
  if (d.kind === "back-today") return { tone: "ok", text: "Came today · back for free" };
  if (d.kind === "ok") {
    const label = PASS_LABEL[d.pass.kind];
    if (d.pass.kind === "punch") {
      const left = (d.punchesLeftAfter ?? 0) + d.punchCost;
      return { tone: "ok", text: `${label} · ${left} left`, detail: d.punchCost === 0 ? "under 3, no punch used" : undefined };
    }
    return { tone: "ok", text: label };
  }
  const why = d.blocked.find((b) => b.reason)?.reason;
  const reason = why === "No punches left" ? "card used up" : why === "Already used" ? "last drop-in used" : why === "Outside valid dates" ? "pass expired" : "no pass on file";
  return { tone: "bad", text: `No valid pass · ${reason}` };
}

/** Pass summary for the info panel. */
export function passSummary(s: Store, person: Person, program: Program, date: string) {
  const pv = s.visits.filter((v) => v.programId === program.id);
  const mine = s.passes
    .filter((p) => p.personId === person.id && p.programId === program.id)
    .map((p) => ({ pass: p, st: passStatus(p, pv, date) }))
    .sort((a, b) => Number(b.st.usable) - Number(a.st.usable) || b.pass.purchasedAt.localeCompare(a.pass.purchasedAt));
  const visits = pv.filter((v) => v.personId === person.id && live(v) && !v.returnOf).sort((a, b) => b.sessionDate.localeCompare(a.sessionDate));
  return { best: mine[0], visits };
}

/** Registration notes from this person's passes in this program, newest first, without repeats. */
export function notesFor(s: Store, person: Person, programId: string) {
  const seen = new Set<string>();
  return s.passes
    .filter((p) => p.personId === person.id && p.programId === programId && p.notes?.length)
    .sort((a, b) => b.purchasedAt.localeCompare(a.purchasedAt))
    .flatMap((p) => p.notes!.map((n) => ({ text: n.answer, at: p.purchasedAt })))
    .filter((n) => (seen.has(n.text) ? false : (seen.add(n.text), true)));
}

export const ageText = (birthDate: string, date: string) => (birthDate ? ageOn(birthDate, date) : null);

export const initials = (name: string) =>
  name.split(/\s+/).filter(Boolean).slice(0, 2).map((w) => w[0]!.toUpperCase()).join("");

/** "Ada L." */
export const shortName = (name: string) => {
  const [first, ...rest] = name.split(" ");
  return rest.length ? `${first} ${rest[rest.length - 1][0]}.` : first;
};

export const passKindLabel = (p: Pass) => PASS_LABEL[p.kind];
