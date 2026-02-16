import { Alert, PrismaClient } from '@prisma/client';
import { detectLeaks, detectLifestyleCreep } from './engine.js';
import { computeCurrentState } from './state.js';

export async function generateSnapshotAndAlerts(prisma: PrismaClient) {
  const state = await computeCurrentState(prisma);

  const snapshot = await prisma.snapshot.create({
    data: {
      incomeMonthly: state.metrics.totalIncome,
      expensesMonthly: state.metrics.totalExpenses,
      burnRate: state.metrics.burnRate,
      runwayMonths: Number.isFinite(state.metrics.runwayMonths) ? state.metrics.runwayMonths : 9999,
      anxietyScore: state.metrics.anxietyScore,
      netWorth: state.metrics.netWorth
    }
  });

  const recent = await prisma.snapshot.findMany({ orderBy: { createdAt: 'desc' }, take: 3 });
  const creep = detectLifestyleCreep(recent);
  const leaks = detectLeaks(state.expenses);

  const alertsToCreate: Omit<Alert, 'id' | 'createdAt'>[] = [];

  if (state.metrics.anxietyScore >= 75) {
    alertsToCreate.push({
      type: 'anxiety',
      severity: 'critical',
      title: 'Critical Financial Stress',
      message: `Anxiety score is ${state.metrics.anxietyScore}.`,
      recommendedAction: 'Reduce variable spending by 15% and boost cash reserves this month.',
      dismissed: false
    });
  } else if (state.metrics.anxietyScore >= 50) {
    alertsToCreate.push({
      type: 'anxiety',
      severity: 'high',
      title: 'Financial Stress Rising',
      message: `Anxiety score is ${state.metrics.anxietyScore}.`,
      recommendedAction: 'Review discretionary categories and test a -10% expense scenario.',
      dismissed: false
    });
  }

  if (Number.isFinite(state.metrics.runwayMonths) && state.metrics.runwayMonths < 3) {
    alertsToCreate.push({
      type: 'runway',
      severity: 'critical',
      title: 'Runway Under 3 Months',
      message: `Current runway is ${state.metrics.runwayMonths.toFixed(1)} months.`,
      recommendedAction: 'Pause non-essential spending and prioritize liquidity immediately.',
      dismissed: false
    });
  }

  if (creep.flagged) {
    alertsToCreate.push({
      type: 'lifestyle_creep',
      severity: 'medium',
      title: 'Lifestyle Creep Detected',
      message: `Expenses outpaced income growth by ${creep.deltaPct.toFixed(2)}%.`,
      recommendedAction: 'Cap variable categories and align spending growth below income growth.',
      dismissed: false
    });
  }

  for (const leak of leaks) {
    alertsToCreate.push({
      type: 'leak',
      severity: 'medium',
      title: `Spending Leak: ${leak.category}`,
      message: `${leak.category} is ${leak.monthly.toFixed(2)}/mo vs ${leak.threshold.toFixed(2)} threshold.`,
      recommendedAction: `Cut ${leak.category} by at least ${leak.overflow.toFixed(2)} this month.`,
      dismissed: false
    });
  }

  if (alertsToCreate.length > 0) {
    await prisma.alert.createMany({ data: alertsToCreate });
  }

  return snapshot;
}
