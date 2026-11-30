import { test } from "node:test";
import assert from "node:assert/strict";
import {
  bcClock, bcInstant, formatRange, parseDates, parseExtras, parseWeekly, sessionsBetween, sessionsOn, statusOf, weekdayOf,
} from "../src/lib/schedule";
import { GROWING_UP_DENMAN } from "../src/lib/programConfig";
import type { Program } from "../src/lib/types";

const gud: Program = {
  ...GROWING_UP_DENMAN,
  schedule: {
    weekly: [{ weekday: 5, start: "09:00", end: "12:00" }],
    skip: ["2026-12-25", "2027-01-01", "2027-02-26", "2027-03-19", "2027-03-26", "2027-05-21"],
    extra: [],
  },
};

test("Growing Up Denman: 25 Fridays, skipping the six days off (as archived in Zeffy)", () => {
  const s = sessionsBetween([gud], "2026-11-01", "2027-07-31");
  assert.equal(s.length, 25);
  assert.equal(s[0].date, "2026-11-27");
  assert.equal(s[24].date, "2027-06-25");
  for (const d of gud.schedule!.skip) assert.ok(!s.some((x) => x.date === d));
  assert.ok(s.every((x) => weekdayOf(x.date) === 5 && x.start === "09:00"));
});

test("extra sessions apply even outside the season or on a skipped date; archived = none", () => {
  const p: Program = { ...gud, schedule: { ...gud.schedule!, extra: [{ date: "2026-12-25", start: "10:00", end: "11:00", note: "Party" }, { date: "2027-08-01", start: "10:00", end: "11:00" }] } };
  assert.equal(sessionsOn(p, "2026-12-25").length, 1);
  assert.equal(sessionsOn(p, "2027-08-01").length, 1);
  assert.equal(sessionsOn({ ...p, archived: true }, "2026-12-04").length, 0);
  assert.equal(sessionsOn({ ...p, schedule: undefined }, "2026-12-04").length, 0);
});

test("blank season end means open-ended", () => {
  assert.equal(sessionsOn({ ...gud, seasonEnd: "" }, "2028-01-07").length, 1);
});

test("BC time: 08:00 BC is 15:00 UTC, and the BC date changes at 07:00 UTC", () => {
  assert.equal(bcInstant("2026-12-04", "08:00").toISOString(), "2026-12-04T15:00:00.000Z");
  assert.deepEqual(bcClock(new Date("2026-12-05T06:59:00Z")), { date: "2026-12-04", minutes: 23 * 60 + 59 });
  assert.deepEqual(bcClock(new Date("2026-12-05T07:00:00Z")), { date: "2026-12-05", minutes: 0 });
});

test("session status against now", () => {
  const s = sessionsOn(gud, "2026-12-04")[0];
  assert.deepEqual(statusOf(s, bcInstant("2026-12-04", "08:15")), { kind: "later", minutes: 45 });
  assert.equal(statusOf(s, bcInstant("2026-12-04", "09:00")).kind, "open");
  assert.equal(statusOf(s, bcInstant("2026-12-04", "12:00")).kind, "ended");
  assert.equal(statusOf(s, bcInstant("2026-12-03", "10:00")).kind, "future");
  assert.equal(statusOf(s, bcInstant("2026-12-05", "10:00")).kind, "past");
});

test("parsing schedules typed by the admin, with clear errors", () => {
  assert.deepEqual(parseWeekly("Fri 09:00-12:00\nthursday 3:15-17:00"), {
    rules: [{ weekday: 5, start: "09:00", end: "12:00" }, { weekday: 4, start: "03:15", end: "17:00" }], errors: [],
  });
  assert.match(parseWeekly("Friday 12:00-09:00").errors[0], /end time is before/);
  assert.match(parseWeekly("Funday 09:00-10:00").errors[0], /weekday/);
  assert.deepEqual(parseDates("2026-12-25, 2027-01-01 2026-12-25").dates, ["2026-12-25", "2027-01-01"]);
  assert.equal(parseDates("2026-02-30").errors.length, 1);
  assert.deepEqual(parseExtras("2026-12-12 10:00-14:00 Holiday workshop").extras, [{ date: "2026-12-12", start: "10:00", end: "14:00", note: "Holiday workshop" }]);
  assert.equal(parseExtras("12/12 10:00-14:00").errors.length, 1);
});

test("time ranges read like the mockups", () => {
  assert.equal(formatRange({ start: "09:00", end: "12:00" }), "9:00 – 12:00");
  assert.equal(formatRange({ start: "19:00", end: "21:00" }, true), "7:00 – 9:00 pm");
  assert.equal(formatRange({ start: "09:00", end: "12:00" }, true), "9:00 am – 12:00 pm");
});
