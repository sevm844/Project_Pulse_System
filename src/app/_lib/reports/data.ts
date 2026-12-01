import { apiFetch } from "../api";
import type { ApiDefense } from "../defenses";
import type { ApiGroup } from "../groups";
import type { ApiRisk } from "../health";
import type { ApiProgress } from "../progress";
import type { ReportInfo } from "./catalogue";

export type MonitoringRowStatus = { state: "not_scheduled" | "pending" | "passed" | "failed"; date: string | null; adviser_signed: boolean; dean_signed: boolean };
export type MonitoringStatus = { project_id: number; group_id: number; rows: { Alpha: MonitoringRowStatus; Beta: MonitoringRowStatus; Omega: MonitoringRowStatus } };

export type PrintedCopy = { print_id: number; number: string; report: string; title: string; filters: string | null; printed_by: string | null; printed_at: string };

// Everything the reports are made from. A report only loads what it needs; the rest stays empty.
export type ReportData = {
  groups: ApiGroup[];
  progress: ApiProgress[];
  risks: ApiRisk[];
  defenses: ApiDefense[];
  monitoring: MonitoringStatus[];
};

export const emptyData: ReportData = { groups: [], progress: [], risks: [], defenses: [], monitoring: [] };

// Working groups and archived ones are two lists on the server (archived ones leave the working lists); a report shows both.
async function allGroups(): Promise<ApiGroup[]> {
  const [working, archived] = await Promise.all([apiFetch<ApiGroup[]>("/groups"), apiFetch<ApiGroup[]>("/groups?archived=1")]);
  const seen = new Set(working.map((g) => g.group_id));

  return [...working, ...archived.filter((g) => !seen.has(g.group_id))];
}

export async function loadReportData(info: ReportInfo): Promise<ReportData> {
  const wants = new Set(info.needs);
  const [groups, progress, risks, defenses, monitoring] = await Promise.all([
    wants.has("groups") ? allGroups() : Promise.resolve([]),
    wants.has("progress") ? apiFetch<ApiProgress[]>("/progress") : Promise.resolve([]),
    wants.has("risks") ? apiFetch<ApiRisk[]>("/risks") : Promise.resolve([]),
    wants.has("defenses") ? apiFetch<ApiDefense[]>("/defenses") : Promise.resolve([]),
    wants.has("monitoring") ? apiFetch<MonitoringStatus[]>("/reports/monitoring-status") : Promise.resolve([]),
  ]);

  return { groups, progress, risks, defenses, monitoring };
}

// Asks the server for the reference number of the copy that is about to be printed (and logs it).
export const issuePrintNumber = (report: string, filters: string) =>
  apiFetch<PrintedCopy>("/reports/print", { method: "POST", body: JSON.stringify({ report, filters: filters.slice(0, 600) }) });

export const fetchPrintedCopies = (limit = 12) => apiFetch<PrintedCopy[]>(`/reports/prints?limit=${limit}`, { cache: "no-store" });
