"use client";

import RoleShell, {
  type NavEntry,
  type RoleShellProps,
} from "../../_components/RoleShell";

const navItems: NavEntry[] = [
  { label: "Home", icon: "/nav/dashboard.png", href: "/adviser" },
  { label: "Groups", icon: "/nav/projects.png", children: [
    { label: "Assigned Groups", icon: "/nav/projects.png", href: "/adviser/assigned-groups" },
    { label: "Defense", icon: "/nav/defense.png", href: "/adviser/defense" },
  ] },
  { label: "Submissions", icon: "/nav/requirements.png", children: [
    { label: "Requirements", icon: "/nav/requirements.png", href: "/adviser/requirements" },
    { label: "Documents", icon: "/nav/documents.png", href: "/adviser/documents" },
    { label: "Manuscripts", icon: "/nav/manuscript.png", href: "/adviser/manuscripts" },
  ] },
  { label: "Communication", icon: "/nav/messages.png", children: [
    { label: "Messages", icon: "/nav/messages.png", href: "/adviser/messages" },
    { label: "Notifications", icon: "/nav/notifications.png", href: "/adviser/notifications" },
  ] },
];

export default function AdviserShell(props: RoleShellProps) {
  return (
    <RoleShell
      role="Adviser"
      slug="adviser"
      navItems={navItems}
      {...props}
    />
  );
}
