"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState, type FormEvent } from "react";
import { AppShell } from "../../components/app-shell";
import { ApiError, api } from "../../lib/api";
import { useAuthStore } from "../../lib/auth-store";

export default function AdminPage() {
  const session = useAuthStore((state) => state.session);
  const queryClient = useQueryClient();
  const [roleDialogOpen, setRoleDialogOpen] = useState(false);
  const [actionError, setActionError] = useState("");
  const requests = useQuery({
    queryKey: ["signup-requests", session?.tenantId],
    queryFn: () => {
      if (!session) {
        throw new Error("Sign in to review signup requests");
      }
      return api.pendingSignupRequests(session.tenantId);
    },
    enabled: Boolean(session?.tenantId),
  });
  const review = useMutation({
    mutationFn: async ({ id, decision }: { id: string; decision: "approve" | "reject" }) => {
      if (decision === "approve") {
        await api.approveSignup(id);
      } else {
        await api.rejectSignup(id);
      }
    },
    onSuccess: async () => {
      setActionError("");
      await queryClient.invalidateQueries({ queryKey: ["signup-requests", session?.tenantId] });
    },
    onError: (reason) => {
      setActionError(reason instanceof ApiError ? reason.message : "Unable to review signup request");
    },
  });
  const roles = useQuery({
    queryKey: ["roles", session?.tenantId],
    queryFn: () => {
      if (!session) throw new Error("Sign in to load roles");
      return api.roles(session.tenantId);
    },
    enabled: Boolean(session?.tenantId),
  });
  const audit = useQuery({
    queryKey: ["audit", session?.tenantId],
    queryFn: () => {
      if (!session) throw new Error("Sign in to load audit activity");
      return api.auditEntries(session.tenantId, 20);
    },
    enabled: Boolean(session?.tenantId),
  });
  const createRole = useMutation({
    mutationFn: api.createRole,
    onSuccess: async (role) => {
      await queryClient.invalidateQueries({ queryKey: ["roles", session?.tenantId] });
      setRoleDialogOpen(false);
      setActionError("");
      setNotice(`${role.name} role was created.`);
    },
    onError: (reason) => {
      setActionError(reason instanceof ApiError ? reason.message : "Unable to create role");
    },
  });
  const [notice, setNotice] = useState("");

  function submitRole(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    createRole.mutate({
      code: String(form.get("code") ?? "").trim().toUpperCase(),
      name: String(form.get("name") ?? "").trim(),
      description: String(form.get("description") ?? "").trim() || undefined,
    });
  }

  return (
    <AppShell>
      <div className="page-heading"><div><p className="eyebrow">Platform</p><h1>Administration</h1></div></div>
      <section className="panel signup-requests-panel">
        <header>
          <div><p className="panel-eyebrow">Access</p><h2>Signup requests</h2></div>
        </header>
        {requests.isLoading && <p>Loading signup requests…</p>}
        {requests.isError && (
          <p className="form-error" role="alert">
            {requests.error instanceof ApiError
              ? requests.error.message
              : "Unable to load signup requests. User-management permission may be required."}
          </p>
        )}
        {actionError && <p className="form-error" role="alert">{actionError}</p>}
        {requests.data?.length === 0 && <p>No pending signup requests.</p>}
        {requests.data && requests.data.length > 0 && (
          <div className="signup-request-list">
            {requests.data.map((request) => (
              <article className="signup-request" key={request.id}>
                <div>
                  <strong>{request.displayName}</strong>
                  <span>{request.email}</span>
                  <span>{request.requestedRole.toLowerCase()} · {new Date(request.createdAt).toLocaleDateString()}</span>
                </div>
                <div className="signup-request-actions">
                  <button
                    className="button button-primary"
                    type="button"
                    disabled={review.isPending}
                    onClick={() => review.mutate({ id: request.id, decision: "approve" })}
                  >
                    Approve
                  </button>
                  <button
                    className="button button-secondary"
                    type="button"
                    disabled={review.isPending}
                    onClick={() => review.mutate({ id: request.id, decision: "reject" })}
                  >
                    Reject
                  </button>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>
      {notice && <div className="inline-toast" role="status">{notice}</div>}
      <div className="admin-grid">
        <section className="panel">
          <header className="admin-panel-heading">
            <div><p className="panel-eyebrow">Access control</p><h2>Roles</h2></div>
            <button className="button button-secondary" type="button" onClick={() => { setActionError(""); setRoleDialogOpen(true); }} disabled={!session}>Add role</button>
          </header>
          {roles.isError && <p className="form-error" role="alert">{roles.error instanceof ApiError ? roles.error.message : "Unable to load roles."}</p>}
          <div className="admin-list">
            {roles.data?.map((role) => (
              <div className="directory-row" key={role.id}>
                <span><strong>{role.name}</strong><small>{role.code} · {role.description || (role.systemRole ? "System role" : "Custom role")}</small></span>
                <span className="status-badge">{role.systemRole ? "SYSTEM" : "CUSTOM"}</span>
              </div>
            ))}
            {!roles.isLoading && roles.data?.length === 0 && <p>No roles are configured.</p>}
            {roles.isLoading && <p>Loading roles…</p>}
          </div>
        </section>
        <section className="panel">
          <header><div><p className="panel-eyebrow">Security</p><h2>Recent audit activity</h2></div></header>
          {audit.isError && <p className="form-error" role="alert">{audit.error instanceof ApiError ? audit.error.message : "Unable to load audit activity."}</p>}
          <div className="admin-list">
            {audit.data?.map((entry) => (
              <div className="directory-row" key={entry.id}>
                <span><strong>{entry.action} · {entry.entityType}</strong><small>{entry.actorId ? `Actor ${entry.actorId}` : "System"} · {new Date(entry.occurredAt).toLocaleString()}</small></span>
              </div>
            ))}
            {!audit.isLoading && audit.data?.length === 0 && <p>No audit activity is available.</p>}
            {audit.isLoading && <p>Loading audit activity…</p>}
          </div>
        </section>
      </div>
      {actionError && !roleDialogOpen && <p className="form-error" role="alert">{actionError}</p>}
      {roleDialogOpen && (
        <div className="dialog-backdrop" role="presentation" onMouseDown={(event) => {
          if (event.target === event.currentTarget && !createRole.isPending) setRoleDialogOpen(false);
        }}>
          <form className="action-dialog" onSubmit={submitRole}>
            <h2>Create a role</h2>
            <label>Role code<input name="code" required maxLength={64} /></label>
            <label>Role name<input name="name" required maxLength={120} /></label>
            <label>Description<input name="description" maxLength={300} /></label>
            {actionError && <p className="form-error" role="alert">{actionError}</p>}
            <div className="dialog-actions">
              <button className="button button-secondary" type="button" onClick={() => setRoleDialogOpen(false)} disabled={createRole.isPending}>Cancel</button>
              <button className="button button-primary" type="submit" disabled={createRole.isPending}>{createRole.isPending ? "Creating…" : "Create role"}</button>
            </div>
          </form>
        </div>
      )}
    </AppShell>
  );
}
