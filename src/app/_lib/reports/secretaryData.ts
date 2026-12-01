import { apiFetch } from "../api";
import type { PrintedCopy } from "./data";
import type { SecretaryData } from "./secretaryBuild";

// Everything the Dean's Secretary's reports are made from: one list of every team (members, advisers, defenses with their panel, certificate, final outputs).
export const loadSecretaryData = () => apiFetch<SecretaryData>("/secretary-reports/data");

// The reference number of the copy that is about to be printed (and the log of who printed what).
export const issueSecretaryPrintNumber = (report: string, filters: string) =>
  apiFetch<PrintedCopy>("/secretary-reports/print", { method: "POST", body: JSON.stringify({ report, filters: filters.slice(0, 600) }) });
