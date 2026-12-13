"use client";

import { useEffect, useState } from "react";
import { Building2, Bus } from "lucide-react";
import type { Building, Bus as CampusBus } from "../lib/api";

type CampusMapProps = {
  buildings: Building[];
  buses: CampusBus[];
  selectedBusId?: string;
  showAllBuses?: boolean;
};

const roadPaths = [
  [[5, 65], [22, 65], [22, 35], [46, 35], [46, 72], [70, 72], [70, 28], [95, 28]],
  [[8, 24], [35, 24], [35, 52], [62, 52], [62, 18], [92, 18]],
  [[10, 82], [36, 82], [36, 60], [58, 60], [58, 84], [88, 84]],
];

function pointOnPath(points: number[][], progress: number) {
  const segments = points.slice(1).map((point, index) => {
    const previous = points[index];
    return {
      start: previous,
      end: point,
      length: Math.hypot(point[0] - previous[0], point[1] - previous[1]),
    };
  });
  const totalLength = segments.reduce((total, segment) => total + segment.length, 0);
  let distance = (progress % 1) * totalLength;
  for (const segment of segments) {
    if (distance <= segment.length) {
      const ratio = segment.length === 0 ? 0 : distance / segment.length;
      return {
        x: segment.start[0] + (segment.end[0] - segment.start[0]) * ratio,
        y: segment.start[1] + (segment.end[1] - segment.start[1]) * ratio,
      };
    }
    distance -= segment.length;
  }
  const last = points[points.length - 1];
  return { x: last[0], y: last[1] };
}

function buildingPosition(index: number, total: number) {
  const columns = Math.max(2, Math.ceil(Math.sqrt(Math.max(total, 1) * 1.35)));
  const col = index % columns;
  const row = Math.floor(index / columns);
  return {
    left: `${14 + col * (70 / Math.max(columns - 1, 1))}%`,
    top: `${17 + row * 62 / Math.max(Math.ceil(total / columns) - 1, 1)}%`,
  };
}

export function CampusMap({
  buildings,
  buses,
  selectedBusId,
  showAllBuses = false,
}: CampusMapProps) {
  const [elapsed, setElapsed] = useState(0);
  const serviceBuses = buses.filter((bus) => bus.status === "IN_SERVICE");
  const trackedBuses = showAllBuses
    ? serviceBuses
    : serviceBuses.filter((bus) => bus.id === selectedBusId);

  useEffect(() => {
    if (trackedBuses.length === 0) return;
    const timer = window.setInterval(() => setElapsed((value) => value + 1), 1000);
    return () => window.clearInterval(timer);
  }, [trackedBuses.length]);

  return (
    <section className="campus-map" aria-label="Illustrative campus map">
      <div className="campus-map-toolbar">
        <div>
          <strong>Campus overview</strong>
          <span>Illustrative layout · not geographically accurate</span>
        </div>
        <span className="map-legend"><i className="map-legend-building" /> Buildings <i className="map-legend-bus" /> Buses</span>
      </div>
      <div className="campus-map-viewport">
        <div className="campus-map-ground">
          <svg className="campus-map-roads" viewBox="0 0 1000 600" preserveAspectRatio="none" aria-hidden="true">
            {roadPaths.map((points, index) => (
              <polyline
                key={index}
                points={points.map(([x, y]) => `${x * 10},${y * 6}`).join(" ")}
                fill="none"
                stroke="currentColor"
                strokeWidth="34"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            ))}
            {roadPaths.map((points, index) => (
              <polyline
                key={`lane-${index}`}
                points={points.map(([x, y]) => `${x * 10},${y * 6}`).join(" ")}
                fill="none"
                stroke="rgba(255,255,255,.82)"
                strokeWidth="2"
                strokeDasharray="9 12"
              />
            ))}
          </svg>
          {buildings.map((building, index) => (
            <div className="campus-map-building" style={buildingPosition(index, buildings.length)} key={building.id}>
              <span className="campus-map-building-icon"><Building2 size={17} /></span>
              <span className="campus-map-building-label"><strong>{building.name}</strong><small>{building.code}</small></span>
            </div>
          ))}
          {trackedBuses.map((bus, index) => {
            const routeIndex = bus.routeId
              ? Math.abs(bus.routeId.split("").reduce((sum, char) => sum + char.charCodeAt(0), 0)) % roadPaths.length
              : index % roadPaths.length;
            const progress = (index / Math.max(trackedBuses.length, 1) + elapsed * 0.0025) % 1;
            const point = pointOnPath(roadPaths[routeIndex], progress);
            return (
              <span
                className="campus-map-bus"
                style={{ left: `${point.x}%`, top: `${point.y}%` }}
                aria-label={`Simulated position of bus ${bus.busNumber}`}
                title={`${bus.busNumber} · simulated position`}
                key={bus.id}
              >
                <Bus size={14} />
              </span>
            );
          })}
          {buildings.length === 0 && (
            <p className="campus-map-empty">Add buildings in Facilities to see them here.</p>
          )}
        </div>
      </div>
      <footer className="campus-map-footer">
        <span>{buildings.length} buildings displayed</span>
        <span>{trackedBuses.length ? `${trackedBuses.length} simulated bus${trackedBuses.length === 1 ? "" : "es"} moving` : "No active buses to display"}</span>
      </footer>
    </section>
  );
}
