"use client";

import RoleShell, {
  type NavEntry,
  type RoleShellProps,
} from "../../_components/RoleShell";

const navItems: NavEntry[] = [
  { label: "Home", icon: "/nav/dashboard.png", href: "/panelist" },
  { label: "Review Materials", icon: "/nav/documents.png", children: [
    { label: "Manuscripts", icon: "/nav/manuscript.png", href: "/panelist/manuscripts" },
    { label: "Forms", icon: "/nav/documents.png", href: "/panelist/forms" },
  ] },
  { label: "Communication", icon: "/nav/messages.png", children: [
    { label: "Messages", icon: "/nav/messages.png", href: "/panelist/messages" },
    { label: "Notifications", icon: "/nav/notifications.png", href: "/panelist/notifications" },
  ] },
];

export default function PanelistShell(props: RoleShellProps) {
  return (
    <RoleShell
      role="Panelist"
      slug="panelist"
      navItems={navItems}
      {...props}
    />
  );
}
