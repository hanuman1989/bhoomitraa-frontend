"use client";
import { useState } from "react";
import { Dialog, DialogBackdrop, DialogPanel } from "@headlessui/react";
import { useTranslations } from "next-intl";
import BoundaryConfirmDialog from "@/components/common/maps/BoundaryConfirmDialog";
import { useAccountFarms } from "../../../_components/AccountFarmContext";
import FarmDetailsArea from "./FarmDetailsArea";
import FarmDetailsCrops from "./FarmDetailsCrops";
import FarmDetailsFooter from "./FarmDetailsFooter";
import FarmDetailsHeader, { FarmDetailsPlainHeader } from "./FarmDetailsHeader";
import FarmDetailsMap from "./FarmDetailsMap";
import FarmDetailsSection, { FarmDetailsItem } from "./FarmDetailsSection";
import FarmDetailsSkeleton from "./FarmDetailsSkeleton";
import useFarmDetails from "./useFarmDetails";

/**
 * Everything entered in the Add/Edit Farm wizard, the boundary and the farm's crops, read-only.
 * Mounted once by the dashboard shell; each action closes it before opening the next dialog.
 */
export default function FarmDetailsDialog({
  id,
  onClose,
}: {
  id: number;
  onClose: () => void;
}) {
  const t = useTranslations("farmDetails");
  const tf = useTranslations("farmerFarms");
  const workspace = useAccountFarms();
  const { state, retry, saving, changeStatus } = useFarmDetails(
    id,
    workspace.refresh,
  );
  const [confirmStatus, setConfirmStatus] = useState(false);
  const farm = state.status === "ready" ? state.farm : null;
  const previews =
    state.status === "ready" ? state.satellitePreviews : undefined;
  function close() {
    if (!saving) onClose();
  }
  /** Closes this dialog, then runs the action, so dialogs never stack. */
  function leave(action: () => void) {
    if (saving) return;
    onClose();
    action();
  }
  const edit = (step: number) =>
    farm && leave(() => workspace.openFarm(farm, { step }));
  const showOnMap = () => farm && leave(() => workspace.selectFarm(farm.id));
  return (
    <Dialog open onClose={close} className="relative z-9999">
      <DialogBackdrop className="fixed inset-0 bg-gray-950/40 backdrop-blur-xs" />
      <div className="fixed inset-0 flex items-center justify-center sm:p-5">
        <DialogPanel className="shadow-theme-xl flex h-full w-full flex-col overflow-hidden bg-white text-gray-950 sm:h-auto sm:max-h-full sm:max-w-6xl sm:rounded-2xl dark:bg-gray-900 dark:text-gray-100">
          {farm ? (
            <FarmDetailsHeader
              farm={farm}
              onShowOnMap={showOnMap}
              onClose={close}
            />
          ) : (
            <FarmDetailsPlainHeader
              title={
                state.status === "not-found"
                  ? t("notFound")
                  : (workspace.farms.find((item) => item.id === id)?.name ??
                    t("title"))
              }
              onClose={close}
            />
          )}
          <div className="custom-scrollbar bg-success-50/60 min-h-0 flex-1 overflow-y-auto overscroll-contain p-4 sm:p-6 dark:bg-gray-950">
            {state.status === "loading" && <FarmDetailsSkeleton />}
            {state.status === "error" && (
              <p
                role="alert"
                className="border-error-200 bg-error-50 text-error-700 dark:border-error-900 dark:bg-error-950 dark:text-error-200 rounded-xl border p-5 text-sm"
              >
                {state.message}{" "}
                <button
                  type="button"
                  onClick={retry}
                  className="min-h-11 font-semibold underline"
                >
                  {t("retry")}
                </button>
              </p>
            )}
            {state.status === "not-found" && (
              <p className="rounded-xl bg-white p-5 text-sm text-gray-600 dark:bg-gray-900 dark:text-gray-300">
                {t("notFoundDescription")}
              </p>
            )}
            {farm && (
              <div className="grid gap-4 lg:grid-cols-2">
                <div className="space-y-4">
                  <FarmDetailsMap
                    farm={farm}
                    src={previews?.[farm.id]?.normal}
                    onAddBoundary={() => edit(2)}
                  />
                  <FarmDetailsArea area={farm.details.area} />
                </div>
                <div className="space-y-4">
                  <FarmDetailsSection
                    title={t("information.title")}
                    onEdit={() => edit(0)}
                  >
                    <FarmDetailsItem
                      label={t("information.name")}
                      value={farm.name}
                    />
                    <FarmDetailsItem
                      label={t("information.ownership")}
                      value={farm.details.ownership_label}
                    />
                    <FarmDetailsItem
                      wide
                      label={t("information.description")}
                      value={farm.description}
                      empty={t("noDescription")}
                    />
                  </FarmDetailsSection>
                  <FarmDetailsSection
                    title={t("location.title")}
                    onEdit={() => edit(1)}
                  >
                    <FarmDetailsItem
                      label={t("location.state")}
                      value={farm.state?.name}
                    />
                    <FarmDetailsItem
                      label={t("location.district")}
                      value={farm.district?.name}
                    />
                    <FarmDetailsItem
                      label={t("location.tehsil")}
                      value={farm.tehsil?.name}
                    />
                    <FarmDetailsItem
                      label={t("location.village")}
                      value={farm.village}
                    />
                    <FarmDetailsItem
                      wide
                      label={t("location.address")}
                      value={farm.address}
                    />
                  </FarmDetailsSection>
                  <FarmDetailsSection
                    title={t("boundary.title")}
                    editLabel={t(
                      farm.has_boundary ? "boundary.edit" : "boundary.add",
                    )}
                    onEdit={() => edit(2)}
                    empty={
                      farm.has_boundary ? undefined : t("boundary.notAdded")
                    }
                  >
                    {farm.details.boundary.method_label && (
                      <FarmDetailsItem
                        label={t("boundary.method")}
                        value={farm.details.boundary.method_label}
                      />
                    )}
                    <FarmDetailsItem
                      label={t("boundary.corners")}
                      value={farm.details.boundary.corner_count}
                    />
                    <FarmDetailsItem
                      label={t("boundary.perimeter")}
                      value={farm.details.boundary.perimeter_label}
                    />
                  </FarmDetailsSection>
                </div>
                <div className="lg:col-span-2">
                  <FarmDetailsCrops
                    farmId={farm.id}
                    crops={farm.details.crops}
                    canAddCrop={farm.is_active}
                    onTimeline={(cycleId) =>
                      leave(() => workspace.crops.timeline(cycleId))
                    }
                    onAddCrop={() =>
                      leave(() => workspace.crops.open({ farmId: farm.id }))
                    }
                    onCropManager={onClose}
                  />
                </div>
              </div>
            )}
          </div>
          <FarmDetailsFooter
            farm={farm}
            saving={saving}
            onStatus={() => setConfirmStatus(true)}
            onShowOnMap={showOnMap}
            onEdit={() => edit(0)}
            onClose={close}
          />
        </DialogPanel>
      </div>
      {confirmStatus && farm && (
        <BoundaryConfirmDialog
          title={tf(farm.is_active ? "deactivateFarm" : "activateFarm")}
          description={tf("statusConfirm", { name: farm.name })}
          busy={saving}
          busyLabel={tf("saving")}
          onClose={() => {
            if (!saving) setConfirmStatus(false);
          }}
          onConfirm={async () => {
            if (await changeStatus(farm)) setConfirmStatus(false);
          }}
        />
      )}
    </Dialog>
  );
}
