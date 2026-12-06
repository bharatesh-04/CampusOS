"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { AppShell } from "../../components/app-shell";
import { ApiError, api } from "../../lib/api";
import { useAuthStore } from "../../lib/auth-store";

export default function AdminPage() {
  const session = useAuthStore((state) => state.session);
  const queryClient = useQueryClient();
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
      <div className="admin-grid">
        <section className="panel"><header><div><p className="panel-eyebrow">Access</p><h2>Roles & permissions</h2></div></header><div className="admin-list"><a href="#"><strong>Super Admin</strong><span>14 permissions</span></a><a href="#"><strong>Campus Admin</strong><span>11 permissions</span></a><a href="#"><strong>Faculty</strong><span>7 permissions</span></a></div></section>
        <section className="panel"><header><div><p className="panel-eyebrow">Operations</p><h2>Recent imports</h2></div></header><div className="admin-list"><a href="#"><strong>Student roster.csv</strong><span>498 accepted · 2 errors</span></a><a href="#"><strong>Faculty.csv</strong><span>40 accepted</span></a><a href="#"><strong>Rooms.csv</strong><span>80 accepted</span></a></div></section>
        <section className="panel"><header><div><p className="panel-eyebrow">Security</p><h2>Audit overview</h2></div></header><div className="admin-list"><a href="#"><strong>186 actions</strong><span>Last 24 hours</span></a><a href="#"><strong>12 sessions</strong><span>2 active devices revoked</span></a></div></section>
      </div>
    </AppShell>
  );
}
