"use client";
import type { ReactNode } from "react";
import AccountDashboardShell from "./AccountDashboardShell";
import LocationCompletionGate from "./LocationCompletionGate";
import type { FarmDataState } from "./dashboardTypes";
export default function AccountDashboardClient({
  children,
  farmState,
}: {
  children: ReactNode;
  farmState?: FarmDataState;
}) {
  return (
    <AccountDashboardShell farmState={farmState}>
      {children}
      <LocationCompletionGate />
    </AccountDashboardShell>
  );
}
