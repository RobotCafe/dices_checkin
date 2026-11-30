"use client";
import Link from "next/link";
import { addDays, formatRange, longDate, sessionsBetween, sessionsOn, shortDate, statusOf, type Session, type SessionStatus } from "@/lib/schedule";
import type { Program } from "@/lib/types";
import { useData } from "../data";
import { attended, expected, hereNow, runningLow } from "../derive";
import { colorOf } from "../Shell";

export function statusPill(st: SessionStatus) {
  if (st.kind === "open") return <span className="pill pill-open">Open now</span>;
  if (st.kind === "later") {
    const t = st.minutes < 60 ? `${st.minutes} min` : `${Math.round(st.minutes / 60)} h`;
    return <span className="pill pill-plain">Starts in {t}</span>;
  }
  if (st.kind === "ended" || st.kind === "past") return <span className="pill pill-plain">Finished</span>;
  return null;
}

function SessionCard({ program, session }: { program: Program; session: Session }) {
  const d = useData();
  const { store, today, now, base } = d;
  const st = statusOf(session, now);
  const color = colorOf(program);
  const open = st.kind === "open";
  const href = `${base}/session/${program.id}`;

  if (program.mode === "headcount") {
    const count = store.headcounts.find((h) => h.id === `${program.id}_${today}`)?.count ?? 0;
    return (
      <article className="card prog-card">
        <div className="stripe" style={{ background: color }} />
        <div className="prog-card-body">
          <div className="row between" style={{ alignItems: "flex-start", gap: 8 }}>
            <div>
              <h2 className="prog-name">{program.name}</h2>
              <div className="muted" style={{ marginTop: 4 }}>{formatRange(session)} · Headcount only, no names</div>
            </div>
            {statusPill(st)}
          </div>
          <div><div className="bignum">{count}</div><div className="muted">people today</div></div>
          <div className="muted small" style={{ marginTop: "auto" }}>Tap +1 as each person arrives. −1 fixes a mistake.</div>
          <div className="row" style={{ gap: 12 }}>
            <button className="btn btn-lg" style={{ width: 84 }} onClick={() => d.addHeadcount(program.id, -1)} aria-label={`Remove one from ${program.name}`} disabled={count === 0}>−1</button>
            <button className="btn btn-lg btn-primary" style={{ flex: 1 }} onClick={() => d.addHeadcount(program.id, 1)} aria-label={`Add one to ${program.name}`}>+1</button>
          </div>
        </div>
      </article>
    );
  }

  const here = hereNow(store.visits, program.id, today).length;
  const exp = expected(store, program, today).length;
  const low = runningLow(store, program.id, today).length;
  const came = attended(store.visits, program.id, today).length;
  const pct = exp ? Math.min(100, Math.round((came / exp) * 100)) : 0;
  return (
    <article className="card prog-card">
      <div className="stripe" style={{ background: color }} />
      <div className="prog-card-body">
        <div className="row between" style={{ alignItems: "flex-start", gap: 8 }}>
          <div>
            <h2 className="prog-name">{program.name}</h2>
            <div className="muted" style={{ marginTop: 4 }}>{formatRange(session)}{program.location ? ` · ${program.location}` : ""}</div>
          </div>
          {statusPill(st)}
        </div>
        <div className="row" style={{ gap: 24, alignItems: "flex-end" }}>
          <div><div className="bignum">{here}</div><div className="muted">here now</div></div>
          <div><div className="midnum">{exp}</div><div className="muted">expected</div></div>
        </div>
        <div className="progress" role="img" aria-label={`${came} of ${exp} expected have come`}><div style={{ width: `${pct}%` }} /></div>
        <div className="muted">{low ? `${low} punch card${low === 1 ? "" : "s"} running low` : program.leadName ? `Lead: ${program.leadName}` : " "}</div>
        <Link href={href} className={`btn btn-lg ${open ? "btn-primary" : "btn-outline"}`} style={{ marginTop: "auto" }}>Open session</Link>
      </div>
    </article>
  );
}

export function Today() {
  const d = useData();
  const { programs, today, store, me, base } = d;
  const todays = programs.flatMap((p) => sessionsOn(p, today).map((s) => ({ p, s }))).sort((a, b) => a.s.start.localeCompare(b.s.start));
  const running = new Set(todays.map((x) => x.p.id)).size;
  const coming = sessionsBetween(programs, addDays(today, 1), addDays(today, 7)).slice(0, 6);
  const others = programs.filter((p) => !todays.some((x) => x.p.id === p.id));
  const byId = Object.fromEntries(store.programs.map((p) => [p.id, p]));
  const reviews = store.reviews.filter((r) => !r.resolved).length;
  const overrides = store.visits.filter((v) => v.override && !v.override.resolvedBy && !v.voided && d.canSee(v.programId)).length;

  return (
    <main className="page">
      <div>
        <h1 className="page-title">{longDate(today)}</h1>
        <p className="page-sub">
          {running ? `${running} program${running === 1 ? "" : "s"} running today. Tap one to open its session.` : "Nothing scheduled today. Other programs are below."}
        </p>
      </div>

      {todays.length > 0 && (
        <section className="grid-3" aria-label="Today's sessions">
          {todays.map(({ p, s }) => <SessionCard key={`${p.id}-${s.start}`} program={p} session={s} />)}
        </section>
      )}

      <section className={me.role === "admin" ? "split-32" : ""}>
        <div className="card pad">
          <h2 className="section-title" style={{ marginBottom: 14 }}>Next 7 days</h2>
          {coming.length === 0 && <p className="muted">Nothing in the next 7 days.</p>}
          {coming.map((s) => (
            <div className="list-line" key={`${s.programId}-${s.date}-${s.start}`}>
              <strong style={{ width: 92, flex: "none" }}>{shortDate(s.date).replace(/^(\w+) /, "$1 ")}</strong>
              <span className="row" style={{ flex: 1, gap: 8 }}><span className="cdot" style={{ background: colorOf(byId[s.programId]), width: 10, height: 10 }} />{byId[s.programId].name}</span>
              <span className="muted">{formatRange(s, true)}</span>
            </div>
          ))}
        </div>
        {me.role === "admin" && (
          <div className="card pad">
            <h2 className="section-title" style={{ marginBottom: 4 }}>Needs attention</h2>
            <p className="muted small" style={{ marginBottom: 14 }}>Only admins see this.</p>
            <div className="stack" style={{ gap: 10 }}>
              {reviews > 0 && <Link className="attn attn-warn" href={`${base}/admin#review`}><span>{reviews} payment{reviews === 1 ? "" : "s"} need review</span><span aria-hidden="true">›</span></Link>}
              {overrides > 0 && <Link className="attn attn-bad" href={`${base}/admin#review`}><span>{overrides} override{overrides === 1 ? "" : "s"} to follow up</span><span aria-hidden="true">›</span></Link>}
              {reviews + overrides === 0 && <div className="attn attn-ok">All caught up</div>}
            </div>
          </div>
        )}
      </section>

      {others.length > 0 && (
        <section className="card pad">
          <h2 className="section-title" style={{ marginBottom: 4 }}>Other programs</h2>
          <p className="muted small" style={{ marginBottom: 10 }}>Not scheduled today. You can still open a session for a catch-up day. Programs with nothing coming up have no button.</p>
          {others.map((p) => {
            const next = sessionsBetween([p], addDays(today, 1), addDays(today, 120))[0];
            return (
              <div className="list-line" key={p.id}>
                <span className="cdot" style={{ background: colorOf(p) }} />
                <strong style={{ flex: 1 }}>{p.name}</strong>
                <span className="muted small">{next ? `Next: ${shortDate(next.date)}` : p.schedule ? "No upcoming sessions" : "No schedule set yet"}</span>
                {next && <Link className="btn" href={`${base}/session/${p.id}`}>Open session</Link>}
              </div>
            );
          })}
        </section>
      )}
    </main>
  );
}
