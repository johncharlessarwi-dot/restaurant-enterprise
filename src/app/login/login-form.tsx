"use client";

import { FormEvent, useState } from "react";
import Link from "next/link";

export default function LoginForm() {
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    setBusy(true);
    const form = new FormData(event.currentTarget);
    try {
      const response = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          organizationSlug: form.get("organizationSlug"),
          email: form.get("email"),
          password: form.get("password"),
          branchId: form.get("branchId") || undefined
        })
      });
      const result = await response.json();
      if (!response.ok) {
        setError(result.error || "Unable to sign in.");
        return;
      }
      window.location.assign("/");
    } catch {
      setError("Network error. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return <main className="login-wrap">
    <section className="login-card">
      <Link href="/" className="brand">RESTAURANT <span>ENTERPRISE</span></Link>
      <p className="eyebrow" style={{marginTop:38}}>SECURE WORKSPACE</p>
      <h1 style={{fontSize:30}}>Welcome back</h1>
      <p className="subtle">Sign in with your organization account.</p>
      <form onSubmit={submit} className="login-form">
        <label>Organization slug<input name="organizationSlug" autoComplete="organization" placeholder="your-restaurant" required pattern="[a-z0-9-]+" maxLength={80}/></label>
        <label>Email address<input name="email" type="email" autoComplete="username" placeholder="name@restaurant.com" required maxLength={254}/></label>
        <label>Password<input name="password" type="password" autoComplete="current-password" required maxLength={128}/></label>
        <label>Branch ID <span className="subtle">(only if your account has multiple branches)</span><input name="branchId" placeholder="Optional branch identifier"/></label>
        {error && <p role="alert" className="login-error">{error}</p>}
        <button disabled={busy} type="submit">{busy ? "Signing in…" : "Sign in securely"}</button>
      </form>
      <p className="subtle" style={{fontSize:11,marginTop:24}}>Access is provided by your restaurant administrator. Public registration is disabled.</p>
    </section>
  </main>;
}
