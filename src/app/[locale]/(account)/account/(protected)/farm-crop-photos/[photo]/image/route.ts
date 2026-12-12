import { requireUser } from "@/lib/userAuth/dal";
import { accountCropTimelineAPI } from "@/lib/apis/account/farm-crop-timeline";
import { ApiError } from "@/lib/api/ApiError";
import { handleActionError } from "@/lib/api/handleActionError";

export async function GET(
  _request: Request,
  { params }: { params: Promise<{ photo: string }> },
) {
  try {
    await requireUser();
    const { photo } = await params;
    const photoId = Number(photo);
    if (!Number.isSafeInteger(photoId) || photoId <= 0)
      throw new ApiError("Invalid identifier", 404);
    const blob = await accountCropTimelineAPI.photoImage(photoId);
    if (!["image/jpeg", "image/png", "image/webp"].includes(blob.type))
      throw new ApiError("Invalid image response", 502);
    return new Response(blob, {
      headers: {
        "Content-Type": blob.type,
        "Content-Disposition": "inline",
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
