import type { FarmCropExpense } from "./farmCropExpense";

export interface LabourContact {
  id: number;
  name: string;
  mobile_number: string | null;
  created_at: string | null;
  updated_at: string | null;
}

export interface FarmCropLabour {
  id: number;
  farm_crop_cycle_id: number;
  activity_id: number | null;
  labour_contact_id: number | null;
  farm_crop_expense_id: number;
  labour_contact: LabourContact | null;
  work_date: string;
  amount: string;
  payment_date: string;
  notes: string | null;
  expense: FarmCropExpense;
  created_at: string | null;
  updated_at: string | null;
}

export type FarmCropLabourInput = {
  work_date: string;
  notes: string | null;
} & (
  | { labour_contact_id: number; labour_contact?: never }
  | {
      labour_contact_id?: never;
      labour_contact?: { name: string; mobile_number: string | null };
    }
) &
  (
    | { farm_crop_expense_id: number; amount?: never; payment_date?: never }
    | { farm_crop_expense_id?: never; amount: string; payment_date: string }
  );
