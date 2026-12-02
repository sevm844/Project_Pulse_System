import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // CLAUDE.md is the single place for project rules, so skip the auto-generated AGENTS.md.
  agentRules: false,
  // The server does not announce what it runs on.
  poweredByHeader: false,
  // The Dean's Secretary's pages used to live under /coordinator. An old saved address still lands in the right place (a temporary redirect, so
  // a browser never remembers it as permanent).
  async redirects() {
    return [
      { source: "/coordinator/:path*", destination: "/secretary/:path*", permanent: false },
      // The Dean's Administration > Groups page was moved into Projects (change adviser, move an adviser's groups, confirm closure): an old saved address lands there.
      { source: "/dean/administration/groups", destination: "/dean/projects", permanent: false },
      // The Grammarian's Manuscripts page was removed (she only receives the final manuscript, in the Review Queue): an old saved address lands there.
      { source: "/grammarian/manuscripts", destination: "/grammarian/review-queue", permanent: false },
      // The Secretary's Collection Tracker was removed (the Final Output Records page shows the same): an old saved address lands there.
      { source: "/secretary/collection-tracker", destination: "/secretary/group-folders", permanent: false },
      // The Secretary reads removed students inside each team's record (Final Output Records and Archived Capstone Projects), not on a page of their own.
      { source: "/secretary/removed-students", destination: "/secretary/group-folders", permanent: false },
    ];
  },
  // Headers on every page: it cannot be shown inside another site (clickjacking), files are not guessed to be something else, the address a
  // visitor came from is not sent to other sites, and powerful browser features the system never uses are switched off.
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), payment=()" },
          { key: "Strict-Transport-Security", value: "max-age=31536000; includeSubDomains" },
        ],
      },
    ];
  },
};

export default nextConfig;
