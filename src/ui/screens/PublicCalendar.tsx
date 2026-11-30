"use client";
import Link from "next/link";
import { useState } from "react";
import { formatRange, longDate, sessionsBetween, shortDate, weekdayOf, type Session } from "@/lib/schedule";
import type { Program } from "@/lib/types";
import { useData } from "../data";
import { MonthGrid, monthDates, monthLabel, shiftMonth } from "../MonthGrid";
import { colorOf, tintOf, pname } from "../Shell";

const price = (cents?: number) => (cents === undefined ? "" : cents === 0 ? "$0 and up" : `$${(cents / 100).toFixed(0)}`);

/** The public calendar for dices.ca. Only programs marked public, and only their public details: never people or counts. */
export function PublicCalendarScreen() {
  const { store, today, base } = useData();
  const programs = store.programs.filter((p) => p.publicListed && !p.archived);
  const [month, setMonth] = useState(today.slice(0, 7));
  const [view, setView] = useState<"month" | "list">("month");
  const [only, setOnly] = useState<string | null>(null);
  const [pick, setPick] = useState<Session | null>(null);
  const shown = programs.filter((p) => !only || p.id === only);
  const byId = Object.fromEntries(programs.map((p) => [p.id, p]));
  const dates = monthDates(month);
  const all = sessionsBetween(shown, dates[0], dates[dates.length - 1]);
  const selected = pick ?? all.find((s) => s.date >= today) ?? all[0] ?? null;

  const pill = (s: Session) => {
    const { bg, fg } = tintOf(colorOf(byId[s.programId]));
    const on = selected && s.date === selected.date && s.programId === selected.programId;
    return (
      <span key={s.programId + s.start} role="button" tabIndex={0} className="cal-pill" style={{ background: bg, color: fg, boxShadow: on ? "0 0 0 2px #1F6B57" : undefined, cursor: "pointer" }}
        onClick={(e) => { e.stopPropagation(); setPick(s); }} onKeyDown={(e) => { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); setPick(s); } }}>
        {formatRange(s).split(" – ")[0]} {pname(byId[s.programId])}
      </span>
    );
  };

  return (
    <div className="public">
      <div className="demo-bar"><span><strong>Demo:</strong> this is the page that would sit inside dices.ca. It shows no personal information.</span><Link href={base}>Back to the staff app</Link></div>
      <main className="page">
        <div>
          <h1 className="page-title">What&apos;s on at DICES</h1>
          <p className="page-sub">Pick a program to see when it runs and how to join. Registration and payment are on Zeffy.</p>
        </div>
        <div className="row wrap between" style={{ gap: 12 }}>
          <div className="row wrap" style={{ gap: 8 }}>
            <button className="chip" aria-pressed={only === null} onClick={() => setOnly(null)}>All programs</button>
            {programs.map((p) => {
              const { bg, fg } = tintOf(colorOf(p));
              return <button key={p.id} className="chip" aria-pressed={only === p.id} onClick={() => { setOnly(only === p.id ? null : p.id); setPick(null); }} style={only === p.id ? undefined : { background: bg, color: fg, borderColor: bg }}>{pname(p)}</button>;
            })}
          </div>
          <div className="row" style={{ gap: 6 }}>
            <button className="chip" aria-pressed={view === "month"} onClick={() => setView("month")}>Month</button>
            <button className="chip" aria-pressed={view === "list"} onClick={() => setView("list")}>List</button>
          </div>
        </div>

        <div className="split-side" style={{ gap: 24 }}>
          <section className="stack" style={{ gap: 12 }}>
            <div className="row between">
              <button className="btn" aria-label="Previous month" onClick={() => { setMonth(shiftMonth(month, -1)); setPick(null); }}>‹</button>
              <strong style={{ fontSize: 20 }}>{monthLabel(month)}</strong>
              <button className="btn" aria-label="Next month" onClick={() => { setMonth(shiftMonth(month, 1)); setPick(null); }}>›</button>
            </div>
            {view === "month" ? (
              <MonthGrid month={month} today={today} onSelect={(d) => { const s = all.find((x) => x.date === d); if (s) setPick(s); }}
                label={(d) => `${longDate(d)}: ${all.filter((s) => s.date === d).length} programs`}
                cell={(d) => {
                  const ss = all.filter((s) => s.date === d);
                  const off = shown.some((p) => p.schedule?.skip.includes(d) && p.schedule.weekly.some((r) => r.weekday === weekdayOf(d)));
                  return <>{ss.map(pill)}{!ss.length && off && <span className="cal-none">No session</span>}</>;
                }} />
            ) : (
              <div className="stack" style={{ gap: 10 }}>
                {[...new Set(all.map((s) => s.date))].filter((d) => d >= today || month !== today.slice(0, 7)).map((d) => (
                  <div key={d} className="card" style={{ padding: 14 }}>
                    <div style={{ fontWeight: 800, marginBottom: 8 }}>{shortDate(d)}</div>
                    {all.filter((s) => s.date === d).map((s) => (
                      <button key={s.programId + s.start} className="btn" style={{ width: "100%", justifyContent: "space-between", marginBottom: 6, fontWeight: 500 }} onClick={() => setPick(s)}>
                        <span className="row" style={{ gap: 8 }}><span className="cdot" style={{ background: colorOf(byId[s.programId]) }} /><strong>{byId[s.programId].name}</strong></span>
                        <span className="muted small">{formatRange(s, true)}</span>
                      </button>
                    ))}
                  </div>
                ))}
              </div>
            )}
          </section>
          {selected && <Detail program={byId[selected.programId]} session={selected} />}
        </div>
        <p className="small muted">Growing Up Denman runs Fridays through June 25. Other programs and times in this demo are samples.</p>
      </main>
    </div>
  );
}

function Detail({ program, session }: { program: Program; session: Session }) {
  return (
    <aside className="card" style={{ overflow: "hidden", alignSelf: "start" }}>
      {program.imageUrl ? <div className="prog-card-img" style={{ height: 140, backgroundImage: `url(${program.imageUrl})` }} role="img" aria-label={program.imageAlt ?? program.name} /> : <div className="stripe" style={{ background: colorOf(program) }} />}
      <div className="pad stack" style={{ gap: 12 }}>
        <div className="label-caps">{longDate(session.date)}</div>
        <h2 className="h2">{program.name}</h2>
        <div className="muted">{formatRange(session, true)}{program.location ? ` · ${program.location}` : ""}</div>
        {program.description && <p style={{ lineHeight: 1.6 }}>{program.description}</p>}
        {program.passTypes.length > 0 && (
          <div className="stack">
            {program.passTypes.map((t) => <div className="list-line" key={t.label}><span style={{ flex: 1 }}>{t.label}{t.punches ? ` (${t.punches} sessions)` : ""}</span><strong>{price(t.priceCents)}</strong></div>)}
          </div>
        )}
        {program.zeffyUrl && <a className="btn btn-lg btn-primary" href={program.zeffyUrl} target="_blank" rel="noreferrer">Register on Zeffy ↗</a>}
        {program.moreUrl && <a href={program.moreUrl} target="_blank" rel="noreferrer">Read more about this program</a>}
      </div>
    </aside>
  );
}
