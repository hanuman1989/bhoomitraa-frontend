import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth/dal";
import { soilTestStandardsAPI } from "@/lib/apis/admin/soilTestStandards";
import { ApiError } from "@/lib/api/ApiError";
import { handleActionError } from "@/lib/api/handleActionError";
import type {
  SoilTestStandard,
  SoilTestStandardOptions,
} from "@/types/admin/soilTestStandard";
import SoilTestStandardForm from "./SoilTestStandardForm";
import SoilTestStandardLoadError from "./SoilTestStandardLoadError";

/**
 * Loads the options once, the standard on edit, and the active standards
 * the form uses for its "active conflict" preview.
 */
export default async function SoilTestStandardEditor({ id }: { id?: string }) {
  const t = await getTranslations("soilTestStandards");
  const number = id === undefined ? null : Number(id);
  if (number !== null && (!Number.isSafeInteger(number) || number < 1))
    notFound();
  let options: SoilTestStandardOptions,
    standard: SoilTestStandard | null,
    activeStandards: SoilTestStandard[];
  try {
    await requireAdmin();
    const [optionsResponse, active, shown] = await Promise.all([
      soilTestStandardsAPI.options(),
      soilTestStandardsAPI.list({ status: "active", per_page: 100 }),
      number === null ? null : soilTestStandardsAPI.show(number),
    ]);
    if (
      !optionsResponse.status ||
      !optionsResponse.data ||
      !Array.isArray(active.data) ||
      (shown && (!shown.status || !shown.data?.id))
    )
      throw new ApiError(t("feedback.loadFailed"), 502);
    options = optionsResponse.data;
    activeStandards = active.data;
    standard = shown?.data ?? null;
  } catch (error: unknown) {
    if (error instanceof ApiError && error.status === 404) notFound();
    const failure = await handleActionError(error, t("feedback.loadFailed"));
    return <SoilTestStandardLoadError message={failure.message} showBack />;
  }
  return (
    <SoilTestStandardForm
      key={standard?.id ?? "new"}
      standard={standard}
      options={options}
      activeStandards={activeStandards}
    />
  );
}
