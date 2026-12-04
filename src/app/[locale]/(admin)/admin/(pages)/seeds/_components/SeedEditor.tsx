import { getTranslations } from "next-intl/server";
import { notFound } from "next/navigation";
import { requireAdmin } from "@/lib/auth/dal";
import { seedsAPI } from "@/lib/apis/admin/seeds";
import {
  getTimelineOptions,
  getTimelineSelections,
} from "@/lib/apis/admin/cropStageTimelines";
import { handleActionError } from "@/lib/api/handleActionError";
import { ApiError } from "@/lib/api/ApiError";
import type { Seed, SeedOptions } from "@/types/admin/seed";
import type {
  TimelineChoices,
  TimelineSelections,
} from "@/types/admin/cropStageTimeline";
import SeedForm from "./SeedForm";
import SeedDetails from "./SeedDetails";
import SeedHeader from "./SeedHeader";

export default async function SeedEditor({
  id,
  viewOnly = false,
}: {
  id?: string;
  viewOnly?: boolean;
}) {
  const t = await getTranslations("seeds");
  const number = id === undefined ? null : Number(id);
  if (
    number !== null &&
    (!/^\d+$/.test(id ?? "") || !Number.isSafeInteger(number) || number < 1)
  )
    notFound();
  let seed: Seed | null;
  let options: SeedOptions | undefined;
  let choices: TimelineChoices = {};
  let selections: TimelineSelections = {};
  try {
    await requireAdmin();
    const response = number === null ? null : await seedsAPI.show(number);
    if (response && !response.status)
      throw new ApiError(t("feedback.loadFailed"), 502);
    seed = response?.data ?? null;
    if (!viewOnly) {
      const [registry, crop, variety] = await Promise.all([
        seedsAPI.options(),
        getTimelineOptions("crop", null, true),
        seed ? getTimelineOptions("variety", seed.crop_id, true) : undefined,
      ]);
      if (!registry.status || !registry.data)
        throw new ApiError(t("feedback.loadFailed"), 502);
      options = registry.data;
      choices = { crop, variety };
      selections = seed
        ? await getTimelineSelections(choices, {
            crop: seed.crop_id,
            variety: seed.crop_variety_id,
          })
        : {};
    }
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    const failure = await handleActionError(error, t("feedback.loadFailed"));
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
    if (!seed) notFound();
    return (
      <>
        <SeedHeader mode="view" />
        <SeedDetails seed={seed} />
      </>
    );
  }
  if (!options) notFound();
  return (
    <>
      <SeedHeader mode={seed ? "edit" : "create"} />
      <SeedForm
        key={seed?.id ?? "new"}
        initialSeed={seed}
        options={options}
        choices={choices}
        selections={selections}
      />
    </>
  );
}
