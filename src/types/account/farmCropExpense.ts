export interface ExpenseCategory {
  key: string;
  label: string;
  translations: Record<string, string>;
  icon: string;
  color: string;
  sort_order: number;
}

export interface FarmCropExpenseAttachment {
  id: number;
  farm_crop_expense_id: number;
  image: string;
  sort_order: number;
}

export interface FarmCropExpense {
  id: number;
  farm_crop_cycle_id: number;
  activity_id: number | null;
  expense_category: string;
  category: ExpenseCategory;
  amount: string;
  expense_date: string;
  notes: string | null;
  attachments: FarmCropExpenseAttachment[];
  created_at: string | null;
  updated_at: string | null;
}
