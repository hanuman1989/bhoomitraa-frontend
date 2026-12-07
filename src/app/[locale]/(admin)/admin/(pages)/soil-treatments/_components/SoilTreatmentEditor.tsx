import { getLocale, getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { redirect } from "@/i18n/navigation";
import { requireAdmin } from "@/lib/auth/dal";
import { soilTreatmentsAPI } from "@/lib/apis/admin/soilTreatments";
import { handleActionError } from "@/lib/api/handleActionError";
import { ApiError } from "@/lib/api/ApiError";
import type {
  SoilTreatment,
  SoilTreatmentConfiguration,
  SoilTreatmentStep,
} from "@/types/admin/soilTreatment";
import SoilTreatmentsHeader from "./SoilTreatmentsHeader";
import SoilTreatmentForm from "./SoilTreatmentForm";
import SoilTreatmentLoadError from "./SoilTreatmentLoadError";

export default async function SoilTreatmentEditor({
  id,
  step = "1",
  viewOnly = false,
}: {
  id?: string;
  step?: string;
  viewOnly?: boolean;
}) {
  const t = await getTranslations("soilTreatments");
  const current = Number(step);
  let treatment: SoilTreatment | null = null,
    configuration: SoilTreatmentConfiguration;
  try {
    await requireAdmin();
    if (![1, 2, 3, 4, 5].includes(current)) notFound();
    const config = await soilTreatmentsAPI.configuration();
    if (!config.status || !config.data)
      throw new ApiError(t("feedback.loadFailed"), 502);
    configuration = config.data;
    if (id !== undefined) {
      const number = Number(id);
      if (!Number.isSafeInteger(number) || number < 1) notFound();
      const response =
        current === 5 && !viewOnly
          ? await soilTreatmentsAPI.review(number)
          : await soilTreatmentsAPI.show(number);
      if (!response.status || !response.data?.id)
        throw new ApiError(t("feedback.loadFailed"), 502);
      treatment = response.data;
      const maximum =
        treatment.setup_status === "completed" ? 5 : (treatment.next_step ?? 1);
      if (!viewOnly && current > maximum)
        redirect({
          href: `/admin/soil-treatments/${number}/step/${maximum}`,
          locale: await getLocale(),
        });
    } else if (current !== 1 || viewOnly) notFound();
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    const result = await handleActionError(error, t("feedback.loadFailed"));
    return <SoilTreatmentLoadError message={result.message} />;
  }
  return (
    <>
      <SoilTreatmentsHeader
        mode={viewOnly ? "view" : treatment ? "edit" : "create"}
      />
      <SoilTreatmentForm
        key={`${treatment?.id ?? "new"}-${current}-${viewOnly}`}
        initialTreatment={treatment}
        step={current as SoilTreatmentStep}
        configuration={configuration}
        viewOnly={viewOnly}
      />
    </>
  );
}
