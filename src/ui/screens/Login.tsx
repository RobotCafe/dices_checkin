"use client";
import Link from "next/link";
import { useData } from "../data";

function GoogleMark() {
  return (
    <svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M22.6 12.2c0-.7-.1-1.4-.2-2H12v3.9h5.9a5 5 0 0 1-2.2 3.3v2.7h3.6c2.1-1.9 3.3-4.8 3.3-7.9z" />
      <path fill="#34A853" d="M12 23c3 0 5.5-1 7.3-2.7l-3.6-2.7c-1 .7-2.2 1.1-3.7 1.1-2.9 0-5.3-1.9-6.2-4.5H2.1v2.8A11 11 0 0 0 12 23z" />
      <path fill="#FBBC05" d="M5.8 14.2a6.6 6.6 0 0 1 0-4.3V7.1H2.1a11 11 0 0 0 0 9.9z" />
      <path fill="#EA4335" d="M12 5.4c1.6 0 3.1.6 4.2 1.7l3.2-3.2A11 11 0 0 0 2.1 7.1l3.7 2.8C6.7 7.3 9.1 5.4 12 5.4z" />
    </svg>
  );
}

/** Sign-in screen, and what someone who isn't on the staff list sees. */
export function LoginScreen() {
  const { base } = useData();
  return (
    <div className="login">
      <div className="stack" style={{ gap: 10, width: "100%", maxWidth: 440 }}>
        <div className="label-caps">Signed out</div>
        <section className="login-card">
          <div className="login-tile" aria-hidden="true">D</div>
          <div>
            <h1 style={{ fontSize: 28, fontWeight: 800, letterSpacing: "-0.4px" }}>DICES check-in</h1>
            <p className="muted" style={{ marginTop: 6, fontSize: 17 }}>Staff only</p>
          </div>
          <Link href={base} className="btn btn-lg btn-block"><GoogleMark />Sign in with Google</Link>
          <p className="muted">Use the Google account your admin invited.</p>
        </section>
      </div>
      <div className="stack" style={{ gap: 10, width: "100%", maxWidth: 440 }}>
        <div className="label-caps">Not on the staff list</div>
        <section className="login-card">
          <div className="login-tile" aria-hidden="true">D</div>
          <div>
            <h1 style={{ fontSize: 26, fontWeight: 800, letterSpacing: "-0.4px" }}>Not on the staff list</h1>
            <p style={{ marginTop: 10, fontSize: 16, lineHeight: 1.5, color: "var(--muted-strong)" }}>
              <strong style={{ color: "var(--ink)" }}>jamie.example@gmail.com</strong> hasn&apos;t been invited, so you&apos;ve been signed out. Ask the admin to add you.
            </p>
          </div>
          <div className="attn attn-warn" style={{ fontSize: 14, textAlign: "left" }}>Nothing is shown until the admin adds this exact Google address and picks which programs it can see.</div>
          <Link href={`${base}/login`} className="btn btn-lg btn-block">Try another account</Link>
        </section>
        <Link href={base} className="small" style={{ alignSelf: "center", marginTop: 8 }}>Back to the demo</Link>
      </div>
    </div>
  );
}
