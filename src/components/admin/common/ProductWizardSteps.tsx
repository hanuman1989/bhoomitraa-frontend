"use client";

import { CheckLineIcon } from "@/icons";

export default function ProductWizardSteps<Step extends number>({
  steps,
  step,
  completedStep,
  maximumStep,
  hasRecord,
  busy,
  label,
  stepLabel,
  onSelect,
  connected = false,
}: {
  steps: readonly Step[];
  step: Step;
  completedStep: number;
  maximumStep: number;
  hasRecord: boolean;
  busy: boolean;
  label: string;
  stepLabel: (step: Step) => string;
  onSelect: (step: Step) => void;
  connected?: boolean;
}) {
  return (
    <nav
      aria-label={label}
      className="shadow-theme-xs rounded-xl border border-gray-200 bg-white p-4 dark:border-gray-800 dark:bg-gray-900"
    >
      <ol
        className={`grid grid-cols-2 gap-3 ${steps.length === 5 ? "md:grid-cols-5" : "md:grid-cols-4"} ${connected ? "md:gap-0" : ""}`}
      >
        {steps.map((number, index) => (
          <li key={number} className="relative min-w-0">
            {connected && index < steps.length - 1 && (
              <span
                aria-hidden="true"
                className={`absolute start-1/2 top-4 hidden w-full border-t md:block ${number <= completedStep ? "border-success-600" : "border-gray-300 dark:border-gray-700"}`}
              />
            )}
            <button
              type="button"
              aria-current={step === number ? "step" : undefined}
              disabled={
                busy || number > maximumStep || number === step || !hasRecord
              }
              onClick={() => onSelect(number)}
              className={`relative flex w-full items-center gap-3 px-3 text-sm disabled:cursor-default ${connected ? "flex-col text-center" : "rounded-full py-2 text-start"} ${number === step ? `${connected ? "" : "bg-brand-50 dark:bg-brand-500/15"} text-brand-700 dark:text-brand-300 font-semibold` : "text-gray-600 dark:text-gray-400"}`}
            >
              <span
                className={`flex size-8 shrink-0 items-center justify-center rounded-full ${number === step ? "bg-brand-500 text-white" : number <= completedStep ? "bg-success-600 text-white" : "border border-gray-300 bg-white dark:border-gray-700 dark:bg-gray-900"}`}
              >
                {number !== step && number <= completedStep ? (
                  <CheckLineIcon aria-hidden="true" className="size-5" />
                ) : (
                  number
                )}
              </span>
              {stepLabel(number)}
            </button>
          </li>
        ))}
      </ol>
    </nav>
  );
}
