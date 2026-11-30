import type { ComponentType, SVGProps } from "react";
import type { SoilAssessmentTarget } from "@/types/account/cropTimeline";
import {
  AlertIcon,
  CheckCircleIcon,
  CircleHelpIcon,
  MapLayersIcon,
  SeedIcon,
} from "@/icons";

type Icon = ComponentType<SVGProps<SVGSVGElement>>;

/**
 * An option's picture: a photo from `public/images/soil-assessment/`, or an
 * icon on a tinted tile, or a soil colour swatch.
 */
export type SoilVisual =
  { src: string } | { icon: Icon; tone: string } | { swatch: string };

/** A photo in `public/images/soil-assessment/<folder>/`. */
const photo = (folder: string, file: string): SoilVisual => ({
  src: `/images/soil-assessment/${folder}/${file}`,
});

const tones = {
  green:
    "bg-success-50 text-success-700 dark:bg-success-950 dark:text-success-300",
  neutral: "bg-gray-50 text-gray-600 dark:bg-gray-800 dark:text-gray-300",
};

/**
 * Image key (sent by the API with each option, "<field>_<code>") → picture.
 * Keys use the stored codes, which an option keeps when only its label
 * changed: soil_texture_sandy is "Sand", crop_performance_very_good
 * "Excellent" (see the backend's config/soil_assessment.php).
 *
 * Keys not listed here get an icon (see soilVisual): every "Other" the layers
 * icon, every "Don't Know" without a photo a question mark, and anything else
 * (a new option whose photo is not added yet) the alert icon.
 */
const soilAssessmentImages: Record<string, SoilVisual> = {
  // Step 1: Soil Type
  soil_texture_loamy: photo("soil-types", "loamy-soil-field.png"),
  soil_texture_silt: photo("soil-types", "silt-soil.jpg"),
  soil_texture_silty_clay_loam: photo("soil-types", "silty-clay-loam.jpg"),
  soil_texture_silty_clay: photo("soil-types", "silty-clay.jpg"),
  soil_texture_loamy_sand: photo("soil-types", "loamy-sand.jpg"),
  soil_texture_clay_loam: photo("soil-types", "clay -loam.jpg"),
  soil_texture_clayey: photo("soil-types", "clay-soil.jpg"),
  soil_texture_sandy_loam: photo("soil-types", "sandy-loam.jpg"),
  soil_texture_sandy_clay: photo("soil-types", "sandy-clay-soil.png"),
  soil_texture_sandy_clay_loam: photo("soil-types", "sandy-clay-loam soil.png"),
  soil_texture_silt_loam: photo("soil-types", "silty-loam-soil.png"),
  soil_texture_sandy: photo("soil-types", "sandy-field-soil.png"),

  // Step 2: Soil Colour
  soil_color_black: photo("soil-colors", "black-soil.png"),
  soil_color_dark_brown: photo("soil-colors", "dark-brown-soil.png"),
  soil_color_brown: photo("soil-colors", "brown-soil.png"),
  soil_color_light_brown: photo("soil-colors", "light-brown-soil.png"),
  soil_color_reddish_brown: photo("soil-colors", "reddish-brown-soil.png"),
  soil_color_red: photo("soil-colors", "red-soil.png"),
  soil_color_yellowish_brown: photo("soil-colors", "yellowish-brown-soil.png"),
  soil_color_yellow: photo("soil-colors", "yellow-soil.png"),
  soil_color_gray: photo("soil-colors", "gray-soil.png"),
  soil_color_whitish: photo("soil-colors", "whitish-soil.png"),

  // Step 3: Water Behaviour (Don't Know is the question mark card)
  water_behavior_dries_very_fast: photo(
    "water-behaviour",
    "dries_very_fast.png",
  ),
  water_behavior_dries_quickly: photo("water-behaviour", "dries_fast.png"),
  water_behavior_normal_retention: photo(
    "water-behaviour",
    "normal_retention.png",
  ),
  water_behavior_retains_moisture: photo(
    "water-behaviour",
    "long_retention.png",
  ),
  water_behavior_surface_runoff: photo("water-behaviour", "surface_runoff.png"),
  water_behavior_water_accumulates: photo(
    "water-behaviour",
    "water_stagnation.png",
  ),

  // Step 4: Crop Performance
  crop_performance_very_good: photo("crop-performance", "excellent.png"),
  crop_performance_good: photo("crop-performance", "good.png"),
  crop_performance_average: photo("crop-performance", "average.png"),
  crop_performance_slow_growth: photo("crop-performance", "slow-growth.png"),
  crop_performance_poor: photo("crop-performance", "poor.png"),
  crop_performance_uneven_growth: photo(
    "crop-performance",
    "uneven-growth.png",
  ),
  crop_performance_unknown: photo("crop-performance", "unknown.png"),

  // Step 5: Soil Moisture
  soil_moisture_very_dry: photo("soil-moisture", "very_dry.png"),
  soil_moisture_dry: photo("soil-moisture", "dry.png"),
  soil_moisture_slightly_moist: photo("soil-moisture", "slightly_moist.png"),
  soil_moisture_moist: photo("soil-moisture", "moderately_moist.png"),
  soil_moisture_highly_moist: photo("soil-moisture", "highly_moist.png"),
  soil_moisture_wet: photo("soil-moisture", "wet.png"),
  soil_moisture_waterlogged: photo("soil-moisture", "waterlogged.png"),
  soil_moisture_unknown: photo("soil-moisture", "unknown.png"),

  // Step 6: Soil Problems (Other, No Problem and Don't Know stay icons)
  soil_problems_soil_compaction: photo("soil-problems", "hard-soil.jpg"),
  soil_problems_surface_white_crust: photo(
    "soil-problems",
    "white-surface-deposits.jpg",
  ),
  soil_problems_waterlogging: photo("soil-problems", "waterlogging.webp"),
  soil_problems_soil_erosion: photo("soil-problems", "soil-erosion.jpg"),
  soil_problems_stony_soil: photo(
    "soil-problems",
    "excessive-stones-gravel.jpg",
  ),
  soil_problems_surface_crusting: photo(
    "soil-problems",
    "hard-surface-crust.webp",
  ),
  soil_problems_deep_cracks: photo("soil-problems", "deep-soil-cracks.jpeg"),
  soil_problems_excessive_stickiness: photo(
    "soil-problems",
    "excessive-stickiness.jpg",
  ),
  soil_problems_hard_clods: photo(
    "soil-problems",
    "large-hard-soil-clods.jpeg",
  ),
  soil_problems_shallow_soil: photo("soil-problems", "shallow-soil-depth.webp"),
  soil_problems_subsoil_hardpan: photo("soil-problems", "subsoil-hardpan.jpeg"),
  soil_problems_excessive_dust: photo(
    "soil-problems",
    "excessive-dustiness.jpg",
  ),
  soil_problems_soil_debris: photo("soil-problems", "soil-waste-debris.webp"),
  soil_problems_no_problem: { icon: CheckCircleIcon, tone: tones.green },

  // Retired options, still shown on assessments saved before they changed.
  soil_color_white_gray: { swatch: "bg-gray-200" },
  crop_performance_first_crop: { icon: SeedIcon, tone: tones.green },
};

export function soilVisual(imageKey: string): SoilVisual {
  const visual = soilAssessmentImages[imageKey];
  if (visual) return visual;
  if (imageKey.endsWith("_unknown"))
    return { icon: CircleHelpIcon, tone: tones.green };
  if (imageKey.endsWith("_other"))
    return { icon: MapLayersIcon, tone: tones.green };
  return { icon: AlertIcon, tone: tones.neutral };
}

/**
 * A farmer's soil photo, streamed by the signed-in proxy route: from the open
 * draft (`drafts`, the draft id) or a saved assessment (`history`, its id).
 */
export function soilPhotoUrl(
  target: SoilAssessmentTarget,
  source: "drafts" | "history",
  recordId: number,
  photoId: string,
) {
  return `/account/smart-actions/soil-assessment/photos/${target.type}/${target.id}/${source}/${recordId}/${photoId}`;
}
