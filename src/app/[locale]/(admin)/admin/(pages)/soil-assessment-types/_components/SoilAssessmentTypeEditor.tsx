import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth/dal";
import { soilAssessmentTypesAPI } from "@/lib/apis/admin/soilAssessmentTypes";
import { handleActionError } from "@/lib/api/handleActionError";
import { ApiError } from "@/lib/api/ApiError";
import type { SoilAssessmentType } from "@/types/admin/soilAssessmentType";
import SoilAssessmentTypeForm from "./SoilAssessmentTypeForm";
import SoilAssessmentTypeDetails from "./SoilAssessmentTypeDetails";
export default async function SoilAssessmentTypeEditor({
  id,
  viewOnly = false,
}: {
  id?: string;
  viewOnly?: boolean;
}) {
  const t = await getTranslations("soilAssessmentTypes"),
    number = id === undefined ? null : Number(id);
  if (
    number !== null &&
    (!/^\d+$/.test(id ?? "") || !Number.isSafeInteger(number) || number < 1)
  )
    notFound();
  let option: SoilAssessmentType | null;
  try {
    await requireAdmin();
    const response =
      number === null ? null : await soilAssessmentTypesAPI.show(number);
    if (response && !response.status)
      throw new ApiError("Invalid soil assessment option response", 502);
    option = response?.data ?? null;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    const failure = await handleActionError(error, t("loadFailed"));
    return (
      <p
        role="alert"
        className="bg-error-50 text-error-700 dark:bg-error-950 dark:text-error-300 rounded-xl p-5"
      >
        {failure.message}
      </p>
    );
  }
  if (viewOnly) {
    if (!option) notFound();
    return <SoilAssessmentTypeDetails option={option} />;
  }
  return <SoilAssessmentTypeForm key={option?.id ?? "new"} initial={option} />;
}
