import type { SecretaryReportKey } from "./secretaryBuild";

// Which choices a report of the Dean's Secretary has (the same filter bar as the Dean's reports).
export type SecretaryControl = "term" | "course" | "section" | "type" | "includeClosed";

export type SecretaryReportInfo = {
  key: SecretaryReportKey;
  title: string;
  about: string;
  orientation: "portrait" | "landscape";
  controls: SecretaryControl[];
};

export const SECRETARY_REPORTS: SecretaryReportInfo[] = [
  {
    key: "team-master",
    title: "Team Master Record",
    about: "Every team with its members and student numbers, its project title, and its AppDev, Capstone and Technical advisers.",
    orientation: "landscape",
    controls: ["term", "course", "section", "includeClosed"],
  },
  {
    key: "defense-panel-record",
    title: "Defense Panel Record",
    about: "Each defense with its date, venue, panel chair, panel members and result.",
    orientation: "landscape",
    controls: ["term", "course", "section", "type", "includeClosed"],
  },
  {
    key: "registrar-results",
    title: "Defense Results for the Registrar",
    about: "Every student's defense results, section by section, ready to give to the registrar.",
    orientation: "landscape",
    controls: ["term", "course", "section", "includeClosed"],
  },
  {
    key: "completion-list",
    title: "Capstone Completion List",
    about: "The students who completed the capstone, and what the other teams still need.",
    orientation: "portrait",
    controls: ["term", "course", "section", "includeClosed"],
  },
];

export const secretaryReportInfo = (key: string) => SECRETARY_REPORTS.find((r) => r.key === key);
