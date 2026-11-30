"use client";
import type { ReactNode } from "react";
import { signIn, useOnline, useSession } from "@/lib/useData";

export function Gate({ children, adminOnly = false }: { children: ReactNode; adminOnly?: boolean }) {
  const s = useSession();
  const online = useOnline();
  if (!online)
    return (
      <main>
        <h1>No internet connection</h1>
        <p>The check-in app only works online. It will come back by itself when the connection returns.</p>
      </main>
    );
  if (s.state === "loading") return <main>Loading…</main>;
  if (s.state === "out")
    return (
      <main>
        <h1>DICES check-in</h1>
        <p>Staff only.</p>
        <button onClick={signIn}>Sign in with Google</button>
      </main>
    );
  if (s.state === "denied")
    return (
      <main>
        <h1>Not on the staff list</h1>
        <p>{s.email} hasn't been invited, so you've been signed out. Ask the admin to add you.</p>
        <button className="secondary" onClick={() => window.location.reload()}>Try another account</button>
      </main>
    );
  if (adminOnly && s.staff.role !== "admin") return <main><p>Admins only.</p></main>;
  return <>{children}</>;
}
