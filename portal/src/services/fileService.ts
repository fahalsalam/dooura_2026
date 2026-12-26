import { apiClient } from "@/services/api-client";
import type {
  FileRecordDto,
  FileScope,
  FilesListResponse,
  FileUploadResponse,
} from "@/types/file";

/**
 * Generic file client → the API's /postFile, /getFiles, /deleteFile.
 *
 * The backend streams the bytes to whichever storage provider is configured
 * (the shared VRILIX R2 file server in this deployment) and enforces the
 * per-scope size + MIME policy. The browser never sees a storage credential.
 */

/** Upload one file under a scope, optionally linked to an owning entity. */
export async function uploadFile(
  file: File,
  scope: FileScope,
  entityId?: number | null
): Promise<FileRecordDto> {
  const form = new FormData();
  form.append("file", file, file.name);
  form.append("scope", String(scope));
  if (entityId != null) form.append("entityId", String(entityId));

  // Let the browser set the multipart boundary — never force a Content-Type.
  const { data } = await apiClient.post<FileUploadResponse>("/postFile", form, {
    headers: { "Content-Type": undefined as unknown as string },
  });
  if (!data.success || !data.data) {
    throw new Error(data.message || "Upload failed");
  }
  return data.data;
}

export async function listFiles(
  scope: FileScope,
  entityId?: number | null
): Promise<FileRecordDto[]> {
  const { data } = await apiClient.get<FilesListResponse>("/getFiles", {
    params: { scope, ...(entityId != null ? { entityId } : {}) },
  });
  return data.success && Array.isArray(data.data) ? data.data : [];
}

export async function deleteFile(fileId: number): Promise<void> {
  await apiClient.delete(`/deleteFile/${fileId}`);
}
