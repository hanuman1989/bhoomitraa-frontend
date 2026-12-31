"use client";

import { useUserAuth } from "@/hooks/useUserAuth";
import LocationCompletionDialog from "./LocationCompletionDialog";

export default function LocationCompletionGate() {
  const { user } = useUserAuth();
  const profile = user?.farmer_profile;
  const hasRequiredLocation = Boolean(
    profile?.state_id &&
      profile.district_id &&
      profile.village?.trim(),
  );

  if (!user || hasRequiredLocation) return null;

  return <LocationCompletionDialog user={user} />;
}
