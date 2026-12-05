"use client";

import { useRef, useState } from "react";
import { useTranslations } from "next-intl";
import toast from "react-hot-toast";
import Switch from "@/components/admin/form/switch/Switch";
import { setSoilProblemRuleActive } from "@/actions/admin/soilProblemRules";
import type { SoilProblemRule } from "@/types/admin/soilProblemRule";

/** Controlled by the server value, so a refused change simply stays off. */
export default function SoilProblemRuleActiveSwitch({
  rule,
}: {
  rule: SoilProblemRule;
}) {
  const t = useTranslations("soilProblemRules.list"),
    saving = useRef(false);
  const [busy, setBusy] = useState(false);
  const allowed = rule.is_active
    ? rule.permissions.can_deactivate
    : rule.permissions.can_activate;

  async function change(active: boolean) {
    if (saving.current || !allowed) return;
    saving.current = true;
    setBusy(true);
    try {
      const result = await setSoilProblemRuleActive(rule.id, active);
      if (result.success) toast.success(result.message || t("activeSaved"));
      else toast.error(result.message || t("actionFailed"));
    } catch {
      toast.error(t("actionFailed"));
    } finally {
      saving.current = false;
      setBusy(false);
    }
  }

  return (
    <div aria-busy={busy} className="space-y-1">
      <Switch
        checked={rule.is_active}
        disabled={busy || !allowed}
        onChange={(active) => void change(active)}
        label={
          <span className="sr-only">
            {t("activeFor", {
              id: rule.id,
              name: rule.soil_problem.name ?? "",
            })}
          </span>
        }
      />
      {!rule.is_active && rule.verification_status !== "verified" && (
        <p className="max-w-32 text-xs text-gray-500 dark:text-gray-400">
          {t("verifyFirst")}
        </p>
      )}
    </div>
  );
}
