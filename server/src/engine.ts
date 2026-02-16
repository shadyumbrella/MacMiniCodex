import { Asset, Debt, ExpenseItem, Snapshot } from '@prisma/client';
import { freedomConfig, leakThresholdsConfig } from './config.js';
import { CreepDetection, Leak, Metrics } from './types.js';

const clamp = (value: number, min = 0, max = 1) => Math.min(max, Math.max(min, value));

export function calculateMetrics(input: {
  incomes: { amountMonthly: number; active: boolean }[];
  expenses: ExpenseItem[];
  debts: Debt[];
  assets: Asset[];
}): Metrics {
  const activeIncomes = input.incomes.filter((i) => i.active);
  const activeExpenses = input.expenses.filter((e) => e.active);
  const activeDebts = input.debts.filter((d) => d.active);
  const activeAssets = input.assets.filter((a) => a.active);

  const totalIncome = activeIncomes.reduce((sum, i) => sum + i.amountMonthly, 0);
  const totalExpenses = activeExpenses.reduce((sum, e) => sum + e.amountMonthly, 0);
  const burnRate = totalExpenses - totalIncome;

  const liquidAssets = activeAssets
    .filter((a) => a.type === 'cash')
    .reduce((sum, a) => sum + a.amount, 0);

  const runwayMonths = burnRate > 0 ? liquidAssets / burnRate : Number.POSITIVE_INFINITY;

  const totalAssets = activeAssets.reduce((sum, a) => sum + a.amount, 0);
  const totalDebt = activeDebts.reduce((sum, d) => sum + d.balance, 0);
  const netWorth = totalAssets - totalDebt;

  const debtMinPayments = activeDebts.reduce((sum, d) => sum + d.minimumPayment, 0);
  const fixedExpenses = activeExpenses
    .filter((e) => e.type === 'fixed')
    .reduce((sum, e) => sum + e.amountMonthly, 0);

  const runwayRisk = runwayMonths === Number.POSITIVE_INFINITY ? 0 : clamp((12 - runwayMonths) / 12);
  const burnSeverity = totalIncome <= 0 ? 1 : clamp(burnRate / totalIncome);
  const debtPressure = totalIncome <= 0 ? 1 : clamp(debtMinPayments / totalIncome);
  const fixedLoad = totalIncome <= 0 ? 1 : clamp(fixedExpenses / totalIncome);

  const anxietyScore = Math.round((runwayRisk * 0.35 + burnSeverity * 0.25 + debtPressure * 0.2 + fixedLoad * 0.2) * 100);

  let anxietyState: Metrics['anxietyState'] = 'Calm';
  if (anxietyScore >= 75) anxietyState = 'Critical';
  else if (anxietyScore >= 50) anxietyState = 'Strained';
  else if (anxietyScore >= 25) anxietyState = 'Tight';

  const freedom = freedomConfig();
  const isFinanciallyFree = runwayMonths >= freedom.runwayMonths && burnRate <= freedom.burnRateMax;
  const monthlyImprovement = burnRate > freedom.burnRateMax ? burnRate - freedom.burnRateMax : 0;
  const timeToFreedomMonths = isFinanciallyFree ? 0 : monthlyImprovement <= 0 ? null : Math.ceil((liquidAssets / monthlyImprovement) * 0.5);

  return {
    totalIncome,
    totalExpenses,
    burnRate,
    liquidAssets,
    runwayMonths,
    netWorth,
    debtPressure: Number((debtPressure * 100).toFixed(2)),
    fixedLoad: Number((fixedLoad * 100).toFixed(2)),
    anxietyScore,
    anxietyState,
    freedomTargetMonths: freedom.runwayMonths,
    freedomBurnRateMax: freedom.burnRateMax,
    timeToFreedomMonths,
    isFinanciallyFree
  };
}

export function detectLifestyleCreep(lastSnapshots: Snapshot[]): CreepDetection {
  if (lastSnapshots.length < 3) {
    return { flagged: false, expenseGrowthPct: 0, incomeGrowthPct: 0, deltaPct: 0 };
  }

  const sorted = [...lastSnapshots].sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime());
  const start = sorted[0];
  const end = sorted[sorted.length - 1];

  const expenseGrowthPct = start.expensesMonthly > 0 ? (end.expensesMonthly - start.expensesMonthly) / start.expensesMonthly : 0;
  const incomeGrowthPct = start.incomeMonthly > 0 ? (end.incomeMonthly - start.incomeMonthly) / start.incomeMonthly : 0;
  const deltaPct = expenseGrowthPct - incomeGrowthPct;

  return {
    flagged: deltaPct > 0.1,
    expenseGrowthPct: Number((expenseGrowthPct * 100).toFixed(2)),
    incomeGrowthPct: Number((incomeGrowthPct * 100).toFixed(2)),
    deltaPct: Number((deltaPct * 100).toFixed(2))
  };
}

export function detectLeaks(expenses: ExpenseItem[], thresholds = leakThresholdsConfig()): Leak[] {
  const activeVariable = expenses.filter((e) => e.active && e.type === 'variable');
  const byCategory = new Map<string, number>();

  for (const item of activeVariable) {
    byCategory.set(item.category, (byCategory.get(item.category) ?? 0) + item.amountMonthly);
  }

  const leaks: Leak[] = [];
  for (const [category, threshold] of Object.entries(thresholds)) {
    const monthly = byCategory.get(category) ?? 0;
    if (monthly > threshold) {
      leaks.push({ category, monthly, threshold, overflow: Number((monthly - threshold).toFixed(2)) });
    }
  }

  return leaks;
}
