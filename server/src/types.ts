import { Asset, Debt, ExpenseItem, IncomeSource } from '@prisma/client';

export type BaseFinanceData = {
  incomes: IncomeSource[];
  expenses: ExpenseItem[];
  debts: Debt[];
  assets: Asset[];
};

export type AnxietyState = 'Calm' | 'Tight' | 'Strained' | 'Critical';

export type Metrics = {
  totalIncome: number;
  totalExpenses: number;
  burnRate: number;
  liquidAssets: number;
  runwayMonths: number;
  netWorth: number;
  debtPressure: number;
  fixedLoad: number;
  anxietyScore: number;
  anxietyState: AnxietyState;
  freedomTargetMonths: number;
  freedomBurnRateMax: number;
  timeToFreedomMonths: number | null;
  isFinanciallyFree: boolean;
};

export type Leak = {
  category: string;
  monthly: number;
  threshold: number;
  overflow: number;
};

export type CreepDetection = {
  flagged: boolean;
  expenseGrowthPct: number;
  incomeGrowthPct: number;
  deltaPct: number;
};
