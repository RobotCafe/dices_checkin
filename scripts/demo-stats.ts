// Prints the demo's headline numbers (sanity check for the seed data). Run: npx tsx --tsconfig tsconfig.json scripts/demo-stats.ts
import { buildDemo } from "../src/ui/demo/seed";
import { attended, expected, hereNow, runningLow, badgeFor } from "../src/ui/derive";
const s = buildDemo();
const today = "2027-02-19";
console.log("people", s.people.length, "passes", s.passes.length, "visits", s.visits.length, "households", s.households.length);
for (const p of s.programs.filter((x) => x.mode === "tracked")) {
  const tones: Record<string, number> = {};
  for (const per of s.people.filter((x) => x.programIds.includes(p.id))) {
    const b = badgeFor(s, per, p, today, () => "t");
    tones[b.tone] = (tones[b.tone] ?? 0) + 1;
  }
  console.log(p.id.padEnd(8), "here", hereNow(s.visits, p.id, today).length, "attended", attended(s.visits, p.id, today).length,
    "expected", expected(s, p, today).length, "low", runningLow(s, p.id, today).length, "people", s.people.filter((x) => x.programIds.includes(p.id)).length, JSON.stringify(tones));
}
console.log("open overrides", s.visits.filter((v) => v.override && !v.override.resolvedBy).length);
const gud = s.visits.filter((v) => v.programId === "gud");
console.log("gud sessions", [...new Set(gud.map((v) => v.sessionDate))].sort().map((d) => `${d.slice(5)}:${gud.filter((v) => v.sessionDate === d).length}`).join(" "));
