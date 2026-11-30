"use client";
import Link from "next/link";
import { useState } from "react";
import { addDays, formatRange, longDate, sessionsBetween, shortDate, statusOf, weekdayOf, type Session } from "@/lib/schedule";
import type { Program } from "@/lib/types";
import { useData } from "../data";
import { attended, expected, hereNow, shortName } from "../derive";
import { MonthGrid, monthLabel, shiftMonth } from "../MonthGrid";
import { colorOf, tintOf, pname } from "../Shell";
import { statusPill } from "./Today";

/** Attendance for a session: people who came (tracked) or the headcount. */
export function countFor(d: ReturnType<typeof useData>, p: Program, date: string) {
  if (p.mode === "headcount") return d.store.headcounts.find((h) => h.id === `${p.id}_${date}`)?.count ?? 0;
  return attended(d.store.visits, p.id, date).length;
}

export function CalendarScreen() {
  const d = useData();
  const { programs, today, now, base } = d;
  const [month, setMonth] = useState(today.slice(0, 7));
  const [selected, setSelected] = useState(today);
  const [view, setView] = useState<"month" | "week">("month");
  const [only, setOnly] = useState<string | null>(null);
  const shown = programs.filter((p) => !only || p.id === only);
  const byId = Object.fromEntries(programs.map((p) => [p.id, p]));

  const pill = (s: Session) => {
    const p = byId[s.programId];
    const { bg, fg } = tintOf(colorOf(p));
    const past = s.date < today || (s.date === today && statusOf(s, now).kind === "ended");
    const live = s.date === today && statusOf(s, now).kind === "open";
    const count = past || live ? countFor(d, p, s.date) : null;
    return (
      <span key={`${s.programId}${s.start}`} className="cal-pill" style={{ background: bg, color: fg }}>
        {formatRange(s).split(" – ")[0]} {pname(p)}{count !== null ? ` · ${count}${live ? " here" : ""}` : ""}
      </span>
    );
  };

  const daySessions = sessionsBetween(shown, selected, selected);
  const nextAfter = sessionsBetween(shown, addDays(selected, 1), addDays(selected, 60))[0];
  const weekStart = addDays(selected, -weekdayOf(selected));

  return (
    <main className="page" style={{ gap: 20 }}>
      <div className="row wrap between" style={{ gap: 12 }}>
        <div>
          <h1 className="page-title">Calendar</h1>
          <p className="page-sub">All programs. Click a day to see its sessions and who came.</p>
        </div>
        <div className="row wrap" style={{ gap: 8 }}>
          <button className="btn" onClick={() => { setMonth(today.slice(0, 7)); setSelected(today); }}>Today</button>
          <button className="btn" aria-label="Previous" onClick={() => (view === "month" ? setMonth(shiftMonth(month, -1)) : setSelected(addDays(selected, -7)))}>‹</button>
          <strong style={{ minWidth: 170, textAlign: "center", fontSize: 18 }}>{view === "month" ? monthLabel(month) : `Week of ${shortDate(weekStart)}`}</strong>
          <button className="btn" aria-label="Next" onClick={() => (view === "month" ? setMonth(shiftMonth(month, 1)) : setSelected(addDays(selected, 7)))}>›</button>
          <span className="row" style={{ gap: 4, marginLeft: 8 }}>
            <button className="chip" aria-pressed={view === "week"} onClick={() => setView("week")}>Week</button>
            <button className="chip" aria-pressed={view === "month"} onClick={() => { setView("month"); setMonth(selected.slice(0, 7)); }}>Month</button>
          </span>
        </div>
      </div>

      <div className="row wrap" style={{ gap: 8 }}>
        <button className="chip" aria-pressed={only === null} onClick={() => setOnly(null)}>All programs</button>
        {programs.map((p) => {
          const { bg, fg } = tintOf(colorOf(p));
          return <button key={p.id} className="chip" aria-pressed={only === p.id} onClick={() => setOnly(only === p.id ? null : p.id)} style={only === p.id ? undefined : { background: bg, color: fg, borderColor: bg }}>{pname(p)}</button>;
        })}
      </div>

      <div className="split-side" style={{ gap: 24 }}>
        <section className="card pad">
          {view === "month" ? (
            <MonthGrid month={month} today={today} selected={selected} onSelect={setSelected}
              label={(dt) => `${longDate(dt)}: ${sessionsBetween(shown, dt, dt).length} sessions`}
              cell={(dt) => {
                const ss = sessionsBetween(shown, dt, dt);
                const skipped = shown.some((p) => p.schedule?.skip.includes(dt) && p.schedule.weekly.some((r) => r.weekday === weekdayOf(dt)));
                return <>{ss.map(pill)}{!ss.length && skipped && <span className="cal-none">No session</span>}</>;
              }} />
          ) : (
            <div className="cal">
              {Array.from({ length: 7 }, (_, i) => addDays(weekStart, i)).map((dt) => (
                <button key={dt} className={`cal-cell${dt === today ? " today" : ""}${dt === selected ? " selected" : ""}`} style={{ minHeight: 260 }} onClick={() => setSelected(dt)}>
                  <span className="cal-num">{shortDate(dt)}</span>
                  {sessionsBetween(shown, dt, dt).map(pill)}
                </button>
              ))}
            </div>
          )}
          <p className="small muted" style={{ marginTop: 12 }}>Counts on past days are people who attended (headcount for food bank and hampers).</p>
        </section>

        <aside className="card pad stack" style={{ gap: 12 }}>
          <div>
            <div className="label-caps">{selected === today ? "Today" : "Selected day"}</div>
            <h2 className="h2">{shortDate(selected)}</h2>
          </div>
          {daySessions.length === 0 && <p className="muted">No sessions this day.</p>}
          {daySessions.map((s) => {
            const p = byId[s.programId];
            const st = statusOf(s, now);
            const past = s.date < today || st.kind === "ended";
            const came = p.mode === "tracked" ? attended(d.store.visits, p.id, s.date) : [];
            return (
              <div key={`${s.programId}${s.start}`} className="stack" style={{ gap: 8, borderTop: "1px solid var(--line-soft)", paddingTop: 12 }}>
                <div className="row between" style={{ gap: 8 }}>
                  <strong className="row" style={{ gap: 8 }}><span className="cdot" style={{ background: colorOf(p) }} />{p.name}</strong>
                  {statusPill(st)}
                </div>
                <div className="muted">
                  {formatRange(s, true)}
                  {p.mode === "tracked" && st.kind === "open" && ` · ${hereNow(d.store.visits, p.id, s.date).length} here · ${expected(d.store, p, s.date).length} expected`}
                  {past && ` · ${countFor(d, p, s.date)} ${p.mode === "headcount" ? "people (headcount)" : "attended"}`}
                </div>
                {past && came.length > 0 && <div className="small muted">{came.slice(0, 8).map((v) => shortName(d.store.people.find((x) => x.id === v.personId)?.name ?? "")).join(", ")}{came.length > 8 ? ` and ${came.length - 8} more` : ""}</div>}
                {s.date === today && <Link className={`btn ${st.kind === "open" ? "btn-primary" : ""}`} href={`${base}/session/${p.id}`}>Open session</Link>}
              </div>
            );
          })}
          {nextAfter && <p className="small muted" style={{ borderTop: "1px solid var(--line-soft)", paddingTop: 12 }}>Next: {byId[nextAfter.programId].name}, {shortDate(nextAfter.date)} · {formatRange(nextAfter, true)}</p>}
        </aside>
      </div>
    </main>
  );
}

