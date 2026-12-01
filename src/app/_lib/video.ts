import { apiFetch } from "./api";

// The video reference of a team: ONE YouTube link per team, sent by any of its students and read by the Dean. Not a final output (the Secretary never sees it).
export type TeamVideo = { url: string; submitted_by: string | null; sent_at: string; updated_at: string };

export type DeanVideoRow = {
  group_id: number;
  group_name: string;
  course: string;
  section: string;
  school_year: string | null;
  semester: string | null;
  status: string;
  title: string | null;
  video: TeamVideo | null;
};

export const fetchMyVideo = () => apiFetch<{ video: TeamVideo | null }>("/my-video", { cache: "no-store" }).then((r) => r.video);
export const saveMyVideo = (url: string) => apiFetch<{ video: TeamVideo }>("/my-video", { method: "PUT", body: JSON.stringify({ url }) }).then((r) => r.video);
export const fetchDeanVideos = () => apiFetch<DeanVideoRow[]>("/videos", { cache: "no-store" });
