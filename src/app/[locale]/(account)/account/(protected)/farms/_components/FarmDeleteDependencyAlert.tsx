"use client";

import {
  Description,
  Dialog,
  DialogBackdrop,
  DialogPanel,
  DialogTitle,
} from "@headlessui/react";
import { useTranslations } from "next-intl";

export default function FarmDeleteDependencyAlert({
  count,
  onClose,
}: {
  count: number;
  onClose: () => void;
}) {
  const t = useTranslations("farmerFarms");

  return (
    <Dialog open onClose={onClose} className="relative z-99999">
      <DialogBackdrop className="fixed inset-0 bg-gray-950/45 backdrop-blur-sm" />
      <div className="fixed inset-0 flex items-center justify-center p-5">
        <DialogPanel className="shadow-theme-xl w-full max-w-md rounded-2xl bg-white p-6 dark:bg-gray-900">
          <DialogTitle className="text-xl font-bold text-gray-950 dark:text-white">
            {t("cannotDeleteFarm")}
          </DialogTitle>
          <Description className="mt-3 text-sm leading-6 text-gray-600 dark:text-gray-300">
            {t("deleteFarmHasCrops", { count })}
          </Description>
          <div className="mt-6 flex justify-end">
            <button
              type="button"
              data-autofocus
              onClick={onClose}
              className="bg-success-700 hover:bg-success-800 focus-visible:outline-success-600 rounded-xl px-5 py-2.5 font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2"
            >
              {t("ok")}
            </button>
          </div>
        </DialogPanel>
      </div>
    </Dialog>
  );
}
