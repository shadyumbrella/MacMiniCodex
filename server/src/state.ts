import { PrismaClient } from '@prisma/client';
import { calculateMetrics } from './engine.js';

export async function computeCurrentState(prisma: PrismaClient) {
  const [incomes, expenses, debts, assets] = await Promise.all([
    prisma.incomeSource.findMany({ orderBy: { id: 'asc' } }),
    prisma.expenseItem.findMany({ orderBy: { id: 'asc' } }),
    prisma.debt.findMany({ orderBy: { id: 'asc' } }),
    prisma.asset.findMany({ orderBy: { id: 'asc' } })
  ]);

  const metrics = calculateMetrics({ incomes, expenses, debts, assets });
  return { incomes, expenses, debts, assets, metrics };
}
