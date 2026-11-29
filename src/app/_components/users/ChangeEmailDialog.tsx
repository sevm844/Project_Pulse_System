"use client";

import { useState, type FormEvent } from "react";
import { createPortal } from "react-dom";
import CloseX from "../CloseX";
import { apiFetch, type ApiUser } from "../../_lib/api";
import { errorMessage } from "../../_lib/groups";

// The Dean gives a person another e-mail address (a mistyped address, or a person who must use a different one). The person is signed out everywhere and logs in
// with the new address; the password stays. The server refuses an address that already belongs to someone.
export default function ChangeEmailDialog({
  user,
  isMe,
  onClose,
  onChanged,
}: {
  user: Pick<ApiUser, "user_id" | "fname" | "lname" | "email">;
  isMe: boolean;
  onClose: () => void;
  onChanged: (updated: ApiUser) => void;
}) {
  const [email, setEmail] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<string | null>(null);

  async function save(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setBusy(true);
    setError("");

    try {
      const updated = await apiFetch<ApiUser>(`/users/${user.user_id}`, { method: "PUT", body: JSON.stringify({ email: email.trim() }) });
      setDone(updated.email);
      onChanged(updated);
    } catch (err) {
      setError(errorMessage(err, "The e-mail address could not be changed."));
      setBusy(false);
    }
  }

  const same = email.trim().toLowerCase() === user.email.toLowerCase();

  return createPortal(
    <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/40 p-4">
      <div role="dialog" aria-modal="true" aria-label="Change e-mail" className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-[#203028]">Change e-mail</h3>
            <p className="mt-0.5 text-xs text-[#7b877f]">
              {user.fname} {user.lname}
            </p>
          </div>
          <CloseX onClick={onClose} />
        </div>

        {done ? (
          <div className="mt-4 space-y-3 text-sm text-[#203028]">
            <p>
              The e-mail is now <span className="font-semibold">{done}</span>.
            </p>
            <p className="text-[#59645d]">
              {isMe ? "You were signed out. Log in with the new address and the same password." : "The person was signed out everywhere. They log in with the new address and the same password."}
            </p>
            <button type="button" onClick={onClose} className="h-9 rounded-lg bg-[#123f2b] px-5 text-xs font-semibold text-white hover:bg-[#0f3324]">
              Close
            </button>
          </div>
        ) : (
          <form onSubmit={save} className="mt-4 space-y-3">
            <p className="text-sm text-[#59645d]">
              Now: <span className="font-semibold text-[#203028]">{user.email}</span>
            </p>
            <label className="block text-xs font-semibold text-[#59645d]">
              New e-mail address
              <input
                type="email"
                required
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoFocus
                className="mt-1 w-full rounded-lg border border-[#cfd9d1] px-3 py-2 text-sm font-normal outline-none focus:border-[#4ac214]"
              />
            </label>
            <p className="text-xs leading-5 text-[#7b877f]">
              {isMe ? "You will be signed out and log in with the new address. " : "The person will be signed out everywhere. "}The password stays the same. The address must not belong to anyone else.
            </p>
            {error && (
              <p role="alert" className="text-xs font-semibold text-[#b42318]">
                {error}
              </p>
            )}
            <div className="flex gap-2">
              <button type="submit" disabled={busy || !email.trim() || same} className="h-9 rounded-lg bg-[#123f2b] px-5 text-xs font-semibold text-white hover:bg-[#0f3324] disabled:opacity-40">
                {busy ? "Saving..." : "Change e-mail"}
              </button>
              <button type="button" disabled={busy} onClick={onClose} className="h-9 rounded-lg border border-[#dfe8df] bg-white px-4 text-xs font-semibold hover:bg-[#f3f7f1]">
                Cancel
              </button>
            </div>
          </form>
        )}
      </div>
    </div>,
    document.body,
  );
}
