export const ACCOUNT_KINDS = ['bank', 'wallet', 'cash', 'other'] as const;
export type AccountKind = (typeof ACCOUNT_KINDS)[number];

export const ACCOUNT_KIND_LABELS: Record<AccountKind, string> = {
  bank: 'Bank account',
  wallet: 'Payment app or wallet',
  cash: 'Cash',
  other: 'Other platform',
};

export const TRANSACTION_TYPES = ['income', 'expense', 'transfer'] as const;
export type TransactionType = (typeof TRANSACTION_TYPES)[number];

export const TRANSACTION_TYPE_LABELS: Record<TransactionType, string> = {
  income: 'Income',
  expense: 'Expense',
  transfer: 'Transfer',
};

export const PAYMENT_METHODS = ['upi', 'card', 'bank-transfer', 'cash', 'other'] as const;
export type PaymentMethod = (typeof PAYMENT_METHODS)[number];

export const PAYMENT_METHOD_LABELS: Record<PaymentMethod, string> = {
  upi: 'UPI',
  card: 'Card',
  'bank-transfer': 'Bank transfer',
  cash: 'Cash',
  other: 'Other',
};

export const INCOME_CATEGORIES = ['Salary', 'Freelance', 'Refund', 'Other income'] as const;
export const EXPENSE_CATEGORIES = [
  'Housing',
  'Food',
  'Transport',
  'Utilities',
  'Shopping',
  'Health',
  'Entertainment',
  'Travel',
  'Savings',
  'Other',
] as const;

export const TRANSFER_CATEGORY = 'Transfer';

export type AccountRecord = {
  id: string;
  userId: string;
  name: string;
  kind: AccountKind;
  openingBalancePaise: number;
  createdAt: Date;
  updatedAt: Date;
};

export type TransactionRecord = {
  id: string;
  userId: string;
  type: TransactionType;
  /** Always positive. The transaction type decides the direction. */
  amountPaise: number;
  /** Date the money moved, as YYYY-MM-DD in the user's timezone. */
  occurredOn: string;
  category: string;
  accountId: string;
  destinationAccountId: string | null;
  paymentMethod: PaymentMethod;
  description: string;
  importBatchId?: string | null;
  createdAt: Date;
  updatedAt: Date;
};

export type GoalContribution = {
  id: string;
  amountPaise: number;
  note: string;
  addedAt: Date;
};

export type GoalRecord = {
  id: string;
  userId: string;
  name: string;
  targetPaise: number;
  allocatedPaise: number;
  targetDate: string | null;
  contributions?: GoalContribution[];
  createdAt: Date;
  updatedAt: Date;
};

export type AccountWithBalance = AccountRecord & { balancePaise: number };

export type TransactionImportRecord = {
  id: string;
  userId: string;
  fileName: string;
  importedAt: Date;
  rowsImported: number;
  rowsSkipped: number;
  duplicatesSkipped: number;
};
