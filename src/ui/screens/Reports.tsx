"use client";
import { sessionsBetween } from "@/lib/schedule";
import { useData } from "../data";
import { colorOf } from "../Shell";
import { countFor } from "./Calendar";

const money = (cents: number) => `$${(cents / 100).toLocaleString("en-CA", { maximumFractionDigits: 0 })}`;

export function ReportsScreen() {
  const d = useData();
  const { store, programs, today, me } = d;
  if (me.role !== "admin") return <main className="page"><h1 className="page-title">Admins only</h1></main>;
  const rows = programs.map((p) => {
    const held = sessionsBetween([p], p.seasonStart || "2026-01-01", today);
    const total = held.reduce((n, s) => n + countFor(d, p, s.date), 0);
    const people = new Set(store.visits.filter((v) => v.programId === p.id && !v.voided).map((v) => v.personId)).size;
    const overrides = store.visits.filter((v) => v.programId === p.id && v.override && !v.voided).length;
    const revenue = store.passes.filter((x) => x.programId === p.id).reduce((n, x) => n + (p.passTypes.find((t) => t.kind === x.kind)?.priceCents ?? 0), 0);
    return { p, held: held.length, total, avg: held.length ? total / held.length : 0, people, overrides, revenue };
  });
  return (
    <main className="page" style={{ gap: 20 }}>
      <div>
        <h1 className="page-title">Reports</h1>
        <p className="page-sub">This season so far, per program. Revenue is what passes sold for on Zeffy; break-even comes next.</p>
      </div>
      <section className="card tbl-wrap">
        <table className="tbl" style={{ minWidth: 860 }}>
          <thead><tr><th style={{ paddingLeft: 20 }}>Program</th><th className="r">Sessions</th><th className="r">Attendance</th><th className="r">Average</th><th className="r">Different people</th><th className="r">Overrides</th><th className="r" style={{ paddingRight: 20 }}>From passes</th></tr></thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.p.id}>
                <td style={{ paddingLeft: 20 }}><span className="row" style={{ gap: 8 }}><span className="cdot" style={{ background: colorOf(r.p) }} /><strong>{r.p.name}</strong></span></td>
                <td className="r">{r.held}</td>
                <td className="r">{r.total}{r.p.mode === "headcount" ? " (headcount)" : ""}</td>
                <td className="r">{r.avg.toFixed(1)}</td>
                <td className="r">{r.p.mode === "tracked" ? r.people : "No names"}</td>
                <td className="r">{r.p.mode === "tracked" ? r.overrides : "—"}</td>
                <td className="r" style={{ paddingRight: 20 }}>{r.p.mode === "tracked" ? money(r.revenue) : "—"}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
    </main>
  );
}
