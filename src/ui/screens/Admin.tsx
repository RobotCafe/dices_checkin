"use client";
import { useState } from "react";
import { monthDay } from "@/lib/schedule";
import { fillTemplate, useData } from "../data";
import { shortName } from "../derive";
import { colorOf, LockIcon, pname } from "../Shell";

export function AdminScreen() {
  const d = useData();
  const { store, me } = d;
  if (me.role !== "admin") {
    return <main className="page"><h1 className="page-title">Admins only</h1><p className="page-sub">Switch to Admin in the demo bar to see this page.</p></main>;
  }
  return (
    <main className="page" style={{ gap: 24 }}>
      <div>
        <h1 className="page-title">Admin</h1>
        <p className="page-sub">Only the admin sees this page. Nobody sees any program until they are added here.</p>
      </div>
      <AccessGrid />
      <div className="auto-grid">
        <InviteForm />
        <TemplateEditor />
      </div>
      <div className="auto-grid">
        <Review />
        <section className="card pad stack" style={{ gap: 12 }}>
          <h2 className="h2">Merge duplicates</h2>
          <p className="muted">When one child was registered twice. Visits and passes move to the record you keep.</p>
          <div className="field"><label htmlFor="mk">Keep</label><select id="mk" className="select">{store.people.slice(0, 30).map((p) => <option key={p.id}>{p.name}</option>)}</select></div>
          <div className="field"><label htmlFor="md">Merge into it</label><select id="md" className="select">{store.people.slice(1, 31).map((p) => <option key={p.id}>{p.name}</option>)}</select></div>
          <button className="btn btn-lg" onClick={() => window.alert("Demo: merging is switched off. The live app already has this.")}>Merge</button>
        </section>
      </div>
    </main>
  );
}

function AccessGrid() {
  const d = useData();
  const { store } = d;
  const progs = store.programs.filter((p) => !p.archived);
  const [msg, setMsg] = useState("");
  const toggle = (email: string, current: string[] | null, pid: string) => {
    const base = current ?? progs.map((p) => p.id);
    const next = base.includes(pid) ? base.filter((x) => x !== pid) : [...base, pid];
    d.setAccess(email, next.length === progs.length ? null : next);
  };
  return (
    <section className="card pad stack" style={{ gap: 14 }}>
      <div className="row wrap between" style={{ gap: 8, alignItems: "baseline" }}>
        <h2 className="h2">Staff and program access</h2>
        <span className="muted">Changes apply at once. Unticked programs are hidden from that person everywhere.</span>
      </div>
      {msg && <div className="toast" role="status"><span>{msg}</span><button onClick={() => setMsg("")}>Dismiss</button></div>}
      <div className="tbl-wrap">
        <table className="tbl" style={{ minWidth: 940 }}>
          <thead>
            <tr>
              <th>Person</th><th>Role</th><th className="c">All</th>
              {progs.map((p) => <th key={p.id} className="c"><span className="row" style={{ gap: 6, justifyContent: "center" }}><span className="cdot" style={{ background: colorOf(p), width: 10, height: 10 }} />{pname(p)}</span></th>)}
              <th><span className="sr">Actions</span></th>
            </tr>
          </thead>
          <tbody>
            {store.staff.map((m) => {
              const admin = m.role === "admin";
              const all = m.programIds === null;
              const lead = !admin && !all;
              return (
                <tr key={m.email}>
                  <td>
                    <strong>{m.name}</strong><div className="small muted">{m.email}</div>
                    {!admin && (m.lastInviteAt && m.lastInviteAt > "2027-02-15"
                      ? <div className="small" style={{ color: "var(--warn-ink)", fontWeight: 600 }}>Invited {monthDay(m.lastInviteAt.slice(0, 10))} · not signed in yet</div>
                      : <div className="small" style={{ color: "var(--ok-ink)", fontWeight: 600 }}>Invite sent {monthDay((m.lastInviteAt ?? "").slice(0, 10))}</div>)}
                  </td>
                  <td><span className={`pill ${admin ? "pill-here" : lead ? "" : "pill-plain"}`} style={lead ? { background: "#ECE6F6", color: "#432C78" } : undefined}>{admin ? "Admin" : lead ? "Program lead" : "Staff"}</span></td>
                  {admin ? <td colSpan={progs.length + 1} className="c muted">Sees everything</td> : (
                    <>
                      <td className="c"><input type="checkbox" checked={all} aria-label={`${m.name}: all programs`} onChange={() => d.setAccess(m.email, all ? [] : null)} /></td>
                      {progs.map((p) => (
                        <td key={p.id} className="c"><input type="checkbox" checked={all || (m.programIds ?? []).includes(p.id)} aria-label={`${m.name}: ${p.name}`} onChange={() => toggle(m.email, m.programIds ?? null, p.id)} /></td>
                      ))}
                    </>
                  )}
                  <td className="r" style={{ whiteSpace: "nowrap" }}>
                    {admin ? <span className="row small" style={{ gap: 6, fontWeight: 700, color: "var(--muted-strong)", justifyContent: "flex-end" }}><LockIcon />Protected</span> : (
                      <>
                        <button className="btn" onClick={() => setMsg(d.resendInvite(m.email))}>Resend</button>{" "}
                        <button className="btn btn-danger-outline" onClick={() => { if (window.confirm(`Remove ${m.name}? They lose access at once.`)) d.removeStaff(m.email); }}>Remove</button>
                      </>
                    )}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="small muted">Try it: switch to “Program lead” in the demo bar to see the app as Sam Taylor, with only the ticked programs.</p>
    </section>
  );
}

function InviteForm() {
  const d = useData();
  const progs = d.store.programs.filter((p) => !p.archived);
  const [email, setEmail] = useState("");
  const [name, setName] = useState("");
  const [role, setRole] = useState<"staff" | "lead" | "admin">("staff");
  const [picked, setPicked] = useState<string[]>([]);
  const [msg, setMsg] = useState("");
  return (
    <form className="card pad stack" style={{ gap: 14 }} onSubmit={(e) => {
      e.preventDefault();
      const r = d.invite({ email, name, role: role === "admin" ? "admin" : "staff", programIds: role === "admin" ? null : picked.length === progs.length ? null : picked });
      setMsg(r);
      if (r.startsWith("Added")) { setEmail(""); setName(""); setPicked([]); }
    }}>
      <h2 className="h2">Invite staff</h2>
      <div className="field"><label htmlFor="ie">Google email</label><input id="ie" className="input" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="name@gmail.com" required /></div>
      <div className="field"><label htmlFor="in">Name</label><input id="in" className="input" value={name} onChange={(e) => setName(e.target.value)} placeholder="First and last name" /></div>
      <div className="field"><label htmlFor="ir">Role</label>
        <select id="ir" className="select" value={role} onChange={(e) => setRole(e.target.value as typeof role)}>
          <option value="staff">Staff</option><option value="lead">Program lead</option><option value="admin">Admin</option>
        </select>
      </div>
      {role !== "admin" && (
        <fieldset style={{ border: 0, padding: 0, margin: 0 }} className="stack">
          <legend style={{ fontWeight: 700, marginBottom: 6 }}>Programs they can see</legend>
          {progs.map((p) => (
            <label className="check" key={p.id}><input type="checkbox" checked={picked.includes(p.id)} onChange={() => setPicked((x) => (x.includes(p.id) ? x.filter((y) => y !== p.id) : [...x, p.id]))} />{p.name}</label>
          ))}
        </fieldset>
      )}
      <button type="submit" className="btn btn-lg btn-primary">Add and send invite</button>
      {msg && <p className={msg.startsWith("Added") ? "pill pill-ok" : "error"} role="status" style={{ whiteSpace: "normal" }}>{msg}</p>}
      <p className="small muted">Sent from checkin@dices.ca through Resend. If sending fails, they&apos;re still added and you can resend or copy the text.</p>
    </form>
  );
}

function TemplateEditor() {
  const d = useData();
  const [t, setT] = useState(d.store.inviteTemplate);
  const [saved, setSaved] = useState(false);
  const preview = fillTemplate(t, { name: "Jamie", programs: "Growing Up Denman", link: "checkin.dices.ca", email: "jamie.example@gmail.com", inviter: d.me.name });
  return (
    <section className="card pad stack" style={{ gap: 14 }}>
      <h2 className="h2">Invite email</h2>
      <div className="field"><label htmlFor="es">Subject</label><input id="es" className="input" value={t.subject} onChange={(e) => { setT({ ...t, subject: e.target.value }); setSaved(false); }} /></div>
      <div className="field">
        <label htmlFor="eb">Message</label>
        <textarea id="eb" className="textarea" value={t.body} onChange={(e) => { setT({ ...t, body: e.target.value }); setSaved(false); }} />
        <span className="small muted">Placeholders: {"{name} {programs} {link} {email} {inviter}"}</span>
      </div>
      <div style={{ background: "var(--ground)", border: "1px solid var(--line-soft)", borderRadius: 14, padding: 16 }} className="stack">
        <div className="label-caps" style={{ marginBottom: 8 }}>Preview</div>
        <div style={{ background: "#fff", borderRadius: 10, overflow: "hidden", border: "1px solid var(--line-soft)" }}>
          <div style={{ background: "var(--primary)", color: "#fff", padding: "14px 16px", fontWeight: 800 }}>{preview.subject}</div>
          <div style={{ padding: 16, lineHeight: 1.5, whiteSpace: "pre-line" }}>{preview.body}</div>
        </div>
      </div>
      <button className="btn btn-lg" onClick={() => { d.saveTemplate(t); setSaved(true); }}>{saved ? "Saved" : "Save template"}</button>
    </section>
  );
}

function Review() {
  const d = useData();
  const { store } = d;
  const overrides = store.visits.filter((v) => v.override && !v.override.resolvedBy && !v.voided).sort((a, b) => b.checkInAt.localeCompare(a.checkInAt));
  const reviews = store.reviews.filter((r) => !r.resolved);
  const name = (id: string) => shortName(store.people.find((p) => p.id === id)?.name ?? "");
  const prog = (id: string) => store.programs.find((p) => p.id === id)?.name ?? "";
  return (
    <section id="review" className="card pad stack" style={{ gap: 12 }}>
      <h2 className="h2">Needs review</h2>
      {reviews.length + overrides.length === 0 && <div className="attn attn-ok">All caught up</div>}
      {reviews.map((r) => (
        <div key={r.id} className="attn attn-warn" style={{ gap: 12 }}>
          <div><strong>{r.title} · {monthDay(r.date)}</strong><div className="small" style={{ fontWeight: 500 }}>{r.reason}</div></div>
          <button className="btn" onClick={() => d.resolveReview(r.id)}>Mark checked</button>
        </div>
      ))}
      {overrides.map((v) => (
        <div key={v.id} className="attn attn-bad" style={{ gap: 12 }}>
          <div><strong>Override · {name(v.personId)} · {prog(v.programId)} · {monthDay(v.sessionDate)}</strong><div className="small" style={{ fontWeight: 500 }}>“{v.override!.reason}”</div></div>
          <button className="btn btn-danger-outline" onClick={() => d.resolveOverride(v.id)}>Mark followed up</button>
        </div>
      ))}
    </section>
  );
}
