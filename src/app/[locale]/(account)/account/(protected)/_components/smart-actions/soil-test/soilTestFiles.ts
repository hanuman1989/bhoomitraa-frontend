import type { SoilTestSmartAction } from "@/types/account/cropTimeline";

export type UploadLimits = SoilTestSmartAction["upload_limits"];

/** A report page chosen for upload, with its local preview and upload state. */
export interface UploadItem {
  id: string;
  file: File;
  /** A local image preview (object URL); null for a PDF. Revoke it when the item goes. */
  previewUrl: string | null;
  status: "waiting" | "uploading" | "failed" | "done";
  /** Sent as the Idempotency-Key, so retrying this page never saves it twice. */
  key: string;
}

/** Why a chosen file cannot be uploaded ("type" or "size"), or null when it can. The backend checks again. */
export function fileProblem(
  file: File,
  limits: UploadLimits,
): "type" | "size" | null {
  const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
  if (
    !limits.mime_types.includes(file.type) ||
    !limits.extensions.includes(extension)
  )
    return "type";
  return file.size > limits.max_file_kb * 1024 ? "size" : null;
}

/** A new upload item for a chosen file; images get a local preview. */
export function uploadItem(file: File): UploadItem {
  return {
    id: crypto.randomUUID(),
    file,
    previewUrl: file.type.startsWith("image/")
      ? URL.createObjectURL(file)
      : null,
    status: "waiting",
    key: crypto.randomUUID(),
  };
}

/** The signed-in route that streams a saved report page; never a storage link. */
export function soilTestFileUrl(
  activityId: number,
  reportId: number,
  fileId: string,
) {
  return `/account/smart-actions/soil-test/files/${activityId}/${reportId}/${fileId}`;
}

/** A file size for people, e.g. "350 KB" or "1.2 MB". */
export function fileSize(bytes: number) {
  return bytes < 1024 * 1024
    ? `${Math.max(1, Math.round(bytes / 1024))} KB`
    : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
