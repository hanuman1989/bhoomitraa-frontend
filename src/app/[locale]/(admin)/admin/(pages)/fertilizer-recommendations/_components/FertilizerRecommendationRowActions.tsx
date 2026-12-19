"use client";

import { useRef, useState, useTransition } from "react";
import { Menu, MenuButton, MenuItem, MenuItems } from "@headlessui/react";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { Link, useRouter } from "@/i18n/navigation";
import {
  CheckCircleIcon,
  CloseLineIcon,
  CopyIcon,
  EyeIcon,
  MoreDotIcon,
  PencilIcon,
  TrashBinIcon,
} from "@/icons";
import { useModal } from "@/hooks/useModal";
import {
  deleteFertilizerRecommendation,
  runFertilizerRecommendationAction,
} from "@/actions/admin/fertilizerRecommendations";
import ProductConfirmDialog from "@/components/admin/common/ProductConfirmDialog";
import type {
  FertilizerRecommendationListItem,
  RecommendationAction,
} from "@/types/admin/fertilizerRecommendation";
import { failureMessage } from "./recommendationForm";

type Operation = RecommendationAction | "delete";
/** Operations that change what farmers see, or remove data, ask first. */
const CONFIRMED: Operation[] = ["unverify", "deactivate", "delete"];
const LIST = "/admin/fertilizer-recommendations";

export default function FertilizerRecommendationRowActions({
  recommendation,
}: {
  recommendation: FertilizerRecommendationListItem;
}) {
  const t = useTranslations("fertilizerRecommendations"),
    router = useRouter(),
    { isOpen, openModal, closeModal } = useModal();
  const [operation, setOperation] = useState<Operation>("delete");
  const [failure, setFailure] = useState("");
  const [busy, startTransition] = useTransition();
  const running = useRef(false);
  const name = recommendation.crop.name ?? `#${recommendation.crop.id}`;
  const verifyAction: Operation = recommendation.is_verified
    ? "unverify"
    : "verify";
  const activeAction: Operation = recommendation.is_active
    ? "deactivate"
    : "activate";
  const item =
    "flex w-full items-start gap-2 rounded-lg px-3 py-2 text-start text-sm text-gray-700 data-disabled:cursor-not-allowed data-disabled:opacity-50 data-focus:bg-brand-50 dark:text-gray-200 dark:data-focus:bg-gray-800";

  function run(next: Operation) {
    if (running.current) return;
    running.current = true;
    setFailure("");
    startTransition(async () => {
      try {
        const result =
          next === "delete"
            ? await deleteFertilizerRecommendation(recommendation.id)
            : await runFertilizerRecommendationAction(recommendation.id, next);
        if (!result.success) {
          const message = failureMessage(result, t("feedback.failed"));
          setFailure(message);
          toast.error(message);
          return;
        }
        toast.success(result.message || t("feedback.saved"));
        // Partial overlaps do not block activation; the API lists them.
        const warnings =
          result.data && "warnings" in result.data
            ? (result.data.warnings ?? [])
            : [];
        if (warnings.length)
          toast(`${t("warningsTitle")}\n${warnings.join("\n")}`, {
            duration: 10000,
          });
        closeModal();
        // A copy opens for editing; the API returns the new record.
        if (next === "duplicate" && result.data && "id" in result.data)
          router.push(`${LIST}/${result.data.id}/edit`);
        else router.refresh();
      } catch {
        setFailure(t("feedback.failed"));
        toast.error(t("feedback.failed"));
      } finally {
        running.current = false;
      }
    });
  }
  function choose(next: Operation) {
    if (running.current) return;
    if (!CONFIRMED.includes(next)) return run(next);
    setOperation(next);
    setFailure("");
    openModal();
  }

  return (
    <>
      <Menu>
        <MenuButton
          disabled={busy}
          aria-label={t("actions.menu", { name, id: recommendation.id })}
          className="flex size-9 items-center justify-center rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-100 disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
        >
          <MoreDotIcon aria-hidden="true" className="size-5" />
        </MenuButton>
        <MenuItems
          anchor="bottom end"
          portal
          className="shadow-theme-lg z-99999 w-60 rounded-xl border border-gray-200 bg-white p-1 dark:border-gray-700 dark:bg-gray-900"
        >
          <MenuItem>
            <Link href={`${LIST}/${recommendation.id}`} className={item}>
              <EyeIcon aria-hidden="true" className="mt-0.5 size-4" />
              {t("actions.view")}
            </Link>
          </MenuItem>
          <MenuItem>
            <Link href={`${LIST}/${recommendation.id}/edit`} className={item}>
              <PencilIcon aria-hidden="true" className="mt-0.5 size-4" />
              {t("actions.edit")}
            </Link>
          </MenuItem>
          <MenuItem>
            <button
              type="button"
              className={item}
              onClick={() => choose("duplicate")}
            >
              <CopyIcon aria-hidden="true" className="mt-0.5 size-4" />
              {t("actions.duplicate")}
            </button>
          </MenuItem>
          <MenuItem>
            <button
              type="button"
              className={item}
              onClick={() => choose(verifyAction)}
            >
              <CheckCircleIcon aria-hidden="true" className="mt-0.5 size-4" />
              {t(`actions.${verifyAction}`)}
            </button>
          </MenuItem>
          <MenuItem
            disabled={
              activeAction === "activate" && !recommendation.is_verified
            }
          >
            <button
              type="button"
              className={item}
              onClick={() => choose(activeAction)}
            >
              <CloseLineIcon aria-hidden="true" className="mt-0.5 size-4" />
              <span>
                {t(`actions.${activeAction}`)}
                {activeAction === "activate" && !recommendation.is_verified && (
                  <span className="block text-xs text-gray-500 dark:text-gray-400">
                    {t("actionHelp.activate")}
                  </span>
                )}
              </span>
            </button>
          </MenuItem>
          <MenuItem>
            <button
              type="button"
              className={`${item} text-error-600 dark:text-error-400`}
              onClick={() => choose("delete")}
            >
              <TrashBinIcon aria-hidden="true" className="mt-0.5 size-4" />
              {t("actions.delete")}
            </button>
          </MenuItem>
        </MenuItems>
      </Menu>
      {isOpen && (
        <ProductConfirmDialog
          title={t(`actions.${operation}`)}
          description={t(`confirm.${operation}`, {
            name,
            id: recommendation.id,
          })}
          confirmLabel={t(`actions.${operation}`)}
          destructive
          busy={busy}
          onClose={() => {
            if (running.current) return;
            closeModal();
          }}
          onConfirm={() => run(operation)}
        >
          {failure && (
            <p
              role="alert"
              className="text-error-600 dark:text-error-400 text-sm"
            >
              {failure}
            </p>
          )}
        </ProductConfirmDialog>
      )}
    </>
  );
}
