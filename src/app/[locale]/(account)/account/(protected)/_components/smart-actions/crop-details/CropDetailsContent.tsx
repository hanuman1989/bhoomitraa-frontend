"use client";
import type { CropDetailsSmartAction } from "@/types/account/cropTimeline";
import CropDetailsSeed from "./CropDetailsSeed";
import CropDetailsHero from "./CropDetailsHero";
import CropDetailsDates from "./CropDetailsDates";
import CropDetailsProgress from "./CropDetailsProgress";
import CropDetailsFacts from "./CropDetailsFacts";
import CropDetailsVariety from "./CropDetailsVariety";

/**
 * The Crop Details smart action body, rendered from its API payload. It knows
 * nothing about the timeline, so any account page that loads the payload can
 * show it; the timeline wraps it in its smart action dialog.
 */
export default function CropDetailsContent({
  details,
}: {
  details: CropDetailsSmartAction;
}) {
  return (
    <div className="space-y-4">
      <CropDetailsHero
        crop={details.crop}
        cycle={details.cycle}
        variety={details.variety}
        season={details.season}
        farm={details.farm}
      />
      <CropDetailsSeed seed={details.seed} />
      <CropDetailsDates dates={details.dates} />
      <CropDetailsProgress
        stage={details.stage}
        phaseLabel={details.phase_label}
        progress={details.progress}
      />
      <CropDetailsFacts
        crop={details.crop}
        variety={details.variety}
        season={details.season}
        farm={details.farm}
        durationLabel={details.dates.duration_label}
      />
      <CropDetailsVariety
        variety={details.variety}
        durationLabel={details.dates.duration_label}
      />
    </div>
  );
}
