"use client";

import { useEffect, useRef, useState } from "react";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { useRouter } from "@/i18n/navigation";
import { useModal } from "@/hooks/useModal";
import ProductWizardSteps from "@/components/admin/common/ProductWizardSteps";
import ProductConfirmDialog from "@/components/admin/common/ProductConfirmDialog";
import { ArrowRightIcon } from "@/icons";
import {
  saveTreatmentBasic,
  saveTreatmentImages,
  saveTreatmentTranslations,
  saveTreatmentRelations,
  finalizeTreatment,
} from "@/actions/admin/soilTreatments";
import type { ActionResult, ApiValidationErrors } from "@/types/api";
import type {
  SoilTreatment,
  SoilTreatmentConfiguration,
  SoilTreatmentStep,
} from "@/types/admin/soilTreatment";
import TreatmentBasicStep from "./TreatmentBasicStep";
import TreatmentImagesStep from "./TreatmentImagesStep";
import TreatmentTranslationsStep from "./TreatmentTranslationsStep";
import TreatmentRelationsStep from "./TreatmentRelationsStep";
import TreatmentReview from "./TreatmentReview";

export default function SoilTreatmentForm({
  initialTreatment,
  step,
  configuration,
  viewOnly,
}: {
  initialTreatment: SoilTreatment | null;
  step: SoilTreatmentStep;
  configuration: SoilTreatmentConfiguration;
  viewOnly: boolean;
}) {
  const t = useTranslations("soilTreatments"),
    router = useRouter();
  const [treatment, setTreatment] = useState(initialTreatment);
  const [busy, setBusy] = useState(false),
    [dirty, setDirty] = useState(false),
    [failure, setFailure] = useState("");
  const [serverErrors, setServerErrors] = useState<ApiValidationErrors>({});
  const saving = useRef(false),
    target = useRef("");
  const { isOpen, openModal, closeModal } = useModal();
  useEffect(() => {
    if (!dirty && !busy) return;
    function warn(event: BeforeUnloadEvent) {
      event.preventDefault();
      event.returnValue = "";
    }
    function followLink(event: MouseEvent) {
      if (
        event.defaultPrevented ||
        event.button !== 0 ||
        event.metaKey ||
        event.ctrlKey ||
        event.shiftKey ||
        event.altKey
      )
        return;
      const anchor =
        event.target instanceof Element
          ? event.target.closest("a[href]")
          : null;
      if (
        !(anchor instanceof HTMLAnchorElement) ||
        anchor.target === "_blank" ||
        anchor.hasAttribute("download")
      )
        return;
      const url = new URL(anchor.href);
      if (url.origin !== location.origin) return;
      event.preventDefault();
      event.stopPropagation();
      if (busy) return;
      target.current = `${url.pathname}${url.search}${url.hash}`;
      openModal();
    }
    window.addEventListener("beforeunload", warn);
    document.addEventListener("click", followLink, true);
    return () => {
      window.removeEventListener("beforeunload", warn);
      document.removeEventListener("click", followLink, true);
    };
  }, [dirty, busy, openModal]);
  function navigate(href: string) {
    if (saving.current) return;
    if (dirty) {
      target.current = href;
      openModal();
    } else router.push(href);
  }
  async function save(
    operation: () => Promise<ActionResult<SoilTreatment>>,
    next?: SoilTreatmentStep,
  ): Promise<ActionResult<SoilTreatment>> {
    if (saving.current) return { success: false, message: t("saving") };
    saving.current = true;
    setBusy(true);
    setFailure("");
    setServerErrors({});
    try {
      const result = await operation();
      if (!result.success || !result.data) {
        const message = result.message || t("feedback.failed");
        setFailure(message);
        setServerErrors(result.errors ?? {});
        toast.error(message);
        return result;
      }
      setTreatment(result.data);
      setDirty(false);
      toast.success(result.message || t("feedback.saved"));
      if (next) {
        const href = `/admin/soil-treatments/${result.data.id}/step/${next}`;
        if (!initialTreatment) router.replace(href);
        else router.push(href);
      } else router.push("/admin/soil-treatments");
      return result;
    } catch {
      const message = t("feedback.failed");
      setFailure(message);
      toast.error(message);
      return { success: false, message };
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }
  return (
    <div className="min-w-0 space-y-5">
      {!viewOnly && (
        <ProductWizardSteps
          connected
          steps={[1, 2, 3, 4, 5] as const}
          step={step}
          completedStep={treatment?.completed_step ?? 0}
          maximumStep={
            treatment?.setup_status === "completed"
              ? 5
              : (treatment?.next_step ?? 1)
          }
          hasRecord={!!treatment}
          busy={busy}
          label={t("wizard.stepsLabel")}
          stepLabel={(number) => t(`wizard.step${number}`)}
          onSelect={(number) =>
            treatment &&
            navigate(`/admin/soil-treatments/${treatment.id}/step/${number}`)
          }
        />
      )}
      {failure && (
        <p
          role="alert"
          className="bg-error-50 text-error-700 dark:bg-error-950 dark:text-error-300 rounded-lg p-4 text-sm"
        >
          {failure}
        </p>
      )}
      {!viewOnly && (
        <p className="text-sm text-gray-500 dark:text-gray-400">
          {t(
            treatment?.setup_status === "completed"
              ? "wizard.reverification"
              : "wizard.draftHelp",
          )}
        </p>
      )}
      {!viewOnly && step === 1 && (
        <TreatmentBasicStep
          treatment={treatment}
          configuration={configuration}
          busy={busy}
          onDirty={setDirty}
          onSave={(values) =>
            save(
              () =>
                saveTreatmentBasic(
                  treatment?.id ?? null,
                  values,
                  treatment?.expected_updated_at ?? null,
                ),
              2,
            )
          }
        />
      )}
      {!viewOnly && step === 2 && treatment && (
        <TreatmentImagesStep
          treatment={treatment}
          configuration={configuration}
          busy={busy}
          onDirty={setDirty}
          onSave={(values, uploads) =>
            save(
              () =>
                saveTreatmentImages(
                  treatment.id,
                  values,
                  uploads,
                  treatment.expected_updated_at,
                ),
              3,
            )
          }
        />
      )}
      {!viewOnly && step === 3 && treatment && (
        <TreatmentTranslationsStep
          treatment={treatment}
          configuration={configuration}
          busy={busy}
          onDirty={setDirty}
          onSave={(values) =>
            save(
              () =>
                saveTreatmentTranslations(
                  treatment.id,
                  values,
                  treatment.expected_updated_at,
                ),
              4,
            )
          }
        />
      )}
      {!viewOnly && step === 4 && treatment && (
        <TreatmentRelationsStep
          treatment={treatment}
          configuration={configuration}
          busy={busy}
          onDirty={setDirty}
          onSave={(values) =>
            save(
              () =>
                saveTreatmentRelations(
                  treatment.id,
                  values,
                  treatment.expected_updated_at,
                ),
              5,
            )
          }
        />
      )}
      {(viewOnly || step === 5) && treatment && (
        <TreatmentReview
          treatment={treatment}
          configuration={configuration}
          busy={busy}
          viewOnly={viewOnly}
          errors={serverErrors}
          onEdit={(number) =>
            navigate(`/admin/soil-treatments/${treatment.id}/step/${number}`)
          }
          onFinalize={() =>
            void save(() =>
              finalizeTreatment(treatment.id, treatment.expected_updated_at),
            )
          }
          onUpdated={(record) => {
            setTreatment(record);
            setServerErrors({});
            setFailure("");
          }}
          onBusyChange={(value) => {
            saving.current = value;
            setBusy(value);
          }}
        />
      )}
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900">
        <div>
          {!viewOnly && step > 1 && treatment && (
            <button
              type="button"
              disabled={busy}
              onClick={() =>
                navigate(
                  `/admin/soil-treatments/${treatment.id}/step/${step - 1}`,
                )
              }
              className="h-11 rounded-lg border border-gray-300 px-4 text-sm font-medium text-gray-700 disabled:opacity-50 dark:border-gray-700 dark:text-gray-200"
            >
              {t("wizard.previous")}
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-3">
          <button
            type="button"
            disabled={busy}
            onClick={() => navigate("/admin/soil-treatments")}
            className="h-11 rounded-lg border border-gray-300 px-4 text-sm font-medium text-gray-700 disabled:opacity-50 dark:border-gray-700 dark:text-gray-200"
          >
            {t(viewOnly ? "back" : "cancel")}
          </button>
          {!viewOnly && step === 5 && treatment?.setup_status === "draft" && (
            <button
              type="button"
              disabled={busy}
              onClick={() => {
                toast.success(t("feedback.draftSaved"));
                navigate("/admin/soil-treatments");
              }}
              className="h-11 rounded-lg border border-gray-300 px-4 text-sm font-medium text-gray-700 disabled:opacity-50 dark:border-gray-700 dark:text-gray-200"
            >
              {t("wizard.draft")}
            </button>
          )}
          {!viewOnly && (
            <button
              type="submit"
              form={`treatment-step-${step}`}
              disabled={
                busy ||
                (step === 5 &&
                  (!treatment?.can_finalize ||
                    treatment.setup_status === "completed"))
              }
              className="bg-brand-500 hover:bg-brand-600 inline-flex h-11 items-center gap-2 rounded-lg px-5 text-sm font-semibold text-white disabled:opacity-50"
            >
              {t(busy ? "saving" : step === 5 ? "wizard.save" : "wizard.next")}
              <ArrowRightIcon
                aria-hidden="true"
                className="size-4 rtl:rotate-180"
              />
            </button>
          )}
        </div>
      </div>
      {isOpen && (
        <ProductConfirmDialog
          title={t("confirm.leaveTitle")}
          description={t("confirm.leave")}
          confirmLabel={t("confirm.leaveAction")}
          busy={busy}
          onClose={closeModal}
          onConfirm={() => {
            setDirty(false);
            closeModal();
            router.push(target.current);
          }}
        />
      )}
    </div>
  );
}
