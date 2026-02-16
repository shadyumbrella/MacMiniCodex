import { PrismaClient } from '@prisma/client';

export async function seedDemoData(prisma: PrismaClient) {
  const [incomeCount, expenseCount, debtCount, assetCount] = await Promise.all([
    prisma.incomeSource.count(),
    prisma.expenseItem.count(),
    prisma.debt.count(),
    prisma.asset.count()
  ]);

  if (incomeCount + expenseCount + debtCount + assetCount > 0) {
    return false;
  }

  await prisma.incomeSource.createMany({
    data: [
      { name: 'Primary Salary', amountMonthly: 7800, active: true },
      { name: 'Side Contract', amountMonthly: 900, active: true }
    ]
  });

  await prisma.expenseItem.createMany({
    data: [
      { name: 'Rent', amountMonthly: 2400, type: 'fixed', category: 'housing', active: true },
      { name: 'Insurance', amountMonthly: 380, type: 'fixed', category: 'insurance', active: true },
      { name: 'Subscriptions', amountMonthly: 86, type: 'variable', category: 'subscriptions', active: true },
      { name: 'Dining', amountMonthly: 320, type: 'variable', category: 'dining', active: true },
      { name: 'Convenience', amountMonthly: 190, type: 'variable', category: 'convenience', active: true }
    ]
  });

  await prisma.debt.createMany({
    data: [
      { name: 'Student Loan', balance: 24000, apr: 5.2, minimumPayment: 320, active: true },
      { name: 'Credit Card', balance: 4200, apr: 19.9, minimumPayment: 180, active: true }
    ]
  });

  await prisma.asset.createMany({
    data: [
      { name: 'Checking', amount: 6200, type: 'cash', active: true },
      { name: 'Emergency Savings', amount: 12000, type: 'cash', active: true },
      { name: 'Brokerage', amount: 18000, type: 'investment', active: true }
    ]
  });

  return true;
}
