"use client";
import { useEffect, useState, type ComponentType, type SVGProps } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { useLocale, useTranslations } from "next-intl";
import { getExpenseCategories } from "@/actions/account/farm-crop-timeline";
import {
  BoltIcon,
  BoxIcon,
  CalenderIcon,
  CheckCircleIcon,
  CheckLineIcon,
  ChevronDownIcon,
  FlaskConicalIcon,
  GroupIcon,
  HarvestingIcon,
  MapFoldIcon,
  MoreDotIcon,
  RupeeIcon,
  ShieldCheckIcon,
  SettingsIcon,
  SproutIcon,
  TractorIcon,
  TruckIcon,
  WarehouseIcon,
  DropletsIcon,
} from "@/icons";
import type { ActionResult } from "@/types/api";
import type {
  ExpenseCategory,
  FarmCropExpense,
} from "@/types/account/farmCropExpense";
import type { TimelineActivity } from "@/types/account/cropTimeline";
import ControllerAttachments from "../../../_components/ControllerAttachments";
import CropDateInput from "../../../crops/_components/CropDateInput";
import {
  CropField,
  CropNotice,
  cropButton,
  cropControl,
  cropPrimary,
} from "../../../crops/_components/CropUi";
import { IconTile } from "../CategoryIcon";
import TimelineDialogShell from "../TimelineDialogShell";

const MAX_ATTACHMENTS = 5;
const MAX_ATTACHMENT_SIZE = 5 * 1024 * 1024;
const NOTES_MAX_LENGTH = 1000;
const PHOTO_ACCEPT = ".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp";
const FILE_ACCEPT = `${PHOTO_ACCEPT},.pdf,application/pdf`;

const expenseCategoryIcons: Record<
  string,
  ComponentType<SVGProps<SVGSVGElement>>
> = {
  sprout: SproutIcon,
  package: BoxIcon,
  users: GroupIcon,
  tractor: TractorIcon,
  fuel: BoltIcon,
  zap: BoltIcon,
  droplets: DropletsIcon,
  truck: TruckIcon,
  ellipsis: MoreDotIcon,
  "shield-check": ShieldCheckIcon,
  map: MapFoldIcon,
  wheat: HarvestingIcon,
  wrench: SettingsIcon,
  warehouse: WarehouseIcon,
  "flask-conical": FlaskConicalIcon,
};

const attachmentMimes: Record<string, string> = {
  jpg: "image/jpeg",
  jpeg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
  pdf: "application/pdf",
};

type AddExpenseFormValues = {
  expense_category: string;
  amount: string;
  expense_date: string;
  notes: string;
  attachments: File[];
};

export function localToday(): string {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function formDefaults(): AddExpenseFormValues {
  return {
    expense_category: "",
    amount: "",
    expense_date: localToday(),
    notes: "",
    attachments: [],
  };
}

export function formatCurrency(value: string, locale: string): string {
  const amount = Number(value);
  return new Intl.NumberFormat(locale.startsWith("hi") ? "hi-IN" : "en-IN", {
    style: "currency",
    currency: "INR",
    maximumFractionDigits: 2,
  }).format(Number.isFinite(amount) ? amount : 0);
}

function formatExpenseDate(value: string, locale: string): string {
  if (!value) return "";
  const [year, month, day] = value.split("-").map(Number);
  if (!year || !month || !day) return value;
  return new Intl.DateTimeFormat(locale.startsWith("hi") ? "hi-IN" : "en-IN", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(year, month - 1, day));
}

export default function AddExpenseDialog({
  activity,
  onClose,
  onSave,
  busy = false,
}: {
  activity: TimelineActivity;
  onClose: () => void;
  onSave: (data: FormData) => Promise<ActionResult<FarmCropExpense>>;
  busy?: boolean;
}) {
  const t = useTranslations("farmerCropTimeline.expenseDialog");
  const locale = useLocale();
  const [categories, setCategories] = useState<ExpenseCategory[]>([]);
  const [categoriesLoading, setCategoriesLoading] = useState(true);
  const [categoriesError, setCategoriesError] = useState("");
  const [categoryLoadAttempt, setCategoryLoadAttempt] = useState(0);
  const [categoriesExpanded, setCategoriesExpanded] = useState(false);
  const [dateExpanded, setDateExpanded] = useState(false);
  const [notesExpanded, setNotesExpanded] = useState(false);
  const {
    control,
    register,
    handleSubmit,
    setValue,
    setError,
    clearErrors,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<AddExpenseFormValues>({
    defaultValues: formDefaults(),
  });
  const selectedCategoryKey =
    useWatch({ control, name: "expense_category" }) ?? "";
  const amount = useWatch({ control, name: "amount" }) ?? "";
  const expenseDate = useWatch({ control, name: "expense_date" }) ?? "";
  const notes = useWatch({ control, name: "notes" }) ?? "";
  const selectedCategory = categories.find(
    (category) => category.key === selectedCategoryKey,
  );
  const formattedAmount = formatCurrency(amount, locale);
  const submitting = isSubmitting || busy;
  const formDisabled =
    submitting ||
    categoriesLoading ||
    Boolean(categoriesError) ||
    categories.length === 0;

  useEffect(() => {
    let active = true;
    void getExpenseCategories()
      .then((result) => {
        if (!active) return;
        if (result.success && result.data) {
          setCategories(
            [...result.data].sort((a, b) => a.sort_order - b.sort_order),
          );
        } else {
          setCategoriesError(result.message || t("categoriesLoadFailed"));
        }
      })
      .catch(() => {
        if (active) setCategoriesError(t("categoriesLoadFailed"));
      })
      .finally(() => {
        if (active) setCategoriesLoading(false);
      });
    return () => {
      active = false;
    };
  }, [categoryLoadAttempt, t]);

  function mapServerErrors(result: ActionResult<FarmCropExpense>) {
    const fields = [
      "expense_category",
      "amount",
      "expense_date",
      "notes",
      "attachments",
    ] as const;
    let mapped = false;
    let hasRootError = false;
    for (const [field, messages] of Object.entries(result.errors ?? {})) {
      const target = field.startsWith("attachments.")
        ? "attachments"
        : fields.find((name) => name === field);
      const message = messages.join(" ") || result.message;
      if (target) {
        setError(target, { type: "server", message });
        mapped = true;
        if (target === "expense_date") setDateExpanded(true);
        if (target === "notes") setNotesExpanded(true);
      } else {
        setError("root", { type: "server", message });
        hasRootError = true;
      }
    }
    if (!mapped && !hasRootError)
      setError("root", { type: "server", message: result.message });
  }

  async function submit(values: AddExpenseFormValues) {
    const data = new FormData();
    data.set("expense_category", values.expense_category);
    data.set("amount", values.amount.trim());
    data.set("expense_date", values.expense_date);
    data.set("notes", values.notes.trim());
    for (const file of values.attachments)
      data.append("attachments[]", file, file.name);

    const result = await onSave(data);
    if (result.success) {
      reset(formDefaults());
      onClose();
      return;
    }
    mapServerErrors(result);
  }

  const otherLocale = locale.startsWith("en") ? "hi" : "en";
  const visibleCategories = categories.filter(
    (category, index) =>
      categoriesExpanded || index < 9 || category.key === selectedCategoryKey,
  );
  const dateLabel = formatExpenseDate(expenseDate, locale);
  const todayLabel = expenseDate === localToday();
  const SummaryIcon = selectedCategory
    ? (expenseCategoryIcons[selectedCategory.icon] ?? RupeeIcon)
    : null;
  const summaryIconColor =
    selectedCategory && /^#[\da-f]{6}$/i.test(selectedCategory.color)
      ? selectedCategory.color
      : undefined;
  return (
    <TimelineDialogShell
      title={t("title")}
      subtitle={activity.title ?? undefined}
      icon={
        <IconTile
          icon={activity.category?.icon}
          tone={activity.category?.tone}
          className="size-9 rounded-lg"
          iconClassName="size-4.5"
        />
      }
      busy={submitting}
      onClose={onClose}
      footer={
        <button
          type="submit"
          form="timeline-expense-form"
          disabled={formDisabled}
          className={`${cropPrimary} w-full`}
          aria-busy={submitting}
        >
          {submitting ? (
            <span
              role="status"
              aria-label={t("saving")}
              className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white"
            />
          ) : (
            <CheckLineIcon aria-hidden="true" className="size-4" />
          )}
          {submitting
            ? t("saving")
            : t("saveExpense", { amount: formattedAmount })}
        </button>
      }
    >
      <form
        id="timeline-expense-form"
        noValidate
        className="space-y-5"
        onSubmit={handleSubmit(submit, (invalid) => {
          if (invalid.expense_date) setDateExpanded(true);
          if (invalid.notes) setNotesExpanded(true);
        })}
      >
        {errors.root?.message && (
          <CropNotice error>{errors.root.message}</CropNotice>
        )}

        <fieldset>
          <legend className="text-base font-bold text-gray-950 dark:text-white">
            {t("categoryQuestion")}
            <span aria-hidden className="text-error-600 ms-1">
              *
            </span>
          </legend>
          <p className="text-theme-sm mt-1 text-gray-500 dark:text-gray-400">
            {t("categoryInstruction")}
          </p>
          {categoriesLoading ? (
            <>
              <p
                role="status"
                className="mt-3 flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400"
              >
                <span
                  aria-hidden="true"
                  className="border-success-200 border-t-success-700 dark:border-success-800 dark:border-t-success-300 size-4 shrink-0 animate-spin rounded-full border-2"
                />
                {t("categoriesLoading")}
              </p>
              <div aria-hidden="true" className="mt-3 grid grid-cols-3 gap-2">
                {Array.from({ length: 9 }, (_, index) => (
                  <div
                    key={index}
                    className="flex min-h-28 animate-pulse flex-col items-center justify-center gap-2 rounded-xl border-2 border-gray-200 bg-white p-2 dark:border-gray-700 dark:bg-gray-900"
                  >
                    <span className="size-8 rounded-full bg-gray-200 dark:bg-gray-700" />
                    <span className="h-3 w-20 max-w-full rounded bg-gray-200 dark:bg-gray-700" />
                    <span className="h-2.5 w-14 rounded bg-gray-200 dark:bg-gray-700" />
                  </div>
                ))}
              </div>
              <div
                aria-hidden="true"
                className="mt-3 h-10 w-full animate-pulse rounded-lg border border-gray-200 bg-gray-100 dark:border-gray-700 dark:bg-gray-800"
              />
            </>
          ) : categoriesError ? (
            <div className="mt-3 space-y-2">
              <CropNotice error>{categoriesError}</CropNotice>
              <button
                type="button"
                className={cropButton}
                onClick={() => {
                  setCategoriesLoading(true);
                  setCategoriesError("");
                  setCategoryLoadAttempt((attempt) => attempt + 1);
                }}
              >
                {t("retryCategories")}
              </button>
            </div>
          ) : categories.length === 0 ? (
            <CropNotice error>{t("noCategories")}</CropNotice>
          ) : (
            <Controller
              name="expense_category"
              control={control}
              rules={{
                validate: (value) =>
                  categories.some((category) => category.key === value) ||
                  t("categoryRequired"),
              }}
              render={({ field }) => (
                <div
                  role="radiogroup"
                  aria-label={t("categoryQuestion")}
                  aria-describedby={
                    errors.expense_category
                      ? "expense-category-error"
                      : undefined
                  }
                  className="mt-3 grid grid-cols-3 gap-2"
                >
                  {visibleCategories.map((category) => {
                    const selected = field.value === category.key;
                    const CategoryIcon =
                      expenseCategoryIcons[category.icon] ?? RupeeIcon;
                    const categoryColor = /^#[\da-f]{6}$/i.test(category.color)
                      ? category.color
                      : undefined;
                    const secondaryLabel = category.translations?.[otherLocale];
                    return (
                      <button
                        key={category.key}
                        type="button"
                        role="radio"
                        aria-checked={selected}
                        disabled={formDisabled}
                        onClick={() => field.onChange(category.key)}
                        className={`focus-visible:outline-success-600 relative flex min-h-28 flex-col items-center justify-center gap-2 rounded-xl border-2 p-2 text-center transition focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-60 ${
                          selected
                            ? "border-success-600 bg-success-50 dark:border-success-500 dark:bg-success-950"
                            : "hover:border-success-300 dark:hover:border-success-700 border-gray-200 bg-white dark:border-gray-700 dark:bg-gray-900"
                        }`}
                      >
                        <CategoryIcon
                          aria-hidden="true"
                          className="size-8"
                          style={
                            categoryColor ? { color: categoryColor } : undefined
                          }
                        />
                        <span className="text-sm leading-snug font-semibold text-gray-900 dark:text-white">
                          {category.label}
                        </span>
                        {secondaryLabel &&
                          secondaryLabel !== category.label && (
                            <span className="text-theme-xs leading-snug text-gray-500 dark:text-gray-400">
                              {secondaryLabel}
                            </span>
                          )}
                        {selected && (
                          <CheckCircleIcon
                            aria-hidden="true"
                            className="text-success-700 dark:text-success-300 absolute end-1.5 top-1.5 size-5"
                          />
                        )}
                      </button>
                    );
                  })}
                </div>
              )}
            />
          )}
          {errors.expense_category?.message && (
            <p
              id="expense-category-error"
              role="alert"
              className="text-error-600 dark:text-error-400 mt-1 text-sm"
            >
              {errors.expense_category.message}
            </p>
          )}
          {categories.length > 9 && !categoriesLoading && !categoriesError && (
            <button
              type="button"
              disabled={formDisabled}
              aria-expanded={categoriesExpanded}
              onClick={() => setCategoriesExpanded((expanded) => !expanded)}
              className={`${cropButton} mt-3 w-full`}
            >
              {t(categoriesExpanded ? "showFewerCategories" : "moreCategories")}
              <ChevronDownIcon
                aria-hidden="true"
                className={`size-4 transition-transform ${categoriesExpanded ? "rotate-180" : ""}`}
              />
            </button>
          )}
        </fieldset>

        <section>
          <h3 className="text-base font-bold text-gray-950 dark:text-white">
            {t("amountQuestion")}
            <span aria-hidden className="text-error-600 ms-1">
              *
            </span>
          </h3>
          <CropField
            id="expense-amount"
            label={t("amount")}
            required
            error={errors.amount?.message}
          >
            <div className="relative">
              <span
                aria-hidden="true"
                className="absolute start-4 top-1/2 -translate-y-1/2 text-xl font-bold text-gray-500 dark:text-gray-400"
              >
                ₹
              </span>
              <input
                id="expense-amount"
                type="text"
                inputMode="decimal"
                placeholder="0.00"
                disabled={formDisabled}
                aria-invalid={Boolean(errors.amount)}
                aria-describedby={
                  errors.amount ? "expense-amount-error" : undefined
                }
                {...register("amount", {
                  validate: (value) => {
                    const trimmed = value.trim();
                    if (!trimmed) return t("amountRequired");
                    if (!/^\d+(?:\.\d{1,2})?$/.test(trimmed))
                      return t("amountInvalid");
                    const numericAmount = Number(trimmed);
                    if (!Number.isFinite(numericAmount))
                      return t("amountInvalid");
                    if (numericAmount <= 0) return t("amountPositive");
                    if (numericAmount > 9999999999.99)
                      return t("amountMaximum");
                    return true;
                  },
                })}
                className={`${cropControl} !h-16 !ps-10 text-2xl font-bold`}
              />
            </div>
          </CropField>
          <div className="mt-2 grid grid-cols-4 gap-2">
            {[100, 500, 1000, 2000].map((quickAmount) => (
              <button
                key={quickAmount}
                type="button"
                aria-pressed={Number(amount) === quickAmount}
                disabled={formDisabled}
                onClick={() =>
                  setValue("amount", String(quickAmount), {
                    shouldValidate: true,
                    shouldDirty: true,
                    shouldTouch: true,
                  })
                }
                className={`${cropButton} min-h-11 px-2 ${
                  Number(amount) === quickAmount
                    ? "bg-success-50 dark:bg-success-950"
                    : ""
                }`}
              >
                ₹{quickAmount.toLocaleString("en-IN")}
              </button>
            ))}
          </div>
        </section>

        <section className="rounded-xl border border-gray-200 p-3 dark:border-gray-700">
          <button
            type="button"
            disabled={formDisabled}
            aria-expanded={dateExpanded}
            aria-controls="expense-date-details"
            onClick={() => {
              const nextExpanded = !dateExpanded;
              setDateExpanded(nextExpanded);
              if (nextExpanded) setNotesExpanded(true);
            }}
            className="focus-visible:outline-success-600 flex min-h-11 w-full items-center gap-3 text-start focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50"
          >
            <CalenderIcon
              aria-hidden="true"
              className="text-success-700 dark:text-success-300 size-5 shrink-0"
            />
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-semibold text-gray-900 dark:text-white">
                {t("date")}
              </span>
              <span className="text-theme-sm block text-gray-600 dark:text-gray-300">
                {todayLabel ? `${t("today")} · ` : ""}
                {dateLabel}
              </span>
            </span>
            <span className="text-success-700 dark:text-success-300 text-sm font-semibold">
              {t(dateExpanded ? "hideDate" : "changeDate")}
            </span>
            <ChevronDownIcon
              aria-hidden="true"
              className={`size-4 shrink-0 transition-transform ${dateExpanded ? "rotate-180" : ""}`}
            />
          </button>
          {dateExpanded && (
            <div id="expense-date-details" className="mt-3 max-w-64">
              <CropField
                id="expense-date"
                label={t("date")}
                required
                error={errors.expense_date?.message}
              >
                <CropDateInput
                  id="expense-date"
                  disabled={formDisabled}
                  aria-invalid={Boolean(errors.expense_date)}
                  aria-describedby={
                    errors.expense_date ? "expense-date-error" : undefined
                  }
                  {...register("expense_date", {
                    required: t("dateRequired"),
                  })}
                />
              </CropField>
            </div>
          )}
        </section>

        <section>
          <button
            type="button"
            disabled={formDisabled}
            aria-expanded={notesExpanded}
            aria-controls="expense-notes-details"
            onClick={() => setNotesExpanded((expanded) => !expanded)}
            className="focus-visible:outline-success-600 flex min-h-11 w-full items-center gap-3 rounded-xl border border-gray-200 px-3 text-start focus-visible:outline-2 focus-visible:outline-offset-2 disabled:cursor-not-allowed disabled:opacity-50 dark:border-gray-700"
          >
            <span className="flex-1 text-sm font-semibold text-gray-900 dark:text-white">
              {t("additionalDetails")}
            </span>
            <span className="text-theme-xs rounded-full bg-gray-100 px-2 py-1 text-gray-600 dark:bg-gray-800 dark:text-gray-300">
              {t("optional")}
            </span>
            <ChevronDownIcon
              aria-hidden="true"
              className={`size-4 transition-transform ${notesExpanded ? "rotate-180" : ""}`}
            />
          </button>
          {notesExpanded && (
            <div id="expense-notes-details" className="mt-3">
              <CropField
                id="expense-notes"
                label={t("notes")}
                error={errors.notes?.message}
              >
                <textarea
                  id="expense-notes"
                  rows={3}
                  maxLength={NOTES_MAX_LENGTH}
                  placeholder={t("notesPlaceholder")}
                  disabled={formDisabled}
                  aria-invalid={Boolean(errors.notes)}
                  aria-describedby={`expense-notes-count${errors.notes ? " expense-notes-error" : ""}`}
                  {...register("notes", {
                    maxLength: {
                      value: NOTES_MAX_LENGTH,
                      message: t("notesMaximum", {
                        max: NOTES_MAX_LENGTH,
                      }),
                    },
                  })}
                  className={`${cropControl} !h-auto min-h-24 resize-y py-2.5`}
                />
                <p
                  id="expense-notes-count"
                  className="text-theme-xs mt-1 text-end text-gray-500 dark:text-gray-400"
                >
                  {t("notesCount", {
                    count: notes.length,
                    max: NOTES_MAX_LENGTH,
                  })}
                </p>
              </CropField>
            </div>
          )}
        </section>

        <ControllerAttachments
          id="expense-attachments"
          control={control}
          clearErrors={clearErrors}
          name="attachments"
          maxFiles={MAX_ATTACHMENTS}
          photoAccept={PHOTO_ACCEPT}
          fileAccept={FILE_ACCEPT}
          disabled={formDisabled}
          labels={{
            title: t("attachmentsTitle"),
            optional: t("optional"),
            help: t("attachmentsHelp"),
            guidance: t("attachmentGuidance", {
              max: MAX_ATTACHMENTS,
              size: 5,
            }),
            takePhoto: t("takePhoto"),
            chooseFile: t("chooseFile"),
            count: (count, max) => t("attachmentCount", { count, max }),
            limit: (max) => t("attachmentLimit", { max }),
            remove: (name) => t("removeAttachment", { name }),
            fileSize: (size) => t("attachmentFileSize", { size }),
          }}
          validateFile={(file) => {
            const extension = file.name.split(".").pop()?.toLowerCase() ?? "";
            if (attachmentMimes[extension] !== file.type)
              return t("attachmentType");
            if (file.size > MAX_ATTACHMENT_SIZE)
              return t("attachmentSize", { max: 5 });
            return true;
          }}
        />

        <section className="border-success-200 bg-success-50 dark:border-success-800 dark:bg-success-950 flex items-center gap-3 rounded-xl border p-3">
          {SummaryIcon && (
            <SummaryIcon
              aria-hidden="true"
              className="size-6 shrink-0"
              style={summaryIconColor ? { color: summaryIconColor } : undefined}
            />
          )}
          <span className="min-w-0 flex-1">
            <span className="block text-sm text-gray-600 dark:text-gray-300">
              {t("totalExpense")}
            </span>
            {selectedCategory && (
              <span className="text-theme-xs block text-gray-500 dark:text-gray-400">
                {selectedCategory.label}
              </span>
            )}
          </span>
          <strong className="text-success-800 dark:text-success-200 text-lg font-bold">
            {formattedAmount}
          </strong>
        </section>
      </form>
    </TimelineDialogShell>
  );
}
