import { apiFetch } from "./api";

export type GoldenTicket = { given_at: string; given_by: string | null };

export type MyGoldenTicket = {
  ticket: GoldenTicket | null;
  // The team passed its Omega Defense, so the ticket is on its way from the Dean.
  omega_passed: boolean;
  group_name: string;
  // The Dean's own picture of the ticket, if he uploaded one (`version` changes whenever he replaces it).
  design?: { custom: boolean; version: number | null };
};

// What the Dean's board knows about one Omega Defense.
export type GoldenTicketState = { given_at: string | null; can_give: boolean };

export const fetchMyGoldenTicket = () => apiFetch<MyGoldenTicket>("/my-golden-ticket");

export const giveGoldenTicket = (projectId: number) => apiFetch<{ given: boolean; new: boolean }>(`/projects/${projectId}/golden-ticket`, { method: "POST" });

// The Dean's own picture of the ticket (one for the whole system). No picture = the design built into the web app.
export type TicketDesign = { custom: boolean; version: number | null };

export const fetchTicketDesignInfo = () => apiFetch<TicketDesign>("/golden-ticket/design-info");

export async function saveTicketDesign(blob: Blob): Promise<TicketDesign> {
  const body = new FormData();
  body.append("image", blob, "golden-ticket.jpg");

  return apiFetch<TicketDesign>("/golden-ticket/design", { method: "POST", body });
}

export const resetTicketDesign = () => apiFetch<TicketDesign>("/golden-ticket/design", { method: "DELETE" });
