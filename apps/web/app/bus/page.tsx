"use client";

import { useMemo, useState } from "react";
import { Download, MoreHorizontal, Search } from "lucide-react";
import { AppShell } from "../../components/app-shell";

const demoBuses = [
  { id: "1", busNumber: "BUS-01", route: "North Campus", driver: "Raj Kumar", capacity: 48, status: "IN_SERVICE" },
  { id: "2", busNumber: "BUS-02", route: "City Central", driver: "Suresh Patil", capacity: 52, status: "IN_SERVICE" },
  { id: "3", busNumber: "BUS-03", route: "Airport Link", driver: "Unassigned", capacity: 40, status: "MAINTENANCE" },
  { id: "4", busNumber: "BUS-04", route: "South Campus", driver: "Vijay Singh", capacity: 48, status: "IN_SERVICE" },
];

export default function BusPage() {
  const [search, setSearch] = useState("");
  const [dialogOpen, setDialogOpen] = useState(false);
  const [notice, setNotice] = useState("");
  const buses = useMemo(
    () => demoBuses.filter((bus) =>
      `${bus.busNumber} ${bus.route} ${bus.driver}`.toLowerCase().includes(search.toLowerCase())),
    [search]
  );

  function exportBuses() {
    const csv = ["bus_number,route,driver,capacity,status", ...buses.map((bus) =>
      [bus.busNumber, bus.route, bus.driver, bus.capacity, bus.status].join(",")
    )].join("\n");
    const url = URL.createObjectURL(new Blob([csv], { type: "text/csv" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = "campus-buses.csv";
    link.click();
    URL.revokeObjectURL(url);
  }

  return (
    <AppShell>
      <div className="page-heading">
        <div><p className="eyebrow">Campus transport</p><h1>Bus management</h1></div>
        <button className="button button-primary" type="button" onClick={() => setDialogOpen(true)}>Add bus</button>
      </div>
      <section className="kpi-grid">
        <article className="kpi-card"><span>Total buses</span><strong>12</strong><small>Campus fleet</small></article>
        <article className="kpi-card"><span>In service</span><strong>9</strong><small>2 on standby</small></article>
        <article className="kpi-card"><span>Active routes</span><strong>6</strong><small>Morning and evening</small></article>
        <article className="kpi-card"><span>Passengers today</span><strong>486</strong><small>Across all trips</small></article>
      </section>
      <section className="data-panel" style={{ marginTop: 16 }}>
        <div className="table-toolbar">
          <label className="table-search"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search buses or routes…" /></label>
          <button className="button button-secondary" type="button" onClick={exportBuses}><Download size={16} /> Export</button>
        </div>
        <div className="table-scroll">
          <table>
            <thead><tr><th>Bus number</th><th>Route</th><th>Driver</th><th>Capacity</th><th>Status</th><th><span className="sr-only">Actions</span></th></tr></thead>
            <tbody>
              {buses.map((bus) => (
                <tr key={bus.id}>
                  <td><strong>{bus.busNumber}</strong></td><td>{bus.route}</td><td>{bus.driver}</td><td>{bus.capacity}</td>
                  <td><span className={`status-badge ${bus.status === "MAINTENANCE" ? "leave" : ""}`}>{bus.status.replace("_", " ")}</span></td>
                  <td><button className="icon-button" type="button" aria-label={`Actions for ${bus.busNumber}`} onClick={() => setNotice(`Actions opened for ${bus.busNumber}.`)}><MoreHorizontal size={16} /></button></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <footer className="table-footer"><span>{buses.length} buses shown</span></footer>
      </section>
      {notice && <div className="inline-toast" role="status">{notice}</div>}
      {dialogOpen && (
        <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setDialogOpen(false); }}>
          <form className="action-dialog" onSubmit={(event) => { event.preventDefault(); setDialogOpen(false); setNotice("Bus draft created."); }}>
            <h2>Add bus</h2>
            <label>Bus number<input name="busNumber" required placeholder="BUS-13" /></label>
            <label>Route<select><option>North Campus</option><option>South Campus</option><option>City Central</option><option>Airport Link</option></select></label>
            <label>Driver<input name="driver" placeholder="Driver name" /></label>
            <label>Capacity<input name="capacity" type="number" min="1" defaultValue="48" required /></label>
            <label>Status<select><option>IN_SERVICE</option><option>MAINTENANCE</option><option>OUT_OF_SERVICE</option></select></label>
            <div className="dialog-actions"><button className="button button-secondary" type="button" onClick={() => setDialogOpen(false)}>Cancel</button><button className="button button-primary" type="submit">Create bus</button></div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
