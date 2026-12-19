import { Suspense } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import PageBreadcrumb from "@/components/admin/common/PageBreadCrumb";
import SuspenseFallback from "@/components/admin/common/SuspenseFallback";
import { requireAdmin } from "@/lib/auth/dal";
import { getTimelineOption } from "@/lib/apis/admin/cropStageTimelines";
import { handleActionError } from "@/lib/api/handleActionError";
import type { PageProps } from "@/types/api";
import type { TimelineOption } from "@/types/admin/cropStageTimeline";
import GrowthStageTimelineBuilder from "./_components/GrowthStageTimelineBuilder";

export const instant = false;

async function BuilderSelection({ searchParams }: PageProps) {
  const t = await getTranslations("stageTimelineBuilder");
  const admin = await requireAdmin();
  const { crop_id } = await searchParams;
  const id = Number(Array.isArray(crop_id) ? crop_id[0] : crop_id);
  let crop: TimelineOption | null = null;
  let error = "";
  if (crop_id !== undefined) {
    if (!Number.isSafeInteger(id) || id < 1) error = t("selectCrop");
    else {
      try {
        crop = await getTimelineOption("crop", id);
      } catch (cause: unknown) {
        error = (await handleActionError(cause, t("loadFailed"))).message;
      }
    }
  }
  return (
    <GrowthStageTimelineBuilder
      key={`${admin.id}:${id}`}
      adminId={admin.id}
      initialCrop={crop}
      initialError={error}
    />
  );
}

export default async function GrowthStageTimelineBuilderPage({
  params,
  searchParams,
}: PageProps & { params: Promise<{ locale: string }> }) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("stageTimelineBuilder");
  const stages = await getTranslations("cropStages");
  const common = await getTranslations("timelineBuilder");
  return (
    <>
      <div className="mb-6">
        <PageBreadcrumb
          pageTitle={t("title")}
          description={t("description")}
          breadcrumbs={[
            { label: stages("dashboard"), href: "/admin/dashboard" },
            { label: stages("shortTitle"), href: "/admin/crop-stages" },
            { label: t("title") },
          ]}
        />
      </div>
      <Suspense
        fallback={<SuspenseFallback variant="page" title={common("loading")} />}
      >
        <BuilderSelection searchParams={searchParams} />
      </Suspense>
    </>
  );
}
