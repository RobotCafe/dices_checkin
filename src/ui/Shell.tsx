"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";
import { longDate, formatTime } from "@/lib/schedule";
import { bcClock } from "@/lib/schedule";
import { useData } from "./data";
import { initials } from "./derive";

export function DemoBar() {
  const { demo, base, now } = useData();
  if (!demo) return null;
  const { date, minutes } = bcClock(now);
  const hhmm = `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
  return (
    <div className="demo-bar" role="region" aria-label="Demo controls">
      <span>
        <strong>Demo with made-up families.</strong> Pretend it&apos;s {longDate(date)}, {formatTime(hhmm, true)}. Nothing is saved.
      </span>
      <span className="row wrap" style={{ gap: 12 }}>
        <span>Signed in as</span>
        <span className="seg">
          <button aria-pressed={demo.role === "admin"} onClick={() => demo.setRole("admin")}>Admin</button>
          <button aria-pressed={demo.role === "lead"} onClick={() => demo.setRole("lead")}>Program lead</button>
        </span>
        <Link href={`${base}/login`}>Sign-in screen</Link>
        <Link href={`${base}/public-calendar`}>Public calendar</Link>
        <button className="linkbtn" onClick={demo.reset}>Start over</button>
      </span>
    </div>
  );
}

export function Shell({ children }: { children: ReactNode }) {
  const { me, base } = useData();
  const path = usePathname() ?? "";
  const admin = me.role === "admin";
  const items = [
    { href: base, label: "Today", on: path === base || path.startsWith(`${base}/session`) },
    { href: `${base}/programs`, label: "Programs", on: path.startsWith(`${base}/programs`) },
    { href: `${base}/calendar`, label: "Calendar", on: path.startsWith(`${base}/calendar`) },
    { href: `${base}/people`, label: "People", on: path.startsWith(`${base}/people`) },
    ...(admin ? [{ href: `${base}/reports`, label: "Reports", on: path.startsWith(`${base}/reports`) }] : []),
    ...(admin ? [{ href: `${base}/admin`, label: "Admin", on: path.startsWith(`${base}/admin`) }] : []),
  ];
  const roleLabel = admin ? "Admin" : me.programIds ? "Program lead" : "Staff";
  return (
    <>
      <header className="topbar">
        <div className="topbar-left">
          <Link href={base} className="brand"><span className="tile" aria-hidden="true">D</span><strong>DICES check-in</strong></Link>
          <nav className="nav" aria-label="Main">
            {items.map((i) => (
              <Link key={i.href} href={i.href} aria-current={i.on ? "page" : undefined}>{i.label}</Link>
            ))}
          </nav>
        </div>
        <div className="who">
          <div className="who-text">
            <div>{me.name}</div>
            <div className="who-role"><span className="dot" />Signed in · {roleLabel}</div>
          </div>
          <div className="avatar" aria-hidden="true" style={{ background: admin ? "#1F6B57" : "#6B4FA3" }}>{initials(me.name)}</div>
          <Link className="btn" href={`${base}/login`}>Sign out</Link>
        </div>
      </header>
      {children}
    </>
  );
}

export function SearchIcon({ size = 26 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="#1F6B57" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
      <circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" />
    </svg>
  );
}
export function InfoIcon() {
  return (
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#1E2A26" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
      <circle cx="12" cy="12" r="9" /><path d="M12 11v5M12 8h.01" />
    </svg>
  );
}
export function CheckIcon() {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#1F7A4D" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}
export function LockIcon() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" aria-hidden="true">
      <rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </svg>
  );
}

/** Short program name for tight spaces. */
export const pname = (p: { name: string; shortName?: string }) => p.shortName ?? p.name;

/** Program colour with a stable fallback. */
const PALETTE = ["#1F6B57", "#B34E14", "#2D6BA8", "#6B4FA3", "#8A6A00", "#A33A5C", "#1B7F8A", "#5F6B1F"];
export function colorOf(p: { id: string; color?: string }) {
  if (p.color) return p.color;
  let h = 0;
  for (const c of p.id) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  return PALETTE[h % PALETTE.length];
}
/** Light tint and dark text for a program pill. */
export function tintOf(hex: string) {
  const n = parseInt(hex.slice(1), 16);
  const [r, g, b] = [(n >> 16) & 255, (n >> 8) & 255, n & 255];
  const mix = (c: number, w: number, t: number) => Math.round(c * w + t * (1 - w));
  const bg = `rgb(${mix(r, 0.14, 255)},${mix(g, 0.14, 255)},${mix(b, 0.14, 255)})`;
  const fg = `rgb(${mix(r, 0.7, 0)},${mix(g, 0.7, 0)},${mix(b, 0.7, 0)})`;
  return { bg, fg };
}

/** "10:15" in BC time from an ISO instant. */
export function bcTime(iso: string) {
  const { minutes } = bcClock(new Date(iso));
  return formatTime(`${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`);
}
