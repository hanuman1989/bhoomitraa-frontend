"use client";

import { useRef, useState, useTransition } from "react";
import { Menu, MenuButton, MenuItem, MenuItems } from "@headlessui/react";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { Link, useRouter } from "@/i18n/navigation";
import {
  MoreDotIcon,
  EyeIcon,
  PencilIcon,
  CopyIcon,
  TrashBinIcon,
  CheckCircleIcon,
  CloseLineIcon,
} from "@/icons";
import { useModal } from "@/hooks/useModal";
import {
  deleteFertilizerRecommendation,
  updateFertilizerRecommendationStatus,
  updateFertilizerRecommendationVerification,
  duplicateFertilizerRecommendation,
} from "@/actions/admin/fertilizerRecommendations";
import ProductConfirmDialog from "@/components/admin/common/ProductConfirmDialog";
import Tooltip from "@/components/common/Tooltip";
import type { FertilizerRecommendation } from "@/types/admin/fertilizerRecommendation";
import FertilizerRecommendationDetailsDialog from "./FertilizerRecommendationDetailsDialog";

export default function FertilizerRecommendationRowActions({
  recommendation,
  statusOnly = false,
}: {
  recommendation: FertilizerRecommendation;
  statusOnly?: boolean;
}) {
  const t = useTranslations("fertilizerRecommendations"),
    router = useRouter(),
    { isOpen, openModal, closeModal } = useModal();
  const [operation, setOperation] = useState<
    "delete" | "activate" | "deactivate" | "verify" | "unverify" | "duplicate"
  >("delete");
  const [details, setDetails] = useState(false),
    [failure, setFailure] = useState("");
  const [busy, startTransition] = useTransition();
  const saving = useRef(false);
  const permissions = recommendation.permissions;
  const activationUnavailable =
    !recommendation.is_active &&
    (!recommendation.is_verified || !permissions.can_activate);
  const explanation = !permissions.can_activate
    ? t("feedback.reviewRequired")
    : t("form.verifyFirst");
  const item =
    "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-start text-sm text-gray-700 data-focus:bg-brand-50 dark:text-gray-200 dark:data-focus:bg-gray-800";
  const name =
    recommendation.crop_name ?? t("cropId", { id: recommendation.crop_id });
  function confirm(next: typeof operation) {
    if (saving.current) return;
    setOperation(next);
    setFailure("");
    openModal();
  }
  function act() {
    if (saving.current) return;
    saving.current = true;
    setFailure("");
    startTransition(async () => {
      try {
        const result =
          operation === "delete"
            ? await deleteFertilizerRecommendation(recommendation.id)
            : operation === "duplicate"
              ? await duplicateFertilizerRecommendation(recommendation.id)
              : operation === "verify" || operation === "unverify"
                ? await updateFertilizerRecommendationVerification(
                    recommendation.id,
                    operation === "verify",
                  )
                : await updateFertilizerRecommendationStatus(
                    recommendation.id,
                    operation === "activate",
                  );
        if (!result.success) {
          const message =
            Object.values(result.errors ?? {})
              .flat()
              .join(" ") ||
            result.message ||
            t("feedback.failed");
          setFailure(message);
          toast.error(message);
          return;
        }
        toast.success(result.message || t("feedback.saved"));
        closeModal();
        router.refresh();
      } catch {
        setFailure(t("feedback.failed"));
        toast.error(t("feedback.failed"));
      } finally {
        saving.current = false;
      }
    });
  }
  return (
    <>
      {statusOnly ? (
        <Tooltip
          content={activationUnavailable ? explanation : undefined}
          id={`recommendation-status-help-${recommendation.id}`}
          side="top"
        >
          <button
            type="button"
            role="switch"
            aria-checked={recommendation.is_active}
            aria-label={t("statusFor", { name })}
            aria-disabled={
              activationUnavailable || !permissions.can_manage || busy
            }
            aria-describedby={
              activationUnavailable
                ? `recommendation-status-help-${recommendation.id}`
                : undefined
            }
            onClick={() => {
              if (!busy && !activationUnavailable && permissions.can_manage)
                confirm(recommendation.is_active ? "deactivate" : "activate");
            }}
            className={`focus-visible:outline-brand-500 relative inline-flex h-6 w-11 shrink-0 items-center rounded-full focus-visible:outline-2 aria-disabled:opacity-50 ${recommendation.is_active ? "bg-brand-500" : "bg-gray-200 dark:bg-gray-700"}`}
          >
            <span
              className={`shadow-theme-sm absolute start-0.5 size-5 rounded-full bg-white transition-transform ${recommendation.is_active ? "translate-x-full rtl:-translate-x-full" : ""}`}
            />
          </button>
        </Tooltip>
      ) : (
        <Menu>
          <MenuButton
            disabled={busy}
            aria-label={t("actionsFor", { name })}
            className="flex size-9 items-center justify-center rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-100 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
          >
            <MoreDotIcon aria-hidden="true" className="size-5" />
          </MenuButton>
          <MenuItems
            anchor="bottom end"
            portal
            className="shadow-theme-lg z-99999 w-52 rounded-xl border border-gray-200 bg-white p-1 dark:border-gray-700 dark:bg-gray-900"
          >
            <MenuItem>
              <button
                type="button"
                className={item}
                onClick={() => setDetails(true)}
              >
                <EyeIcon aria-hidden="true" className="size-4" />
                {t("actions.view")}
              </button>
            </MenuItem>
            {permissions.can_manage && (
              <>
                <MenuItem>
                  <Link
                    href={`/admin/fertilizer-recommendations/${recommendation.id}/edit`}
                    className={item}
                  >
                    <PencilIcon aria-hidden="true" className="size-4" />
                    {t("actions.edit")}
                  </Link>
                </MenuItem>
                <MenuItem>
                  <button
                    type="button"
                    className={item}
                    onClick={() => confirm("duplicate")}
                  >
                    <CopyIcon aria-hidden="true" className="size-4" />
                    {t("actions.duplicate")}
                  </button>
                </MenuItem>
              </>
            )}
            {permissions.can_verify && (
              <MenuItem>
                <button
                  type="button"
                  className={item}
                  onClick={() =>
                    confirm(recommendation.is_verified ? "unverify" : "verify")
                  }
                >
                  <CheckCircleIcon aria-hidden="true" className="size-4" />
                  {t(
                    recommendation.is_verified
                      ? "actions.unverify"
                      : "actions.verify",
                  )}
                </button>
              </MenuItem>
            )}
            {permissions.can_manage && !activationUnavailable && (
              <MenuItem>
                <button
                  type="button"
                  className={item}
                  onClick={() =>
                    confirm(
                      recommendation.is_active ? "deactivate" : "activate",
                    )
                  }
                >
                  <CloseLineIcon aria-hidden="true" className="size-4" />
                  {t(
                    recommendation.is_active
                      ? "actions.deactivate"
                      : "actions.activate",
                  )}
                </button>
              </MenuItem>
            )}
            {permissions.can_manage && !recommendation.is_active && (
              <MenuItem>
                <button
                  type="button"
                  className={`${item} text-error-600 dark:text-error-400`}
                  onClick={() => confirm("delete")}
                >
                  <TrashBinIcon aria-hidden="true" className="size-4" />
                  {t("actions.delete")}
                </button>
              </MenuItem>
            )}
          </MenuItems>
        </Menu>
      )}
      {isOpen && (
        <ProductConfirmDialog
          title={t(`actions.${operation}`)}
          description={`${t(`confirm.${operation}`, { name })}${failure ? ` ${failure}` : ""}`}
          confirmLabel={t(`actions.${operation}`)}
          destructive={operation === "delete" || operation === "unverify"}
          busy={busy}
          onClose={() => {
            if (!saving.current) closeModal();
          }}
          onConfirm={act}
        />
      )}
      {details && (
        <FertilizerRecommendationDetailsDialog
          id={recommendation.id}
          onClose={() => setDetails(false)}
        />
      )}
    </>
  );
}
