"use client";
import { onAuthStateChanged, signInWithPopup, GoogleAuthProvider, signOut, type User } from "firebase/auth";
import { collection, doc, onSnapshot, query, where, type Query } from "firebase/firestore";
import { createContext, useContext, useEffect, useState, type ReactNode } from "react";
import { auth, db, wipeLocalData } from "./firebase";
import type { Headcount, Household, Pass, Person, Program, StaffMember, Visit } from "./types";

type Session =
  | { state: "loading" }
  | { state: "out" }
  | { state: "denied"; email: string }
  | { state: "in"; user: User; staff: StaffMember };

const Ctx = createContext<Session>({ state: "loading" });
export const useSession = () => useContext(Ctx);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [s, setS] = useState<Session>({ state: "loading" });
  useEffect(() => {
    let stopStaff = () => {};
    const stopAuth = onAuthStateChanged(auth, (user) => {
      stopStaff();
      // Keep the "not on the staff list" message after refuse() signs them out.
      if (!user?.email) return setS((prev) => (prev.state === "denied" ? prev : { state: "out" }));
      const email = user.email.toLowerCase();
      // Not staff (or removed by the admin): sign out and delete the device's offline copy, so nothing about
      // children stays on a shared Chromebook or a former staff member's phone.
      const refuse = () => {
        stopStaff();
        setS({ state: "denied", email });
        signOut(auth).finally(() => wipeLocalData().catch(() => {}));
      };
      // Live, so removal or a change of programs takes effect at once. Offline, the cached staff doc is used
      // (check-in must work without wifi); the server's answer wins as soon as the device is back online.
      stopStaff = onSnapshot(
        doc(db, "staff", email),
        { includeMetadataChanges: true },
        (snap) => {
          if (snap.exists()) setS({ state: "in", user, staff: snap.data() as StaffMember });
          else if (!snap.metadata.fromCache) refuse();
        },
        (err) => {
          if (err.code === "permission-denied") refuse();
        },
      );
    });
    return () => {
      stopStaff();
      stopAuth();
    };
  }, []);
  return <Ctx.Provider value={s}>{children}</Ctx.Provider>;
}

export const signIn = () => signInWithPopup(auth, new GoogleAuthProvider());
/** Sign out, delete this device's offline copy of the data, and start fresh. */
export async function logOut() {
  await signOut(auth);
  await wipeLocalData().catch(() => {}); // fails only if another tab of the app is still open
  window.location.reload();
}

/** Live query. Re-subscribes when `key` changes; pass null to skip. */
export function useQuery<T>(q: Query | null, key: string): T[] {
  const [rows, setRows] = useState<T[]>([]);
  useEffect(() => {
    setRows([]);
    if (!q) return;
    return onSnapshot(q, (snap) => setRows(snap.docs.map((d) => ({ id: d.id, ...d.data() }) as T)));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return rows;
}

/** Programs this staff member may work in (leads see only theirs). */
export function usePrograms(): Program[] {
  const s = useSession();
  const all = useQuery<Program>(collection(db, "programs"), "programs");
  if (s.state !== "in") return [];
  const scope = s.staff.role === "admin" ? null : s.staff.programIds ?? null;
  return all
    .filter((p) => !p.archived && (!scope || scope.includes(p.id)))
    .sort((a, b) => a.name.localeCompare(b.name));
}

/** Everything one program's check-in needs. Queries are per program so scoped leads stay within their rules. */
export function useProgramData(programId: string | null) {
  const k = programId ?? "";
  const people = useQuery<Person>(programId ? query(collection(db, "people"), where("programIds", "array-contains", programId), where("mergedInto", "==", null)) : null, "p" + k);
  const households = useQuery<Household>(programId ? query(collection(db, "households"), where("programIds", "array-contains", programId), where("mergedInto", "==", null)) : null, "h" + k);
  const passes = useQuery<Pass>(programId ? query(collection(db, "passes"), where("programId", "==", programId)) : null, "pa" + k);
  const visits = useQuery<Visit>(programId ? query(collection(db, "visits"), where("programId", "==", programId)) : null, "v" + k);
  const headcounts = useQuery<Headcount>(programId ? query(collection(db, "headcounts"), where("programId", "==", programId)) : null, "hc" + k);
  return { people, households, passes, visits, headcounts };
}
