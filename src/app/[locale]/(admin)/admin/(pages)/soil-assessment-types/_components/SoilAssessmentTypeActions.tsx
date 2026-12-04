"use client";
import { useRef, useState } from "react";
import { Menu, MenuButton, MenuItem, MenuItems } from "@headlessui/react";
import { EyeIcon, HorizontaLDots, PencilIcon, TrashBinIcon } from "@/icons";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { Link } from "@/i18n/navigation";
import ProductConfirmDialog from "@/components/admin/common/ProductConfirmDialog";
import {
  deleteSoilAssessmentType,
  setSoilAssessmentTypeStatus,
} from "@/actions/admin/soilAssessmentTypes";
import type { SoilAssessmentType } from "@/types/admin/soilAssessmentType";
export default function SoilAssessmentTypeActions({
  option,
}: {
  option: SoilAssessmentType;
}) {
  const t = useTranslations("soilAssessmentTypes"),
    saving = useRef(false);
  const [operation, setOperation] = useState<"delete" | "status" | null>(null),
    [busy, setBusy] = useState(false),
    [failure, setFailure] = useState("");
  const reserved = ["other", "unknown", "no_problem"].includes(option.slug),
    name = option.translations.en?.title ?? option.title ?? option.slug;
  async function confirm() {
    if (saving.current || !operation) return;
    saving.current = true;
    setBusy(true);
    setFailure("");
    try {
      const result =
        operation === "delete"
          ? await deleteSoilAssessmentType(option.id)
          : await setSoilAssessmentTypeStatus(option.id, !option.status);
      if (!result.success) {
        const message =
          Object.values(result.errors ?? {})
            .flat()
            .join(" ") ||
          result.message ||
          t("failed");
        setFailure(message);
        toast.error(message);
        return;
      }
      toast.success(result.message || t("saved"));
      setOperation(null);
    } catch {
      setFailure(t("failed"));
      toast.error(t("failed"));
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }
  const item =
    "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-start text-sm text-gray-700 data-focus:bg-brand-50 dark:text-gray-300 dark:data-focus:bg-gray-800";
  return (
    <>
      <Menu>
        <MenuButton
          aria-label={t("actionsFor", { name })}
          disabled={busy}
          className="shadow-theme-xs focus-visible:outline-brand-500 flex size-9 items-center justify-center rounded-lg border border-gray-200 text-gray-700 hover:bg-gray-50 focus-visible:outline-2 disabled:opacity-50 dark:border-gray-700 dark:text-gray-300 dark:hover:bg-gray-800"
        >
          <HorizontaLDots aria-hidden="true" className="size-5" />
        </MenuButton>
        <MenuItems
          anchor="bottom end"
          portal
          className="shadow-theme-lg z-99999 w-52 rounded-xl border border-gray-200 bg-white p-1 focus:outline-none dark:border-gray-700 dark:bg-gray-900"
        >
          <MenuItem>
            <Link
              href={`/admin/soil-assessment-types/${option.id}`}
              className={item}
            >
              <EyeIcon aria-hidden="true" className="size-4" />
              {t("view")}
            </Link>
          </MenuItem>
          <MenuItem>
            <Link
              href={`/admin/soil-assessment-types/${option.id}/edit`}
              className={item}
            >
              <PencilIcon aria-hidden="true" className="size-4" />
              {t("edit")}
            </Link>
          </MenuItem>
          {!reserved && (
            <>
              <MenuItem>
                <button
                  type="button"
                  className={item}
                  onClick={() => {
                    setFailure("");
                    setOperation("status");
                  }}
                >
                  {t(option.status ? "deactivate" : "activate")}
                </button>
              </MenuItem>
              <MenuItem>
                <button
                  type="button"
                  className={`${item} text-error-600 dark:text-error-400`}
                  onClick={() => {
                    setFailure("");
                    setOperation("delete");
                  }}
                >
                  <TrashBinIcon aria-hidden="true" className="size-4" />
                  {t("delete")}
                </button>
              </MenuItem>
            </>
          )}
        </MenuItems>
      </Menu>
      {operation && (
        <ProductConfirmDialog
          title={t(
            operation === "delete"
              ? "delete"
              : option.status
                ? "deactivate"
                : "activate",
          )}
          description={`${t(operation === "delete" ? "deleteConfirm" : "statusConfirm", { name })}${failure ? ` ${failure}` : ""}`}
          confirmLabel={t(operation === "delete" ? "delete" : "confirm")}
          destructive={operation === "delete"}
          busy={busy}
          onClose={() => {
            if (!saving.current) setOperation(null);
          }}
          onConfirm={() => void confirm()}
        />
      )}
    </>
  );
}
