import type { ExpressionToken } from "@/types/admin/soilProblemRule";

/** The rule as chips: options, AND (brand), OR (blue-light) and brackets. */
export default function SoilProblemRuleExpression({
  tokens,
}: {
  tokens: ExpressionToken[];
}) {
  return (
    <p className="flex max-w-md flex-wrap items-center gap-1.5">
      {tokens.map((token, index) =>
        token.type === "operator" ? (
          <span
            key={index}
            className={`text-theme-xs font-bold ${token.value === "AND" ? "text-brand-600 dark:text-brand-400" : "text-blue-light-600 dark:text-blue-light-400"}`}
          >
            {token.value}
          </span>
        ) : token.type === "bracket" ? (
          <span key={index} className="text-base text-gray-400">
            {token.value}
          </span>
        ) : (
          <span
            key={index}
            lang="en"
            className="rounded-md border border-gray-200 bg-gray-50 px-2 py-0.5 text-xs text-gray-800 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-200"
          >
            {token.label}
          </span>
        ),
      )}
    </p>
  );
}
