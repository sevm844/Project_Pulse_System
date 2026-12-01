import type { DeanReportKey } from "./model";

// Which part of the Dean's reports a filter control belongs to.
export type Control = "term" | "course" | "section" | "includeClosed" | "dates" | "type" | "status";

export type ReportInfo = {
  key: DeanReportKey;
  title: string;
  // One sentence for the report centre.
  about: string;
  category: "Program overview" | "Defenses" | "People and workload";
  orientation: "portrait" | "landscape";
  controls: Control[];
  // The lists the report is made from (loaded when its page opens).
  needs: ("groups" | "progress" | "risks" | "defenses" | "monitoring")[];
};

export const REPORTS: ReportInfo[] = [
  {
    key: "program-status",
    title: "Program Status Summary",
    about: "Where every group stands, from Title Proposal to Completed, by course and section, with the groups at risk.",
    category: "Program overview",
    orientation: "portrait",
    controls: ["term", "course", "section", "includeClosed"],
    needs: ["groups", "progress", "risks"],
  },
  {
    key: "group-directory",
    title: "Group Directory",
    about: "Every group with its members, its AppDev, Capstone and Technical advisers, its title, its stage and its status.",
    category: "Program overview",
    orientation: "landscape",
    controls: ["term", "course", "section", "includeClosed"],
    needs: ["groups", "progress"],
  },
  {
    key: "defense-schedule",
    title: "Defense Schedule",
    about: "The defenses day by day: time, group, kind of defense, venue and panel.",
    category: "Defenses",
    orientation: "landscape",
    controls: ["dates", "course", "section", "type", "status"],
    needs: ["defenses"],
  },
  {
    key: "defense-results",
    title: "Defense Results",
    about: "Passed, passed with revisions, failed and waiting, by kind of defense and by group, with the Alpha, Beta and Omega Monitoring Form signatures.",
    category: "Defenses",
    orientation: "portrait",
    controls: ["term", "course", "section", "includeClosed"],
    needs: ["groups", "defenses", "monitoring"],
  },
  {
    key: "workload",
    title: "Adviser and Panelist Workload",
    about: "How many groups each adviser has in each role, and how many defenses each panelist sits on.",
    category: "People and workload",
    orientation: "portrait",
    controls: ["term", "includeClosed"],
    needs: ["groups", "defenses"],
  },
];

export const CATEGORIES = ["Program overview", "Defenses", "People and workload"] as const;

export const reportInfo = (key: string) => REPORTS.find((r) => r.key === key);
