"use client";
import { useEffect, useRef, useState, startTransition } from "react";
import { useForm, useWatch, Controller } from "react-hook-form";
import { useLocale, useTranslations } from "next-intl";
import { getCropOptions } from "@/actions/account/farm-crops";
import { useAccountFarms } from "../../_components/AccountFarmContext";
import useAreaUnits from "@/hooks/useAreaUnits";
import { formatArea } from "@/lib/areaUnits";
import { formatSeasonPeriod } from "@/lib/seasons/presentation";
import SeasonIcon from "@/components/common/SeasonIcon";
import { GridIcon, InfoIcon } from "@/icons";
import type {
  CatalogueCrop,
  CropDetail,
  CropSeason,
  CropSelection,
  CropStepProps,
  CropVariety,
} from "@/types/account/farmCrop";
import {
  CropChoice,
  CropField,
  CropImage,
  CropMaturityDetails,
  CropNotice,
  CropSection,
  cropControl,
  cropFieldErrors,
  estimateMaturity,
  formatCropDate,
} from "./CropUi";
import CropDateInput from "./CropDateInput";
import ProductSelectionDialog from "./ProductSelectionDialog";

const DEFAULT_CROP_IMAGE = "/images/farm/default-crop.png";

/** Today's date from the farmer's local calendar (no UTC conversion). */
function localToday(): string {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
}

function seasonIncludesMonth(season: CropSeason, month: number): boolean {
  const { start_month: start, end_month: end } = season;
  if (start === null || end === null) return false;
  return start <= end
    ? month >= start && month <= end
    : month >= start || month <= end;
}

export default function CropSelectionStep({
  crop,
  farmId,
  onSave,
  onDirty,
  busy,
}: Omit<CropStepProps, "crop"> & { crop: CropDetail | null; farmId?: number }) {
  const t = useTranslations("farmerCrops");
  const locale = useLocale();
  const units = useAreaUnits();
  const workspace = useAccountFarms();
  const initializedLocalDate = useRef(Boolean(crop));
  const initializedSeasonSelection = useRef(Boolean(crop));
  const savedCropId = crop?.id ?? null;
  // A saved crop keeps its farm, season, crop and variety; only the sowing date can change.
  const locked = crop?.status === "active";
  const {
    control,
    register,
    handleSubmit,
    getValues,
    setValue,
    setError,
    formState: { errors, isDirty },
  } = useForm<CropSelection>({
    // New crops start on today's local date; saved crops keep their date
    // (a missing date on an older draft stays empty so it is chosen explicitly).
    defaultValues: crop
      ? {
          ...crop.saved_step_data.crop_selection,
          sowing_date: crop.saved_step_data.crop_selection.sowing_date ?? "",
        }
      : {
          farm_id: farmId ?? 0,
          season_id: 0,
          crop_id: 0,
          crop_variety_id: null,
          sowing_date: "",
        },
  });
  const values = useWatch({ control });
  const selectedSeasonId = values.season_id ?? 0;
  const [seasons, setSeasons] = useState<CropSeason[]>([]);
  const [crops, setCrops] = useState<CatalogueCrop[]>([]);
  const [varieties, setVarieties] = useState<CropVariety[]>([]);
  const [dialog, setDialog] = useState<"crops" | null>(null);
  const [error, setLoadError] = useState("");
  const [cropLoadError, setCropLoadError] = useState("");
  const [cropLoadErrorSeasonId, setCropLoadErrorSeasonId] = useState<
    number | null
  >(null);
  const [attempt, setAttempt] = useState(0);
  const [seasonsLoading, setSeasonsLoading] = useState(true);
  const [cropsLoading, setCropsLoading] = useState(false);
  const [cropsForSeasonId, setCropsForSeasonId] = useState<number | null>(null);
  const [varietiesLoading, setVarietiesLoading] = useState(false);
  const seasonRequest = useRef(0);
  const cropRequest = useRef(0);
  useEffect(() => {
    if (initializedLocalDate.current) return;
    initializedLocalDate.current = true;
    setValue("sowing_date", localToday(), { shouldDirty: false });
  }, [setValue]);
  useEffect(() => onDirty(isDirty), [isDirty, onDirty]);
  useEffect(() => {
    let active = true;
    const requestId = ++seasonRequest.current;
    startTransition(async () => {
      setSeasonsLoading(true);
      setLoadError("");
      try {
        const result = await getCropOptions("seasons");
        if (!active || seasonRequest.current !== requestId) return;
        if (!result.success || !result.data) {
          setSeasons([]);
          setLoadError(result.message || t("loadFailed"));
          return;
        }
        setSeasons(result.data);
        if (savedCropId === null && !initializedSeasonSelection.current) {
          const month = new Date().getMonth() + 1;
          const matches = result.data.filter((item) =>
            seasonIncludesMonth(item, month),
          );
          matches.sort(
            (left, right) =>
              (left.start_month ?? 0) - (right.start_month ?? 0),
          );
          setValue("season_id", matches[0]?.id ?? 0, {
            shouldDirty: false,
            shouldValidate: false,
          });
          initializedSeasonSelection.current = true;
        }
      } catch {
        if (active && seasonRequest.current === requestId) {
          setSeasons([]);
          setLoadError(t("loadFailed"));
        }
      } finally {
        if (active && seasonRequest.current === requestId)
          setSeasonsLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [attempt, savedCropId, setValue, t]);
  useEffect(() => {
    let active = true;
    const requestId = ++cropRequest.current;
    const seasonId = selectedSeasonId;
    if (seasonId <= 0) return;

    startTransition(async () => {
      setCropsLoading(true);
      setCropsForSeasonId(null);
      setCrops([]);
      setCropLoadError("");
      setCropLoadErrorSeasonId(null);
      try {
        const result = await getCropOptions("crops", { season_id: seasonId });
        if (!active || cropRequest.current !== requestId) return;
        if (!result.success || !result.data) {
          setCropLoadError(result.message || t("loadFailed"));
          setCropLoadErrorSeasonId(seasonId);
          return;
        }

        setCrops(result.data);
        setCropsForSeasonId(seasonId);
        setCropLoadError("");
        const currentCropId = getValues("crop_id");
        const selected = result.data.find((item) => item.id === currentCropId);
        if (currentCropId > 0 && !selected) {
          setValue("crop_id", 0, { shouldDirty: true, shouldValidate: true });
          setValue("crop_variety_id", null, {
            shouldDirty: true,
            shouldValidate: true,
          });
          setVarieties([]);
          setVarietiesLoading(false);
        }
      } catch {
        if (active && cropRequest.current === requestId) {
          setCropLoadError(t("loadFailed"));
          setCropLoadErrorSeasonId(seasonId);
        }
      } finally {
        if (active && cropRequest.current === requestId)
          setCropsLoading(false);
      }
    });
    return () => {
      active = false;
    };
  }, [selectedSeasonId, attempt, getValues, setValue, t]);
  useEffect(() => {
    if (!values.crop_id) return;
    let active = true;
    startTransition(async () => {
      setVarietiesLoading(true);
      const result = await getCropOptions("varieties", {
        crop_id: values.crop_id,
      });
      if (!active) return;
      setVarietiesLoading(false);
      if (result.success && result.data) {
        setVarieties(result.data);
        const selectedVarietyId = getValues("crop_variety_id");
        if (
          selectedVarietyId !== null &&
          !result.data.some(
            (item) =>
              item.id === selectedVarietyId && item.crop_id === values.crop_id,
          )
        ) {
          setValue("crop_variety_id", null, {
            shouldDirty: true,
            shouldValidate: true,
          });
        }
        setLoadError("");
      } else setLoadError(result.message);
    });
    return () => {
      active = false;
    };
  }, [values.crop_id, attempt, getValues, setValue]);
  // The variety <select> is uncontrolled: when editing, its saved value is
  // applied before the variety options exist, so the browser shows the empty
  // option. Re-apply the form value once the options have rendered.
  useEffect(() => {
    if (!varieties.length) return;
    const current = getValues("crop_variety_id");
    if (current !== null && varieties.some((v) => v.id === current))
      setValue("crop_variety_id", current);
  }, [varieties, getValues, setValue]);
  const farm = workspace.farms.find((f) => f.id === values.farm_id);
  const season = seasons.find((s) => s.id === selectedSeasonId);
  const selectedCrop =
    cropsForSeasonId === selectedSeasonId
      ? (crops.find((item) => item.id === values.crop_id) ?? null)
      : null;
  const variety = selectedCrop
    ? varieties.find(
        (item) =>
          item.id === values.crop_variety_id &&
          item.crop_id === selectedCrop.id,
      )
    : undefined;
  // Recalculated whenever the crop, variety or sowing date changes.
  const maturity = estimateMaturity(variety, values.sowing_date);
  const recommendedCrops = crops
    .filter((item) => item.is_recommendate)
    .slice(0, 5);
  const seasonCropsPending =
    selectedSeasonId > 0 &&
    cropLoadErrorSeasonId !== selectedSeasonId &&
    (cropsLoading || cropsForSeasonId !== selectedSeasonId);
  const visibleCrops =
    selectedCrop &&
    !recommendedCrops.some((item) => item.id === selectedCrop.id)
      ? [...recommendedCrops, selectedCrop]
      : recommendedCrops;
  function selectCrop(record: CatalogueCrop) {
    if (cropsLoading || cropsForSeasonId !== selectedSeasonId) return;
    setCrops((current) =>
      current.some((item) => item.id === record.id)
        ? current
        : [...current, record],
    );
    setValue("crop_id", record.id, { shouldDirty: true, shouldValidate: true });
    setValue("crop_variety_id", null, { shouldDirty: true });
    setVarieties([]);
  }
  return (
    <form
      id="crop-step-form"
      onSubmit={handleSubmit(async (data) => {
        if (seasonsLoading || seasonCropsPending) {
          setError("root", { type: "validate", message: t("loading") });
          return;
        }
        if (
          !seasons.some((item) => item.id === data.season_id) ||
          cropsForSeasonId !== data.season_id ||
          !crops.some((item) => item.id === data.crop_id)
        ) {
          setError("crop_id", { type: "validate", message: t("required") });
          return;
        }
        if (
          data.crop_variety_id !== null &&
          !varieties.some(
            (item) =>
              item.id === data.crop_variety_id && item.crop_id === data.crop_id,
          )
        ) {
          setError("crop_variety_id", {
            type: "validate",
            message: t("compatibleVariety"),
          });
          return;
        }
        const result = await onSave(1, data);
        if (!result.success) cropFieldErrors(result, setError);
      })}
      className="space-y-4"
    >
      <div>
        <h2 className="text-xl font-bold">{t("steps.crop_selection")}</h2>
        <p className="mt-1 text-sm text-gray-500">
          {t("selectionDescription")}
        </p>
      </div>
      {error && (
        <CropNotice error>
          {error}{" "}
          <button
            type="button"
            onClick={() => setAttempt((n) => n + 1)}
            className="underline"
          >
            {t("retry")}
          </button>
        </CropNotice>
      )}
      {seasonsLoading && <p role="status">{t("loadingSeasons")}</p>}
      <fieldset
        disabled={busy || seasonsLoading}
        className="grid min-w-0 gap-4 lg:grid-cols-3"
      >
        <div className="space-y-4 lg:col-span-2">
          {locked && <CropNotice>{t("lockedSelection")}</CropNotice>}
          <CropSection number={1} title={t("selectFarm")}>
            <div className="grid items-end gap-4 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <CropField
                  id="crop-farm"
                  label={t("farm")}
                  required
                  error={errors.farm_id?.message}
                >
                  <select
                    id="crop-farm"
                    disabled={locked}
                    aria-invalid={!!errors.farm_id}
                    aria-describedby={
                      errors.farm_id ? "crop-farm-error" : undefined
                    }
                    {...register("farm_id", {
                      valueAsNumber: true,
                      validate: (value) => value > 0 || t("required"),
                    })}
                    className={cropControl}
                  >
                    <option value={0}>{t("choose")}</option>
                    {workspace.farms
                      .filter((f) => f.is_active)
                      .map((f) => (
                        <option key={f.id} value={f.id}>
                          {f.name}
                        </option>
                      ))}
                  </select>
                </CropField>
              </div>
              <div className="bg-success-50 dark:bg-success-950 rounded-xl p-3">
                <p className="text-xs">{t("recordedArea")}</p>
                <strong className="text-success-700 dark:text-success-300">
                  {farm
                    ? `${formatArea(farm.area, locale)} ${units.label(farm.area_unit)}`
                    : t("unavailable")}
                </strong>
              </div>
            </div>
          </CropSection>
          <CropSection number={2} title={t("selectSeason")}>
            <Controller
              name="season_id"
              control={control}
              rules={{
                validate: (value) =>
                  seasons.some((item) => item.id === value) || t("required"),
              }}
              render={({ field }) => (
                <div className="grid gap-3 sm:grid-cols-2 sm:ps-11 lg:grid-cols-4">
                  {seasons.map((s) => (
                    <CropChoice
                      key={s.id}
                      selected={field.value === s.id}
                      disabled={locked}
                      onClick={() => field.onChange(s.id)}
                      className="flex min-h-14 items-center justify-center gap-2.5 pe-7"
                    >
                      <SeasonIcon icon={s.icon} size={28} />
                      <span className="min-w-0">
                        <strong className="block truncate">
                          {s.name ?? t("unavailable")}
                        </strong>
                        {formatSeasonPeriod(
                          s.start_month,
                          s.end_month,
                          locale,
                        ) && (
                          <span className="mt-0.5 block text-sm text-gray-500 dark:text-gray-400">
                            (
                            {formatSeasonPeriod(
                              s.start_month,
                              s.end_month,
                              locale,
                            )}
                            )
                          </span>
                        )}
                      </span>
                    </CropChoice>
                  ))}
                </div>
              )}
            />
            {!seasonsLoading && !error && seasons.length === 0 && (
              <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
                {t("noActiveSeasons")}
              </p>
            )}
            {errors.season_id && (
              <p role="alert" className="text-error-600 mt-2 text-sm sm:ps-11">
                {errors.season_id.message}
              </p>
            )}
          </CropSection>
          <CropSection number={3} title={t("selectCrop")}>
            <Controller
              name="crop_id"
              control={control}
              rules={{
                validate: (value) =>
                  value > 0 &&
                  cropsForSeasonId === selectedSeasonId &&
                  crops.some((item) => item.id === value)
                    ? true
                    : t("required"),
              }}
              render={() => (
                <div>
                  {cropLoadError &&
                  cropLoadErrorSeasonId === selectedSeasonId ? (
                    <CropNotice error>
                      {cropLoadError} {" "}
                      <button
                        type="button"
                        className="underline"
                        onClick={() => setAttempt((value) => value + 1)}
                      >
                        {t("retry")}
                      </button>
                    </CropNotice>
                  ) : seasonCropsPending ? (
                    <p role="status" className="py-4 text-sm text-gray-500">
                      {t("loadingSeasonCrops")}
                    </p>
                  ) : !selectedSeasonId ? (
                    <p className="py-4 text-sm text-gray-500 dark:text-gray-400">
                      {t("selectSeasonForCrops")}
                    </p>
                  ) : crops.length === 0 ? (
                    <p className="py-4 text-sm text-gray-500 dark:text-gray-400">
                      {t("noCropsForSeason")}
                    </p>
                  ) : (
                    <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-6">
                      {visibleCrops.map((c) => (
                        <CropChoice
                          key={c.id}
                          selected={values.crop_id === c.id}
                          disabled={locked || seasonCropsPending}
                          onClick={() => selectCrop(c)}
                          className="flex flex-col items-center gap-2 text-center"
                        >
                          <CropImage src={c.image} name={c.name} />
                          <strong className="text-sm">{c.name}</strong>
                        </CropChoice>
                      ))}
                      <button
                        type="button"
                        disabled={locked || !selectedSeasonId || cropsLoading}
                        onClick={() => setDialog("crops")}
                        className="border-success-400 text-success-700 dark:text-success-300 flex min-h-24 flex-col items-center justify-center gap-1.5 rounded-xl border border-dashed disabled:opacity-50"
                      >
                        <GridIcon className="size-6" />
                        {t("moreCrops")}
                      </button>
                    </div>
                  )}
                </div>
              )}
            />
            {errors.crop_id && (
              <p role="alert" className="text-error-600 mt-2 text-sm">
                {errors.crop_id.message}
              </p>
            )}
          </CropSection>
          <CropSection number={4} title={t("selectVariety")}>
            <CropField
              id="crop-variety"
              label={t("variety")}
              error={errors.crop_variety_id?.message}
            >
              <select
                id="crop-variety"
                disabled={
                  locked ||
                  !values.crop_id ||
                  varietiesLoading ||
                  seasonCropsPending ||
                  !!cropLoadError
                }
                {...register("crop_variety_id", {
                  setValueAs: (value) => (value === "" ? null : Number(value)),
                  validate: (value) =>
                    value === null ||
                    varieties.some(
                      (v) => v.id === value && v.crop_id === values.crop_id,
                    ) ||
                    t("compatibleVariety"),
                })}
                className={cropControl}
              >
                <option value="">
                  {varietiesLoading ? t("loading") : t("unknownVariety")}
                </option>
                {varieties.map((v) => (
                  <option key={v.id} value={v.id}>
                    {v.name}
                  </option>
                ))}
              </select>
            </CropField>
            {variety?.description && (
              <p className="mt-2 text-sm text-gray-500">
                {variety.description}
              </p>
            )}
          </CropSection>
          <div className="grid gap-4 md:grid-cols-2">
            <CropSection number={5} title={t("sowingDate")}>
              <CropField
                id="crop-sowing-date"
                label={t("sowingDate")}
                required
                error={errors.sowing_date?.message}
              >
                <CropDateInput
                  id="crop-sowing-date"
                  aria-invalid={!!errors.sowing_date}
                  aria-describedby={
                    errors.sowing_date ? "crop-sowing-date-error" : undefined
                  }
                  {...register("sowing_date", {
                    required: t("required"),
                    pattern: {
                      value: /^\d{4}-\d{2}-\d{2}$/,
                      message: t("validDate"),
                    },
                  })}
                />
              </CropField>
              {locked && crop?.timeline_generated && (
                <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
                  {t("sowingShiftNote")}
                </p>
              )}
            </CropSection>
            <CropSection title={t("cropTimeline")}>
              <CropMaturityDetails
                maturity={maturity}
                timelineGenerated={crop?.timeline_generated}
              />
            </CropSection>
          </div>
        </div>
        <aside className="space-y-4">
          <div className="bg-success-50 dark:bg-success-950 flex h-32 items-center justify-center overflow-hidden rounded-xl">
            <CropImage
              src={selectedCrop?.image || DEFAULT_CROP_IMAGE}
              name={selectedCrop?.name}
              className="h-full w-full object-cover"
            />
          </div>
          <CropSection title={t("selectedPlan")}>
            <dl className="space-y-2">
              {[
                [t("farm"), farm?.name],
                [t("season"), season?.name],
                [t("crop"), selectedCrop?.name],
                [t("variety"), variety?.name],
                [
                  t("sowingDate"),
                  values.sowing_date
                    ? formatCropDate(values.sowing_date, locale)
                    : null,
                ],
                ...(maturity.maturity_status === "available"
                  ? [
                      [
                        t("duration"),
                        maturity.maturity_days_min ===
                        maturity.maturity_days_max
                          ? t("daysSingle", {
                              days: maturity.maturity_days_min ?? 0,
                            })
                          : t("daysRange", {
                              min:
                                maturity.maturity_days_min ??
                                maturity.maturity_days_max ??
                                0,
                              max:
                                maturity.maturity_days_max ??
                                maturity.maturity_days_min ??
                                0,
                            }),
                      ],
                    ]
                  : []),
              ].map(([label, value]) => (
                <div
                  key={label}
                  className="flex justify-between gap-3 border-b border-gray-100 pb-2 dark:border-gray-800"
                >
                  <dt className="text-sm text-gray-500">{label}</dt>
                  <dd className="text-end text-sm font-semibold">
                    {value || t("unavailable")}
                  </dd>
                </div>
              ))}
            </dl>
          </CropSection>
          <CropNotice>
            <InfoIcon className="mb-2 size-5" />
            <strong>{t("whatsNext")}</strong>
            <span className="mt-1 block">{t("boundaryNext")}</span>
          </CropNotice>
        </aside>
      </fieldset>
      {errors.root && <CropNotice error>{errors.root.message}</CropNotice>}
      {dialog === "crops" && (
        <ProductSelectionDialog
          initial={selectedCrop ? [selectedCrop] : []}
          filters={{ season_id: selectedSeasonId }}
          onClose={() => setDialog(null)}
          onConfirm={(records) => {
            if (records[0]) selectCrop(records[0]);
            setDialog(null);
          }}
        />
      )}
    </form>
  );
}
