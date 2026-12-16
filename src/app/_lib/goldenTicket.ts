import { apiFetch } from "./api";

export type GoldenTicket = { given_at: string; given_by: string | null };

export type MyGoldenTicket = {
  ticket: GoldenTicket | null;
  // The team passed its Omega Defense, so the ticket is on its way from the Dean.
  omega_passed: boolean;
  group_name: string;
};

// What the Dean's board knows about one Omega Defense.
export type GoldenTicketState = { given_at: string | null; can_give: boolean };

export const fetchMyGoldenTicket = () => apiFetch<MyGoldenTicket>("/my-golden-ticket");

export const giveGoldenTicket = (projectId: number) => apiFetch<{ given: boolean; new: boolean }>(`/projects/${projectId}/golden-ticket`, { method: "POST" });
