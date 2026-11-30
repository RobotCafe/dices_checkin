"use client";
// The one interface the screens use. The demo provides it from memory; the live app will provide it from Firestore.
import { createContext, useContext } from "react";
import type { Person, Program } from "@/lib/types";
import type { InviteTemplate, Me, Store } from "./store";

export type CheckInResult = { ok: true; message: string; visitId: string } | { ok: false; message: string };

export interface DataApi {
  store: Store;
  me: Me;
  now: Date;
  today: string;
  /** Base path for links: "/demo" in the demo. */
  base: string;
  /** Programs this person may see (admin and unscoped staff: all, not archived). */
  programs: Program[];
  canSee: (programId: string) => boolean;
  checkIn: (person: Person, program: Program, overrideReason?: string) => CheckInResult;
  checkOut: (visitId: string, auto?: boolean) => void;
  undo: (visitId: string) => void;
  addHeadcount: (programId: string, by: 1 | -1) => void;
  setAccess: (email: string, programIds: string[] | null) => void;
  invite: (input: { email: string; name: string; role: "admin" | "staff"; programIds: string[] | null }) => string;
  resendInvite: (email: string) => string;
  removeStaff: (email: string) => void;
  resolveOverride: (visitId: string) => void;
  resolveReview: (id: string) => void;
  saveTemplate: (t: InviteTemplate) => void;
  /** Demo only: switch who is signed in, and start over. */
  demo?: { role: "admin" | "lead"; setRole: (r: "admin" | "lead") => void; reset: () => void };
}

export const DataContext = createContext<DataApi | null>(null);

export function useData(): DataApi {
  const d = useContext(DataContext);
  if (!d) throw new Error("useData outside a data provider");
  return d;
}

/** Fills the invite template's placeholders. */
export function fillTemplate(t: InviteTemplate, v: { name: string; programs: string; link: string; email: string; inviter: string }) {
  const fill = (s: string) =>
    s.replace(/\{(name|programs|link|email|inviter)\}/g, (_, k: keyof typeof v) => v[k]);
  return { subject: fill(t.subject), body: fill(t.body) };
}
