"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { requestLogout } from "./SessionGuard";
import { ApiError, apiFetch, toAppRole, toServerRole } from "../_lib/api";
import { roleHomePath } from "../_lib/roleHome";
import type { UserRole } from "../_lib/types";
import { getStoredUserEmail, getStoredUserName, getStoredUserRole, getStoredUserUid, initialsOf, saveStoredUserSession } from "../_utils/authStorage";

// Each role of a person is its own profile (their Adviser profile, their Grammarian profile). This is the name beside the picture in the top bar:
// for a person with 2 or more roles each profile is its own button, side by side, and pressing one switches to it. Nothing special shows for everyone else.
export default function ProfileSwitcher({ name, email, image, roles, settingsHref }: { name: string; email: string; image: string | null; roles: UserRole[]; settingsHref: string }) {
  const current = getStoredUserRole();
  const [busy, setBusy] = useState<UserRole | null>(null);
  const [error, setError] = useState("");
  const [menuOpen, setMenuOpen] = useState(false);
  const box = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (event: MouseEvent) => {
      if (box.current && !box.current.contains(event.target as Node)) setMenuOpen(false);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [menuOpen]);

  async function switchTo(next: UserRole) {
    if (next === current) {
      setMenuOpen((open) => !open);
      return;
    }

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
    <div ref={box} className="relative flex items-center gap-2" role="group" aria-label="Your profiles">
      {roles.map((role) => {
        const isCurrent = role === current;

        return (
          <button
            key={role}
            type="button"
            disabled={busy !== null}
            aria-pressed={isCurrent}
            aria-haspopup={isCurrent ? "menu" : undefined}
            aria-expanded={isCurrent ? menuOpen : undefined}
            title={isCurrent ? `You are using your ${role} profile. Press for Settings and Log out` : `Switch to your ${role} profile`}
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
              <span className={`block max-w-[8rem] truncate text-[10px] leading-tight ${isCurrent ? "text-[#d7f7d8]" : "text-[#7b877f]"}`}>{isCurrent ? "Settings ▾" : "Switch"}</span>
            </span>
          </button>
        );
      })}
      {menuOpen && (
        <div role="menu" className="absolute right-0 top-full z-40 mt-2 w-60 overflow-hidden rounded-xl border border-[#dfe8df] bg-white shadow-[0_18px_50px_rgba(32,48,40,0.16)]">
          <div className="border-b border-[#edf2ec] px-4 py-3">
            <p className="truncate text-[13px] font-semibold text-[#203028]">{name}</p>
            <p className="truncate text-[11px] text-[#7b877f]">{email}</p>
          </div>
          <Link href={settingsHref} role="menuitem" onClick={() => setMenuOpen(false)} className="block px-4 py-2.5 text-[13px] text-[#203028] transition hover:bg-[#f3f8f4]">
            Settings
          </Link>
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setMenuOpen(false);
              requestLogout();
            }}
            className="block w-full border-t border-[#edf2ec] px-4 py-2.5 text-left text-[13px] text-[#59645d] transition hover:bg-[#f3f8f4]"
          >
            Log out
          </button>
        </div>
      )}
      {error && <p role="alert" className="absolute right-4 top-full mt-1 rounded-lg bg-white px-2 py-1 text-xs text-red-600 shadow">{error}</p>}
    </div>
  );
}
