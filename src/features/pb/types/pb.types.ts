export type PbAccountRecord = {
  id: string;
  userId: string;
  accountName: string;
  bankName: string;
  accountNumber: string;
  purgeAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type PbEntryRecord = {
  id: string;
  userId: string;
  accountId: string;
  date: string;
  chequeNo: string;
  bankName: string;
  particulars: string;
  withdrawals: number;
  deposits: number;
  drCr: 'DR' | 'CR';
  balance: number;
  amount: number;
  tds: number;
  netAmount: number;
  sourceFileName: string | null;
  sourcePage: number | null;
  duplicateKey: string;
  isOverlap: boolean;
  purgeAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
};

export type PbEntryInput = Omit<
  PbEntryRecord,
  'id' | 'userId' | 'duplicateKey' | 'isOverlap' | 'purgeAt' | 'createdAt' | 'updatedAt'
>;

export type PbPdfPageDiagnostic = {
  pageNumber: number;
  dateCandidates: number;
  mappedRows: number;
  ocrRows: number;
  headerColumns: number;
  layoutColumns: number;
};
