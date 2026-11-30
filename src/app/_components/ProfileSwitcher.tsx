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

  // One round profile picture per role, side by side, like the single picture everyone else has (2 roles = 2 pictures, 3 roles = 3). Hovering one draws a ring round it;
  // the picture in use has a dark ring and opens Settings and Log out, any other one switches to that profile. A small letter on each tells the roles apart.
  return (
    <div ref={box} className="relative flex items-center gap-3" role="group" aria-label="Your profiles">
      {plain}
      <div className="flex items-center gap-2.5">
        {roles.map((role) => {
          const isCurrent = role === current;

          return (
            <div key={role} className="group relative">
              <button
                type="button"
                disabled={busy !== null}
                aria-pressed={isCurrent}
                aria-haspopup={isCurrent ? "menu" : undefined}
                aria-expanded={isCurrent ? menuOpen : undefined}
                aria-label={isCurrent ? `Your ${role} profile. Settings and Log out` : `Switch to your ${role} profile`}
                onClick={() => void switchTo(role)}
                className={`flex h-[34px] w-[34px] items-center justify-center rounded-full bg-cover bg-center text-xs font-semibold text-[#203028] transition disabled:opacity-60 ${
                  isCurrent ? "bg-[#a8e87a] ring-2 ring-[#123f2b] ring-offset-2" : "bg-[#d7f7d8] ring-offset-2 hover:ring-2 hover:ring-[#a8e87a]"
                }`}
                style={image ? { backgroundImage: `url(${image})` } : undefined}
              >
                {busy === role ? <span className="h-3.5 w-3.5 animate-spin rounded-full border-2 border-[#123f2b] border-t-transparent" /> : !image && initialsOf(name)}
              </button>
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute -bottom-1 -right-1 flex h-4 w-4 items-center justify-center rounded-full border border-white text-[9px] font-bold ${isCurrent ? "bg-[#123f2b] text-white" : "bg-[#d7f7d8] text-[#123f2b]"}`}
              >
                {role.charAt(0)}
              </span>
              <span className={`pointer-events-none absolute left-1/2 top-full z-50 mt-2 -translate-x-1/2 whitespace-nowrap rounded-md bg-[#123f2b] px-2 py-1 text-[11px] font-semibold text-white opacity-0 shadow transition-opacity duration-150 ${menuOpen ? "" : "group-hover:opacity-100"}`}>
                {isCurrent ? `${role} (in use)` : `Switch to ${role}`}
              </span>
            </div>
          );
        })}
      </div>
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
