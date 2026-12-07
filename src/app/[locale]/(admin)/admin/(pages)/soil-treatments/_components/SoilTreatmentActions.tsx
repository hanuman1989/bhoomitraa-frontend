"use client";

import { useRef, useState } from "react";
import { Menu, MenuButton, MenuItem, MenuItems } from "@headlessui/react";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { useModal } from "@/hooks/useModal";
import { Link } from "@/i18n/navigation";
import { MoreDotIcon, PencilIcon, TrashBinIcon } from "@/icons";
import Tooltip from "@/components/common/Tooltip";
import ProductConfirmDialog from "@/components/admin/common/ProductConfirmDialog";
import { deleteTreatment } from "@/actions/admin/soilTreatments";
import type { SoilTreatmentListItem } from "@/types/admin/soilTreatment";

export default function SoilTreatmentActions({
  record,
}: {
  record: SoilTreatmentListItem;
}) {
  const t = useTranslations("soilTreatments"),
    saving = useRef(false);
  const { isOpen, openModal, closeModal } = useModal();
  const [busy, setBusy] = useState(false),
    [failure, setFailure] = useState("");
  const name = record.name_en ?? record.name ?? record.slug;
  const canDelete =
    record.setup_status === "draft" &&
    !record.is_active &&
    record.verification_status === "pending";
  const item =
    "flex w-full items-center gap-2 rounded-lg px-3 py-2 text-start text-sm text-gray-700 data-focus:bg-brand-50 dark:text-gray-200 dark:data-focus:bg-gray-800";
  async function remove() {
    if (saving.current) return;
    saving.current = true;
    setBusy(true);
    setFailure("");
    try {
      const result = await deleteTreatment(
        record.id,
        record.expected_updated_at,
      );
      if (!result.success) {
        const message = result.message || t("feedback.actionFailed");
        setFailure(message);
        toast.error(message);
        return;
      }
      toast.success(result.message || t("feedback.deleted"));
      closeModal();
    } catch {
      setFailure(t("feedback.actionFailed"));
      toast.error(t("feedback.actionFailed"));
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }
  return (
    <>
      <Menu>
        <Tooltip content={t("actionsFor", { name })}>
          <MenuButton
            aria-label={t("actionsFor", { name })}
            disabled={busy}
            className="focus-visible:outline-brand-500 flex size-9 items-center justify-center rounded-lg text-gray-700 hover:bg-gray-100 focus-visible:outline-2 dark:text-gray-300 dark:hover:bg-gray-800"
          >
            <MoreDotIcon aria-hidden="true" className="size-5" />
          </MenuButton>
        </Tooltip>
        <MenuItems
          anchor="bottom end"
          portal
          className="shadow-theme-lg z-99999 w-48 rounded-xl border border-gray-200 bg-white p-1 focus:outline-none dark:border-gray-700 dark:bg-gray-900"
        >
          <MenuItem>
            <Link
              href={`/admin/soil-treatments/${record.id}/step/${record.next_step ?? 1}`}
              className={item}
            >
              <PencilIcon aria-hidden="true" className="size-4" />
              {t(record.setup_status === "draft" ? "resume" : "edit")}
            </Link>
          </MenuItem>
          <MenuItem>
            <Link href={`/admin/soil-treatments/${record.id}`} className={item}>
              {t("view")}
            </Link>
          </MenuItem>
          {canDelete && (
            <MenuItem>
              <button
                type="button"
                className={`${item} text-error-600 dark:text-error-400`}
                onClick={() => {
                  setFailure("");
                  openModal();
                }}
              >
                <TrashBinIcon aria-hidden="true" className="size-4" />
                {t("delete")}
              </button>
            </MenuItem>
          )}
        </MenuItems>
      </Menu>
      {isOpen && (
        <ProductConfirmDialog
          title={t("deleteTitle")}
          description={`${t("deleteConfirm", { name })}${failure ? ` ${failure}` : ""}`}
          confirmLabel={t("delete")}
          destructive
          busy={busy}
          onClose={() => {
            if (!saving.current) closeModal();
          }}
          onConfirm={() => void remove()}
        />
      )}
    </>
  );
}
