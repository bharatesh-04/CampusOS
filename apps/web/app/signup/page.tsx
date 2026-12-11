"use client";

import { useMutation } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { ApiError, api } from "../../lib/api";
import type { SignupRole } from "../../lib/api";

const signupRoles: SignupRole[] = ["STUDENT", "FACULTY", "STAFF", "GUARDIAN", "ALUMNI", "ADMIN"];

function isSignupRole(value: string): value is SignupRole {
  return signupRoles.some((role) => role === value);
}

export default function SignupPage() {
  const [error, setError] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [submittedMessage, setSubmittedMessage] = useState("");
  const mutation = useMutation({
    mutationFn: api.signup,
    onSuccess: (response) => {
      setSubmittedMessage(response.message);
      setSubmitted(true);
    },
    onError: (reason) => {
      setError(
        reason instanceof ApiError
          ? reason.message
          : reason instanceof TypeError
            ? "Could not reach the CampusOS API. Check that the API is running and accessible, then try again."
            : "Unable to submit signup request"
      );
    },
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const form = new FormData(event.currentTarget);
    const password = String(form.get("password") || "");
    const role = String(form.get("role") || "");
    if (password !== String(form.get("confirmPassword") || "")) {
      setError("Passwords do not match");
      return;
    }
    if (!isSignupRole(role)) {
      setError("Choose a valid campus role");
      return;
    }

    mutation.mutate({
      tenantCode: String(form.get("tenantCode") || ""),
      displayName: String(form.get("displayName") || ""),
      email: String(form.get("email") || ""),
      password,
      role,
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
        {submitted ? (
          <div>
            <p className="eyebrow">Signup complete</p>
            <h2>Thanks for signing up</h2>
            <p className="auth-message">{submittedMessage}</p>
            <a className="button button-primary auth-submit auth-link-button" href="/login">
              Back to sign in
            </a>
          </div>
        ) : (
          <>
            <div>
              <p className="eyebrow">Join your campus</p>
              <h2>Create an account</h2>
            </div>
            <form onSubmit={submit}>
              <label>
                Institution code
                <input name="tenantCode" required defaultValue="DEMO" autoComplete="organization" />
              </label>
              <label>
                Full name
                <input name="displayName" required maxLength={200} autoComplete="name" />
              </label>
              <label>
                Email address
                <input name="email" type="email" required maxLength={320} placeholder="you@campus.edu" autoComplete="email" />
              </label>
              <label>
                I am a
                <select name="role" required defaultValue="STUDENT">
                  <option value="STUDENT">Student (approval required)</option>
                  <option value="FACULTY">Faculty</option>
                  <option value="STAFF">Staff</option>
                  <option value="GUARDIAN">Guardian</option>
                  <option value="ALUMNI">Alumni</option>
                  <option value="ADMIN">Admin (requires approval)</option>
                </select>
              </label>
              <p className="auth-hint">
                You can sign in immediately after creating an account. Admin accounts require approval, and campus administrators control account permissions.
              </p>
              <label>
                Password
                <input name="password" type="password" required minLength={12} maxLength={128} autoComplete="new-password" />
              </label>
              <label>
                Confirm password
                <input name="confirmPassword" type="password" required minLength={12} maxLength={128} autoComplete="new-password" />
              </label>
              {error && <p className="form-error" role="alert">{error}</p>}
              <button className="button button-primary auth-submit" type="submit" disabled={mutation.isPending}>
                {mutation.isPending ? "Submitting…" : "Create account"}
              </button>
            </form>
            <p className="auth-switch">
              Already have an account? <a href="/login">Sign in</a>
            </p>
          </>
        )}
      </section>
    </main>
  );
}
