"use client";

import { useState } from "react";
import { AppShell } from "../../components/app-shell";

export default function FacilitiesPage() {
  const [notice, setNotice] = useState("");
  return (
    <AppShell>
      <div className="page-heading">
        <div><p className="eyebrow">Campus operations</p><h1>Facilities</h1></div>
        <button className="button button-primary" type="button" onClick={() => setNotice("Room creation dialog opened.")}>Add room</button>
      </div>
      {notice && <div className="inline-toast" role="status">{notice}</div>}
      <section className="kpi-grid">
        <article className="kpi-card"><span>Buildings</span><strong>8</strong><small>Across campus</small></article>
        <article className="kpi-card"><span>Rooms</span><strong>80</strong><small>72 active</small></article>
        <article className="kpi-card"><span>Equipment</span><strong>120</strong><small>8 on maintenance</small></article>
        <article className="kpi-card"><span>Utilization</span><strong>72%</strong><small>This week</small></article>
      </section>
    </AppShell>
  );
}
