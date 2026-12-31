"use client";
import { Menu, MenuButton, MenuItem, MenuItems } from "@headlessui/react";
import { useTranslations } from "next-intl";
import {
  CheckLineIcon,
  CloseLineIcon,
  LocationPinIcon,
  MoreDotIcon,
  PencilIcon,
} from "@/icons";
import { cn } from "@/utils";
import type { FarmWithDetails } from "@/types/account/farm";
import { farmButton, farmPrimaryButton } from "../farmFormTypes";

const menuItem =
  "data-focus:bg-success-50 flex min-h-11 w-full items-center gap-2 rounded-lg px-4 py-2 text-start disabled:opacity-40 dark:data-focus:bg-gray-800";

/**
 * Deactivate/Activate on the left; Close and Edit Farm on the right. Phones get
 * [⋯] [Edit Farm], with Show on map and the status change in the menu.
 */
export default function FarmDetailsFooter({
  farm,
  saving,
  onStatus,
  onShowOnMap,
  onEdit,
  onClose,
}: {
  /** Null while the farm loads or can't be shown: only Close remains. */
  farm: FarmWithDetails | null;
  saving: boolean;
  onStatus: () => void;
  onShowOnMap: () => void;
  onEdit: () => void;
  onClose: () => void;
}) {
  const t = useTranslations("farmDetails");
  const tf = useTranslations("farmerFarms");
  const status = farm && tf(farm.is_active ? "deactivateFarm" : "activateFarm");
  const StatusIcon = farm?.is_active ? CloseLineIcon : CheckLineIcon;
  return (
    <footer className="flex shrink-0 items-center gap-3 border-t border-gray-200 bg-white px-4 py-3 sm:px-6 dark:border-gray-700 dark:bg-gray-900">
      {farm && (
        <>
          <button
            type="button"
            disabled={saving}
            onClick={onStatus}
            className={cn(
              "focus-visible:outline-success-600 hidden min-h-11 items-center rounded-lg px-3 text-sm font-semibold focus-visible:outline-2 disabled:opacity-40 sm:inline-flex",
              farm.is_active
                ? "text-error-600 hover:bg-error-50 dark:text-error-400 dark:hover:bg-error-950"
                : "text-success-700 hover:bg-success-50 dark:text-success-300 dark:hover:bg-success-950",
            )}
          >
            {status}
          </button>
          <Menu>
            <MenuButton
              aria-label={t("moreActions", { name: farm.name })}
              className={cn(farmButton, "px-3 sm:hidden")}
            >
              <MoreDotIcon aria-hidden="true" className="size-5" />
            </MenuButton>
            <MenuItems
              anchor="top start"
              portal
              className="shadow-theme-lg z-99999 rounded-xl border border-gray-200 bg-white p-1 text-sm focus:outline-none dark:border-gray-700 dark:bg-gray-900"
            >
              {farm.has_boundary && (
                <MenuItem>
                  <button
                    type="button"
                    onClick={onShowOnMap}
                    className={menuItem}
                  >
                    <LocationPinIcon
                      aria-hidden="true"
                      className="size-4 shrink-0"
                    />
                    {t("showOnMap")}
                  </button>
                </MenuItem>
              )}
              <MenuItem disabled={saving}>
                <button type="button" onClick={onStatus} className={menuItem}>
                  <StatusIcon aria-hidden="true" className="size-4 shrink-0" />
                  {status}
                </button>
              </MenuItem>
            </MenuItems>
          </Menu>
        </>
      )}
      <div className="ms-auto flex flex-1 justify-end gap-3 sm:flex-none">
        <button
          type="button"
          onClick={onClose}
          className={cn(farmButton, farm && "hidden sm:inline-flex")}
        >
          {t("close")}
        </button>
        {farm && (
          <button
            type="button"
            onClick={onEdit}
            className={cn(farmPrimaryButton, "flex-1 sm:flex-none")}
          >
            <PencilIcon aria-hidden="true" className="size-4" />
            {t("editFarm")}
          </button>
        )}
      </div>
    </footer>
  );
}
