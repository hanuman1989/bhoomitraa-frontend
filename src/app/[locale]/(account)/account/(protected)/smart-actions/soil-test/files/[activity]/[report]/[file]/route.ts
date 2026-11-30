import { requireUser } from "@/lib/userAuth/dal";
import { accountCropTimelineAPI } from "@/lib/apis/account/farm-crop-timeline";
import { ApiError } from "@/lib/api/ApiError";
import { handleActionError } from "@/lib/api/handleActionError";

const fileIdPattern =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const validId = (id: number) => Number.isSafeInteger(id) && id > 0;

/**
 * Streams a private soil test report page (an image or a PDF) to the signed-in
 * farmer, shown inline. Laravel checks that the activity, the report and the
 * file belong to this farmer. Any other content type is sent as a download.
 */
export async function GET(
  _request: Request,
  {
    params,
  }: {
    params: Promise<{ activity: string; report: string; file: string }>;
  },
) {
  try {
    await requireUser();
    const { activity, report, file } = await params;
    const activityId = Number(activity);
    const reportId = Number(report);
    if (!validId(activityId) || !validId(reportId) || !fileIdPattern.test(file))
      throw new ApiError("Invalid identifier", 404);
    const blob = await accountCropTimelineAPI.soilTestFile(
      activityId,
      reportId,
      file,
    );
    const viewable =
      blob.type.startsWith("image/") || blob.type === "application/pdf";
    return new Response(blob, {
      headers: {
        "Content-Type": viewable ? blob.type : "application/octet-stream",
        "Content-Disposition": viewable ? "inline" : "attachment",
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
