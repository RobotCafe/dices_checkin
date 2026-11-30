// When programs run. Pure functions on YYYY-MM-DD strings and "HH:MM" times, all in BC time (UTC-7, no DST).
import { OFFSET_HOURS } from "./time";
import type { ExtraSession, Program, Schedule, WeeklyRule } from "./types";

export interface Session {
  programId: string;
  date: string;
  start: string;
  end: string;
  note?: string;
}

const DAY_MS = 86_400_000;
const toUtc = (date: string) => Date.parse(`${date}T00:00:00Z`);
const fromUtc = (ms: number) => new Date(ms).toISOString().slice(0, 10);

export const WEEKDAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
export const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** 0 = Sunday. */
export const weekdayOf = (date: string) => new Date(toUtc(date)).getUTCDay();
export const addDays = (date: string, n: number) => fromUtc(toUtc(date) + n * DAY_MS);
export const daysBetween = (from: string, to: string) => Math.round((toUtc(to) - toUtc(from)) / DAY_MS);
export const toMinutes = (hhmm: string) => {
  const [h, m] = hhmm.split(":").map(Number);
  return h * 60 + m;
};

/** BC date and minutes since BC midnight for an instant. */
export function bcClock(now: Date): { date: string; minutes: number } {
  const shifted = new Date(now.getTime() + OFFSET_HOURS * 3600_000);
  return { date: shifted.toISOString().slice(0, 10), minutes: shifted.getUTCHours() * 60 + shifted.getUTCMinutes() };
}

/** The instant of a BC date and time. */
export const bcInstant = (date: string, hhmm: string) =>
  new Date(toUtc(date) + toMinutes(hhmm) * 60_000 - OFFSET_HOURS * 3600_000);

function inSeason(p: Pick<Program, "seasonStart" | "seasonEnd">, date: string) {
  return (!p.seasonStart || date >= p.seasonStart) && (!p.seasonEnd || date <= p.seasonEnd);
}

/** Sessions of one program on one date, by start time. */
export function sessionsOn(p: Program, date: string): Session[] {
  if (p.archived || !p.schedule) return [];
  const s = p.schedule;
  const out: Session[] = [];
  if (inSeason(p, date) && !s.skip.includes(date)) {
    const wd = weekdayOf(date);
    for (const r of s.weekly) if (r.weekday === wd) out.push({ programId: p.id, date, start: r.start, end: r.end });
  }
  for (const e of s.extra) if (e.date === date) out.push({ programId: p.id, date, start: e.start, end: e.end, note: e.note });
  return out.sort((a, b) => a.start.localeCompare(b.start));
}

/** All sessions of these programs from `from` to `to` inclusive, by date then start. */
export function sessionsBetween(programs: Program[], from: string, to: string): Session[] {
  const out: Session[] = [];
  for (let d = from; d <= to; d = addDays(d, 1)) for (const p of programs) out.push(...sessionsOn(p, d));
  return out.sort((a, b) => a.date.localeCompare(b.date) || a.start.localeCompare(b.start));
}

export type SessionStatus = { kind: "later"; minutes: number } | { kind: "open" } | { kind: "ended" } | { kind: "future" } | { kind: "past" };

/** Where a session stands at `now` (BC time). Sessions on other days are "future" or "past". */
export function statusOf(s: Session, now: Date): SessionStatus {
  const { date, minutes } = bcClock(now);
  if (s.date > date) return { kind: "future" };
  if (s.date < date) return { kind: "past" };
  if (minutes < toMinutes(s.start)) return { kind: "later", minutes: toMinutes(s.start) - minutes };
  if (minutes < toMinutes(s.end)) return { kind: "open" };
  return { kind: "ended" };
}

// ---------- display ----------

/** "9:00" / "3:15 pm" style, as in the mockups: am/pm only when asked. */
export function formatTime(hhmm: string, withAmPm = false) {
  const [h, m] = hhmm.split(":").map(Number);
  const h12 = h % 12 === 0 ? 12 : h % 12;
  return `${h12}:${String(m).padStart(2, "0")}${withAmPm ? (h < 12 ? " am" : " pm") : ""}`;
}
export function formatRange(s: { start: string; end: string }, withAmPm = false) {
  if (!withAmPm) return `${formatTime(s.start)} – ${formatTime(s.end)}`;
  const sameHalf = toMinutes(s.start) < 720 === toMinutes(s.end) < 720;
  return `${formatTime(s.start, !sameHalf)} – ${formatTime(s.end, true)}`;
}

/** "Friday, January 15" */
export function longDate(date: string) {
  const d = new Date(toUtc(date));
  return `${["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"][d.getUTCDay()]}, ${MONTHS[d.getUTCMonth()]} ${d.getUTCDate()}`;
}
/** "Fri Jan 15" */
export function shortDate(date: string) {
  const d = new Date(toUtc(date));
  return `${WEEKDAYS[d.getUTCDay()]} ${MONTHS[d.getUTCMonth()].slice(0, 3)} ${d.getUTCDate()}`;
}
/** "Jan 15" */
export function monthDay(date: string) {
  const d = new Date(toUtc(date));
  return `${MONTHS[d.getUTCMonth()].slice(0, 3)} ${d.getUTCDate()}`;
}

// ---------- editing as plain text ----------

const DAY_NAMES: Record<string, number> = { sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6 };
const TIME = /^([01]?\d|2[0-3]):([0-5]\d)$/;
const DATE = /^\d{4}-\d{2}-\d{2}$/;
const validDate = (d: string) => DATE.test(d) && fromUtc(toUtc(d)) === d;
const pad = (t: string) => (t.length === 4 ? `0${t}` : t);

function parseRange(range: string, where: string, errors: string[]): { start: string; end: string } | null {
  const m = range.match(/^(\S+)\s*-\s*(\S+)$/);
  if (!m || !TIME.test(m[1]) || !TIME.test(m[2])) {
    errors.push(`${where}: times must look like 09:00-12:00`);
    return null;
  }
  const start = pad(m[1]);
  const end = pad(m[2]);
  if (toMinutes(end) <= toMinutes(start)) {
    errors.push(`${where}: the end time is before the start`);
    return null;
  }
  return { start, end };
}

/** One rule per line: "Fri 09:00-12:00". */
export function parseWeekly(text: string): { rules: WeeklyRule[]; errors: string[] } {
  const rules: WeeklyRule[] = [];
  const errors: string[] = [];
  text.split("\n").map((l) => l.trim()).filter(Boolean).forEach((line, i) => {
    const m = line.match(/^(\w+)\s+(.+)$/);
    const wd = m ? DAY_NAMES[m[1].slice(0, 3).toLowerCase()] : undefined;
    if (!m || wd === undefined) return errors.push(`Line ${i + 1}: start with a weekday, like "Fri 09:00-12:00"`);
    const r = parseRange(m[2].trim(), `Line ${i + 1}`, errors);
    if (r) rules.push({ weekday: wd, ...r });
  });
  return { rules, errors };
}
export const formatWeekly = (rules: WeeklyRule[]) =>
  rules.map((r) => `${WEEKDAYS[r.weekday]} ${r.start}-${r.end}`).join("\n");

/** Dates separated by commas, spaces or new lines. */
export function parseDates(text: string): { dates: string[]; errors: string[] } {
  const dates: string[] = [];
  const errors: string[] = [];
  for (const d of text.split(/[\s,]+/).filter(Boolean)) {
    if (validDate(d)) dates.push(d);
    else errors.push(`"${d}" isn't a date like 2026-12-25`);
  }
  return { dates: [...new Set(dates)].sort(), errors };
}

/** One per line: "2026-12-12 10:00-14:00 Holiday workshop". */
export function parseExtras(text: string): { extras: ExtraSession[]; errors: string[] } {
  const extras: ExtraSession[] = [];
  const errors: string[] = [];
  text.split("\n").map((l) => l.trim()).filter(Boolean).forEach((line, i) => {
    const m = line.match(/^(\S+)\s+(\S+\s*-\s*\S+)\s*(.*)$/);
    if (!m || !validDate(m[1])) return errors.push(`Line ${i + 1}: start with a date, like "2026-12-12 10:00-14:00"`);
    const r = parseRange(m[2].replace(/\s+/g, ""), `Line ${i + 1}`, errors);
    if (r) extras.push({ date: m[1], ...r, ...(m[3] ? { note: m[3] } : {}) });
  });
  return { extras, errors };
}
export const formatExtras = (extras: ExtraSession[]) =>
  extras.map((e) => `${e.date} ${e.start}-${e.end}${e.note ? ` ${e.note}` : ""}`).join("\n");

/** "Fridays 9:00 – 12:00" */
export function describeWeekly(s: Schedule | undefined): string {
  if (!s || !s.weekly.length) return "No schedule set yet";
  return s.weekly.map((r) => `${["Sundays", "Mondays", "Tuesdays", "Wednesdays", "Thursdays", "Fridays", "Saturdays"][r.weekday]} ${formatRange(r)}`).join(" · ");
}
