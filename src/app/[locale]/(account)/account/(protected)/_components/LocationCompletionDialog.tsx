"use client";

import {
  Description,
  Dialog,
  DialogBackdrop,
  DialogPanel,
  DialogTitle,
} from "@headlessui/react";
import { useForm } from "react-hook-form";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import { updateLocationDetails } from "@/actions/account/users";
import { useUserAuth } from "@/hooks/useUserAuth";
import { LocationPinIcon } from "@/icons";
import type { FarmerUser } from "@/lib/userAuth/types";
import LocationDetailsStep from "../profile/_components/LocationDetailsStep";
import type { LocationDetailsValues } from "../profile/_components/UpdateProfileDialog";

export default function LocationCompletionDialog({
  user,
}: {
  user: FarmerUser;
}) {
  const t = useTranslations("farmerProfile");
  const { setAuth } = useUserAuth();
  const form = useForm<LocationDetailsValues>({
    mode: "onTouched",
    defaultValues: {
      state_id: String(user.farmer_profile?.state_id ?? ""),
      district_id: String(user.farmer_profile?.district_id ?? ""),
      village: user.farmer_profile?.village ?? "",
      address: user.farmer_profile?.address ?? "",
      pincode: user.farmer_profile?.pincode ?? "",
    },
  });
  const busy = form.formState.isSubmitting;

  async function saveLocation(values: LocationDetailsValues) {
    if (busy) return;
    form.clearErrors("root");

    try {
      const result = await updateLocationDetails({
        state_id: Number(values.state_id),
        district_id: Number(values.district_id),
        village: values.village.trim(),
        address: values.address.trim() || null,
        pincode: values.pincode.trim() || null,
      });

      if (!result.success || !result.data) {
        for (const field of [
          "state_id",
          "district_id",
          "village",
          "address",
          "pincode",
        ] as const) {
          if (result.errors?.[field]?.[0]) {
            form.setError(field, {
              type: "server",
              message: result.errors[field][0],
            });
          }
        }
        const message = result.message || t("feedback.saveFailed");
        form.setError("root.server", { message });
        toast.error(message);
        return;
      }

      setAuth(result.data);
      toast.success(result.message || t("feedback.saved"));
    } catch {
      form.setError("root.server", { message: t("feedback.saveFailed") });
      toast.error(t("feedback.saveFailed"));
    }
  }

  const error = form.formState.errors.root?.server?.message;

  return (
    <Dialog open onClose={() => undefined} className="relative z-99999">
      <DialogBackdrop className="fixed inset-0 bg-gray-900/45 backdrop-blur-sm" />
      <div className="fixed inset-0 flex items-center justify-center p-3 sm:p-6">
        <DialogPanel className="shadow-theme-xl flex max-h-full w-full max-w-2xl flex-col overflow-hidden rounded-2xl bg-white dark:bg-gray-900">
          <header className="shrink-0 px-5 pt-5 sm:px-6 sm:pt-6">
            <DialogTitle className="flex items-center gap-3 text-2xl font-bold text-gray-950 dark:text-white">
              <LocationPinIcon
                aria-hidden="true"
                className="text-success-700 dark:text-success-400 size-7"
              />
              {t("illustrations.locationTitle")}
            </DialogTitle>
            <Description className="mt-2 text-sm leading-6 text-gray-600 dark:text-gray-300">
              {t("illustrations.locationDescription")}
            </Description>
          </header>

          <form
            noValidate
            aria-busy={busy}
            onSubmit={form.handleSubmit(saveLocation)}
            className="flex min-h-0 flex-col"
          >
            <div className="min-h-0 overflow-y-auto px-5 py-5 sm:px-6">
              {error && (
                <p
                  role="alert"
                  className="bg-error-50 text-error-700 dark:bg-error-950 dark:text-error-300 mb-4 rounded-lg px-4 py-3 text-sm"
                >
                  {error}
                </p>
              )}
              <LocationDetailsStep
                form={form}
                profile={user.farmer_profile}
                disabled={busy}
              />
            </div>

            <footer className="flex shrink-0 justify-end border-t border-gray-200 bg-white p-4 sm:px-6 dark:border-gray-700 dark:bg-gray-900">
              <button
                type="submit"
                disabled={busy}
                className="bg-success-700 hover:bg-success-800 focus-visible:outline-success-600 inline-flex min-w-32 items-center justify-center rounded-xl px-5 py-2.5 font-semibold text-white focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-60"
              >
                {busy ? t("saving") : t("save")}
              </button>
            </footer>
          </form>
        </DialogPanel>
      </div>
    </Dialog>
  );
}
