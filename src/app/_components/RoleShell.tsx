"use client";

import Image from "next/image";
import { usePathname, useRouter } from "next/navigation";
import {
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { apiFetch, toAppRole } from "../_lib/api";
import { requestLogout } from "./SessionGuard";
import { roleHomePath } from "../_lib/roleHome";
import type { UserRole } from "../_lib/types";
import {
  getStoredUserEmail,
  getStoredUserName,
  getStoredUserRole,
  getStoredUserRoles,
  saveStoredUserSession,
  getStoredUserUid,
  initialsOf,
} from "../_utils/authStorage";
import CloseX from "./CloseX";
import PulseLoader from "./PulseLoader";
import FeedbackDialog from "./feedback/FeedbackDialog";
import NotificationBell from "./notifications/NotificationBell";
import ProfileMenu from "./ProfileMenu";
import ProfileSwitcher from "./ProfileSwitcher";
import NavIcon from "./NavIcon";
import SidebarNav, { type NavEntry } from "./SidebarNav";
import { useProfilePhoto } from "./useProfilePhoto";

// The menu types live with the menu itself (a link, or a parent that opens in place to show its links).
export type { NavEntry, NavGroup, NavItem } from "./SidebarNav";

// Every page draws its own shell, so moving between pages builds it again. These two remember (for this tab) that access was already checked and when the
// server was last asked what roles this person holds, so a page change does not flash a "checking" screen or ask again.
let accessVerifiedFor: string | null = null;
let rolesAskedAt = 0;
const ROLES_FRESH_MS = 60000;

export type RoleShellProps = {
  title: string;
  subtitle?: string;
  hideContentTitle?: boolean;
  fitViewport?: boolean;
  // Put the page's content on one white card (like the dashboards), so a list never floats on the green background.
  card?: boolean;
  children: ReactNode;
};

type Props = RoleShellProps & {
  role: UserRole;
  // Lowercase route/segment name, e.g. "adviser" for /adviser/...
  slug: string;
  navItems: NavEntry[];
};

export default function RoleShell({
  role,
  slug,
  navItems,
  title,
  subtitle,
  hideContentTitle = false,
  fitViewport = false,
  card = false,
  children,
}: Props) {
  const pathname = usePathname();
  const router = useRouter();
  const collapsedKey = `project-pulse-${slug}-sidebar-collapsed`;
  const home = `/${slug}`;

  // Opening the site: check first (the server and the first browser paint agree). Moving between pages of the same portal: already checked.
  const [checkingAccess, setCheckingAccess] = useState(() => !(typeof window !== "undefined" && accessVerifiedFor === role && getStoredUserRole() === role));
  const [heldRoles, setHeldRoles] = useState<UserRole[]>(() => getStoredUserRoles());
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  // On a phone the sidebar is a drawer that slides over the page.
  const [menuOpen, setMenuOpen] = useState(false);
  const { photo: profileImage } = useProfilePhoto(slug);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(() => {
    if (typeof window === "undefined") return false;

    return localStorage.getItem(collapsedKey) === "true";
  });

  useEffect(() => {
    if (getStoredUserRole() !== role) {
      router.replace("/login");
      return;
    }

    accessVerifiedFor = role;
    queueMicrotask(() => setCheckingAccess(false));

    if (Date.now() - rolesAskedAt < ROLES_FRESH_MS) return;
    rolesAskedAt = Date.now();

    // The Dean may have added or taken away one of this person's roles since they signed in: ask the server what they hold now.
    void apiFetch<{ role: string; roles?: string[] }>("/me")
      .then((me) => {
        const current = toAppRole(me.role);
        const roles = (me.roles ?? [me.role]).map(toAppRole);

        saveStoredUserSession({
          uid: getStoredUserUid() ?? "",
          email: getStoredUserEmail() ?? "",
          name: getStoredUserName() ?? undefined,
          role: current,
          roles,
        });
        setHeldRoles(roles);

        // The profile in use was taken away: continue as the main role.
        if (current !== role) window.location.assign(roleHomePath(current));
      })
      .catch(() => {
        // Offline or signed out: the normal API handling deals with it; keep what is stored.
      });
  }, [role, router]);

  // The drawer closes when the page changes, and with the Escape key.
  useEffect(() => {
    queueMicrotask(() => setMenuOpen(false));
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;

    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };

    window.addEventListener("keydown", onKey);

    return () => window.removeEventListener("keydown", onKey);
  }, [menuOpen]);

  function toggleSidebar() {
    const nextValue = !sidebarCollapsed;

    setSidebarCollapsed(nextValue);
    localStorage.setItem(collapsedKey, String(nextValue));
  }

  if (checkingAccess) {
    return (
      <main className="min-h-screen bg-white">
        <PulseLoader fullScreen label="Opening Project Pulse" />
      </main>
    );
  }

  const displayName = getStoredUserName() ?? role;
  const displayEmail = getStoredUserEmail() ?? "";

  return (
    <main
      className={`shell-main ${fitViewport ? "h-dvh" : "h-screen"} overflow-hidden bg-white text-[#1f2a24]`}
      style={{ ["--sidebar-w" as string]: sidebarCollapsed ? "60px" : "200px" }}
    >
      <div className="flex h-full w-full overflow-hidden bg-white">
        {/* The sidebar is its own switch: a click on its empty space folds it to icons, another click opens it again. Links and buttons inside keep doing their own job. */}
        <aside
          onClick={(event) => {
            if ((event.target as HTMLElement).closest("a, button")) return;
            toggleSidebar();
          }}
          className={`group/side relative hidden h-screen shrink-0 flex-col justify-between overflow-visible border-r border-[#dfe8df] bg-[linear-gradient(180deg,#ffffff_0%,#fbfef9_42%,#f2fbef_100%)] px-2 py-5 transition-[width] duration-300 ease-in-out lg:flex ${
            sidebarCollapsed ? "w-[60px] cursor-e-resize" : "w-[200px] cursor-w-resize"
          }`}
        >
          <span aria-hidden="true" className="pointer-events-none absolute -right-px top-1/2 h-14 w-[3px] -translate-y-1/2 rounded-full bg-[#a8d9a0] opacity-0 transition-opacity duration-200 group-hover/side:opacity-100" />
          <div>
            <div className="flex items-center px-[5px]">
              <Image
                src="/logotop.png"
                alt="Project Pulse"
                width={34}
                height={34}
                className="shrink-0 rounded-lg"
              />
              <span
                className={`overflow-hidden whitespace-nowrap text-[14px] font-bold text-[#203028] transition-all duration-300 ease-in-out ${
                  sidebarCollapsed ? "ml-0 max-w-0 opacity-0" : "ml-2 max-w-[130px] opacity-100"
                }`}
              >
                Project Pulse
              </span>
            </div>

            <SidebarNav entries={navItems} pathname={pathname} home={home} slug={slug} collapsed={sidebarCollapsed} />
          </div>

          <button
            type="button"
            onClick={requestLogout}
            title="Log out"
            className="mb-10 mt-auto flex w-full items-center rounded-lg px-3 py-[7px] text-[13px] font-semibold text-[#4d5751] transition-colors hover:bg-[#edf9e9] hover:text-[#203028]"
          >
            <svg
              aria-hidden="true"
              viewBox="0 0 24 24"
              className="h-5 w-5 shrink-0"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.8"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
              <path d="M16 17l5-5-5-5" />
              <path d="M21 12H9" />
            </svg>
            <span className={`overflow-hidden whitespace-nowrap transition-all duration-300 ease-in-out ${sidebarCollapsed ? "ml-0 max-w-0 opacity-0" : "ml-2 max-w-[130px] opacity-100"}`}>Logout</span>
          </button>
        </aside>

        <section className="relative h-full min-w-0 flex-1 overflow-hidden bg-white">
          <div className="pointer-events-none absolute inset-x-0 bottom-0 h-[720px] bg-[radial-gradient(circle_at_50%_100%,rgba(210,255,158,0.62),rgba(207,247,236,0.52)_46%,rgba(255,255,255,0)_82%)]" />

          <div className="relative z-10 flex h-full flex-col">
            <header
              aria-label={`${title} toolbar`}
              className="flex shrink-0 items-center justify-between border-b border-[#edf2ec] px-5 py-4 lg:px-8"
            >
              <div>
                <button
                  type="button"
                  onClick={() => setMenuOpen(true)}
                  aria-label="Open the menu"
                  aria-expanded={menuOpen}
                  className="flex h-9 w-9 items-center justify-center rounded-lg border border-[#dfe8df] bg-white text-[#203028] transition hover:bg-[#f3f7f1] lg:hidden"
                >
                  <svg viewBox="0 0 16 16" className="h-4 w-4" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" aria-hidden="true">
                    <path d="M2.5 4.5h11M2.5 8h11M2.5 11.5h11" />
                  </svg>
                </button>
              </div>

              <div className="flex items-center gap-2 sm:gap-3">
                <button
                  type="button"
                  onClick={() => setFeedbackOpen(true)}
                  className="hidden rounded-lg border border-[#dfe8df] bg-white px-3 py-2 text-[13px] font-semibold text-[#59645d] transition hover:bg-[#f3f7f1] sm:block"
                >
                  Feedback
                </button>

                <NotificationBell href={`${home}/notifications`} />

                <div className="flex items-center gap-2 pl-1">
                  <ProfileSwitcher name={displayName} email={displayEmail} image={profileImage} roles={heldRoles} settingsHref={`${home}/profile`} />

                  {/* A person with 2 or more roles uses the profile buttons above (the current one opens Settings and Log out). */}
                  {heldRoles.length < 2 && <ProfileMenu name={displayName} email={displayEmail} image={profileImage} initials={initialsOf(displayName)} settingsHref={`${home}/profile`} />}
                </div>
              </div>
            </header>

            <div className={`page-enter min-h-0 flex-1 px-5 py-6 lg:px-8 ${fitViewport ? "overflow-hidden" : "overflow-y-auto"}`}>
              {!hideContentTitle && (
                <div className="mb-5">
                  <h2 className="text-2xl font-semibold tracking-tight text-[#203028]">
                    {title}
                  </h2>
                  {subtitle && (
                    <p className="mt-2 max-w-3xl text-sm leading-6 text-[#59645d]">
                      {subtitle}
                    </p>
                  )}
                </div>
              )}
              {card ? <div className="rounded-2xl border border-[#dfe8df] bg-white p-5 shadow-[0_16px_42px_rgba(31,42,36,0.07)] sm:p-7 [&>.max-w-3xl]:max-w-none [&>.max-w-4xl]:max-w-none [&>.max-w-5xl]:max-w-none [&>.max-w-6xl]:max-w-none [&>.max-w-7xl]:max-w-none">{children}</div> : children}
            </div>
          </div>
        </section>
      </div>

      {menuOpen && (
        <div className="fixed inset-0 z-[90] lg:hidden" role="dialog" aria-modal="true" aria-label="Menu">
          <button type="button" aria-label="Close the menu" onClick={() => setMenuOpen(false)} className="absolute inset-0 bg-[#123f2b]/40" />

          <div className="relative flex h-full w-[260px] max-w-[85vw] flex-col justify-between overflow-y-auto bg-[linear-gradient(180deg,#ffffff_0%,#fbfef9_42%,#f2fbef_100%)] px-2 py-5 shadow-[0_0_40px_rgba(18,63,43,0.25)]">
            <div>
              <div className="flex items-center justify-between gap-2 px-2">
                <div className="flex items-center gap-2">
                  <Image src="/logotop.png" alt="Project Pulse" width={34} height={34} className="rounded-lg" />
                  <span className="text-[14px] font-bold text-[#203028]">Project Pulse</span>
                </div>
                <CloseX onClick={() => setMenuOpen(false)} label="Close the menu" />
              </div>

              {/* A tap on any link closes the drawer (the page may be the one already open, so the address alone would not). */}
              <div onClick={(event) => { if ((event.target as HTMLElement).closest("a")) setMenuOpen(false); }}>
                <SidebarNav entries={navItems} pathname={pathname} home={home} slug={slug} collapsed={false} />
              </div>
            </div>

            <div className="space-y-1 text-[13px] font-semibold text-[#4d5751]">
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  setFeedbackOpen(true);
                }}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-[7px] transition hover:bg-[#edf9e9] hover:text-[#203028]"
              >
                <NavIcon src="/nav/feedback.png" />
                <span>Report a bug</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setMenuOpen(false);
                  requestLogout();
                }}
                className="flex w-full items-center gap-2 rounded-lg px-3 py-[7px] transition hover:bg-[#edf9e9] hover:text-[#203028]"
              >
                <svg aria-hidden="true" viewBox="0 0 24 24" className="h-5 w-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
                  <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
                  <path d="M16 17l5-5-5-5" />
                  <path d="M21 12H9" />
                </svg>
                <span>Logout</span>
              </button>
            </div>
          </div>
        </div>
      )}

      {feedbackOpen && <FeedbackDialog onClose={() => setFeedbackOpen(false)} />}
    </main>
  );
}
