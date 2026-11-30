"use client";
// Demo data source: everything in memory, nothing sent anywhere. Reloading the page starts over.
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import { decideCheckIn } from "@/lib/passes";
import { bcClock } from "@/lib/schedule";
import type { Person, Program, Visit } from "@/lib/types";
import { DataContext, type CheckInResult, type DataApi } from "../data";
import { shortName } from "../derive";
import type { Me, Store } from "../store";
import { buildDemo, DEMO_NOW } from "./seed";

const ME: Record<"admin" | "lead", Me> = {
  admin: { name: "Alex Morgan", email: "alex.example@gmail.com", role: "admin", programIds: null },
  lead: { name: "Sam Taylor", email: "sam.example@gmail.com", role: "staff", programIds: ["gud", "arts"] },
};

export function DemoProvider({ children }: { children: ReactNode }) {
  const [store, setStore] = useState<Store>(() => buildDemo());
  const [role, setRole] = useState<"admin" | "lead">("admin");
  // The demo clock starts at DEMO_NOW and runs at normal speed from when the page opened.
  const opened = useRef(Date.now());
  const [tick, setTick] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setTick((n) => n + 1), 30_000);
    return () => clearInterval(t);
  }, []);
  const now = useMemo(() => new Date(DEMO_NOW.getTime() + (Date.now() - opened.current)), [tick, store]); // eslint-disable-line react-hooks/exhaustive-deps
  const today = bcClock(now).date;
  const me = { ...ME[role], programIds: role === "lead" ? store.staff.find((s) => s.email === ME.lead.email)?.programIds ?? [] : null };

  const canSee = useCallback((pid: string) => me.role === "admin" || me.programIds === null || me.programIds.includes(pid), [me.role, me.programIds]);
  const programs = store.programs.filter((p) => !p.archived && canSee(p.id));
  const nowIso = () => new Date(DEMO_NOW.getTime() + (Date.now() - opened.current)).toISOString();
  const seq = useRef(0);
  const newId = (p: string) => `${p}-demo-${++seq.current}`;

  const api: DataApi = {
    store, me, now, today, base: "/demo", programs, canSee,

    checkIn(person: Person, program: Program, overrideReason?: string): CheckInResult {
      const d = decideCheckIn(person, program, store.passes, store.visits, today);
      const base = { id: newId("v"), programId: program.id, personId: person.id, sessionDate: today, checkInAt: nowIso(), checkInBy: me.email };
      let v: Visit;
      let message: string;
      if (d.kind === "already-here") return { ok: false, message: `${shortName(person.name)} is already checked in` };
      if (d.kind === "back-today") {
        v = { ...base, passId: d.earlier.passId, punchCost: 0, returnOf: d.earlier.returnOf ?? d.earlier.id };
        message = `${shortName(person.name)} is back · no punch used`;
      } else if (d.kind === "ok") {
        v = { ...base, passId: d.pass.id, punchCost: d.punchCost };
        message = d.punchesLeftAfter === null ? `${shortName(person.name)} checked in` : `${shortName(person.name)} checked in · ${d.punchesLeftAfter} punches left`;
      } else if (overrideReason) {
        v = { ...base, passId: null, punchCost: 0, override: { reason: overrideReason } };
        message = `${shortName(person.name)} checked in by override · flagged for follow-up`;
      } else return { ok: false, message: "No valid pass" };
      setStore((s) => ({ ...s, visits: [...s.visits, v] }));
      return { ok: true, message, visitId: v.id };
    },
    checkOut(visitId, auto) {
      setStore((s) => ({ ...s, visits: s.visits.map((v) => (v.id === visitId && !v.checkOutAt ? { ...v, checkOutAt: nowIso(), checkOutBy: me.email, ...(auto ? { checkOutAuto: true } : {}) } : v)) }));
    },
    undo(visitId) {
      setStore((s) => ({ ...s, visits: s.visits.map((v) => (v.id === visitId ? { ...v, voided: true, voidedBy: me.email, voidReason: "undo" } : v)) }));
    },
    addHeadcount(programId, by) {
      setStore((s) => {
        const hid = `${programId}_${today}`;
        const cur = s.headcounts.find((h) => h.id === hid);
        const count = Math.max(0, (cur?.count ?? 0) + by);
        const rec = { id: hid, programId, sessionDate: today, count, updatedAt: nowIso(), updatedBy: me.email };
        return { ...s, headcounts: cur ? s.headcounts.map((h) => (h.id === hid ? rec : h)) : [...s.headcounts, rec] };
      });
    },
    setAccess(email, programIds) {
      setStore((s) => ({ ...s, staff: s.staff.map((m) => (m.email === email ? { ...m, programIds } : m)) }));
    },
    invite({ email, name, role: r, programIds }) {
      const e = email.trim().toLowerCase();
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(e)) return "Enter a full email address.";
      if (store.staff.some((m) => m.email === e)) return `${e} is already on the staff list.`;
      const at = nowIso();
      setStore((s) => ({ ...s, staff: [...s.staff, { email: e, name: name.trim() || e, role: r, programIds: r === "admin" ? null : programIds, invitedBy: me.email, invitedAt: at, lastInviteAt: at }] }));
      return `Added ${name.trim() || e}. In the live app the invite email is sent now (demo: nothing is sent).`;
    },
    resendInvite(email) {
      setStore((s) => ({ ...s, staff: s.staff.map((m) => (m.email === email ? { ...m, lastInviteAt: nowIso() } : m)) }));
      return "Invite sent again (demo: nothing is sent).";
    },
    removeStaff(email) {
      setStore((s) => ({ ...s, staff: s.staff.filter((m) => m.email !== email || m.role === "admin") }));
    },
    resolveOverride(visitId) {
      setStore((s) => ({ ...s, visits: s.visits.map((v) => (v.id === visitId && v.override ? { ...v, override: { ...v.override, resolvedBy: me.email, resolvedAt: nowIso() } } : v)) }));
    },
    resolveReview(id) {
      setStore((s) => ({ ...s, reviews: s.reviews.map((r) => (r.id === id ? { ...r, resolved: true } : r)) }));
    },
    saveTemplate(t) {
      setStore((s) => ({ ...s, inviteTemplate: t }));
    },
    demo: {
      role,
      setRole,
      reset: () => {
        opened.current = Date.now();
        setStore(buildDemo());
      },
    },
  };

  return <DataContext.Provider value={api}>{children}</DataContext.Provider>;
}
