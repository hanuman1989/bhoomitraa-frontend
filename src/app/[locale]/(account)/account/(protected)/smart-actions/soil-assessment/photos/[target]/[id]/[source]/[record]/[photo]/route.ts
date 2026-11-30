import { requireUser } from "@/lib/userAuth/dal";
import { accountCropTimelineAPI } from "@/lib/apis/account/farm-crop-timeline";
import { ApiError } from "@/lib/api/ApiError";
import { handleActionError } from "@/lib/api/handleActionError";

const photoIdPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const validId = (id: number) => Number.isSafeInteger(id) && id > 0;

/**
 * Streams a private Soil Assessment photo to the signed-in farmer. `target` is
 * `activity` (Crop Timeline) or `farm` (Farm Manager); `source` is `drafts`
 * for a staged photo or `history` for a saved assessment. Laravel checks that
 * the activity or farm, the record and the photo belong to this farmer.
 */
export async function GET(
  _request: Request,
  {
    params,
  }: {
    params: Promise<{
      target: string;
      id: string;
      source: string;
      record: string;
      photo: string;
    }>;
  },
) {
  try {
    await requireUser();
    const { target, id, source, record, photo } = await params;
    const targetId = Number(id);
    const recordId = Number(record);
    if (
      (target !== "activity" && target !== "farm") ||
      !validId(targetId) ||
      !validId(recordId) ||
      (source !== "drafts" && source !== "history") ||
      !photoIdPattern.test(photo)
    )
      throw new ApiError("Invalid identifier", 404);
    const file = await accountCropTimelineAPI.soilAssessmentPhoto(
      { type: target, id: targetId },
      source,
      recordId,
      photo,
    );
    return new Response(file, {
      headers: {
        "Content-Type": file.type.startsWith("image/")
          ? file.type
          : "application/octet-stream",
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error: unknown) {
    const result = await handleActionError(error);
    return Response.json(
      { message: result.message },
      {
        status: error instanceof ApiError ? error.status : 500,
        headers: { "Cache-Control": "private, no-store" },
      },
    );
  }
}
