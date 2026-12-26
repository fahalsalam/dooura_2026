import { errorText } from "@/components/page/Page";

export const sizeText = (bytes: number) =>
  bytes < 1024 ? `${bytes} B` : bytes < 1024 * 1024 ? `${Math.round(bytes / 1024)} KB` : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

/** What the API takes for tasks and their comments. */
export const TASK_FILE_TYPES = ["image/png", "image/jpeg", "image/webp", "image/gif", "application/pdf"];
const TASK_FILE_LIMIT = 10 * 1024 * 1024;

/** Why a file cannot be added to a task, before it is sent. */
export function taskFileProblem(file: File): string | null {
  if (!TASK_FILE_TYPES.includes(file.type)) return "Use an image or a PDF.";
  if (file.size > TASK_FILE_LIMIT) return "Files can be up to 10 MB.";
  return file.size === 0 ? "This file is empty." : null;
}

/** The API says why a file was refused (too large, type not allowed). */
export function uploadProblem(error: unknown, allowed: string): string {
  const data = (error as { response?: { data?: { errors?: unknown; message?: unknown } } } | null)?.response?.data;
  const text = Array.isArray(data?.errors) && typeof data.errors[0] === "string" ? data.errors[0] : data?.message;
  if (typeof text !== "string") return errorText(error);
  if (/content type .* is not allowed/i.test(text)) return allowed;
  const cap = /exceeds the (\d+) MB/i.exec(text);
  return cap ? `Files can be up to ${cap[1]} MB.` : text;
}
