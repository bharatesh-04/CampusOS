"use client";

export default function ErrorPage({
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  return (
    <main className="auth-layout">
      <section className="auth-card">
        <p className="eyebrow">Unexpected error</p>
        <h1>CampusOS could not load this page</h1>
        <p>Your session and data are safe. Try loading the page again.</p>
        <button className="button button-primary" type="button" onClick={reset}>
          Try again
        </button>
      </section>
    </main>
  );
}
