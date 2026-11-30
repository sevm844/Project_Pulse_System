"use client";

import { useState } from "react";
import { ApiError, apiFetch, toAppRole, toServerRole } from "../_lib/api";
import { roleHomePath } from "../_lib/roleHome";
import type { UserRole } from "../_lib/types";
import { getStoredUserEmail, getStoredUserName, getStoredUserRole, getStoredUserUid, initialsOf, saveStoredUserSession } from "../_utils/authStorage";

// Each role of a person is its own profile (their Adviser profile, their Grammarian profile). This is the name beside the picture in the top bar:
// for a person with 2 or more roles each profile is its own button, side by side, and pressing one switches to it. Nothing special shows for everyone else.
export default function ProfileSwitcher({ name, email, image, roles }: { name: string; email: string; image: string | null; roles: UserRole[] }) {
  const current = getStoredUserRole();
  const [busy, setBusy] = useState<UserRole | null>(null);
  const [error, setError] = useState("");

  async function switchTo(next: UserRole) {
    if (next === current) return;

    setBusy(next);
    setError("");

    try {
      const result = await apiFetch<{ role: string }>("/me/role", {
        method: "PUT",
        body: JSON.stringify({ role: toServerRole(next) }),
      });
      const role = toAppRole(result.role);

      saveStoredUserSession({
        uid: getStoredUserUid() ?? "",
        email: getStoredUserEmail() ?? "",
        name: getStoredUserName() ?? undefined,
        role,
        roles,
      });
      // A full load, so nothing from the other profile (lists, drafts, notices) stays on screen.
      window.location.assign(roleHomePath(role));
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not switch. Please try again.");
      setBusy(null);
    }
  }

  const plain = (
    <div className="hidden text-right md:block">
      <p className="text-[13px] font-semibold">{name}</p>
      <p className="text-[11px] text-[#7b877f]">{email}</p>
    </div>
  );

  if (roles.length < 2 || !current) return plain;

  // One profile beside the other, each its own button (2 roles = 2 profiles, 3 roles = 3): the current one is filled, the others are one click away.
  return (
    <div className="relative flex items-center gap-2" role="group" aria-label="Your profiles">
      {roles.map((role) => {
        const isCurrent = role === current;

        return (
          <button
            key={role}
            type="button"
            disabled={busy !== null}
            aria-pressed={isCurrent}
            title={isCurrent ? `You are using your ${role} profile` : `Switch to your ${role} profile`}
            onClick={() => void switchTo(role)}
            className={`flex items-center gap-2 rounded-xl border px-2.5 py-1.5 text-left transition disabled:opacity-60 ${
              isCurrent ? "border-[#123f2b] bg-[#123f2b] text-white" : "border-[#dfe8df] bg-white text-[#203028] hover:border-[#123f2b] hover:bg-[#f3f7f1]"
            }`}
          >
            <span
              className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-cover bg-center text-xs font-semibold ${isCurrent ? "bg-[#a8e87a] text-[#123f2b]" : "bg-[#d7f7d8] text-[#164832]"}`}
              style={image ? { backgroundImage: `url(${image})` } : undefined}
            >
              {!image && initialsOf(name)}
            </span>
            <span className="hidden sm:block">
              <span className="block text-[12px] font-semibold leading-tight">{busy === role ? "Switching..." : role}</span>
              <span className={`block max-w-[8rem] truncate text-[10px] leading-tight ${isCurrent ? "text-[#d7f7d8]" : "text-[#7b877f]"}`}>{isCurrent ? "Current profile" : "Switch"}</span>
            </span>
          </button>
        );
      })}
      {error && <p role="alert" className="absolute right-4 top-full mt-1 rounded-lg bg-white px-2 py-1 text-xs text-red-600 shadow">{error}</p>}
    </div>
  );
}
