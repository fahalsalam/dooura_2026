/** Mirrors the backend FileScope enum (Dooura.Application.Common.Models). */
export const FILE_SCOPE = {
  ProjectFile: 1,
  TaskAttachment: 2,
  SubtaskAttachment: 3,
  Screenshot: 4,
  BrandingLogo: 5,
  Other: 99,
} as const;
export type FileScope = (typeof FILE_SCOPE)[keyof typeof FILE_SCOPE];

export const FILE_CATEGORY = { Image: 1, Document: 2 } as const;

/** One stored file, as returned by the API. */
export interface FileRecordDto {
  fileId: number;
  /** Ready-to-use read URL — usable directly as an <img src> or download href. */
  readUrl: string;
  originalName: string;
  contentType: string;
  sizeBytes: number;
  scope: number;
  category: number;
  entityId: number | null;
  uploadedByUserId: number | null;
  createdAt: string;
}

export interface FilesListResponse {
  success: boolean;
  message?: string;
  data: FileRecordDto[] | null;
  errors: unknown;
}

export interface FileUploadResponse {
  success: boolean;
  message?: string;
  data: FileRecordDto | null;
  errors: unknown;
}
