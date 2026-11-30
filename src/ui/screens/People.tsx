"use client";
import { useState } from "react";
import type { Person, Program } from "@/lib/types";
import { useData } from "../data";
import { ageText, badgeFor } from "../derive";
import { InfoPanel } from "../InfoPanel";
import { bcTime, colorOf, SearchIcon, tintOf, pname } from "../Shell";

export function PeopleScreen() {
  const d = useData();
  const { store, programs, today, me } = d;
  const [q, setQ] = useState("");
  const [only, setOnly] = useState<string | null>(null);
  const [info, setInfo] = useState<{ person: Person; program: Program } | null>(null);
  const tracked = programs.filter((p) => p.mode === "tracked");
  const visible = new Set(tracked.map((p) => p.id));
  const hh = (p: Person) => store.households.find((h) => h.id === p.householdId);
  const term = q.trim().toLowerCase();
  const list = store.people
    .filter((p) => !p.mergedInto && p.programIds.some((id) => visible.has(id) && (!only || id === only)))
    .filter((p) => !term || p.name.toLowerCase().includes(term) || (hh(p)?.contactName ?? "").toLowerCase().includes(term))
    .sort((a, b) => a.name.localeCompare(b.name));

  return (
    <main className="page" style={{ gap: 20 }}>
      <div>
        <h1 className="page-title">People</h1>
        <p className="page-sub">{me.role === "admin" ? "Everyone registered in a program." : "Children and caregivers in your programs."} Tap Details for the info panel.</p>
      </div>
      <div className="row wrap" style={{ gap: 12 }}>
        <label htmlFor="ps" className="sr">Search children and caregivers</label>
        <div className="search" style={{ flex: "1 1 420px", minHeight: 60 }}>
          <SearchIcon size={24} />
          <input id="ps" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by child or caregiver" style={{ fontSize: 20 }} autoComplete="off" />
          <span className="muted small">{list.length} people</span>
        </div>
        <div className="row wrap" style={{ gap: 8 }}>
          <button className="chip" aria-pressed={only === null} onClick={() => setOnly(null)}>All programs</button>
          {tracked.map((p) => {
            const { bg, fg } = tintOf(colorOf(p));
            return <button key={p.id} className="chip" aria-pressed={only === p.id} onClick={() => setOnly(only === p.id ? null : p.id)} style={only === p.id ? undefined : { background: bg, color: fg, borderColor: bg }}>{pname(p)}</button>;
          })}
        </div>
      </div>
      <section className="card tbl-wrap">
        <table className="tbl" style={{ minWidth: 860 }}>
          <thead><tr><th style={{ paddingLeft: 20 }}>Name</th><th>Age</th><th>Programs</th><th>Caregiver</th><th>Pass</th><th><span className="sr">Actions</span></th></tr></thead>
          <tbody>
            {list.slice(0, 100).map((p) => {
              const h = hh(p);
              const progs = tracked.filter((x) => p.programIds.includes(x.id));
              const main = progs.find((x) => x.id === only) ?? progs[0];
              const b = badgeFor(store, p, main, today, bcTime);
              const a = ageText(p.birthDate, today);
              return (
                <tr key={p.id}>
                  <td style={{ paddingLeft: 20 }}><strong style={{ fontSize: 17 }}>{p.name}</strong></td>
                  <td>{a ?? "Adult"}</td>
                  <td>{progs.map((x) => <span key={x.id} className="row" style={{ gap: 6 }}><span className="cdot" style={{ background: colorOf(x), width: 10, height: 10 }} />{pname(x)}</span>)}</td>
                  <td>{h?.contactName === p.name ? "Self" : h?.contactName}<div className="small muted">{h?.phone ?? "No phone given"}</div></td>
                  <td><span className={`pill pill-${b.tone}`}>{b.text}</span></td>
                  <td className="r" style={{ whiteSpace: "nowrap", paddingRight: 20 }}>
                    <button className="btn" onClick={() => setInfo({ person: p, program: main })}>Details</button>{" "}
                    {me.role === "admin" && <button className="btn" onClick={() => window.alert("In the live app the admin edits names, birth dates, dietary needs and contact details here (demo).")}>Edit (admin)</button>}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
        {!list.length && <p className="empty">No one matches.</p>}
      </section>
      <p className="small muted">Program leads and staff see only the programs the admin gave them. “Edit (admin)” shows for the admin only.</p>
      {info && <InfoPanel person={info.person} program={info.program} onClose={() => setInfo(null)} onOpen={(p) => setInfo({ person: p, program: info.program })}
        onCheckIn={() => window.alert("Open the session to check people in.")} onCheckOut={() => window.alert("Open the session to check people out.")} />}
    </main>
  );
}
