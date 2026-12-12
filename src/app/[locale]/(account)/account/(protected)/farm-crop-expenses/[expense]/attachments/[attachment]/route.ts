import { requireUser } from "@/lib/userAuth/dal";
import { accountCropTimelineAPI } from "@/lib/apis/account/farm-crop-timeline";
import { ApiError } from "@/lib/api/ApiError";
import { handleActionError } from "@/lib/api/handleActionError";

const validId = (id: number) => Number.isSafeInteger(id) && id > 0;

export async function GET(
  _request: Request,
  {
    params,
  }: {
    params: Promise<{ expense: string; attachment: string }>;
  },
) {
  try {
    await requireUser();
    const { expense, attachment } = await params;
    const expenseId = Number(expense);
    const attachmentId = Number(attachment);
    if (!validId(expenseId) || !validId(attachmentId))
      throw new ApiError("Invalid identifier", 404);

    const blob = await accountCropTimelineAPI.expenseAttachment(
      expenseId,
      attachmentId,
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
