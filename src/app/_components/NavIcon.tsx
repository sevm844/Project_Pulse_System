// Clean one-colour line icons for the sidebar (they take the text colour, so they follow active / hover automatically).
// One style for all: thin rounded lines, soft corners and one small detail inside each shape.
const PATHS: Record<string, React.ReactNode> = {
  // Home: a soft house with a small smile
  dashboard: (<><path d="M9.6 3.8a3.6 3.6 0 0 1 4.8 0l4.6 3.9a3.6 3.6 0 0 1 1.3 2.8v6.2a3 3 0 0 1-3 3H6.7a3 3 0 0 1-3-3v-6.2a3.6 3.6 0 0 1 1.3-2.8z" /><path d="M9.8 15a3.2 3.2 0 0 0 4.4 0" /></>),
  // Projects: a folder with a small line
  projects: (<><path d="M3.5 7.5A2.5 2.5 0 0 1 6 5h3.2l2.1 2.3H18a2.5 2.5 0 0 1 2.5 2.5v7.7A2.5 2.5 0 0 1 18 20H6a2.5 2.5 0 0 1-2.5-2.5z" /><path d="M8.5 14h4" /></>),
  // Defense: a screen with a dash
  defense: (<><rect x="3.5" y="4" width="17" height="12" rx="3" /><path d="M9 20h6M12 16v4M8.5 10h5" /></>),
  // Requirements: a clipboard with a check
  requirements: (<><path d="M8 5.5H7A2.5 2.5 0 0 0 4.5 8v10.5A2.5 2.5 0 0 0 7 21h10a2.5 2.5 0 0 0 2.5-2.5V8A2.5 2.5 0 0 0 17 5.5h-1" /><rect x="8" y="3" width="8" height="4.5" rx="1.8" /><path d="m9.3 14.2 2 2 3.6-3.8" /></>),
  // Documents: a page with a folded corner
  documents: (<><path d="M14 3.5H8A2.5 2.5 0 0 0 5.5 6v12A2.5 2.5 0 0 0 8 20.5h8a2.5 2.5 0 0 0 2.5-2.5V8z" /><path d="M14 3.5V8h4.5M9 13h6M9 16.5h4" /></>),
  // Manuscript: a book
  manuscript: (<><path d="M5 5.5A2.5 2.5 0 0 1 7.5 3H19v14.5H7.5A2.5 2.5 0 0 0 5 20z" /><path d="M5 20a2.5 2.5 0 0 0 2.5 1H19v-3.5M9.5 7.5H15" /></>),
  // Review queue: a stack in a tray
  "review-queue": (<><path d="M8 3.5h8M6.5 6.5h11" /><path d="M5 10h14l-.9 8.6a2.4 2.4 0 0 1-2.4 2.1H8.3a2.4 2.4 0 0 1-2.4-2.1z" /><path d="M10 14h4" /></>),
  // Certificates: a seal with ribbons
  certificates: (<><circle cx="12" cy="9" r="5.5" /><path d="m8.8 13.6-1.1 7 4.3-2.4 4.3 2.4-1.1-7M9.8 9l1.5 1.5L14.4 7.6" /></>),
  // Administration: a shield with a check
  administration: (<><path d="M12 3.2 19.5 6v5.6c0 4.4-3 7.8-7.5 9.2-4.5-1.4-7.5-4.8-7.5-9.2V6z" /><path d="m9 12 2.2 2.2L15.2 10" /></>),
  // Reports: a rounded square with bars
  reports: (<><rect x="3.5" y="3.5" width="17" height="17" rx="4" /><path d="M8.2 16v-3M12 16V8.5M15.8 16v-5" /></>),
  // Feedback: a speech bubble with lines
  feedback: (<><path d="M4.5 6A2.5 2.5 0 0 1 7 3.5h10A2.5 2.5 0 0 1 19.5 6v8A2.5 2.5 0 0 1 17 16.5h-5.8l-4 3.5v-3.5H7A2.5 2.5 0 0 1 4.5 14z" /><path d="M8.5 8.5h7M8.5 12h4" /></>),
  // Collection tracker: a calendar with a check
  "collection-tracker": (<><rect x="3.5" y="4.5" width="17" height="16" rx="3" /><path d="M3.5 9.5h17M8 2.8v3.4M16 2.8v3.4m-7.2 8.1 2 2 3.4-3.6" /></>),
  // Archive records: a box with a lid
  "archive-records": (<><rect x="3.5" y="4" width="17" height="5" rx="1.8" /><path d="M5.5 9v8.5A2.5 2.5 0 0 0 8 20h8a2.5 2.5 0 0 0 2.5-2.5V9M10 13h4" /></>),
  // Messages: an inbox tray
  messages: (<><path d="M4 13.5V8a3 3 0 0 1 3-3h10a3 3 0 0 1 3 3v5.5" /><path d="M4 13.5V17a3 3 0 0 0 3 3h10a3 3 0 0 0 3-3v-3.5h-4.8l-1.2 2.2h-4l-1.2-2.2z" /></>),
  // Notifications: a soft bell
  notifications: (<><path d="M6.2 9.5a5.8 5.8 0 1 1 11.6 0c0 4.4 1.7 6 2.2 6.5H4c.5-.5 2.2-2.1 2.2-6.5z" /><path d="M10 19.2a2.2 2.2 0 0 0 4 0" /></>),
  // Profile: a badge with a person
  profile: (<><rect x="4.5" y="3.5" width="15" height="17" rx="3.5" /><circle cx="12" cy="10" r="2.6" /><path d="M7.8 17.2c.7-1.8 2.2-2.7 4.2-2.7s3.5.9 4.2 2.7" /></>),
};

export function hasNavIcon(src: string) {
  return Boolean(PATHS[iconName(src)]);
}

function iconName(src: string) {
  return src.replace(/^.*\//, "").replace(/\.png$/, "");
}

export default function NavIcon({ src, className = "h-5 w-5" }: { src: string; className?: string }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 24 24" className={`${className} shrink-0`} fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
      {PATHS[iconName(src)]}
    </svg>
  );
}
