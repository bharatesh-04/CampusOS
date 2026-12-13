"use client";

import {
  CalendarDays,
  GraduationCap,
  LayoutDashboard,
  Menu,
  Settings,
  Users,
  Building2,
  TableProperties,
  Search,
  Bell,
  Library,
  Bus,
  Map,
} from "lucide-react";
import { useEffect, useState, type ReactNode } from "react";
import { useAuthStore } from "../lib/auth-store";
import { AiAssistant } from "./ai-assistant";

const navigation = [
  { label: "Overview", href: "/dashboard", icon: LayoutDashboard },
  { label: "Bookings", href: "/bookings", icon: CalendarDays },
  { label: "Students", href: "/students", icon: GraduationCap },
  { label: "Timetable", href: "/timetable", icon: TableProperties },
  { label: "People", href: "/people", icon: Users },
  { label: "Facilities", href: "/facilities", icon: Building2 },
  { label: "Campus map", href: "/map", icon: Map },
  { label: "Library", href: "/library", icon: Library },
  { label: "Bus", href: "/bus", icon: Bus },
  { label: "Administration", href: "/admin", icon: Settings },
];

export function AppShell({ children }: { children: ReactNode }) {
  const [collapsed, setCollapsed] = useState(false);
  const [paletteOpen, setPaletteOpen] = useState(false);
  const session = useAuthStore((state) => state.session);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        setPaletteOpen((open) => !open);
      }
      if (event.key === "Escape") {
        setPaletteOpen(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);

  return (
    <div className={`app-shell ${collapsed ? "collapsed" : ""}`}>
      <aside className="sidebar" aria-label="Primary navigation">
        <div className="brand-row">
          <div className="brand-mark" aria-hidden="true">C</div>
          <span className="brand-name">CampusOS</span>
        </div>
        <nav>
          {navigation.map((item) => {
            const Icon = item.icon;
            return (
              <a className="nav-item" href={item.href} key={item.href} aria-label={item.label}>
                <Icon size={18} aria-hidden="true" />
                <span>{item.label}</span>
              </a>
            );
          })}
        </nav>
        <button
          className="collapse-button"
          type="button"
          onClick={() => setCollapsed((value) => !value)}
          aria-label={collapsed ? "Expand sidebar" : "Collapse sidebar"}
        >
          <Menu size={18} />
        </button>
      </aside>

      <div className="workspace">
        <header className="topbar">
          <button
            className="command-trigger"
            type="button"
            onClick={() => setPaletteOpen(true)}
          >
            <Search size={16} />
            <span>Search campus</span>
            <kbd>⌘K</kbd>
          </button>
          <div className="topbar-actions">
            <button className="icon-button" type="button" aria-label="Notifications">
              <Bell size={18} />
            </button>
            <div className="avatar" title={session?.email || "Guest"}>
              {(session?.email || "G").charAt(0).toUpperCase()}
            </div>
          </div>
        </header>
        <main className="workspace-content">{children}</main>
      </div>

      {paletteOpen && (
        <div
          className="command-backdrop"
          role="presentation"
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) setPaletteOpen(false);
          }}
        >
          <section
            className="command-palette"
            role="dialog"
            aria-modal="true"
            aria-label="Command palette"
          >
            <div className="command-input">
              <Search size={18} />
              <input autoFocus placeholder="Search people, courses, rooms…" />
              <kbd>Esc</kbd>
            </div>
            <div className="command-results">
              {navigation.map((item) => {
                const Icon = item.icon;
                return (
                  <a href={item.href} key={item.href} onClick={() => setPaletteOpen(false)}>
                    <Icon size={16} />
                    <span>{item.label}</span>
                    <span className="command-kind">Go to</span>
                  </a>
                );
              })}
            </div>
          </section>
        </div>
      )}
      <AiAssistant />
    </div>
  );
}
