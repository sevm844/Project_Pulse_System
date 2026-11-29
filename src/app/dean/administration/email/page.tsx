"use client";

import { useCallback, useEffect, useState } from "react";
import DeanShell from "../../_components/DeanShell";
import Card from "../../_components/Card";
import { apiFetch } from "../../../_lib/api";
import { errorMessage } from "../../../_lib/groups";
import { formatDateTime } from "../../../_lib/requirements";

type RecentMail = { to: string; subject: string | null; status: "Accepted" | "Failed"; detail: string | null; at: string };

type EmailStatus = {
  smtp_host?: string | null;
  smtp_port?: number | string | null;
  smtp_account?: string | null;
  smtp_password_set?: boolean | null;
  mailer: string;
  delivers: boolean;
  from_address: string;
  site_url: string;
  problems: string[];
  warnings?: string[];
  recent?: RecentMail[];
};

// Is e-mail working? One line of answer, a place to send a test, the last e-mails, and the technical details tucked away.
export default function EmailCheckPage() {
  const [status, setStatus] = useState<EmailStatus | null>(null);
  const [error, setError] = useState("");
  const [to, setTo] = useState("");
  const [busy, setBusy] = useState<"" | "test" | "connection">("");
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);

  const load = useCallback(async () => {
    try {
      setStatus(await apiFetch<EmailStatus>("/email-check"));
      setError("");
    } catch (err) {
      setError(errorMessage(err, "Unable to check the e-mail settings."));
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => void load());
  }, [load]);

  async function run(kind: "test" | "connection") {
    setBusy(kind);
    setResult(null);

    try {
      if (kind === "test") {
        const answer = await apiFetch<{ sent: boolean; message: string }>("/email-check/test", { method: "POST", body: JSON.stringify(to.trim() ? { to: to.trim() } : {}) });
        setResult({ ok: answer.sent, text: answer.message });
      } else {
        const answer = await apiFetch<{ ok: boolean; message: string }>("/email-check/connection", { method: "POST" });
        setResult({ ok: answer.ok, text: answer.message });
      }
    } catch (err) {
      setResult({ ok: false, text: errorMessage(err, kind === "test" ? "The test e-mail could not be sent." : "The connection check could not run.") });
    }

    setBusy("");
    void load();
  }

  const recent = status?.recent ?? [];
  const problems = status?.problems ?? [];
  const lastFailed = recent[0]?.status === "Failed" ? recent[0] : null;
  const good = status && status.delivers && problems.length === 0 && !lastFailed;

  return (
    <DeanShell title="Email Check">
      <div className="mx-auto max-w-3xl space-y-5">
        {error && (
          <p role="alert" className="text-sm text-[#b42318]">
            {error}
          </p>
        )}

        {status && (
          <Card className="space-y-6 p-6">
            <div>
              <p className={`text-xl font-semibold ${good ? "text-[#1d6b34]" : "text-[#b42318]"}`}>{good ? "E-mail is set up" : "E-mail has a problem"}</p>
              <p className="mt-1 text-sm text-[#59645d]">Sent from {status.from_address || "no address"}</p>
              {problems.map((problem) => (
                <p key={problem} className="mt-2 text-sm text-[#b42318]">
                  {problem}
                </p>
              ))}
              {lastFailed && <p className="mt-2 text-sm text-[#b42318]">The last e-mail to {lastFailed.to} failed: {lastFailed.detail}</p>}
              {(status.warnings ?? []).map((warning) => (
                <p key={warning} className="mt-2 text-sm text-[#9a6700]">
                  {warning}
                </p>
              ))}
            </div>

            <div className="border-t border-[#edf2ec] pt-5">
              <label className="block text-xs font-semibold text-[#59645d]">
                Send a test e-mail to
                <input
                  type="email"
                  value={to}
                  onChange={(event) => setTo(event.target.value)}
                  placeholder="your own address"
                  className="mt-1 w-full rounded-lg border border-[#cfd9d1] px-3 py-2 text-sm font-normal outline-none focus:border-[#4ac214]"
                />
              </label>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <button type="button" onClick={() => void run("test")} disabled={busy !== ""} className="h-10 rounded-lg bg-[#123f2b] px-5 text-sm font-semibold text-white hover:bg-[#0f3324] disabled:opacity-50">
                  {busy === "test" ? "Sending..." : "Send test e-mail"}
                </button>
                <button type="button" onClick={() => void run("connection")} disabled={busy !== ""} className="h-10 rounded-lg border border-[#dfe8df] bg-white px-4 text-sm font-semibold text-[#203028] hover:bg-[#f3f7f1] disabled:opacity-50">
                  {busy === "connection" ? "Checking..." : "Check the connection"}
                </button>
              </div>
              {result && (
                <p role="status" className={`mt-3 text-sm ${result.ok ? "text-[#1d6b34]" : "text-[#b42318]"}`}>
                  {result.text}
                </p>
              )}
            </div>

            <div className="border-t border-[#edf2ec] pt-5">
              <p className="text-sm font-semibold text-[#203028]">Last e-mails</p>
              {recent.length === 0 ? (
                <p className="mt-2 text-sm text-[#7b877f]">None yet.</p>
              ) : (
                <ul className="mt-2 divide-y divide-[#edf2ec] text-sm">
                  {recent.slice(0, 8).map((mail, index) => (
                    <li key={`${mail.at}-${index}`} className="flex items-start gap-3 py-2">
                      <span className={`w-16 shrink-0 text-xs font-semibold ${mail.status === "Accepted" ? "text-[#1d6b34]" : "text-[#b42318]"}`}>{mail.status === "Accepted" ? "Sent" : "Failed"}</span>
                      <span className="min-w-0 flex-1 break-words text-[#203028]">{mail.to}</span>
                      <span className="shrink-0 text-xs text-[#7b877f]">{formatDateTime(mail.at)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <details className="border-t border-[#edf2ec] pt-4 text-sm text-[#59645d]">
              <summary className="cursor-pointer font-semibold text-[#203028]">Show details</summary>
              <dl className="mt-3 space-y-2">
                <div className="flex justify-between gap-4">
                  <dt>Mail server</dt>
                  <dd className="text-right font-semibold text-[#203028]">{status.smtp_host ? `${status.smtp_host}${status.smtp_port ? ":" + status.smtp_port : ""}` : status.mailer}</dd>
                </div>
                {status.mailer === "smtp" && status.smtp_password_set !== undefined && (
                  <div className="flex justify-between gap-4">
                    <dt>Account</dt>
                    <dd className="text-right font-semibold text-[#203028]">
                      {status.smtp_account ?? "not set"} · password {status.smtp_password_set ? "set" : "NOT set"}
                    </dd>
                  </div>
                )}
                <div className="flex justify-between gap-4">
                  <dt>Website address in e-mails</dt>
                  <dd className="break-all text-right font-semibold text-[#203028]">{status.site_url}</dd>
                </div>
              </dl>
              {recent.length > 0 && (
                <ul className="mt-4 space-y-1 text-xs text-[#7b877f]">
                  {recent.map((mail, index) => (
                    <li key={`d-${mail.at}-${index}`} className="break-words">
                      {formatDateTime(mail.at)} · {mail.to} · {mail.subject} · {mail.detail}
                    </li>
                  ))}
                </ul>
              )}
            </details>
          </Card>
        )}
      </div>
    </DeanShell>
  );
}
