"use client";
import Link from "next/link";
import { useState } from "react";
import { statusOf as passStatus } from "@/lib/passes";
import {
  describeWeekly, formatExtras, formatRange, formatWeekly, longDate, monthDay, parseDates, parseExtras, parseWeekly,
  sessionsBetween, sessionsOn, shortDate,
} from "@/lib/schedule";
import type { Pass, Person, Program } from "@/lib/types";
import { useData } from "../data";
import { ageText, attended, badgeFor, peopleIn, shortName } from "../derive";
import { InfoPanel } from "../InfoPanel";
import { MonthGrid, monthLabel, shiftMonth } from "../MonthGrid";
import { bcTime, colorOf, InfoIcon } from "../Shell";
import { PASS_LABEL } from "../store";

type Tab = "overview" | "people" | "passes" | "sessions" | "settings";
const money = (cents: number) => `$${(cents / 100).toLocaleString("en-CA", { maximumFractionDigits: 0 })}`;

function download(name: string, rows: (string | number)[][]) {
  const csv = rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(",")).join("\n");
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
  a.download = name;
  a.click();
}

export function ProgramsScreen({ programId }: { programId?: string }) {
  const d = useData();
  const { programs, me, base } = d;
  const program = programs.find((p) => p.id === programId) ?? programs[0];
  const [tab, setTab] = useState<Tab>("overview");

  if (!program) return <main className="page"><h1 className="page-title">No programs yet</h1></main>;
  const tabs: [Tab, string][] = [["overview", "Overview"], ["people", "People"], ["passes", "Passes"], ["sessions", "Sessions"], ["settings", "Settings"]];
  const season = sessionsBetween([program], program.seasonStart || d.today, program.seasonEnd || d.today);

  return (
    <main className="page" style={{ gap: 20 }}>
      <div className="row wrap" style={{ gap: 24, alignItems: "flex-start" }}>
        <nav className="card side" style={{ padding: 12, flex: "1 1 240px", maxWidth: 300 }} aria-label="Programs">
          <div className="label-caps" style={{ padding: "6px 12px" }}>Programs</div>
          {programs.map((p) => (
            <Link key={p.id} href={`${base}/programs/${p.id}`} aria-current={p.id === program.id ? "page" : undefined}>
              <span className="cdot" style={{ background: colorOf(p) }} />{p.name}
            </Link>
          ))}
          {me.role === "admin" && <button className="btn" style={{ margin: "8px 12px 4px" }} onClick={() => window.alert("In the live app this opens a new program form (demo).")}>+ Add a program</button>}
          <p className="small muted" style={{ padding: "8px 12px" }}>Program leads only see their own programs here.</p>
        </nav>

        <section className="stack" style={{ gap: 18, flex: "999 1 560px", minWidth: 0 }}>
          <div className="card pad row wrap between" style={{ gap: 16 }}>
            <div className="stack" style={{ gap: 6 }}>
              <div className="row wrap" style={{ gap: 10 }}>
                <span className="cdot" style={{ background: colorOf(program), width: 14, height: 14 }} />
                <h1 style={{ fontSize: 28, fontWeight: 800 }}>{program.name}</h1>
                <span className="pill pill-plain">{program.mode === "tracked" ? "Tracked" : "Headcount only"}</span>
              </div>
              <div className="muted">
                {describeWeekly(program.schedule)}{program.seasonStart && program.seasonEnd ? ` · ${monthDay(program.seasonStart)} – ${monthDay(program.seasonEnd)}` : ""}{season.length ? ` · ${season.length} sessions` : ""}
              </div>
              {!!program.schedule?.skip.length && <div className="small muted">Skips {program.schedule.skip.map(monthDay).join(", ")}</div>}
            </div>
            <div className="row" style={{ gap: 10 }}>
              <Link className="btn btn-lg btn-primary" href={`${base}/session/${program.id}`}>Open session</Link>
              <button className="btn btn-lg" onClick={() => setTab("settings")}>Edit schedule</button>
            </div>
          </div>

          <div className="tabs" role="tablist">
            {tabs.filter(([t]) => program.mode === "tracked" || t === "overview" || t === "sessions" || t === "settings").map(([t, label]) => (
              <button key={t} role="tab" aria-selected={tab === t} onClick={() => setTab(t)}>{label}</button>
            ))}
          </div>

          {tab === "overview" && <Overview program={program} />}
          {tab === "people" && <PeopleTab program={program} />}
          {tab === "passes" && <PassesTab program={program} />}
          {tab === "sessions" && <SessionsTab program={program} />}
          {tab === "settings" && <SettingsTab program={program} />}
        </section>
      </div>
    </main>
  );
}

function Overview({ program }: { program: Program }) {
  const d = useData();
  const { store, today } = d;
  const held = sessionsBetween([program], program.seasonStart || "2026-01-01", today).filter((s) => s.date < today || s.date === today);
  const visits = store.visits.filter((v) => v.programId === program.id && !v.voided && !v.returnOf);
  const pv = store.visits.filter((v) => v.programId === program.id);
  const passes = store.passes.filter((p) => p.programId === program.id);
  const active = passes.filter((p) => passStatus(p, pv, today).usable).length;
  const revenue = passes.reduce((n, p) => n + (program.passTypes.find((t) => t.kind === p.kind)?.priceCents ?? 0), 0);
  const people = new Set(visits.map((v) => v.personId)).size;
  const hc = store.headcounts.filter((h) => h.programId === program.id).reduce((n, h) => n + h.count, 0);
  const stats: [string, string][] = program.mode === "tracked"
    ? [["Sessions held", String(held.length)], ["Check-ins", String(visits.length)], ["Different people", String(people)], ["Active passes", String(active)], ["From passes", money(revenue)]]
    : [["Sessions held", String(held.length)], ["People served (headcount)", String(hc)], ["Average per session", held.length ? (hc / held.length).toFixed(0) : "0"]];
  return (
    <div className="stack" style={{ gap: 18 }}>
      <div className="card pad row wrap" style={{ gap: 32 }}>
        {stats.map(([k, v]) => <div className="stat" key={k}><b>{v}</b><span className="muted">{k}</span></div>)}
      </div>
      {program.description && <div className="card pad"><h2 className="section-title" style={{ marginBottom: 8 }}>About</h2><p style={{ lineHeight: 1.6 }}>{program.description}</p></div>}
      {program.mode === "tracked" && (
        <div className="card pad stack" style={{ gap: 10 }}>
          <h2 className="section-title">Passes on Zeffy</h2>
          {program.passTypes.map((t) => <div className="list-line" key={t.label}><strong style={{ flex: 1 }}>{t.label}</strong><span className="muted">{t.priceCents === 0 ? "$0 and up" : t.priceCents !== undefined ? money(t.priceCents) : ""}{t.punches ? ` · ${t.punches} sessions` : ""}</span></div>)}
          {program.zeffyUrl && <a href={program.zeffyUrl} target="_blank" rel="noreferrer">Open the Zeffy campaign ↗</a>}
        </div>
      )}
    </div>
  );
}

function PeopleTab({ program }: { program: Program }) {
  const d = useData();
  const { store, today } = d;
  const [q, setQ] = useState("");
  const [info, setInfo] = useState<Person | null>(null);
  const contact = (p: Person) => store.households.find((h) => h.id === p.householdId);
  const list = peopleIn(store, program.id)
    .filter((p) => !q || p.name.toLowerCase().includes(q.toLowerCase()) || (contact(p)?.contactName ?? "").toLowerCase().includes(q.toLowerCase()))
    .sort((a, b) => a.name.localeCompare(b.name));
  return (
    <div className="card" style={{ overflow: "hidden" }}>
      <div className="pad" style={{ paddingBottom: 0 }}>
        <label htmlFor="pq" className="sr">Search people</label>
        <input id="pq" className="input" placeholder="Search by name or caregiver" value={q} onChange={(e) => setQ(e.target.value)} />
      </div>
      <div className="tbl-wrap pad">
        <table className="tbl" style={{ minWidth: 640 }}>
          <thead><tr><th>Name</th><th>Age</th><th>Caregiver</th><th>Pass</th><th><span className="sr">Info</span></th></tr></thead>
          <tbody>
            {list.map((p) => {
              const b = badgeFor(store, p, program, today, bcTime);
              const a = ageText(p.birthDate, today);
              return (
                <tr key={p.id}>
                  <td><strong>{p.name}</strong></td>
                  <td>{a ?? "Adult"}</td>
                  <td>{contact(p)?.contactName === p.name ? "Self" : contact(p)?.contactName}</td>
                  <td><span className={`pill pill-${b.tone}`}>{b.text}</span></td>
                  <td className="r"><button className="icon-btn sm" aria-label={`Info about ${p.name}`} onClick={() => setInfo(p)}><InfoIcon /></button></td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      {info && <InfoPanel person={info} program={program} onClose={() => setInfo(null)} onOpen={setInfo}
        onCheckIn={() => window.alert("Open the session to check people in.")} onCheckOut={() => window.alert("Open the session to check people out.")} />}
    </div>
  );
}

function PassesTab({ program }: { program: Program }) {
  const d = useData();
  const { store, today } = d;
  const [filter, setFilter] = useState<"active" | "used" | "expired" | "void" | "all">("active");
  const pv = store.visits.filter((v) => v.programId === program.id);
  const rows = store.passes.filter((p) => p.programId === program.id).map((p) => {
    const st = passStatus(p, pv, today);
    const state = p.status === "void" ? "void" : st.usable ? "active" : st.reason === "Outside valid dates" ? "expired" : "used";
    return { p, st, state };
  });
  const shown = rows.filter((r) => filter === "all" || r.state === filter).sort((a, b) => b.p.purchasedAt.localeCompare(a.p.purchasedAt));
  const name = (pass: Pass) => store.people.find((x) => x.id === pass.personId)?.name ?? "";
  const label: Record<string, string> = { active: "Active", used: "Used up", expired: "Expired", void: "Voided", all: "All" };
  return (
    <div className="card pad stack" style={{ gap: 14 }}>
      <div className="row wrap" style={{ gap: 8 }}>
        {(["active", "used", "expired", "void", "all"] as const).map((f) => (
          <button key={f} className="chip" aria-pressed={filter === f} onClick={() => setFilter(f)}>{label[f]} · {f === "all" ? rows.length : rows.filter((r) => r.state === f).length}</button>
        ))}
      </div>
      <div className="tbl-wrap">
        <table className="tbl" style={{ minWidth: 600 }}>
          <thead><tr><th>Person</th><th>Pass</th><th>Bought</th><th>Status</th></tr></thead>
          <tbody>
            {shown.slice(0, 80).map(({ p, st, state }) => (
              <tr key={p.id}>
                <td><strong>{name(p)}</strong></td>
                <td>{PASS_LABEL[p.kind]}{p.kind === "punch" ? ` · ${st.punchesLeft} of ${p.punchesTotal} left` : ""}</td>
                <td>{monthDay(p.purchasedAt.slice(0, 10))}</td>
                <td><span className={`pill ${state === "active" ? "pill-ok" : state === "void" ? "pill-bad" : "pill-plain"}`}>{label[state]}</span></td>
              </tr>
            ))}
          </tbody>
        </table>
        {!shown.length && <p className="empty">No passes here.</p>}
      </div>
    </div>
  );
}

function SessionsTab({ program }: { program: Program }) {
  const d = useData();
  const { store, today } = d;
  const [month, setMonth] = useState(today.slice(0, 7));
  const [day, setDay] = useState(today);
  const came = attended(store.visits, program.id, day).sort((a, b) => a.checkInAt.localeCompare(b.checkInAt));
  const hc = store.headcounts.find((h) => h.id === `${program.id}_${day}`)?.count;
  const person = (id: string) => store.people.find((p) => p.id === id);
  const has = (dt: string) => sessionsOn(program, dt).length > 0;
  const off = (dt: string) => !!program.schedule?.skip.includes(dt);
  const exportRows = (dates: string[]) => {
    const rows: (string | number)[][] = [["date", "name", "check_in", "check_out", "pass", "override"]];
    for (const v of store.visits.filter((x) => x.programId === program.id && !x.voided && dates.includes(x.sessionDate)).sort((a, b) => a.checkInAt.localeCompare(b.checkInAt))) {
      const pass = store.passes.find((p) => p.id === v.passId);
      rows.push([v.sessionDate, person(v.personId)?.name ?? "", bcTime(v.checkInAt), v.checkOutAt ? bcTime(v.checkOutAt) : "", pass ? PASS_LABEL[pass.kind] : "", v.override?.reason ?? ""]);
    }
    return rows;
  };
  return (
    <div className="split-side" style={{ gap: 20 }}>
      <div className="card pad stack" style={{ gap: 16 }}>
        <div className="row between">
          <button className="btn" aria-label="Previous months" onClick={() => setMonth(shiftMonth(month, -1))}>‹</button>
          <strong>Sessions</strong>
          <button className="btn" aria-label="Next months" onClick={() => setMonth(shiftMonth(month, 1))}>›</button>
        </div>
        <div className="row wrap" style={{ gap: 24, alignItems: "flex-start" }}>
          {[month, shiftMonth(month, 1)].map((m) => (
            <div key={m} style={{ flex: "1 1 240px" }}>
              <div style={{ fontWeight: 800, marginBottom: 8 }}>{monthLabel(m)}</div>
              <MonthGrid mini month={m} today={today} selected={day} onSelect={setDay}
                dayClass={(dt) => (has(dt) ? "has" : off(dt) ? "off" : "")}
                label={(dt) => `${longDate(dt)}${has(dt) ? ": session" : off(dt) ? ": no session" : ""}`} />
            </div>
          ))}
        </div>
        <p className="small muted">Green: session. Striped: no session that week.</p>
      </div>
      <div className="card pad stack" style={{ gap: 10 }}>
        <div className="label-caps">Selected day</div>
        <h2 className="h2">{shortDate(day)}</h2>
        {!has(day) && <p className="muted">No session this day.</p>}
        {has(day) && program.mode === "headcount" && <p><strong style={{ fontSize: 28 }}>{hc ?? 0}</strong> <span className="muted">people (headcount)</span></p>}
        {has(day) && program.mode === "tracked" && (
          <>
            <p className="muted">{came.length} came{day === today ? " so far" : ""}</p>
            {came.slice(0, 12).map((v) => (
              <div className="here-row" key={v.id}>
                <strong>{shortName(person(v.personId)?.name ?? "")}</strong>
                <span className="small muted">in {bcTime(v.checkInAt)}{v.override && <span style={{ color: "var(--bad-ink)", fontWeight: 700 }}> · override</span>}</span>
              </div>
            ))}
            {came.length > 12 && <p className="small muted">+ {came.length - 12} more</p>}
          </>
        )}
        {program.mode === "tracked" && (
          <div className="row wrap" style={{ gap: 8, marginTop: 8 }}>
            <button className="btn" onClick={() => download(`${program.id}-${day}.csv`, exportRows([day]))}>Export this day (CSV)</button>
            <button className="btn" onClick={() => download(`${program.id}-season.csv`, exportRows(sessionsBetween([program], program.seasonStart || "2026-01-01", today).map((s) => s.date)))}>Export season</button>
          </div>
        )}
      </div>
    </div>
  );
}

function SettingsTab({ program }: { program: Program }) {
  const { me } = useData();
  const ro = me.role !== "admin";
  const [weekly, setWeekly] = useState(formatWeekly(program.schedule?.weekly ?? []));
  const [skip, setSkip] = useState((program.schedule?.skip ?? []).join("\n"));
  const [extra, setExtra] = useState(formatExtras(program.schedule?.extra ?? []));
  const [saved, setSaved] = useState("");
  const errs = [...parseWeekly(weekly).errors, ...parseDates(skip).errors, ...parseExtras(extra).errors];
  const preview = parseWeekly(weekly).rules;
  return (
    <form className="card pad stack" style={{ gap: 16 }} onSubmit={(e) => { e.preventDefault(); setSaved("Demo: settings aren't saved. In the live app the schedule updates everywhere at once."); }}>
      {ro && <p className="pill pill-plain" style={{ alignSelf: "flex-start" }}>Read-only: only the admin changes program settings</p>}
      <div className="auto-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 16 }}>
        <div className="field"><label htmlFor="s-name">Name</label><input id="s-name" className="input" defaultValue={program.name} disabled={ro} /></div>
        <div className="field"><label htmlFor="s-loc">Location</label><input id="s-loc" className="input" defaultValue={program.location} disabled={ro} /></div>
        <div className="field"><label htmlFor="s-lead">Lead (shown on Today)</label><input id="s-lead" className="input" defaultValue={program.leadName} disabled={ro} /></div>
        <div className="field"><label htmlFor="s-color">Colour</label><input id="s-color" type="color" className="input" defaultValue={colorOf(program)} disabled={ro} style={{ padding: 4 }} /></div>
        <div className="field"><label htmlFor="s-start">Season start</label><input id="s-start" type="date" className="input" defaultValue={program.seasonStart} disabled={ro} /></div>
        <div className="field"><label htmlFor="s-end">Season end</label><input id="s-end" type="date" className="input" defaultValue={program.seasonEnd} disabled={ro} /></div>
      </div>
      <div className="auto-grid" style={{ gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))", gap: 16 }}>
        <div className="field"><label htmlFor="s-weekly">Weekly sessions, one per line</label><textarea id="s-weekly" className="textarea" style={{ minHeight: 110 }} value={weekly} onChange={(e) => setWeekly(e.target.value)} disabled={ro} placeholder="Fri 09:00-12:00" /></div>
        <div className="field"><label htmlFor="s-skip">Days off (no session)</label><textarea id="s-skip" className="textarea" style={{ minHeight: 110 }} value={skip} onChange={(e) => setSkip(e.target.value)} disabled={ro} placeholder="2026-12-25" /></div>
        <div className="field"><label htmlFor="s-extra">One-off sessions</label><textarea id="s-extra" className="textarea" style={{ minHeight: 110 }} value={extra} onChange={(e) => setExtra(e.target.value)} disabled={ro} placeholder="2026-12-12 10:00-14:00 Holiday workshop" /></div>
      </div>
      {errs.length > 0 ? <div className="stack" style={{ gap: 4 }}>{errs.map((e) => <span className="error" key={e}>{e}</span>)}</div>
        : <p className="small muted">Reads as: {preview.length ? preview.map((r) => `${["Sundays", "Mondays", "Tuesdays", "Wednesdays", "Thursdays", "Fridays", "Saturdays"][r.weekday]} ${formatRange(r)}`).join(", ") : "no weekly sessions"}.</p>}
      <div className="field">
        <span style={{ fontWeight: 700 }}>Program image</span>
        <div className="row wrap" style={{ gap: 12 }}>
          {program.imageUrl ? <div className="banner" style={{ backgroundImage: `url(${program.imageUrl})`, width: 240, height: 64 }} role="img" aria-label="Current image" /> : <span className="muted">None yet (a colour stripe is shown)</span>}
          <button type="button" className="btn" disabled={ro}>Upload image</button>
          <button type="button" className="btn" disabled={ro}>Use Zeffy image</button>
        </div>
      </div>
      {!ro && <button type="submit" className="btn btn-lg btn-primary" style={{ alignSelf: "flex-start" }} disabled={errs.length > 0}>Save settings</button>}
      {saved && <p className="pill pill-plain" role="status" style={{ alignSelf: "flex-start", whiteSpace: "normal" }}>{saved}</p>}
    </form>
  );
}
