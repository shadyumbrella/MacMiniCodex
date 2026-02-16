import { Asset, Debt, ExpenseItem } from '@prisma/client';
import { DEFAULT_MONTE_CARLO_RUNS } from './config.js';
import { calculateMetrics } from './engine.js';

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export type SimInput = {
  incomeDeltaPct: number;
  expenseDeltaPct: number;
  cutDiscretionaryPct: number;
};

export function runSimulation(input: {
  sim: SimInput;
  incomes: { amountMonthly: number; active: boolean }[];
  expenses: ExpenseItem[];
  debts: Debt[];
  assets: Asset[];
}) {
  const incomeDeltaPct = clamp(input.sim.incomeDeltaPct, -0.3, 0.3);
  const expenseDeltaPct = clamp(input.sim.expenseDeltaPct, -0.3, 0.3);
  const cutDiscretionaryPct = clamp(input.sim.cutDiscretionaryPct, 0, 0.3);

  const adjustedIncomes = input.incomes.map((income) => ({
    ...income,
    amountMonthly: income.amountMonthly * (1 + incomeDeltaPct)
  }));

  const adjustedExpenses = input.expenses.map((expense) => {
    const deltaAdjusted = expense.amountMonthly * (1 + expenseDeltaPct);
    const cutAdjusted = expense.type === 'variable' ? deltaAdjusted * (1 - cutDiscretionaryPct) : deltaAdjusted;
    return {
      ...expense,
      amountMonthly: cutAdjusted
    };
  });

  const metrics = calculateMetrics({
    incomes: adjustedIncomes,
    expenses: adjustedExpenses,
    debts: input.debts,
    assets: input.assets
  });

  let netWorth = metrics.netWorth;
  const monthlyCashDelta = metrics.totalIncome - metrics.totalExpenses;
  const projection = Array.from({ length: 12 }, (_, index) => {
    netWorth += monthlyCashDelta;
    return {
      month: index + 1,
      netWorth: Number(netWorth.toFixed(2))
    };
  });

  let runwayCrashCount = 0;
  for (let run = 0; run < DEFAULT_MONTE_CARLO_RUNS; run += 1) {
    let liquidAssets = metrics.liquidAssets;
    let breached = false;

    for (let month = 1; month <= 12; month += 1) {
      const incomeVolatility = 1 + (Math.random() * 0.12 - 0.06);
      const expenseVolatility = 1 + (Math.random() * 0.16 - 0.08);

      const monthIncome = metrics.totalIncome * incomeVolatility;
      const monthExpenses = metrics.totalExpenses * expenseVolatility;
      const monthBurn = monthExpenses - monthIncome;

      liquidAssets += monthIncome - monthExpenses;

      const monthRunway = monthBurn > 0 ? liquidAssets / monthBurn : Number.POSITIVE_INFINITY;
      if (monthRunway < 1 || liquidAssets <= 0) {
        breached = true;
        break;
      }
    }

    if (breached) runwayCrashCount += 1;
  }

  return {
    assumptions: { incomeDeltaPct, expenseDeltaPct, cutDiscretionaryPct },
    metrics,
    projection,
    monteCarlo: {
      runs: DEFAULT_MONTE_CARLO_RUNS,
      runwayCrashProbability: Number(((runwayCrashCount / DEFAULT_MONTE_CARLO_RUNS) * 100).toFixed(2))
    }
  };
}
