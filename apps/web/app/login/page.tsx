"use client";

import { useMutation } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { api, ApiError } from "../../lib/api";
import { useAuthStore } from "../../lib/auth-store";

export default function LoginPage() {
  const setSession = useAuthStore((state) => state.setSession);
  const [error, setError] = useState("");
  const mutation = useMutation({
    mutationFn: api.login,
    onSuccess: (session) => {
      setSession(session);
      window.location.href = "/dashboard";
    },
    onError: (reason) => {
      setError(reason instanceof ApiError ? reason.message : "Unable to sign in");
    },
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const form = new FormData(event.currentTarget);
    mutation.mutate({
      tenantCode: String(form.get("tenantCode") || ""),
      email: String(form.get("email") || ""),
      password: String(form.get("password") || ""),
    });
  }

  return (
    <main className="auth-layout">
      <section className="auth-brand">
        <div className="brand-mark">C</div>
        <h1>CampusOS</h1>
        <p>Smart campus operations, in one place.</p>
      </section>
      <section className="auth-card">
        <div>
          <p className="eyebrow">Welcome back</p>
          <h2>Sign in to your campus</h2>
        </div>
        <form onSubmit={submit}>
          <label>
            Institution code
            <input name="tenantCode" required defaultValue="DEMO" autoComplete="organization" />
          </label>
          <label>
            Email address
            <input name="email" type="email" required placeholder="you@campus.edu" autoComplete="email" />
          </label>
          <label>
            Password
            <input name="password" type="password" required minLength={8} autoComplete="current-password" />
          </label>
          {error && <p className="form-error" role="alert">{error}</p>}
          <button className="button button-primary auth-submit" type="submit" disabled={mutation.isPending}>
            {mutation.isPending ? "Signing in…" : "Sign in"}
          </button>
        </form>
        <p className="auth-switch">
          New to CampusOS? <a href="/signup">Create an account</a>
        </p>
      </section>
    </main>
  );
}
