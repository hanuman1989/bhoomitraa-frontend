"use client";

import { useRef, useState, useTransition } from "react";
import { Menu, MenuButton, MenuItem, MenuItems } from "@headlessui/react";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { Link, useRouter } from "@/i18n/navigation";
import {
  CheckCircleIcon,
  CloseLineIcon,
  MoreDotIcon,
  PencilIcon,
  TrashBinIcon,
} from "@/icons";
import { useModal } from "@/hooks/useModal";
import {
  deleteSoilTestStandard,
  runSoilTestStandardAction,
} from "@/actions/admin/soilTestStandards";
import ProductConfirmDialog from "@/components/admin/common/ProductConfirmDialog";
import { failureMessage } from "./standardForm";
import StandardImpactSummary, {
  loadImpact,
  type ImpactState,
} from "./StandardImpactSummary";
import type {
  SoilTestStandard,
  SoilTestStandardAction,
} from "@/types/admin/soilTestStandard";

type Operation = SoilTestStandardAction | "delete";
/** Operations that change what farmers see ask first. */
const CONFIRMED: Operation[] = ["unverify", "deactivate", "delete"];

export default function SoilTestStandardRowActions({
  standard,
}: {
  standard: SoilTestStandard;
}) {
  const t = useTranslations("soilTestStandards"),
    router = useRouter(),
    { isOpen, openModal, closeModal } = useModal();
  const [operation, setOperation] = useState<Operation>("delete");
  const [failure, setFailure] = useState("");
  const [impact, setImpact] = useState<ImpactState>({ status: "loading" });
  /** Ignores an impact answer that arrives after the dialog moved on. */
  const impactRequest = useRef(0);
  const [busy, startTransition] = useTransition();
  const running = useRef(false);
  const cannotVerify = !standard.test_method || !standard.ranges.length;
  const verifyAction: Operation = standard.is_verified ? "unverify" : "verify";
  const activeAction: Operation = standard.is_active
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
            ? await deleteSoilTestStandard(standard.id)
            : await runSoilTestStandardAction(standard.id, next);
        if (!result.success) {
          const message = failureMessage(result, t("feedback.failed"));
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
        running.current = false;
      }
    });
  }
  function choose(next: Operation) {
    if (running.current) return;
    if (!CONFIRMED.includes(next)) return run(next);
    setOperation(next);
    setFailure("");
    setImpact({ status: "loading" });
    openModal();
    const request = ++impactRequest.current;
    void loadImpact(standard.id).then((state) => {
      if (request === impactRequest.current) setImpact(state);
    });
  }
  /** Why Delete would be refused; the API's 422 stays the final check. */
  const deleteBlocked =
    operation !== "delete"
      ? ""
      : standard.is_active
        ? t("impact.deleteActive")
        : impact.status === "ready" && impact.impact.recommendations > 0
          ? t("impact.deleteInUse", { count: impact.impact.recommendations })
          : "";

  return (
    <>
      <Menu>
        <MenuButton
          disabled={busy}
          aria-label={t("actions.menu", { code: standard.code })}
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
            <Link
              href={`/admin/soil-test-standards/${standard.id}/edit`}
              className={item}
            >
              <PencilIcon aria-hidden="true" className="mt-0.5 size-4" />
              {t("actions.edit")}
            </Link>
          </MenuItem>
          <MenuItem disabled={verifyAction === "verify" && cannotVerify}>
            <button
              type="button"
              className={item}
              onClick={() => choose(verifyAction)}
            >
              <CheckCircleIcon aria-hidden="true" className="mt-0.5 size-4" />
              <span>
                {t(`actions.${verifyAction}`)}
                {verifyAction === "verify" && cannotVerify && (
                  <span className="block text-xs text-gray-500 dark:text-gray-400">
                    {t("actionHelp.verify")}
                  </span>
                )}
              </span>
            </button>
          </MenuItem>
          <MenuItem
            disabled={activeAction === "activate" && !standard.is_verified}
          >
            <button
              type="button"
              className={item}
              onClick={() => choose(activeAction)}
            >
              <CloseLineIcon aria-hidden="true" className="mt-0.5 size-4" />
              <span>
                {t(`actions.${activeAction}`)}
                {activeAction === "activate" && !standard.is_verified && (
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
          description={`${t(`confirm.${operation}`, { code: standard.code })}${failure ? ` ${failure}` : ""}`}
          confirmLabel={t(`actions.${operation}`)}
          destructive
          busy={busy}
          confirmDisabled={impact.status === "loading" || !!deleteBlocked}
          onClose={() => {
            if (running.current) return;
            impactRequest.current++;
            closeModal();
          }}
          onConfirm={() => {
            if (impact.status !== "loading" && !deleteBlocked) run(operation);
          }}
        >
          <StandardImpactSummary state={impact} />
          {deleteBlocked && (
            <p
              role="alert"
              className="text-error-600 dark:text-error-400 text-sm"
            >
              {deleteBlocked}
            </p>
          )}
        </ProductConfirmDialog>
      )}
    </>
  );
}
