"use client";

import { useState } from "react";
import { AppShell } from "../../components/app-shell";

export default function PeoplePage() {
  const [notice, setNotice] = useState("");
  return (
    <AppShell>
      <div className="page-heading">
        <div><p className="eyebrow">Community</p><h1>People</h1></div>
        <button className="button button-primary" type="button" onClick={() => setNotice("Person creation dialog opened.")}>Add person</button>
      </div>
      {notice && <div className="inline-toast" role="status">{notice}</div>}
      <section className="admin-grid">
        {["Faculty", "Staff", "Guardians"].map((group) => (
          <article className="panel" key={group}>
            <header><div><p className="panel-eyebrow">Directory</p><h2>{group}</h2></div></header>
            <div className="admin-list">
              <a href="/students"><strong>Browse {group.toLowerCase()}</strong><span>Open directory</span></a>
            </div>
          </article>
        ))}
      </section>
    </AppShell>
  );
}
