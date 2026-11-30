"use client";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";
import { formatRange, longDate, sessionsOn, statusOf } from "@/lib/schedule";
import type { Person, Program } from "@/lib/types";
import { useData } from "../data";
import { attended, badgeFor, expected, hereNow, peopleIn, shortName } from "../derive";
import { InfoPanel } from "../InfoPanel";
import { bcTime, colorOf, InfoIcon, SearchIcon } from "../Shell";
import { statusPill } from "./Today";

type Toast = { text: string; visitId?: string; bad?: boolean } | null;

function OverrideDialog({ person, why, onCancel, onConfirm }: { person: Person; why: string; onCancel: () => void; onConfirm: (reason: string) => void }) {
  const [reason, setReason] = useState("");
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => {
    ref.current?.focus();
    const k = (e: KeyboardEvent) => e.key === "Escape" && onCancel();
    document.addEventListener("keydown", k);
    return () => document.removeEventListener("keydown", k);
  }, [onCancel]);
  return (
    <>
      <div className="backdrop dialog-backdrop" onClick={onCancel} />
      <form className="dialog" role="dialog" aria-modal="true" aria-labelledby="ov-title" onSubmit={(e) => { e.preventDefault(); if (reason.trim()) onConfirm(reason.trim()); }}>
        <h2 id="ov-title" className="h2">Check in {shortName(person.name)} without a valid pass?</h2>
        <p className="pill pill-bad" style={{ alignSelf: "flex-start" }}>{why}</p>
        <div className="field">
          <label htmlFor="ov-reason">Reason (the admin follows up)</label>
          <textarea id="ov-reason" ref={ref} className="textarea" style={{ minHeight: 90 }} value={reason} onChange={(e) => setReason(e.target.value)} placeholder="For example: forgot to buy, will pay next week" />
        </div>
        <div className="row" style={{ gap: 10, justifyContent: "flex-end" }}>
          <button type="button" className="btn btn-lg" onClick={onCancel}>Cancel</button>
          <button type="submit" className="btn btn-lg btn-danger" disabled={!reason.trim()}>Check in by override</button>
        </div>
      </form>
    </>
  );
}

function HeadcountSession({ program }: { program: Program }) {
  const d = useData();
  const count = d.store.headcounts.find((h) => h.id === `${program.id}_${d.today}`)?.count ?? 0;
  return (
    <section className="card pad stack" style={{ gap: 18, alignItems: "center", maxWidth: 520, width: "100%", alignSelf: "center" }}>
      <p className="muted">No names are recorded for this program.</p>
      <div className="counter" aria-live="polite">{count}</div>
      <div className="muted">people today</div>
      <div className="row" style={{ gap: 12, width: "100%" }}>
        <button className="btn btn-lg" style={{ width: 110, fontSize: 22 }} disabled={count === 0} onClick={() => d.addHeadcount(program.id, -1)} aria-label="Remove one">−1</button>
        <button className="btn btn-lg btn-primary" style={{ flex: 1, fontSize: 22 }} onClick={() => d.addHeadcount(program.id, 1)} aria-label="Add one">+1</button>
      </div>
    </section>
  );
}

export function SessionScreen({ programId }: { programId: string }) {
  const d = useData();
  const router = useRouter();
  const { store, today, now, base, programs } = d;
  const program = store.programs.find((p) => p.id === programId);
  const [q, setQ] = useState("");
  const [tab, setTab] = useState<"expected" | "everyone">("expected");
  const [toast, setToast] = useState<Toast>(null);
  const [info, setInfo] = useState<Person | null>(null);
  const [override, setOverride] = useState<{ person: Person; why: string } | null>(null);
  const [showAll, setShowAll] = useState(false);

  const everyone = useMemo(() => (program ? peopleIn(store, program.id).sort((a, b) => a.name.localeCompare(b.name)) : []), [store, program]);
  const exp = useMemo(() => (program ? expected(store, program, today) : []), [store, program, today]);

  if (!program || !d.canSee(program.id)) {
    return (
      <main className="page">
        <h1 className="page-title">Not one of your programs</h1>
        <p className="page-sub">Ask the admin if you need access to this program.</p>
        <Link className="btn btn-lg" href={base} style={{ alignSelf: "flex-start" }}>‹ Back to Today</Link>
      </main>
    );
  }

  const sessions = sessionsOn(program, today);
  const here = hereNow(store.visits, program.id, today).sort((a, b) => b.checkInAt.localeCompare(a.checkInAt));
  const came = new Set(attended(store.visits, program.id, today).map((v) => v.personId));
  const stillToCome = exp.filter((p) => !came.has(p.id)).length;
  const name = (pid: string) => store.people.find((p) => p.id === pid)?.name ?? "";
  const contact = (p: Person) => store.households.find((h) => h.id === p.householdId)?.contactName ?? "";
  const term = q.trim().toLowerCase();
  const list = term
    ? everyone.filter((p) => p.name.toLowerCase().includes(term) || contact(p).toLowerCase().includes(term))
    : tab === "expected" ? exp.slice().sort((a, b) => a.name.localeCompare(b.name)) : everyone;

  const doCheckIn = (p: Person) => {
    const b = badgeFor(store, p, program, today, bcTime);
    if (b.tone === "bad") return setOverride({ person: p, why: b.text });
    const r = d.checkIn(p, program);
    setToast(r.ok ? { text: r.message, visitId: r.visitId } : { text: r.message, bad: true });
    setQ("");
  };
  const doCheckOut = (visitId: string) => {
    d.checkOut(visitId);
    setToast({ text: `${shortName(name(store.visits.find((v) => v.id === visitId)?.personId ?? ""))} checked out` });
  };

  return (
    <main className="page" style={{ gap: 20 }}>
      <div className="row wrap between" style={{ gap: 12 }}>
        <div className="row wrap" style={{ gap: 14 }}>
          <Link className="btn" href={base} style={{ border: 0, paddingLeft: 6 }}><span aria-hidden="true" style={{ fontSize: 22 }}>‹</span>Today</Link>
          <div className="prog-chip">
            <span className="cdot" style={{ background: colorOf(program) }} />
            <label htmlFor="switch" className="sr">Switch program</label>
            <select id="switch" value={program.id} onChange={(e) => router.push(`${base}/session/${e.target.value}`)}>
              {programs.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}
            </select>
          </div>
        </div>
        {program.zeffyUrl && program.mode === "tracked" && <a className="btn btn-lg" href={program.zeffyUrl} target="_blank" rel="noreferrer">New family? Take payment in Zeffy ↗</a>}
      </div>

      {program.imageUrl && <div className="banner" role="img" aria-label={program.imageAlt ?? program.name} style={{ backgroundImage: `url(${program.imageUrl})` }} />}

      <div className="row wrap between" style={{ gap: 12, alignItems: "flex-end" }}>
        <div>
          <h1 style={{ fontSize: 30, fontWeight: 800, letterSpacing: "-0.5px" }}>
            {longDate(today)}{sessions.length ? ` · ${sessions.map((s) => formatRange(s)).join(", ")}` : ""}
          </h1>
          {program.mode === "tracked" && (
            <div className="muted" style={{ marginTop: 4, fontSize: 17 }}>
              <strong style={{ color: "var(--ink)" }}>{here.length} here</strong> · {exp.length} expected · {stillToCome} still to arrive
            </div>
          )}
          {!sessions.length && <div className="muted" style={{ marginTop: 4 }}>No session scheduled today. You can still check people in.</div>}
        </div>
        {sessions[0] && statusPill(statusOf(sessions[0], now))}
      </div>

      {toast && (
        <div className={`toast${toast.bad ? " bad" : ""}`} role="status" aria-live="polite">
          <span>{toast.text}</span>
          {toast.visitId && <button onClick={() => { d.undo(toast.visitId!); setToast({ text: "Check-in undone" }); }}>Undo</button>}
        </div>
      )}

      {program.mode === "headcount" ? <HeadcountSession program={program} /> : (
        <div className="split-32" style={{ gap: 24 }}>
          <section className="stack" style={{ gap: 14 }}>
            <label htmlFor="q" className="sr">Search by child or caregiver</label>
            <div className="search">
              <SearchIcon />
              <input id="q" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search by child or caregiver" autoComplete="off" autoFocus />
              {term && <span className="muted" style={{ fontSize: 15, whiteSpace: "nowrap" }}>{list.length} match{list.length === 1 ? "" : "es"}</span>}
            </div>
            {!term && (
              <div className="row" style={{ gap: 8 }}>
                <button className="chip" aria-pressed={tab === "expected"} onClick={() => setTab("expected")}>Expected today · {exp.length}</button>
                <button className="chip" aria-pressed={tab === "everyone"} onClick={() => setTab("everyone")}>Everyone · {everyone.length}</button>
              </div>
            )}
            {list.length === 0 && <div className="card empty">{term ? "No one matches. New family? Take payment in Zeffy." : "No one here yet."}</div>}
            {list.slice(0, 40).map((p) => {
              const b = badgeFor(store, p, program, today, bcTime);
              const visit = here.find((v) => v.personId === p.id);
              const diet = p.dietary?.[0];
              const self = contact(p) === p.name;
              return (
                <article className="result" key={p.id}>
                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="row wrap" style={{ gap: 10 }}>
                      <strong className="result-name">{shortName(p.name)}</strong>
                      <span className={`pill pill-${b.tone}`}>{b.text}</span>
                    </div>
                    <div className="muted" style={{ marginTop: 2 }}>
                      {self ? "Adult" : `Caregiver ${shortName(contact(p))}`}{diet ? ` · ${p.dietary!.join(", ")}` : ""}{b.detail ? ` · ${b.detail}` : ""}
                    </div>
                  </div>
                  <div className="result-actions">
                    <button className="icon-btn" aria-label={`Info about ${shortName(p.name)}`} onClick={() => setInfo(p)}><InfoIcon /></button>
                    {visit ? <button className="btn btn-lg" onClick={() => doCheckOut(visit.id)}>Check out</button>
                      : b.tone === "bad" ? <button className="btn btn-lg btn-danger-outline" onClick={() => doCheckIn(p)}>Override…</button>
                      : <button className="btn btn-lg btn-primary" style={{ minHeight: 56, padding: "0 28px" }} onClick={() => doCheckIn(p)}>Check in</button>}
                  </div>
                </article>
              );
            })}
          </section>

          <aside className="card" style={{ padding: 20 }} aria-label="Here now">
            <div className="row between" style={{ alignItems: "baseline", marginBottom: 6 }}>
              <h2 style={{ fontSize: 20, fontWeight: 800 }}>Here now</h2>
              <span style={{ fontSize: 28, fontWeight: 800 }}>{here.length}</span>
            </div>
            {here.length === 0 && <p className="muted" style={{ padding: "10px 0" }}>Nobody checked in yet.</p>}
            {(showAll ? here : here.slice(0, 6)).map((v) => {
              const p = store.people.find((x) => x.id === v.personId)!;
              return (
                <div className="here-row" key={v.id}>
                  <div>
                    <strong>{shortName(p.name)}</strong>
                    <div className="small muted">in {bcTime(v.checkInAt)}{v.override && <> · <span style={{ color: "var(--bad-ink)", fontWeight: 700 }}>override</span></>}{v.returnOf && " · came back"}</div>
                  </div>
                  <span className="row" style={{ gap: 8 }}>
                    <button className="icon-btn sm" aria-label={`Info about ${shortName(p.name)}`} onClick={() => setInfo(p)}><InfoIcon /></button>
                    <button className="btn" onClick={() => doCheckOut(v.id)}>Check out</button>
                  </span>
                </div>
              );
            })}
            {here.length > 6 && (
              <div className="here-row muted"><span>{showAll ? "Showing everyone" : `+ ${here.length - 6} more`}</span><button className="btn" onClick={() => setShowAll((x) => !x)}>{showAll ? "Show fewer" : "Show all"}</button></div>
            )}
            <button className="btn btn-lg btn-danger btn-block" style={{ marginTop: 8 }} disabled={!here.length}
              onClick={() => { if (window.confirm(`Check out everyone still here (${here.length})?`)) { here.forEach((v) => d.checkOut(v.id, true)); setToast({ text: `Session closed · ${here.length} checked out` }); } }}>
              Close session · check everyone out
            </button>
          </aside>
        </div>
      )}

      {info && (
        <InfoPanel person={info} program={program} onClose={() => setInfo(null)} onOpen={setInfo}
          onCheckIn={(p) => { setInfo(null); doCheckIn(p); }}
          onCheckOut={(vid) => { setInfo(null); doCheckOut(vid); }} />
      )}
      {override && (
        <OverrideDialog person={override.person} why={override.why} onCancel={() => setOverride(null)}
          onConfirm={(reason) => {
            const r = d.checkIn(override.person, program, reason);
            setToast(r.ok ? { text: r.message, visitId: r.visitId } : { text: r.message, bad: true });
            setOverride(null);
            setQ("");
          }} />
      )}
    </main>
  );
}
