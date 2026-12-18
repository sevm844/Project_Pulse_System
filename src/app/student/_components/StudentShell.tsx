"use client";

import RoleShell, {
  type NavEntry,
  type RoleShellProps,
} from "../../_components/RoleShell";

const navItems: NavEntry[] = [
  { label: "Home", icon: "/nav/dashboard.png", href: "/student" },
  { label: "Capstone", icon: "/nav/projects.png", children: [
    { label: "My Project", icon: "/nav/projects.png", href: "/student/project" },
    { label: "Defense", icon: "/nav/defense.png", href: "/student/defense" },
  ] },
  { label: "Submissions", icon: "/nav/requirements.png", children: [
    { label: "Requirements", icon: "/nav/requirements.png", href: "/student/requirements" },
    { label: "Manuscript", icon: "/nav/manuscript.png", href: "/student/manuscript" },
    { label: "Documents", icon: "/nav/documents.png", href: "/student/documents" },
  ] },
  { label: "Communication", icon: "/nav/messages.png", children: [
    { label: "Messages", icon: "/nav/messages.png", href: "/student/chat" },
    { label: "Notifications", icon: "/nav/notifications.png", href: "/student/notifications" },
  ] },
];

export default function StudentShell(props: RoleShellProps) {
  return (
    <RoleShell
      role="Student"
      slug="student"
      navItems={navItems}
      {...props}
      hideContentTitle
    />
  );
}
