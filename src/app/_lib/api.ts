import type { UserRole } from "./types";
import { clearStoredUserSession, getStoredToken } from "../_utils/authStorage";

export const API_BASE_URL =
  process.env.NEXT_PUBLIC_API_URL ?? "http://127.0.0.1:8000/api";

export class ApiError extends Error {
  status: number;
  // The server's whole answer, for the few screens that need more than the message (the schedule sheet reads row_errors).
  data: unknown;

  constructor(message: string, status: number, data?: unknown) {
    super(message);
    this.status = status;
    this.data = data;
  }
}

export type ApiUser = {
  user_id: number;
  role_id: number;
  role: string;
  roles: string[];
  extra_role_ids: number[];
  fname: string;
  lname: string;
  email: string;
  account_status: string;
  created_at: string | null;
  // Only in the paged list: has this person ever signed in? (An account that never did, and has no records, can be deleted.)
  has_activity?: boolean;
};

// One page of the Dean's user list.
export type ApiUserPage = {
  items: ApiUser[];
  total: number;
  page: number;
  last_page: number;
  per_page: number;
  inactive_total: number;
};

export type ApiRole = {
  role_id: number;
  role_name: string;
  role_description: string | null;
};

async function send<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const headers = new Headers(options.headers);
  headers.set("Accept", "application/json");

  // A FormData body (file upload) needs the browser to set its own multipart Content-Type.
  if (options.body && !(options.body instanceof FormData)) {
    headers.set("Content-Type", "application/json");
  }

  const token = getStoredToken();
  if (token) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  let response: Response;
  const isRead = (options.method ?? "GET").toUpperCase() === "GET";

  try {
    response = await fetch(`${API_BASE_URL}${path}`, { ...options, headers });

    // A busy moment on the server: a read is quietly tried again (at most twice) instead of showing an error.
    for (let tries = 0; isRead && response.status === 429 && tries < 2; tries++) {
      const wait = Number(response.headers.get("Retry-After")) || 3;
      await new Promise((resolve) => setTimeout(resolve, Math.min(wait, 6) * 1000));
      response = await fetch(`${API_BASE_URL}${path}`, { ...options, headers });
    }
  } catch {
    throw new ApiError(
      "Cannot reach the server. Please check that the backend is running.",
      0,
    );
  }

  const data = await response.json().catch(() => null);

  if (!response.ok) {
    // Expired or revoked login: clear the session and go back to the login page.
    if (
      response.status === 401 &&
      token &&
      path !== "/login" &&
      typeof window !== "undefined"
    ) {
      clearStoredUserSession();
      window.location.href = "/login";
    }

    if (response.status === 429) {
      throw new ApiError(
        "Too many attempts. Please wait a minute and try again.",
        429,
      );
    }

    const firstFieldError = data?.errors
      ? (Object.values(data.errors as Record<string, string[]>)[0]?.[0] ??
        undefined)
      : undefined;

    throw new ApiError(
      firstFieldError ?? data?.message ?? "Something went wrong.",
      response.status,
      data,
    );
  }

  return data as T;
}

// Moving quickly between pages used to ask the server for the same lists again and again (and use up its allowance, which showed "Too many attempts").
// Reads are therefore shared: the same read asked while it is still on its way gets the same answer, and an answer is reused for a few seconds.
// Any change (POST, PUT, DELETE) throws the saved answers away, so what a person has just done is always read fresh.
const READ_REUSE_MS = 4000;
const recentReads = new Map<string, { at: number; data: unknown }>();
const readsOnTheWay = new Map<string, Promise<unknown>>();

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
): Promise<T> {
  const method = (options.method ?? "GET").toUpperCase();

  if (method !== "GET") {
    try {
      return await send<T>(path, options);
    } finally {
      recentReads.clear();
      readsOnTheWay.clear();
    }
  }

  // A read that must never be shared (a poll, a call that can be cancelled) says so with cache: "no-store" or a signal.
  if (options.cache === "no-store" || options.signal) return send<T>(path, options);

  const key = `${getStoredToken() ?? ""}|${path}`;
  const saved = recentReads.get(key);

  if (saved && Date.now() - saved.at < READ_REUSE_MS) return structuredClone(saved.data) as T;

  const pending = readsOnTheWay.get(key);
  if (pending) return structuredClone(await pending) as T;

  const request = send<T>(path, options);
  readsOnTheWay.set(key, request);

  try {
    const data = await request;
    // Only keep it if nothing was changed meanwhile (a change clears the map and the request is no longer the one on its way).
    if (readsOnTheWay.get(key) === request) recentReads.set(key, { at: Date.now(), data });

    return structuredClone(data) as T;
  } finally {
    if (readsOnTheWay.get(key) === request) readsOnTheWay.delete(key);
  }
}

// Files are private: they are fetched with the login token, then saved or shown from memory.
async function fetchPrivateFile(path: string): Promise<Blob> {
  const token = getStoredToken();
  let response: Response;

  try {
    response = await fetch(`${API_BASE_URL}${path}`, {
      headers: token ? { Authorization: `Bearer ${token}` } : {},
    });
  } catch {
    throw new ApiError(
      "Cannot reach the server. Please check that the backend is running.",
      0,
    );
  }

  if (!response.ok) {
    throw new ApiError(
      "This file is not available or you do not have access to it.",
      response.status,
    );
  }

  return response.blob();
}

function saveBlob(blob: Blob, fileName: string | null) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");

  link.href = url;
  link.download = fileName || "file";
  link.click();

  URL.revokeObjectURL(url);
}

// A short-lived direct address to a stored file: the browser then takes the file from the storage itself and not through the API, which is much
// faster for a big PDF. null means "not available here": the old way (through the API) is used. A real refusal (404 or 403) is passed on.
async function directFileUrl(submissionId: number, version: number | undefined, attachment: boolean): Promise<string | null> {
  const base = version === undefined ? `/submissions/${submissionId}/file-link` : `/submissions/${submissionId}/versions/${version}/file-link`;

  try {
    const answer = await apiFetch<{ url: string | null }>(`${base}${attachment ? "?disposition=attachment" : ""}`, { cache: "no-store" });

    return answer.url;
  } catch (err) {
    if (err instanceof ApiError && (err.status === 404 || err.status === 403)) throw err;

    return null;
  }
}

function saveFromAddress(url: string) {
  const link = document.createElement("a");

  link.href = url;
  link.rel = "noopener";
  link.click();
}

export async function downloadSubmission(
  submissionId: number,
  fileName: string | null,
  version?: number,
) {
  const direct = await directFileUrl(submissionId, version, true);

  if (direct) {
    saveFromAddress(direct);
    return;
  }

  const path =
    version === undefined
      ? `/submissions/${submissionId}/download`
      : `/submissions/${submissionId}/versions/${version}/download`;

  saveBlob(await fetchPrivateFile(path), fileName);
}

// Every current file of a group's submissions in one ZIP (the server checks each file with the same rule as a single download).
export async function downloadProjectDocuments(projectId: number, groupName: string) {
  saveBlob(await fetchPrivateFile(`/projects/${projectId}/documents.zip`), `${groupName} - documents.zip`);
}

// A template or guide file attached to an assignment (up to 3 per assignment).
export async function downloadRequirementAttachment(requirementId: number, attachmentId: number, fileName: string | null) {
  saveBlob(await fetchPrivateFile(`/requirements/${requirementId}/attachment/${attachmentId}`), fileName);
}

// A form from the Forms shelf (Requirements page).
export async function downloadSharedForm(formId: number, fileName: string | null) {
  saveBlob(await fetchPrivateFile(`/forms/${formId}/file`), fileName);
}

// A temporary address for showing a submitted file in the browser. Call URL.revokeObjectURL when done.
export async function previewSubmission(submissionId: number, mimeType: string, version?: number): Promise<string> {
  const blob = await fetchPrivateFile(
    version === undefined ? `/submissions/${submissionId}/download` : `/submissions/${submissionId}/versions/${version}/download`,
  );

  // The type is set here (PDF or image only), so a file can never be shown as a web page.
  return URL.createObjectURL(new Blob([blob], { type: mimeType }));
}

// The kinds of file a browser tab can show by itself (the type is forced here, so a submitted file can never be shown as a web page).
const TAB_TYPES: Record<string, string> = { pdf: "application/pdf", png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg" };
export const DOCX_TYPE = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

// A submitted file opens in a NEW TAB, never in the download list: a PDF or picture straight in the tab, a Word (.docx) file in the website's own
// reading page (/view/submission/...). Only kinds a browser cannot show at all (older .doc, PowerPoint, ZIP) are saved to the computer.
// The tab is opened first, while the click is still fresh, or the browser blocks it as a pop-up.
export async function openSubmissionInTab(submissionId: number, fileName: string | null, version?: number) {
  const extension = (fileName ?? "").split(".").pop()?.toLowerCase() ?? "";
  const type = TAB_TYPES[extension];

  if (extension === "docx") {
    const query = new URLSearchParams({ name: fileName ?? "document.docx" });
    if (version !== undefined) query.set("v", String(version));

    if (!window.open(`/view/submission/${submissionId}?${query}`, "_blank")) await downloadSubmission(submissionId, fileName, version);
    return;
  }

  if (!type) {
    await downloadSubmission(submissionId, fileName, version);
    return;
  }

  const tab = window.open("", "_blank");

  try {
    // The fast way first: the tab goes straight to the stored file (its type is forced to PDF or picture on the server).
    const direct = await directFileUrl(submissionId, version, false);

    if (direct) {
      if (tab) tab.location.href = direct;
      else await downloadSubmission(submissionId, fileName, version);

      return;
    }

    const url = await previewSubmission(submissionId, type, version);
    if (tab) tab.location.href = url;
    else await downloadSubmission(submissionId, fileName, version);
  } catch (err) {
    tab?.close();
    throw err;
  }
}

// The signed letter of a removal (the Dean's Secretary's and the Dean's records). A PDF or picture opens in a new tab (the type is forced here, never a web page); a Word file is saved.
export async function openRemovalLetter(removalId: number, fileName: string | null) {
  const extension = (fileName ?? "").split(".").pop()?.toLowerCase() ?? "";
  const type = TAB_TYPES[extension];

  if (!type) {
    saveBlob(await fetchPrivateFile(`/member-removals/${removalId}/letter`), fileName);
    return;
  }

  const tab = window.open("", "_blank");

  try {
    const blob = await fetchPrivateFile(`/member-removals/${removalId}/letter`);
    const url = URL.createObjectURL(new Blob([blob], { type }));

    if (tab) tab.location.href = url;
    else saveBlob(blob, fileName);
  } catch (err) {
    tab?.close();
    throw err;
  }
}

// The signed letter of a removal saved to the computer (the file as it was handed in).
export async function downloadRemovalLetter(removalId: number, fileName: string | null) {
  saveBlob(await fetchPrivateFile(`/member-removals/${removalId}/letter`), fileName);
}

// The Dean's similarity report (a PDF): saved to the computer, or opened in the browser (the type is forced to PDF, never a web page).
export async function downloadSimilarityReport(reportId: number, fileName: string | null) {
  saveBlob(await fetchPrivateFile(`/similarity-reports/${reportId}/file`), fileName);
}

export async function previewSimilarityReport(reportId: number): Promise<string> {
  const blob = await fetchPrivateFile(`/similarity-reports/${reportId}/file`);

  return URL.createObjectURL(new Blob([blob], { type: "application/pdf" }));
}

// The database says "Dean's Secretary"; the website's own key for that role is "Secretary" (it also names its folder and addresses).
export function toAppRole(roleName: string): UserRole {
  return (roleName === "Dean's Secretary"
    ? "Secretary"
    : roleName) as UserRole;
}

// The other way round: the name the server uses for a role.
export function toServerRole(role: UserRole): string {
  return role === "Secretary" ? "Dean's Secretary" : role;
}

// Revokes the token on the server, then clears the saved session in the browser.
export async function logoutFromApi() {
  try {
    await apiFetch("/logout", { method: "POST" });
  } catch {
    // The token may already be gone; the browser session is cleared either way.
  }

  clearStoredUserSession();
}
// A form from the Forms shelf, read into memory (to show it, or to copy a Word form into a group's own document).
export async function fetchSharedFormBlob(formId: number): Promise<Blob> {
  return fetchPrivateFile(`/forms/${formId}/file`);
}

// A temporary address for showing a form in the browser. The type is set here, so a file can never be shown as a web page. Call URL.revokeObjectURL when done.
export async function previewSharedForm(formId: number, mimeType: string): Promise<string> {
  return URL.createObjectURL(new Blob([await fetchPrivateFile(`/forms/${formId}/file`)], { type: mimeType }));
}

// The exact PDF a version frozen from Google Docs keeps: opened in a NEW TAB (the type is forced to PDF, never a web page).
export async function openVersionPdf(projectId: number, versionNo: number) {
  const tab = window.open("", "_blank");

  try {
    const url = URL.createObjectURL(new Blob([await fetchPrivateFile(`/projects/${projectId}/manuscript/versions/${versionNo}/pdf`)], { type: "application/pdf" }));
    if (tab) tab.location.href = url;
    else saveBlob(await fetchPrivateFile(`/projects/${projectId}/manuscript/versions/${versionNo}/pdf`), `manuscript-version-${versionNo}.pdf`);
  } catch (err) {
    tab?.close();
    throw err;
  }
}

// A POST that answers with a file (the Google Doc as a Word file), read into memory.
export async function postForBlob(path: string): Promise<Blob> {
  const token = getStoredToken();
  let response: Response;

  try {
    response = await fetch(`${API_BASE_URL}${path}`, { method: "POST", headers: token ? { Authorization: `Bearer ${token}`, Accept: "*/*" } : { Accept: "*/*" } });
  } catch {
    throw new ApiError("Cannot reach the server. Please check that the backend is running.", 0);
  }

  if (!response.ok) {
    let message = "Something went wrong.";
    try {
      message = (await response.json())?.message ?? message;
    } catch {
      // the answer was not JSON
    }
    throw new ApiError(message, response.status);
  }

  return response.blob();
}

// The template of the student list (a CSV with the titles and two made-up rows), saved to the computer.
export async function downloadStudentListTemplate() {
  saveBlob(await fetchPrivateFile("/students/import/template"), "student-list-template.csv");
}

// The Dean's Golden Ticket picture, read with the sign-in token (an <img> cannot send it): returns an address for an <img>.
export async function goldenTicketPictureUrl(): Promise<string> {
  return URL.createObjectURL(await fetchPrivateFile("/golden-ticket/design"));
}
