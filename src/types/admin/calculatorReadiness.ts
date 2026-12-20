/**
 * Seed Calculator readiness as the backend returns it on seeds and field layouts.
 * `calculator_issues` may hold warnings even when `calculator_ready` is true.
 */
export interface CalculatorReadiness {
  calculator_ready: boolean;
  calculator_issues: string[];
  calculator_issue_labels: Record<string, string>;
}
