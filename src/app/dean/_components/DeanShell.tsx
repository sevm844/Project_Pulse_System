"use client";

import RoleShell, {
  type NavEntry,
  type RoleShellProps,
} from "../../_components/RoleShell";

const navItems: NavEntry[] = [
  { label: "Home", icon: "/nav/dashboard.png", href: "/dean" },
  { label: "Group Monitoring", icon: "/nav/projects.png", children: [
    { label: "Projects", icon: "/nav/projects.png", href: "/dean/projects", matches: ["/dean/projects", "/dean/assigned-groups"] },
    { label: "Defenses", icon: "/nav/defense.png", href: "/dean/defense" },
  ] },
  { label: "Submissions", icon: "/nav/requirements.png", children: [
    { label: "Requirements", icon: "/nav/requirements.png", href: "/dean/requirements" },
    { label: "Documents", icon: "/nav/documents.png", href: "/dean/documents" },
    { label: "Manuscripts", icon: "/nav/manuscript.png", href: "/dean/manuscripts" },
    { label: "Certificates", icon: "/nav/certificates.png", href: "/dean/certificates" },
  ] },
  { label: "Management", icon: "/nav/administration.png", children: [
    { label: "Administration", icon: "/nav/administration.png", href: "/dean/administration" },
    { label: "Reports", icon: "/nav/reports.png", href: "/dean/reports" },
    { label: "Feedback", icon: "/nav/feedback.png", href: "/dean/feedback" },
  ] },
  { label: "Communication", icon: "/nav/messages.png", children: [
    { label: "Messages", icon: "/nav/messages.png", href: "/dean/messages" },
    { label: "Notifications", icon: "/nav/notifications.png", href: "/dean/notifications" },
  ] },
];

export default function DeanShell(props: RoleShellProps) {
  return (
    <RoleShell
      role="Dean"
      slug="dean"
      navItems={navItems}
      {...props}
      hideContentTitle
    />
  );
}
