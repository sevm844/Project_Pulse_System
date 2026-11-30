"use client";

import Link from "next/link";
import NavIcon from "./NavIcon";

// A link in the sidebar (leaf), and a group: a heading with its links shown under it.
export type NavItem = {
  label: string;
  icon: string;
  href: string;
  // Extra path prefixes that also highlight this item. Defaults to [href].
  matches?: string[];
};

export type NavGroup = {
  label: string;
  icon?: string;
  children: NavItem[];
};

export type NavEntry = NavItem | NavGroup;

const isGroup = (entry: NavEntry): entry is NavGroup => "children" in entry;

// The dashboard link must match exactly, or it would light up on every page.
function itemActive(item: NavItem, pathname: string, home: string) {
  return (item.matches ?? [item.href]).some((match) => (match === home ? pathname === home : pathname.startsWith(match)));
}

// The sidebar's menu. A group is a small heading with its links always shown underneath (nothing to click open); the heading itself goes nowhere.
export default function SidebarNav({ entries, pathname, home, collapsed }: { entries: NavEntry[]; pathname: string; home: string; slug?: string; collapsed: boolean }) {
  const row = (active: boolean) =>
    `flex w-full items-center rounded-lg px-3 py-[7px] transition-colors ${
      active ? "bg-[#d7f7d8] text-[#123f2b]" : "text-[#4d5751] hover:bg-[#edf9e9] hover:text-[#203028]"
    }`;

  const link = (item: NavItem) => (
    <Link key={item.href} href={item.href} title={item.label} className={row(itemActive(item, pathname, home))}>
      <NavIcon src={item.icon} />
      {/* The words slide away and fade (they are not removed) so the menu folds smoothly. */}
      <span className={`overflow-hidden whitespace-nowrap transition-all duration-300 ease-in-out ${collapsed ? "ml-0 max-w-0 opacity-0" : "ml-2 max-w-[150px] opacity-100"}`}>{item.label}</span>
    </Link>
  );

  return (
    <nav className="mt-5 text-[13px] font-semibold" aria-label="Main menu">
      <div className="space-y-1">
        {entries.map((entry, index) => {
          // a plain link right after a group gets room, so it is not mistaken for one of the group's links
          if (!isGroup(entry)) return index > 0 && isGroup(entries[index - 1]) ? <div key={entry.href} className="pt-3">{link(entry)}</div> : link(entry);

          return (
            <div key={entry.label} role="group" aria-label={entry.label} className="space-y-1 pt-3">
              <p className={`overflow-hidden whitespace-nowrap px-3 text-[10px] font-semibold uppercase tracking-[0.1em] text-[#8a958e] transition-all duration-300 ease-in-out ${collapsed ? "max-h-0 opacity-0" : "max-h-5 pb-0.5 opacity-100"}`}>{entry.label}</p>
              <div className={`mx-3 border-t border-[#dfe8df] transition-opacity duration-300 ${collapsed ? "opacity-100" : "opacity-0"}`} />
              {entry.children.map(link)}
            </div>
          );
        })}
      </div>
    </nav>
  );
}
