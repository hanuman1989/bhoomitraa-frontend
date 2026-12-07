import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth/dal";
import { soilProblemsAPI } from "@/lib/apis/admin/soilProblems";
import { ApiError } from "@/lib/api/ApiError";
import { handleActionError } from "@/lib/api/handleActionError";
import type {
  SoilProblem,
  SoilProblemConfiguration,
} from "@/types/admin/soilProblem";
import SoilProblemForm from "./SoilProblemForm";
import SoilProblemLoadError from "./SoilProblemLoadError";

export default async function SoilProblemEditor({ id }: { id?: string }) {
  const t = await getTranslations("soilProblems.feedback"),
    number = id === undefined ? null : Number(id);
  if (
    number !== null &&
    (!/^\d+$/.test(id ?? "") || !Number.isSafeInteger(number) || number < 1)
  )
    notFound();
  let problem: SoilProblem | null, configuration: SoilProblemConfiguration;
  try {
    await requireAdmin();
    const [options, record] = await Promise.all([
      soilProblemsAPI.options(),
      number === null ? null : soilProblemsAPI.show(number),
    ]);
    if (
      !options.status ||
      !options.data ||
      (record && (!record.status || !record.data?.id))
    )
      throw new ApiError("Invalid soil problem editor response", 502);
    problem = record?.data ?? null;
    configuration = options.data;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    const failure = await handleActionError(error, t("loadFailed"));
    return <SoilProblemLoadError message={failure.message} />;
  }
  return (
    <SoilProblemForm
      key={problem?.id ?? "new"}
      problem={problem}
      configuration={configuration}
    />
  );
}
