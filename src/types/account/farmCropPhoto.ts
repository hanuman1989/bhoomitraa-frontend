export interface FarmCropPhoto {
  id: number;
  farm_crop_cycle_id: number;
  activity_id: number;
  image: string;
  photo_date: string;
  notes: string | null;
  created_at: string | null;
  updated_at: string | null;
}
