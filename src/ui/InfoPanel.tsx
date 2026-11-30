"use client";
import Link from "next/link";
import { useEffect, useRef } from "react";
import { decideCheckIn } from "@/lib/passes";
import { monthDay, MONTHS } from "@/lib/schedule";
import type { Person, Program } from "@/lib/types";
import { useData } from "./data";
import { ageText, notesFor, passSummary, shortName } from "./derive";
import { CheckIcon, colorOf } from "./Shell";
import { PASS_LABEL } from "./store";

const fullDate = (d: string) => {
  const [y, m, day] = d.split("-").map(Number);
  return `${MONTHS[m - 1]} ${day}, ${y}`;
};

export function InfoPanel({ person, program, onClose, onCheckIn, onCheckOut, onOpen }: {
  person: Person; program: Program; onClose: () => void;
  onCheckIn: (p: Person) => void; onCheckOut: (visitId: string) => void; onOpen: (p: Person) => void;
}) {
  const { store, today, me, base } = useData();
  const closeRef = useRef<HTMLButtonElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    closeRef.current?.focus();
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
      if (e.key === "Tab" && panelRef.current) {
        const f = panelRef.current.querySelectorAll<HTMLElement>("a[href], button:not([disabled])");
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose, person.id]);

  const h = store.households.find((x) => x.id === person.householdId);
  const { best, visits } = passSummary(store, person, program, today);
  const notes = notesFor(store, person, program.id);
  const guardian = store.passes.some((p) => p.personId === person.id && p.programId === program.id && p.guardianConfirmed);
  const age = ageText(person.birthDate, today);
  const siblings = store.people.filter((p) => p.householdId === person.householdId && p.id !== person.id && p.programIds.includes(program.id));
  const d = decideCheckIn(person, program, store.passes, store.visits, today);
  const isAdult = !person.birthDate && program.freeUnderAge === null;
  const self = h && h.contactName === person.name;

  let passBox = <div className="passbox bad"><strong style={{ fontSize: 18 }}>No pass on file</strong><div className="small" style={{ marginTop: 6 }}>Buy one in Zeffy, or check in by override.</div></div>;
  if (best) {
    const { pass, st } = best;
    const used = st.punchesUsed;
    passBox = (
      <div className={`passbox${st.usable ? "" : " bad"}`}>
        <div className="row between" style={{ alignItems: "baseline" }}>
          <strong style={{ fontSize: 18 }}>{PASS_LABEL[pass.kind]}</strong>
          <span style={{ fontWeight: 700 }}>{pass.kind === "punch" ? `${st.punchesLeft} of ${pass.punchesTotal} left` : st.usable ? "Valid" : st.reason}</span>
        </div>
        {pass.kind === "punch" && pass.punchesTotal && (
          <div className="punches" aria-hidden="true">
            {Array.from({ length: pass.punchesTotal }, (_, i) => <div key={i} className={i < used ? "used" : ""} />)}
          </div>
        )}
        <div className="small" style={{ lineHeight: 1.5, marginTop: pass.kind === "punch" ? 0 : 6 }}>
          Valid to {fullDate(pass.validThrough)} · bought {monthDay(pass.purchasedAt.slice(0, 10))} · {visits.length} visit{visits.length === 1 ? "" : "s"}{visits[0] ? `, last on ${monthDay(visits[0].sessionDate)}` : ""}
        </div>
      </div>
    );
  }

  return (
    <>
      <div className="backdrop" onClick={onClose} />
      <div className="drawer" role="dialog" aria-modal="true" aria-labelledby="info-name" ref={panelRef}>
        <div className="drawer-head">
          <div>
            <h2 id="info-name" style={{ fontSize: 26, fontWeight: 800, letterSpacing: "-0.4px" }}>{person.name}</h2>
            <div className="row muted" style={{ gap: 8, marginTop: 4, fontSize: 15 }}><span className="cdot" style={{ background: colorOf(program), width: 10, height: 10 }} />{program.name}{age !== null ? ` · age ${age}` : ""}</div>
          </div>
          <button ref={closeRef} className="icon-btn sm" onClick={onClose} aria-label="Close" style={{ fontSize: 24 }}>×</button>
        </div>
        <div className="drawer-body">
          {passBox}

          <section>
            <h3 className="label-caps" style={{ marginBottom: 8 }}>{isAdult ? "Person" : "Child"}</h3>
            <div className="kv"><span>Full name</span><strong style={{ textAlign: "right" }}>{person.name}</strong></div>
            {person.birthDate && <div className="kv"><span>Birth date</span><strong style={{ textAlign: "right" }}>{fullDate(person.birthDate)} · age {age}</strong></div>}
            <div className="kv" style={{ alignItems: "flex-start" }}>
              <span>Dietary</span>
              <span className="row wrap" style={{ gap: 6, justifyContent: "flex-end" }}>
                {person.dietary?.length ? person.dietary.map((x) => <span key={x} className="diet">{x}</span>) : <span className="muted">None given</span>}
              </span>
            </div>
          </section>

          {h && (
            <section>
              <h3 className="label-caps" style={{ marginBottom: 8 }}>{self ? "Contact" : "Caregiver"}</h3>
              {!self && <div className="kv"><span>Name</span><strong>{h.contactName}</strong></div>}
              <div className="kv"><span>Phone</span>{h.phone ? <a href={`tel:${h.phone.replace(/\s/g, "")}`} style={{ fontWeight: 700 }}>{h.phone}</a> : <span className="muted">Not given</span>}</div>
              <div className="kv"><span>Email</span><a href={`mailto:${h.email}`} style={{ fontWeight: 700, overflowWrap: "anywhere" }}>{h.email}</a></div>
              {guardian && <div className="kv" style={{ justifyContent: "flex-start", gap: 8, color: "var(--primary-dark)", fontWeight: 600 }}><CheckIcon />Confirmed at registration: caregiver stays and takes part</div>}
            </section>
          )}

          {siblings.length > 0 && (
            <section className="phone-hide">
              <h3 className="label-caps" style={{ marginBottom: 8 }}>Same household</h3>
              <div className="stack" style={{ gap: 8 }}>
                {siblings.map((s) => {
                  const a = ageText(s.birthDate, today);
                  const free = a !== null && program.freeUnderAge !== null && a < program.freeUnderAge;
                  return (
                    <button key={s.id} className="btn" style={{ justifyContent: "space-between", minHeight: 48, fontWeight: 400 }} onClick={() => onOpen(s)}>
                      <span><strong>{shortName(s.name)}</strong>{a !== null ? ` · age ${a}` : ""}</span>
                      <span className="small muted">{free ? `under ${program.freeUnderAge}, no punch used` : "open"} ›</span>
                    </button>
                  );
                })}
              </div>
            </section>
          )}

          <section>
            <h3 className="label-caps" style={{ marginBottom: 8 }}>Notes</h3>
            {notes.length === 0 && <p className="muted">No notes from registration.</p>}
            <div className="stack" style={{ gap: 8 }}>
              {notes.map((n) => (
                <div className="note" key={n.text}>{n.text}<div className="small muted" style={{ marginTop: 4 }}>From registration (Zeffy, “Other notes”) · {monthDay(n.at.slice(0, 10))}</div></div>
              ))}
            </div>
            <p className="small muted" style={{ marginTop: 8 }}>Notes come from the Zeffy form when a pass is bought.</p>
          </section>
        </div>
        <div className="drawer-foot">
          {d.kind === "already-here"
            ? <button className="btn btn-lg btn-block" onClick={() => onCheckOut(d.visit.id)}>Check out</button>
            : <button className="btn btn-lg btn-primary btn-block" onClick={() => onCheckIn(person)}>{d.kind === "no-pass" ? "Check in by override…" : "Check in"}</button>}
          <div className="row between small muted wrap" style={{ gap: 8 }}>
            <span>Only staff of this program can see this</span>
            {me.role === "admin" && <Link href={`${base}/people`}>Edit details (admin)</Link>}
          </div>
        </div>
      </div>
    </>
  );
}
