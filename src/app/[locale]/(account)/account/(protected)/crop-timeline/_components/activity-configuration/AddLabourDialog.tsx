"use client";
import { useEffect, useRef, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { useLocale, useTranslations } from "next-intl";
import {
  getActivityLabours,
  getLabourContacts,
} from "@/actions/account/farm-crop-timeline";
import AccountInput from "@/components/common/AccountInput";
import {
  CalenderIcon,
  CheckCircleIcon,
  CheckLineIcon,
  ChevronDownIcon,
  GroupIcon,
  PhoneIcon,
  SearchIcon,
  UserIcon,
  UserPlusIcon,
  UserRoundCheckIcon,
} from "@/icons";
import type { ActionResult, PaginationMeta } from "@/types/api";
import type { TimelineActivity } from "@/types/account/cropTimeline";
import type {
  FarmCropLabour,
  FarmCropLabourInput,
  LabourContact,
} from "@/types/account/farmCropLabour";
import CropDateInput from "../../../crops/_components/CropDateInput";
import {
  CropField,
  CropNotice,
  cropButton,
  cropControl,
  cropPrimary,
  formatCropDate,
} from "../../../crops/_components/CropUi";
import TimelineDialogShell from "../TimelineDialogShell";
import { formatCurrency, localToday } from "./AddExpenseDialog";

const NOTES_MAX_LENGTH = 1000;
type ContactMode = "existing" | "new" | "none";
type AddLabourFormValues = {
  labour_contact_id: string;
  labour_contact: { name: string; mobile_number: string };
  amount: string;
  work_date: string;
  payment_date: string;
  farm_crop_expense_id: string;
  notes: string;
};

function formDefaults(): AddLabourFormValues {
  const today = localToday();
  return {
    labour_contact_id: "",
    labour_contact: { name: "", mobile_number: "" },
    amount: "",
    work_date: today,
    payment_date: today,
    farm_crop_expense_id: "",
    notes: "",
  };
}

export default function AddLabourDialog({
  activity,
  cycleId,
  onClose,
  onSave,
  busy = false,
}: {
  activity: TimelineActivity;
  cycleId: number;
  onClose: () => void;
  onSave: (data: FarmCropLabourInput) => Promise<ActionResult<FarmCropLabour>>;
  busy?: boolean;
}) {
  const t = useTranslations("farmerCropTimeline.labourDialog");
  const shared = useTranslations("farmerCropTimeline.expenseDialog");
  const account = useTranslations("account");
  const locale = useLocale();
  const [contactMode, setContactMode] = useState<ContactMode>("existing");
  const [contacts, setContacts] = useState<LabourContact[]>([]);
  const [contactsLoading, setContactsLoading] = useState(true);
  const [contactsError, setContactsError] = useState("");
  const [contactQuery, setContactQuery] = useState({ keyword: "", page: 1 });
  const [contactPagination, setContactPagination] =
    useState<PaginationMeta | null>(null);
  const [contactAttempt, setContactAttempt] = useState(0);
  const [linkedExpenseIds, setLinkedExpenseIds] = useState<number[]>([]);
  const [expensesLoading, setExpensesLoading] = useState(true);
  const [expensesError, setExpensesError] = useState("");
  const [expenseAttempt, setExpenseAttempt] = useState(0);
  const [linkExpense, setLinkExpense] = useState(false);
  const [workDateExpanded, setWorkDateExpanded] = useState(false);
  const [paymentDateExpanded, setPaymentDateExpanded] = useState(false);
  const [notesExpanded, setNotesExpanded] = useState(false);
  const pending = useRef(false);
  const {
    control,
    register,
    handleSubmit,
    getValues,
    setValue,
    unregister,
    setError,
    clearErrors,
    reset,
    trigger,
    formState: { errors, isSubmitting, isValid },
  } = useForm<AddLabourFormValues>({
    defaultValues: formDefaults(),
    mode: "onChange",
  });
  const [contactId, name, amount, workDate, paymentDate, expenseId, notes] =
    useWatch({
      control,
      name: [
        "labour_contact_id",
        "labour_contact.name",
        "amount",
        "work_date",
        "payment_date",
        "farm_crop_expense_id",
        "notes",
      ],
    });
  const selectedContact = contacts.find(
    (contact) => String(contact.id) === contactId,
  );
  const eligibleExpenses =
    expensesLoading || expensesError
      ? []
      : activity.expenses.filter(
          (expense) =>
            expense.farm_crop_cycle_id === cycleId &&
            expense.activity_id === activity.id &&
            expense.expense_category === "labour" &&
            !linkedExpenseIds.includes(expense.id),
        );
  const selectedExpense = linkExpense
    ? eligibleExpenses.find((expense) => String(expense.id) === expenseId)
    : undefined;
  const effectiveAmount = linkExpense
    ? (selectedExpense?.amount ?? "")
    : (amount ?? "");
  const effectivePaymentDate = linkExpense
    ? (selectedExpense?.expense_date ?? "")
    : (paymentDate ?? "");
  const formattedAmount = formatCurrency(effectiveAmount, locale);
  const contactName =
    contactMode === "none"
      ? t("withoutContact")
      : contactMode === "new"
        ? name?.trim() || t("newLabour")
        : selectedContact?.name || t("selectContact");
  const submitting = isSubmitting || busy;
  const onlyRootError =
    Boolean(errors.root) &&
    Object.keys(errors).every((field) => field === "root");
  const saveDisabled =
    submitting ||
    (!isValid && !onlyRootError) ||
    (contactMode === "existing" &&
      (contactsLoading || Boolean(contactsError))) ||
    (linkExpense && (expensesLoading || !selectedExpense));

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const result = await getLabourContacts(
          contactQuery.keyword,
          contactQuery.page,
        );
        if (!active) return;
        if (result.success && result.data) {
          const response = result.data;
          setContacts((current) => {
            // Keep the selected record available for the summary across searches.
            const selected = current.find(
              (contact) =>
                String(contact.id) === getValues("labour_contact_id"),
            );
            const previous =
              contactQuery.page > 1 ? current : selected ? [selected] : [];
            return [
              ...new Map(
                [...previous, ...response.data].map((contact) => [
                  contact.id,
                  contact,
                ]),
              ).values(),
            ];
          });
          setContactPagination(response.pagination);
          if (!contactQuery.keyword && response.pagination.total === 0) {
            unregister("labour_contact_id");
            setContactMode((mode) => (mode === "existing" ? "new" : mode));
          }
        } else setContactsError(result.message || t("contactsLoadFailed"));
      } catch {
        if (active) setContactsError(t("contactsLoadFailed"));
      } finally {
        if (active) setContactsLoading(false);
      }
    }
    // Search follows the existing catalogue debounce; opening and paging load immediately.
    const timer =
      contactQuery.keyword && contactQuery.page === 1
        ? setTimeout(() => void load(), 250)
        : undefined;
    if (timer === undefined) void load();
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [contactQuery, contactAttempt, getValues, unregister, t]);

  useEffect(() => {
    let active = true;
    async function load() {
      try {
        const candidates = activity.expenses.some(
          (expense) =>
            expense.farm_crop_cycle_id === cycleId &&
            expense.activity_id === activity.id &&
            expense.expense_category === "labour",
        );
        const linkedIds: number[] = [];
        if (candidates) {
          let page = 1;
          let lastPage = 1;
          do {
            const result = await getActivityLabours(cycleId, activity.id, page);
            if (!active) return;
            if (!result.success || !result.data) {
              setExpensesError(result.message || t("expensesLoadFailed"));
              return;
            }
            linkedIds.push(
              ...result.data.data.map((labour) => labour.farm_crop_expense_id),
            );
            lastPage = result.data.pagination.last_page;
            page += 1;
          } while (page <= lastPage);
        }
        if (active) setLinkedExpenseIds(linkedIds);
      } catch {
        if (active) setExpensesError(t("expensesLoadFailed"));
      } finally {
        if (active) setExpensesLoading(false);
      }
    }
    void load();
    return () => {
      active = false;
    };
  }, [cycleId, activity.id, activity.expenses, expenseAttempt, t]);

  function changeContactMode(mode: ContactMode) {
    if (submitting) return;
    const nextMode =
      mode === "existing" &&
      !contactQuery.keyword &&
      contactPagination?.total === 0
        ? "new"
        : mode;
    unregister("labour_contact_id");
    unregister("labour_contact");
    clearErrors("root");
    if (nextMode === "existing") setValue("labour_contact_id", "");
    if (nextMode === "new")
      setValue("labour_contact", { name: "", mobile_number: "" });
    setContactMode(nextMode);
  }

  function changePaymentMode(link: boolean) {
    if (submitting) return;
    unregister("farm_crop_expense_id");
    unregister("amount");
    unregister("payment_date");
    clearErrors("root");
    if (link) setValue("farm_crop_expense_id", "");
    else {
      setValue("amount", "");
      setValue("payment_date", localToday());
    }
    setLinkExpense(link);
    void validateWorkDate();
  }

  async function validateWorkDate() {
    if (!(await trigger("work_date"))) setWorkDateExpanded(true);
  }

  function mapServerErrors(result: ActionResult<FarmCropLabour>) {
    const fields = [
      "labour_contact_id",
      "labour_contact.name",
      "labour_contact.mobile_number",
      "amount",
      "work_date",
      "payment_date",
      "farm_crop_expense_id",
      "notes",
    ] as const;
    let mapped = false;
    for (const [field, messages] of Object.entries(result.errors ?? {})) {
      const target = fields.find((key) => key === field);
      const message = messages.join(" ") || result.message;
      if (target) {
        setError(target, { type: "server", message });
        if (target === "work_date") setWorkDateExpanded(true);
        if (target === "payment_date") setPaymentDateExpanded(true);
        if (target === "notes") setNotesExpanded(true);
      } else setError("root", { type: "server", message });
      mapped = true;
    }
    if (!mapped)
      setError("root", {
        type: "server",
        message: result.message || t("saveFailed"),
      });
  }

  async function submit(values: AddLabourFormValues) {
    if (
      pending.current ||
      busy ||
      (contactMode === "existing" && (contactsLoading || contactsError)) ||
      (linkExpense && !selectedExpense)
    )
      return;
    pending.current = true;
    clearErrors("root");
    const contact =
      contactMode === "existing"
        ? { labour_contact_id: Number(values.labour_contact_id) }
        : contactMode === "new"
          ? {
              labour_contact: {
                name: values.labour_contact.name,
                mobile_number: values.labour_contact.mobile_number || null,
              },
            }
          : {};
    const payment = linkExpense
      ? { farm_crop_expense_id: Number(values.farm_crop_expense_id) }
      : { amount: values.amount.trim(), payment_date: values.payment_date };
    try {
      const result = await onSave({
        work_date: values.work_date,
        notes: values.notes || null,
        ...contact,
        ...payment,
      });
      if (result.success) {
        reset(formDefaults());
        onClose();
      } else mapServerErrors(result);
    } finally {
      pending.current = false;
    }
  }

  return (
    <TimelineDialogShell
      title={t("title")}
      subtitle={activity.title ?? undefined}
      icon={
        <span className="bg-success-50 text-success-700 dark:bg-success-950 dark:text-success-300 flex size-9 items-center justify-center rounded-lg">
          <GroupIcon aria-hidden="true" className="size-5" />
        </span>
      }
      busy={submitting}
      onClose={onClose}
      footer={
        <button
          type="submit"
          form="timeline-labour-form"
          disabled={saveDisabled}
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
            : t("saveLabour", { amount: formattedAmount })}
        </button>
      }
    >
      <form
        id="timeline-labour-form"
        noValidate
        className="space-y-5"
        onSubmit={(event) => {
          void handleSubmit(submit, (invalid) => {
            if (invalid.work_date) setWorkDateExpanded(true);
            if (invalid.payment_date) setPaymentDateExpanded(true);
            if (invalid.notes) setNotesExpanded(true);
          })(event);
        }}
      >
        {errors.root?.message && (
          <CropNotice error>{errors.root.message}</CropNotice>
        )}
        <fieldset>
          <legend className="text-base font-bold text-gray-950 dark:text-white">
            {t("contactQuestion")}
          </legend>
          <p className="text-theme-sm mt-1 text-gray-500 dark:text-gray-400">
            {t("contactInstruction")}
          </p>
          <div className="mt-3 grid grid-cols-2 gap-2">
            <label className="relative cursor-pointer">
              <input
                type="radio"
                name="labour-contact-mode"
                value="existing"
                checked={contactMode === "existing"}
                disabled={submitting}
                onChange={() => changeContactMode("existing")}
                className="peer sr-only"
              />
              <span className="peer-checked:border-success-600 peer-checked:bg-success-50 peer-checked:text-success-700 peer-focus-visible:outline-success-600 dark:peer-checked:border-success-500 dark:peer-checked:bg-success-950 dark:peer-checked:text-success-300 flex min-h-24 flex-col items-center justify-center gap-2 rounded-xl border-2 border-gray-200 p-3 text-sm font-semibold text-gray-600 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-disabled:opacity-50 dark:border-gray-700 dark:text-gray-300">
                <UserRoundCheckIcon aria-hidden="true" className="size-7" />
                {t("existingLabour")}
                {contactMode === "existing" && (
                  <CheckCircleIcon
                    aria-hidden="true"
                    className="absolute end-2 top-2 size-5"
                  />
                )}
              </span>
            </label>
            <label className="relative cursor-pointer">
              <input
                type="radio"
                name="labour-contact-mode"
                value="new"
                checked={contactMode === "new"}
                disabled={submitting}
                onChange={() => changeContactMode("new")}
                className="peer sr-only"
              />
              <span className="peer-checked:border-success-600 peer-checked:bg-success-50 peer-checked:text-success-700 peer-focus-visible:outline-success-600 dark:peer-checked:border-success-500 dark:peer-checked:bg-success-950 dark:peer-checked:text-success-300 flex min-h-24 flex-col items-center justify-center gap-2 rounded-xl border-2 border-gray-200 p-3 text-sm font-semibold text-gray-600 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-disabled:opacity-50 dark:border-gray-700 dark:text-gray-300">
                <UserPlusIcon aria-hidden="true" className="size-7" />
                {t("newLabour")}
                {contactMode === "new" && (
                  <CheckCircleIcon
                    aria-hidden="true"
                    className="absolute end-2 top-2 size-5"
                  />
                )}
              </span>
            </label>
          </div>
          <label className="mt-3 flex min-h-9 cursor-pointer items-center gap-2 text-sm text-gray-700 dark:text-gray-300">
            <input
              type="checkbox"
              checked={contactMode === "none"}
              disabled={submitting}
              onChange={(event) =>
                changeContactMode(event.target.checked ? "none" : "existing")
              }
              className="accent-success-700 size-4 rounded"
            />
            {t("continueWithoutContact")}
          </label>

          {contactMode === "existing" && (
            <div className="mt-3 space-y-2">
              <div className="relative">
                <SearchIcon
                  aria-hidden="true"
                  className="absolute start-3 top-3 size-4 text-gray-500"
                />
                <input
                  type="search"
                  aria-label={t("searchContacts")}
                  placeholder={t("searchContacts")}
                  maxLength={150}
                  value={contactQuery.keyword}
                  disabled={submitting}
                  onChange={(event) => {
                    setContactsLoading(true);
                    setContactsError("");
                    setContactQuery({ keyword: event.target.value, page: 1 });
                  }}
                  className={`${cropControl} ps-9`}
                />
              </div>
              {contactsLoading ? (
                <>
                  <p
                    role="status"
                    className="flex items-center gap-2 text-sm text-gray-500 dark:text-gray-400"
                  >
                    <span
                      aria-hidden="true"
                      className="border-success-200 border-t-success-700 size-4 animate-spin rounded-full border-2"
                    />
                    {t("contactsLoading")}
                  </p>
                  <div aria-hidden="true" className="space-y-2">
                    {Array.from({ length: 3 }, (_, index) => (
                      <div
                        key={index}
                        className="flex animate-pulse items-center gap-3 rounded-lg border border-gray-200 p-2 dark:border-gray-700"
                      >
                        <span className="size-9 shrink-0 rounded-full bg-gray-200 dark:bg-gray-700" />
                        <span className="space-y-2">
                          <span className="block h-3 w-28 rounded bg-gray-200 dark:bg-gray-700" />
                          <span className="block h-2.5 w-20 rounded bg-gray-200 dark:bg-gray-700" />
                        </span>
                      </div>
                    ))}
                  </div>
                </>
              ) : contactsError ? (
                <div className="space-y-2">
                  <CropNotice error>{contactsError}</CropNotice>
                  <button
                    type="button"
                    disabled={submitting}
                    className={cropButton}
                    onClick={() => {
                      setContactsLoading(true);
                      setContactsError("");
                      setContactAttempt((attempt) => attempt + 1);
                    }}
                  >
                    {shared("retryCategories")}
                  </button>
                </div>
              ) : (
                <>
                  <Controller
                    name="labour_contact_id"
                    control={control}
                    rules={{
                      validate: (value) =>
                        contacts.some(
                          (contact) => String(contact.id) === value,
                        ) || t("contactRequired"),
                    }}
                    render={({ field }) => (
                      <fieldset
                        aria-describedby={
                          errors.labour_contact_id
                            ? "labour-contact-error"
                            : undefined
                        }
                        className="custom-scrollbar max-h-52 space-y-1 overflow-y-auto"
                      >
                        <legend className="sr-only">
                          {t("selectContact")}
                        </legend>
                        {contacts.map((contact) => (
                          <label
                            key={contact.id}
                            className={`focus-within:outline-success-600 flex cursor-pointer items-center gap-3 rounded-lg border p-2 focus-within:outline-2 focus-within:-outline-offset-2 ${String(contact.id) === field.value ? "border-success-600 bg-success-50 dark:border-success-500 dark:bg-success-950" : "border-gray-200 dark:border-gray-700"}`}
                          >
                            <span className="bg-success-100 text-success-700 dark:bg-success-900 dark:text-success-300 flex size-9 shrink-0 items-center justify-center rounded-full">
                              <UserIcon aria-hidden="true" className="size-5" />
                            </span>
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-sm font-semibold">
                                {contact.name}
                              </span>
                              {contact.mobile_number && (
                                <span className="text-theme-xs block text-gray-500 dark:text-gray-400">
                                  {contact.mobile_number}
                                </span>
                              )}
                            </span>
                            <input
                              type="radio"
                              name={field.name}
                              ref={field.ref}
                              value={contact.id}
                              checked={String(contact.id) === field.value}
                              onChange={() =>
                                field.onChange(String(contact.id))
                              }
                              onBlur={field.onBlur}
                              disabled={submitting}
                              className="accent-success-700 size-4 shrink-0"
                            />
                          </label>
                        ))}
                      </fieldset>
                    )}
                  />
                  {contactPagination?.total === 0 && (
                    <div className="space-y-2">
                      <p className="text-sm text-gray-500 dark:text-gray-400">
                        {t("noContacts")}
                      </p>
                      <button
                        type="button"
                        className={cropButton}
                        disabled={submitting}
                        onClick={() => changeContactMode("new")}
                      >
                        {t("addNewContact")}
                      </button>
                    </div>
                  )}
                  {contactPagination &&
                    contactPagination.current_page <
                      contactPagination.last_page && (
                      <button
                        type="button"
                        disabled={submitting}
                        className={`${cropButton} w-full`}
                        onClick={() => {
                          setContactsLoading(true);
                          setContactsError("");
                          setContactQuery((query) => ({
                            ...query,
                            page: query.page + 1,
                          }));
                        }}
                      >
                        {t("loadMore")}
                      </button>
                    )}
                </>
              )}
              {errors.labour_contact_id?.message && (
                <p
                  id="labour-contact-error"
                  role="alert"
                  className="text-error-600 dark:text-error-400 text-sm"
                >
                  {errors.labour_contact_id.message}
                </p>
              )}
            </div>
          )}

          {contactMode === "new" && (
            <section className="mt-3 space-y-3 rounded-xl border border-gray-200 p-3 dark:border-gray-700">
              <h3 className="text-sm font-bold">{t("contactDetails")}</h3>
              <AccountInput
                id="labour-name"
                label={t("name")}
                placeholder={t("namePlaceholder")}
                icon={UserIcon}
                required
                disabled={submitting}
                maxLength={150}
                autoComplete="name"
                {...register("labour_contact.name", {
                  validate: (value) =>
                    Boolean(value.trim()) || t("nameRequired"),
                  maxLength: { value: 150, message: t("nameMaximum") },
                })}
                error={errors.labour_contact?.name?.message}
              />
              <AccountInput
                id="labour-mobile"
                label={account("fields.mobile")}
                help={shared("optional")}
                placeholder={account("fields.mobilePlaceholder")}
                icon={PhoneIcon}
                type="tel"
                inputMode="tel"
                autoComplete="tel-national"
                maxLength={10}
                disabled={submitting}
                {...register("labour_contact.mobile_number", {
                  validate: (value) =>
                    !value ||
                    /^[6-9][0-9]{9}$/.test(value) ||
                    account("validation.mobile"),
                })}
                error={errors.labour_contact?.mobile_number?.message}
              />
              <p className="text-theme-xs text-gray-500 dark:text-gray-400">
                {t("contactSavedHelp")}
              </p>
            </section>
          )}
        </fieldset>

        <section>
          <h3 className="text-base font-bold text-gray-950 dark:text-white">
            {t("amountQuestion")}
          </h3>
          <p className="text-theme-sm mt-1 mb-3 text-gray-500 dark:text-gray-400">
            {t("amountInstruction")}
          </p>
          {!linkExpense && (
            <>
              <CropField
                id="labour-amount"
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
                    id="labour-amount"
                    type="text"
                    inputMode="decimal"
                    placeholder="0.00"
                    disabled={submitting}
                    aria-invalid={Boolean(errors.amount)}
                    aria-describedby={
                      errors.amount ? "labour-amount-error" : undefined
                    }
                    {...register("amount", {
                      validate: (value) => {
                        const trimmed = value.trim();
                        if (!trimmed) return shared("amountRequired");
                        if (
                          !/^\d+(?:\.\d{1,2})?$/.test(trimmed) ||
                          !Number.isFinite(Number(trimmed))
                        )
                          return shared("amountInvalid");
                        if (Number(trimmed) <= 0)
                          return shared("amountPositive");
                        return (
                          Number(trimmed) <= 9999999999.99 ||
                          shared("amountMaximum")
                        );
                      },
                    })}
                    className={`${cropControl} !h-16 !ps-10 text-2xl font-bold`}
                  />
                </div>
              </CropField>
              <div className="mt-2 grid grid-cols-4 gap-2">
                {[500, 1000, 2000, 5000].map((quickAmount) => (
                  <button
                    key={quickAmount}
                    type="button"
                    aria-pressed={Number(amount) === quickAmount}
                    disabled={submitting}
                    onClick={() =>
                      setValue("amount", String(quickAmount), {
                        shouldValidate: true,
                        shouldDirty: true,
                        shouldTouch: true,
                      })
                    }
                    className={`${cropButton} min-h-11 px-2 ${Number(amount) === quickAmount ? "bg-success-50 dark:bg-success-950" : ""}`}
                  >
                    ₹{quickAmount.toLocaleString("en-IN")}
                  </button>
                ))}
              </div>
            </>
          )}
          {expensesLoading ? (
            <p
              role="status"
              className="text-theme-xs mt-3 text-gray-500 dark:text-gray-400"
            >
              {t("expensesLoading")}
            </p>
          ) : expensesError ? (
            <div className="mt-3 space-y-2">
              <CropNotice error>{expensesError}</CropNotice>
              <button
                type="button"
                disabled={submitting}
                className={cropButton}
                onClick={() => {
                  setExpensesLoading(true);
                  setExpensesError("");
                  setExpenseAttempt((attempt) => attempt + 1);
                }}
              >
                {shared("retryCategories")}
              </button>
            </div>
          ) : (
            eligibleExpenses.length > 0 && (
              <label className="mt-3 flex min-h-9 cursor-pointer items-center gap-2 text-sm">
                <input
                  type="checkbox"
                  checked={linkExpense}
                  disabled={submitting}
                  onChange={(event) => changePaymentMode(event.target.checked)}
                  className="accent-success-700 size-4 shrink-0 rounded"
                />
                {t("linkExpense")}
              </label>
            )
          )}
          {linkExpense && (
            <div className="mt-2 space-y-2">
              <Controller
                name="farm_crop_expense_id"
                control={control}
                rules={{
                  validate: (value) => {
                    const expense = eligibleExpenses.find(
                      (item) => String(item.id) === value,
                    );
                    if (!expense) return t("expenseRequired");
                    return (
                      expense.expense_date <= localToday() || t("futureDate")
                    );
                  },
                }}
                render={({ field }) => (
                  <fieldset
                    className="custom-scrollbar max-h-44 space-y-2 overflow-y-auto"
                    aria-describedby={
                      errors.farm_crop_expense_id
                        ? "labour-expense-error"
                        : undefined
                    }
                  >
                    <legend className="sr-only">{t("selectExpense")}</legend>
                    {eligibleExpenses.map((expense) => (
                      <label
                        key={expense.id}
                        className={`flex cursor-pointer items-center gap-3 rounded-lg border p-3 ${field.value === String(expense.id) ? "border-success-600 bg-success-50 dark:bg-success-950" : "border-gray-200 dark:border-gray-700"}`}
                      >
                        <input
                          type="radio"
                          name={field.name}
                          ref={field.ref}
                          value={expense.id}
                          checked={field.value === String(expense.id)}
                          disabled={submitting}
                          onBlur={field.onBlur}
                          onChange={() => {
                            field.onChange(String(expense.id));
                            void validateWorkDate();
                          }}
                          className="accent-success-700 size-4 shrink-0"
                        />
                        <strong className="flex-1 text-sm">
                          {formatCurrency(expense.amount, locale)}
                        </strong>
                        <span className="text-sm text-gray-600 dark:text-gray-300">
                          {formatCropDate(expense.expense_date, locale)}
                        </span>
                      </label>
                    ))}
                  </fieldset>
                )}
              />
              {errors.farm_crop_expense_id?.message && (
                <p
                  id="labour-expense-error"
                  role="alert"
                  className="text-error-600 dark:text-error-400 text-sm"
                >
                  {errors.farm_crop_expense_id.message}
                </p>
              )}
              <p className="text-theme-xs text-gray-500 dark:text-gray-400">
                {t("linkedExpenseHelp")}
              </p>
            </div>
          )}
        </section>

        <section className="divide-y divide-gray-200 rounded-xl border border-gray-200 px-3 dark:divide-gray-700 dark:border-gray-700">
          <div className="py-2">
            <button
              type="button"
              disabled={submitting}
              aria-expanded={workDateExpanded}
              aria-controls="labour-work-date-details"
              onClick={() => setWorkDateExpanded((expanded) => !expanded)}
              className="focus-visible:outline-success-600 flex min-h-11 w-full items-center gap-3 text-start focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50"
            >
              <CalenderIcon
                aria-hidden="true"
                className="text-success-700 dark:text-success-300 size-5 shrink-0"
              />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">
                  {t("workDate")}
                </span>
                <span className="text-theme-sm block text-gray-600 dark:text-gray-300">
                  {workDate === localToday() ? `${shared("today")} · ` : ""}
                  {formatCropDate(workDate ?? "", locale)}
                </span>
              </span>
              <span className="text-success-700 dark:text-success-300 text-sm font-semibold">
                {shared(workDateExpanded ? "hideDate" : "changeDate")}
              </span>
            </button>
            <div
              id="labour-work-date-details"
              hidden={!workDateExpanded}
              className="mt-3 max-w-64"
            >
              <CropField
                id="labour-work-date"
                label={t("workDate")}
                required
                error={errors.work_date?.message}
              >
                <CropDateInput
                  id="labour-work-date"
                  max={
                    effectivePaymentDate && effectivePaymentDate < localToday()
                      ? effectivePaymentDate
                      : localToday()
                  }
                  disabled={submitting}
                  aria-invalid={Boolean(errors.work_date)}
                  aria-describedby={
                    errors.work_date ? "labour-work-date-error" : undefined
                  }
                  {...register("work_date", {
                    validate: (value) => {
                      if (!value) return t("workDateRequired");
                      if (value > localToday()) return t("futureDate");
                      const date = getValues("farm_crop_expense_id")
                        ? eligibleExpenses.find(
                            (expense) =>
                              String(expense.id) ===
                              getValues("farm_crop_expense_id"),
                          )?.expense_date
                        : getValues("payment_date");
                      return !date || value <= date || t("workAfterPayment");
                    },
                  })}
                />
              </CropField>
            </div>
          </div>
          <div className="py-2">
            <div className="flex min-h-11 items-center gap-3">
              <CalenderIcon
                aria-hidden="true"
                className="text-success-700 dark:text-success-300 size-5 shrink-0"
              />
              <span className="min-w-0 flex-1">
                <span className="block text-sm font-semibold">
                  {t("paymentDate")}
                </span>
                <span className="text-theme-sm block text-gray-600 dark:text-gray-300">
                  {effectivePaymentDate === localToday()
                    ? `${shared("today")} · `
                    : ""}
                  {effectivePaymentDate
                    ? formatCropDate(effectivePaymentDate, locale)
                    : t("selectExpense")}
                </span>
              </span>
              {!linkExpense && (
                <button
                  type="button"
                  disabled={submitting}
                  aria-expanded={paymentDateExpanded}
                  aria-controls="labour-payment-date-details"
                  onClick={() =>
                    setPaymentDateExpanded((expanded) => !expanded)
                  }
                  className="text-success-700 dark:text-success-300 focus-visible:outline-success-600 min-h-11 rounded-lg text-sm font-semibold focus-visible:outline-2 disabled:opacity-50"
                >
                  {shared(paymentDateExpanded ? "hideDate" : "changeDate")}
                </button>
              )}
            </div>
            {!linkExpense && (
              <div
                id="labour-payment-date-details"
                hidden={!paymentDateExpanded}
                className="mt-3 max-w-64"
              >
                <CropField
                  id="labour-payment-date"
                  label={t("paymentDate")}
                  required
                  error={errors.payment_date?.message}
                >
                  <CropDateInput
                    id="labour-payment-date"
                    max={localToday()}
                    disabled={submitting}
                    aria-invalid={Boolean(errors.payment_date)}
                    aria-describedby={
                      errors.payment_date
                        ? "labour-payment-date-error"
                        : undefined
                    }
                    {...register("payment_date", {
                      required: t("paymentDateRequired"),
                      validate: (value) =>
                        value <= localToday() || t("futureDate"),
                      onChange: () => {
                        void validateWorkDate();
                      },
                    })}
                  />
                </CropField>
              </div>
            )}
          </div>
        </section>

        <section>
          <button
            type="button"
            disabled={submitting}
            aria-expanded={notesExpanded}
            aria-controls="labour-notes-details"
            onClick={() => setNotesExpanded((expanded) => !expanded)}
            className="focus-visible:outline-success-600 flex min-h-11 w-full items-center gap-3 rounded-xl border border-gray-200 px-3 text-start focus-visible:outline-2 focus-visible:outline-offset-2 disabled:opacity-50 dark:border-gray-700"
          >
            <span className="flex-1 text-sm font-semibold">
              {shared("additionalDetails")}
            </span>
            <span className="text-theme-xs rounded-full bg-gray-100 px-2 py-1 text-gray-600 dark:bg-gray-800 dark:text-gray-300">
              {shared("optional")}
            </span>
            <ChevronDownIcon
              aria-hidden="true"
              className={`size-4 transition-transform ${notesExpanded ? "rotate-180" : ""}`}
            />
          </button>
          <div
            id="labour-notes-details"
            hidden={!notesExpanded}
            className="mt-3"
          >
            <CropField
              id="labour-notes"
              label={shared("notes")}
              error={errors.notes?.message}
            >
              <textarea
                id="labour-notes"
                rows={3}
                maxLength={NOTES_MAX_LENGTH}
                placeholder={t("notesPlaceholder")}
                disabled={submitting}
                aria-invalid={Boolean(errors.notes)}
                aria-describedby={`labour-notes-count${errors.notes ? " labour-notes-error" : ""}`}
                {...register("notes", {
                  maxLength: {
                    value: NOTES_MAX_LENGTH,
                    message: shared("notesMaximum", { max: NOTES_MAX_LENGTH }),
                  },
                })}
                className={`${cropControl} !h-auto min-h-24 resize-y py-2.5`}
              />
              <p
                id="labour-notes-count"
                className="text-theme-xs mt-1 text-end text-gray-500 dark:text-gray-400"
              >
                {shared("notesCount", {
                  count: notes?.length ?? 0,
                  max: NOTES_MAX_LENGTH,
                })}
              </p>
            </CropField>
          </div>
        </section>
        <section className="border-success-200 bg-success-50 dark:border-success-800 dark:bg-success-950 space-y-2 rounded-xl border p-3">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <p className="text-sm text-gray-600 dark:text-gray-300">
                {t("totalPaid")}
              </p>
              <strong className="text-success-800 dark:text-success-200 text-2xl font-bold">
                {formattedAmount}
              </strong>
            </div>
            <span className="text-success-800 dark:text-success-200 flex max-w-full min-w-0 items-center gap-2 text-sm font-semibold">
              <GroupIcon aria-hidden="true" className="size-5 shrink-0" />
              <span className="truncate">{contactName}</span>
            </span>
          </div>
          <p className="text-theme-xs text-gray-600 dark:text-gray-300">
            {t(linkExpense ? "linkedExpenseHelp" : "newExpenseHelp")}
          </p>
        </section>
      </form>
    </TimelineDialogShell>
  );
}
