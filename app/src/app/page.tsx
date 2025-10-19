/* eslint-disable react-hooks/exhaustive-deps */
"use client";

import { useCallback, useEffect, useState } from "react";
import { formatDistanceToNow } from "date-fns";
import type { Lead } from "@/lib/types";

type LeadFormState = {
  fullName: string;
  company: string;
  email: string;
  phone: string;
  emailSubject: string;
  emailBody: string;
  callScript: string;
};

const defaultEmailSubject =
  "Quick question about your coal demand operations";
const defaultEmailBody = `Hi {{firstName}},

We're helping teams like {{company}} keep coal demand pipelines active by pairing targeted email outreach with rapid voice follow-ups when inboxes stay quiet.

Could we set up 15 minutes to show how the agent keeps prospects engaged and fast-tracks supply conversations?

Best,
Agentic Outreach`;

const defaultCallScript = `Hi {{fullName}}, this is the Agentic outreach assistant following up on the email about supporting your coal demand needs. I wanted to make sure you saw it and offer time to review how we can help you secure supply more reliably. Do you have a moment to chat or should we schedule another time?`;

const statusLabels: Record<Lead["status"], string> = {
  new: "New",
  email_scheduled: "Email Scheduled",
  email_sent: "Email Sent",
  responded: "Responded",
  call_scheduled: "Call Scheduled",
  call_in_progress: "Call In Progress",
  call_completed: "Call Completed",
  failed: "Needs Attention",
};

async function apiRequest<T>(
  url: string,
  init: RequestInit = {}
): Promise<T> {
  const headers = new Headers(init.headers);
  if (init.body && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  const response = await fetch(url, { ...init, headers });
  if (!response.ok) {
    const payload = await response.json().catch(() => ({}));
    const message =
      (payload.error && JSON.stringify(payload.error)) ||
      payload.message ||
      response.statusText;
    throw new Error(message);
  }

  return (await response.json()) as T;
}

function formatTemplate(input: string, lead: Lead) {
  return input
    .replace(/{{fullName}}/gi, lead.fullName)
    .replace(/{{firstName}}/gi, lead.fullName.split(" ")[0] ?? lead.fullName)
    .replace(/{{company}}/gi, lead.company ?? "your team");
}

function StatusBadge({ status }: { status: Lead["status"] }) {
  const color =
    status === "responded"
      ? "bg-green-100 text-green-700"
      : status === "email_sent"
        ? "bg-blue-100 text-blue-700"
        : status === "failed"
          ? "bg-red-100 text-red-700"
          : status === "call_in_progress" || status === "call_scheduled"
            ? "bg-purple-100 text-purple-700"
            : "bg-gray-100 text-gray-700";
  return (
    <span className={`inline-flex items-center rounded-full px-3 py-1 text-xs font-medium ${color}`}>
      {statusLabels[status]}
    </span>
  );
}

export default function Home() {
  const [leads, setLeads] = useState<Lead[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [automationState, setAutomationState] = useState<string | null>(null);

  const [formState, setFormState] = useState<LeadFormState>({
    fullName: "",
    company: "",
    email: "",
    phone: "",
    emailSubject: defaultEmailSubject,
    emailBody: defaultEmailBody,
    callScript: defaultCallScript,
  });

  const refreshLeads = useCallback(async () => {
    try {
      setLoading(true);
      const data = await apiRequest<{ leads: Lead[] }>("/api/leads");
      setLeads(
        data.leads.sort(
          (a, b) =>
            new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
        )
      );
      setError(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load leads.");
    } finally {
      setLoading(false);
    }
  }, []);

  const triggerAutomation = useCallback(async () => {
    try {
      setAutomationState("Running automation…");
      const result = await apiRequest<{
        processed: number;
        scheduledCalls: number;
        errors: string[];
      }>("/api/automation", { method: "POST" });
      const summary = `Processed ${result.processed}, scheduled calls: ${result.scheduledCalls}`;
      setAutomationState(
        result.errors.length ? `${summary}, errors: ${result.errors.join(", ")}` : summary
      );
      await refreshLeads();
    } catch (err) {
      setAutomationState(
        err instanceof Error ? err.message : "Automation failed."
      );
    }
  }, [refreshLeads]);

  useEffect(() => {
    refreshLeads();
    triggerAutomation();
    const interval = setInterval(triggerAutomation, 5 * 60 * 1000);
    return () => clearInterval(interval);
  }, []);

  const handleCreateLead = useCallback(
    async (event: React.FormEvent<HTMLFormElement>) => {
      event.preventDefault();
      setSubmitting(true);
      try {
        const payload = {
          ...formState,
          company: formState.company || undefined,
          phone: formState.phone || undefined,
          emailSubject: formState.emailSubject || undefined,
          emailBody: formState.emailBody || undefined,
          callScript: formState.callScript || undefined,
        };

        await apiRequest("/api/leads", {
          method: "POST",
          body: JSON.stringify(payload),
        });
        setFormState({
          fullName: "",
          company: "",
          email: "",
          phone: "",
          emailSubject: defaultEmailSubject,
          emailBody: defaultEmailBody,
          callScript: defaultCallScript,
        });
        await refreshLeads();
        await triggerAutomation();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to create lead."
        );
      } finally {
        setSubmitting(false);
      }
    },
    [formState, refreshLeads, triggerAutomation]
  );

  const handleSendEmail = useCallback(
    async (lead: Lead) => {
      try {
        await apiRequest(`/api/leads/${lead.id}/send-email`, {
          method: "POST",
        });
        await refreshLeads();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to send cold email."
        );
      }
    },
    [refreshLeads]
  );

  const handleRecordResponse = useCallback(
    async (lead: Lead) => {
      try {
        await apiRequest(`/api/leads/${lead.id}/response`, {
          method: "POST",
        });
        await refreshLeads();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to record response."
        );
      }
    },
    [refreshLeads]
  );

  const handleCallNow = useCallback(
    async (lead: Lead) => {
      try {
        await apiRequest(`/api/leads/${lead.id}/call`, {
          method: "POST",
          body: JSON.stringify({
            script: formatTemplate(
              lead.callScript ?? defaultCallScript,
              lead
            ),
          }),
        });
        await refreshLeads();
      } catch (err) {
        setError(err instanceof Error ? err.message : "Voice call failed.");
      }
    },
    [refreshLeads]
  );

  const handleCompleteCall = useCallback(
    async (lead: Lead, outcome: "completed" | "failed") => {
      try {
        await apiRequest(`/api/leads/${lead.id}/call/complete`, {
          method: "POST",
          body: JSON.stringify({ outcome }),
        });
        await refreshLeads();
      } catch (err) {
        setError(
          err instanceof Error ? err.message : "Failed to log call outcome."
        );
      }
    },
    [refreshLeads]
  );

  return (
    <main className="min-h-screen bg-slate-950 text-white">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 px-6 py-10">
        <header className="flex flex-col gap-4 rounded-3xl border border-slate-800 bg-slate-900/60 p-8 shadow-2xl shadow-blue-500/10">
          <h1 className="text-3xl font-semibold text-white">
            Agentic Coal Demand Outreach
          </h1>
          <p className="max-w-3xl text-sm text-slate-300">
            Automate cold email outreach and escalate to voice follow-ups when no
            responses arrive within 24 hours. Add leads, let the agent send targeted
            emails, and rely on the built-in voice escalation to keep deals moving.
          </p>
          <div className="flex flex-wrap gap-3 text-xs text-slate-400">
            <span className="rounded-full bg-slate-800 px-3 py-1">
              Cold email cadence
            </span>
            <span className="rounded-full bg-slate-800 px-3 py-1">
              Voice escalation after 24h
            </span>
            <span className="rounded-full bg-slate-800 px-3 py-1">
              Activity tracking
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs text-slate-400">
            {automationState && (
              <span className="rounded-full bg-blue-500/10 px-3 py-1 text-blue-300">
                {automationState}
              </span>
            )}
            <button
              type="button"
              onClick={triggerAutomation}
              className="rounded-full border border-blue-500/40 bg-blue-500/10 px-4 py-2 text-xs font-medium text-blue-200 transition hover:bg-blue-500/20"
            >
              Run automation now
            </button>
          </div>
        </header>

        <section className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
          <form
            onSubmit={handleCreateLead}
            className="flex flex-col gap-4 rounded-3xl border border-slate-800 bg-slate-900/60 p-6"
          >
            <h2 className="text-lg font-semibold text-white">Add new lead</h2>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
              <label className="flex flex-col gap-2 text-xs uppercase tracking-wide text-slate-400">
                Full name
                <input
                  required
                  value={formState.fullName}
                  onChange={(event) =>
                    setFormState((state) => ({
                      ...state,
                      fullName: event.target.value,
                    }))
                  }
                  className="rounded-lg border border-slate-700 bg-slate-950/60 px-3 py-2 text-sm text-white outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-400/30"
                  placeholder="Alex Rivera"
                />
              </label>
              <label className="flex flex-col gap-2 text-xs uppercase tracking-wide text-slate-400">
                Company
                <input
                  value={formState.company}
                  onChange={(event) =>
                    setFormState((state) => ({
                      ...state,
                      company: event.target.value,
                    }))
                  }
                  className="rounded-lg border border-slate-700 bg-slate-950/60 px-3 py-2 text-sm text-white outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-400/30"
                  placeholder="Rivera Energy"
                />
              </label>
              <label className="flex flex-col gap-2 text-xs uppercase tracking-wide text-slate-400">
                Email
                <input
                  required
                  type="email"
                  value={formState.email}
                  onChange={(event) =>
                    setFormState((state) => ({
                      ...state,
                      email: event.target.value,
                    }))
                  }
                  className="rounded-lg border border-slate-700 bg-slate-950/60 px-3 py-2 text-sm text-white outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-400/30"
                  placeholder="alex@riveraenergy.com"
                />
              </label>
              <label className="flex flex-col gap-2 text-xs uppercase tracking-wide text-slate-400">
                Phone (international format)
                <input
                  value={formState.phone}
                  onChange={(event) =>
                    setFormState((state) => ({
                      ...state,
                      phone: event.target.value,
                    }))
                  }
                  className="rounded-lg border border-slate-700 bg-slate-950/60 px-3 py-2 text-sm text-white outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-400/30"
                  placeholder="+15555550123"
                />
              </label>
            </div>
            <label className="flex flex-col gap-2 text-xs uppercase tracking-wide text-slate-400">
              Cold email subject
              <input
                value={formState.emailSubject}
                onChange={(event) =>
                  setFormState((state) => ({
                    ...state,
                    emailSubject: event.target.value,
                  }))
                }
                className="rounded-lg border border-slate-700 bg-slate-950/60 px-3 py-2 text-sm text-white outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-400/30"
              />
            </label>
            <label className="flex flex-col gap-2 text-xs uppercase tracking-wide text-slate-400">
              <span>
                Cold email body (supports {"{{placeholders}}"})
              </span>
              <textarea
                value={formState.emailBody}
                onChange={(event) =>
                  setFormState((state) => ({
                    ...state,
                    emailBody: event.target.value,
                  }))
                }
                rows={5}
                className="rounded-lg border border-slate-700 bg-slate-950/60 px-3 py-2 text-sm text-white outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-400/30"
              />
            </label>
            <label className="flex flex-col gap-2 text-xs uppercase tracking-wide text-slate-400">
              Voice follow-up script
              <textarea
                value={formState.callScript}
                onChange={(event) =>
                  setFormState((state) => ({
                    ...state,
                    callScript: event.target.value,
                  }))
                }
                rows={4}
                className="rounded-lg border border-slate-700 bg-slate-950/60 px-3 py-2 text-sm text-white outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-400/30"
              />
            </label>
            <button
              type="submit"
              disabled={submitting}
              className="mt-2 w-full rounded-full bg-blue-500/90 px-6 py-3 text-sm font-semibold text-white transition hover:bg-blue-400 disabled:cursor-not-allowed disabled:bg-slate-700"
            >
              {submitting ? "Creating…" : "Add lead & queue outreach"}
            </button>
            {error && (
              <p className="text-sm text-red-300">
                {error}
              </p>
            )}
          </form>

          <div className="flex flex-col gap-4 rounded-3xl border border-slate-800 bg-slate-900/60 p-6">
            <h2 className="text-lg font-semibold text-white">
              Outreach queue
            </h2>
            {loading ? (
              <p className="text-sm text-slate-400">Loading leads…</p>
            ) : leads.length === 0 ? (
              <p className="text-sm text-slate-400">
                No leads yet. Add leads to trigger outreach automation.
              </p>
            ) : (
              <div className="flex flex-col gap-3">
                {leads.map((lead) => (
                  <article
                    key={lead.id}
                    className="rounded-2xl border border-slate-800 bg-slate-950/30 p-4"
                  >
                    <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
                      <div>
                        <h3 className="text-base font-semibold text-white">
                          {lead.fullName}
                          {lead.company && (
                            <span className="ml-2 text-sm text-slate-400">
                              · {lead.company}
                            </span>
                          )}
                        </h3>
                        <div className="flex flex-wrap gap-3 text-xs text-slate-400">
                          <span>{lead.email}</span>
                          {lead.phone && <span>{lead.phone}</span>}
                          <span>
                            Updated {formatDistanceToNow(new Date(lead.updatedAt), { addSuffix: true })}
                          </span>
                        </div>
                      </div>
                      <StatusBadge status={lead.status} />
                    </div>
                    <div className="mt-3 flex flex-wrap items-center gap-2 text-xs">
                      <button
                        type="button"
                        onClick={() => handleSendEmail(lead)}
                        className="rounded-full border border-blue-500/50 px-3 py-2 font-medium text-blue-200 transition hover:bg-blue-500/10"
                      >
                        Send cold email
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRecordResponse(lead)}
                        className="rounded-full border border-emerald-500/50 px-3 py-2 font-medium text-emerald-200 transition hover:bg-emerald-500/10"
                      >
                        Mark responded
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCallNow(lead)}
                        className="rounded-full border border-purple-500/50 px-3 py-2 font-medium text-purple-200 transition hover:bg-purple-500/10"
                      >
                        Call now
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCompleteCall(lead, "completed")}
                        className="rounded-full border border-emerald-500/50 px-3 py-2 font-medium text-emerald-200 transition hover:bg-emerald-500/10"
                      >
                        Call succeeded
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCompleteCall(lead, "failed")}
                        className="rounded-full border border-rose-500/50 px-3 py-2 font-medium text-rose-200 transition hover:bg-rose-500/10"
                      >
                        Call failed
                      </button>
                      {lead.lastEmailSentAt && (
                        <span className="rounded-full bg-slate-800 px-3 py-2 text-slate-300">
                          Email sent{" "}
                          {formatDistanceToNow(new Date(lead.lastEmailSentAt), {
                            addSuffix: true,
                          })}
                        </span>
                      )}
                      {lead.nextActionAt && (
                        <span className="rounded-full bg-slate-800 px-3 py-2 text-slate-300">
                          Next escalation{" "}
                          {formatDistanceToNow(new Date(lead.nextActionAt), {
                            addSuffix: true,
                          })}
                        </span>
                      )}
                    </div>
                    {lead.history.length > 0 && (
                      <details className="mt-4 rounded-xl border border-slate-800 bg-slate-950/60 p-4 text-sm text-slate-300">
                        <summary className="cursor-pointer font-medium text-white">
                          Activity timeline
                        </summary>
                        <ul className="mt-3 flex flex-col gap-2">
                          {[...lead.history]
                            .sort(
                              (a, b) =>
                                new Date(b.timestamp).getTime() -
                                new Date(a.timestamp).getTime()
                            )
                            .map((event) => (
                              <li key={event.id} className="flex flex-col">
                                <span className="text-xs uppercase tracking-wide text-slate-400">
                                  {new Date(event.timestamp).toLocaleString()}
                                </span>
                                <span>{event.type.replace(/_/g, " ")}</span>
                                {event.note && (
                                  <span className="text-slate-400">
                                    {event.note}
                                  </span>
                                )}
                              </li>
                            ))}
                        </ul>
                      </details>
                    )}
                  </article>
                ))}
              </div>
            )}
          </div>
        </section>

        <footer className="rounded-3xl border border-slate-800 bg-slate-900/60 p-6 text-sm text-slate-400">
          <h3 className="text-base font-semibold text-white">Automation notes</h3>
          <ul className="mt-3 flex list-disc flex-col gap-2 pl-5">
            <li>
              Cold emails use the template above; customize per lead or adjust the defaults when creating a lead.
            </li>
            <li>
              If Twilio credentials are configured, the agent dials leads automatically 24 hours after an unanswered email. Without credentials, calls are simulated and logged.
            </li>
            <li>
              Schedule a daily Vercel Cron hitting <code className="rounded bg-slate-800 px-2 py-1 text-xs text-slate-200">/api/automation</code> to enforce guaranteed follow-ups server side.
            </li>
          </ul>
        </footer>
      </div>
    </main>
  );
}
