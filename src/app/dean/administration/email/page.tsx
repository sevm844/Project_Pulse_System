"use client";

import { useCallback, useEffect, useState } from "react";
import DeanShell from "../../_components/DeanShell";
import Card from "../../_components/Card";
import { apiFetch } from "../../../_lib/api";
import { errorMessage } from "../../../_lib/groups";
import { formatDateTime } from "../../../_lib/requirements";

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
  recent?: { to: string; subject: string | null; status: "Accepted" | "Failed"; detail: string | null; at: string }[];
};

// The Dean checks that the system really sends emails (defense and assignment notices, password links, account invitations).
export default function EmailCheckPage() {
  const [status, setStatus] = useState<EmailStatus | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState<{ ok: boolean; text: string } | null>(null);
  const [to, setTo] = useState("");
  const [connection, setConnection] = useState<{ ok: boolean; text: string } | null>(null);
  const [checking, setChecking] = useState(false);

  const load = useCallback(async () => {
    try {
      setStatus(await apiFetch<EmailStatus>("/email-check"));
      setError("");
    } catch (err) {
      setError(errorMessage(err, "Unable to check the email settings."));
    }
  }, []);

  useEffect(() => {
    queueMicrotask(() => void load());
  }, [load]);

  async function sendTest() {
    setBusy(true);
    setResult(null);

    try {
      const answer = await apiFetch<{ sent: boolean; message: string }>("/email-check/test", { method: "POST", body: JSON.stringify(to.trim() ? { to: to.trim() } : {}) });
      setResult({ ok: answer.sent, text: answer.message });
    } catch (err) {
      setResult({ ok: false, text: errorMessage(err, "The test email could not be sent.") });
    }

    setBusy(false);
    void load();
  }

  // Logs in to the mail server without sending anything.
  async function checkConnection() {
    setChecking(true);
    setConnection(null);

    try {
      const answer = await apiFetch<{ ok: boolean; message: string }>("/email-check/connection", { method: "POST" });
      setConnection({ ok: answer.ok, text: answer.message });
    } catch (err) {
      setConnection({ ok: false, text: errorMessage(err, "The connection check could not run.") });
    }

    setChecking(false);
  }

  const healthy = status && status.delivers && status.problems.length === 0;

  return (
    <DeanShell title="Email Check">
      <div className="space-y-6">
        <div>
          <h2 className="text-2xl font-semibold tracking-tight text-[#203028]">Email Check</h2>
          <p className="mt-2 max-w-3xl text-sm leading-6 text-[#59645d]">
            Defense schedules, assignments, reminders, password links and account invitations all go out by email as well as inside the system. Use this page to make sure the emails really reach people.
          </p>
        </div>

        {error && (
          <p role="alert" className="text-sm text-[#b42318]">
            {error}
          </p>
        )}

        {status && (
          <div className="grid gap-5 lg:grid-cols-2">
            <Card className="p-6">
              <p className={`text-lg font-semibold ${healthy ? "text-[#1d6b34]" : "text-[#b42318]"}`}>
                {healthy ? "Emails are set up to be sent" : "Emails are NOT reaching people yet"}
              </p>

              <dl className="mt-4 space-y-3 text-sm">
                <div className="flex justify-between gap-4 border-b border-[#edf2ec] pb-2">
                  <dt className="text-[#7b877f]">Mail method</dt>
                  <dd className="font-semibold text-[#203028]">{status.mailer}</dd>
                </div>
                {status.smtp_host && (
                  <div className="flex justify-between gap-4 border-b border-[#edf2ec] pb-2">
                    <dt className="text-[#7b877f]">Mail server</dt>
                    <dd className="break-all text-right font-semibold text-[#203028]">
                      {status.smtp_host}
                      {status.smtp_port ? ":" + status.smtp_port : ""}
                    </dd>
                  </div>
                )}
                {/* Only shown when the server sent these details (an older server version does not), so a missing detail is never read as "not set". */}
                {status.mailer === "smtp" && status.smtp_password_set !== undefined && (
                  <div className="flex justify-between gap-4 border-b border-[#edf2ec] pb-2">
                    <dt className="text-[#7b877f]">Mail account</dt>
                    <dd className="text-right font-semibold text-[#203028]">
                      {status.smtp_account ?? "not set"} · password {status.smtp_password_set ? "set" : "NOT set"}
                    </dd>
                  </div>
                )}
                <div className="flex justify-between gap-4 border-b border-[#edf2ec] pb-2">
                  <dt className="text-[#7b877f]">Sent from</dt>
                  <dd className="font-semibold text-[#203028]">{status.from_address || "not set"}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-[#7b877f]">Website address in emails</dt>
                  <dd className="break-all text-right font-semibold text-[#203028]">{status.site_url}</dd>
                </div>
              </dl>

              {(status.warnings ?? []).length > 0 && (
                <ul className="mt-5 space-y-2 text-sm leading-6 text-[#9a6700]">
                  {(status.warnings ?? []).map((warning) => (
                    <li key={warning}>{warning}</li>
                  ))}
                </ul>
              )}

              {status.problems.length > 0 && (
                <ul className="mt-5 space-y-2 text-sm leading-6 text-[#b42318]">
                  {status.problems.map((problem) => (
                    <li key={problem}>{problem}</li>
                  ))}
                </ul>
              )}
            </Card>

            <Card className="p-6">
              <p className="text-lg font-semibold text-[#203028]">Send a test email</p>
              <p className="mt-2 text-sm leading-6 text-[#59645d]">
                We send one short message. Leave the box empty to send it to your own address, or type another address (for example the one that did not receive a password link). If it arrives, students, advisers and panelists will receive their notices too.
              </p>

              <label className="mt-4 block text-xs font-semibold text-[#59645d]">
                Send it to (optional)
                <input
                  type="email"
                  value={to}
                  onChange={(event) => setTo(event.target.value)}
                  placeholder="your own address"
                  className="mt-1 w-full rounded-lg border border-[#cfd9d1] px-3 py-2 text-sm font-normal outline-none focus:border-[#4ac214]"
                />
              </label>

              <button
                type="button"
                onClick={() => void sendTest()}
                disabled={busy}
                className="mt-5 rounded-lg bg-[#123f2b] px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#0f3324] disabled:opacity-50"
              >
                {busy ? "Sending..." : to.trim() ? "Send the test email" : "Send me a test email"}
              </button>

              {result && (
                <p role="status" className={`mt-4 text-sm leading-6 ${result.ok ? "text-[#1d6b34]" : "text-[#b42318]"}`}>
                  {result.text}
                </p>
              )}

              <div className="mt-6 border-t border-[#edf2ec] pt-5">
                <p className="text-sm font-semibold text-[#203028]">Check the connection to the mail server</p>
                <p className="mt-1 text-xs leading-5 text-[#7b877f]">Logs in to the mail server and sends nothing. It tells you at once if the account or the key is wrong.</p>
                <button
                  type="button"
                  onClick={() => void checkConnection()}
                  disabled={checking}
                  className="mt-3 rounded-lg border border-[#dfe8df] bg-white px-4 py-2 text-xs font-semibold text-[#203028] hover:bg-[#f3f7f1] disabled:opacity-50"
                >
                  {checking ? "Checking..." : "Check the connection"}
                </button>
                {connection && (
                  <p role="status" className={`mt-3 text-sm leading-6 ${connection.ok ? "text-[#1d6b34]" : "text-[#b42318]"}`}>
                    {connection.text}
                  </p>
                )}
              </div>
            </Card>
          </div>
        )}

        {status && (
          <Card className="p-6">
            <p className="text-lg font-semibold text-[#203028]">The last e-mails the server handled</p>
            <p className="mt-1 text-sm leading-6 text-[#59645d]">
              <span className="font-semibold">Accepted</span> means the mail server took the message: whether it then reached the inbox is shown only in the mail service&apos;s own log (Brevo: Transactional &gt; Email &gt; Logs, search the full address; its message id is below).{" "}
              <span className="font-semibold">Failed</span> means the mail server refused it and the reason is written next to it. A person whose address ends in @uat.test (a demo account) is never e-mailed.
            </p>

            {(status.recent ?? []).length === 0 ? (
              <p className="mt-4 text-sm text-[#7b877f]">Nothing yet. Send a test e-mail, or do something that sends a notice, and it will show here.</p>
            ) : (
              <ul className="mt-4 divide-y divide-[#edf2ec] text-sm">
                {(status.recent ?? []).map((mail, index) => (
                  <li key={`${mail.at}-${index}`} className="flex flex-wrap items-start gap-x-4 gap-y-1 py-3">
                    <span className={`w-20 shrink-0 text-xs font-semibold ${mail.status === "Accepted" ? "text-[#1d6b34]" : "text-[#b42318]"}`}>{mail.status}</span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold text-[#203028]">{mail.to}</span>
                      <span className="block text-xs text-[#7b877f]">
                        {mail.subject} · {formatDateTime(mail.at)}
                      </span>
                      {mail.detail && <span className="mt-0.5 block break-words text-xs leading-5 text-[#59645d]">{mail.detail}</span>}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        )}
      </div>
    </DeanShell>
  );
}
