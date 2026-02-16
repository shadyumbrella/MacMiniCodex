import cors from 'cors';
import cron from 'node-cron';
import express from 'express';
import { z } from 'zod';
import { generateSnapshotAndAlerts } from './alerts.js';
import { detectLeaks, detectLifestyleCreep } from './engine.js';
import { generateNarrative } from './openai.js';
import { prisma } from './prisma.js';
import { seedDemoData } from './seed-data.js';
import { runSimulation } from './simulation.js';
import { computeCurrentState } from './state.js';

const app = express();
const host = process.env.HOST ?? '127.0.0.1';
const port = Number(process.env.PORT ?? 4000);

app.use(cors());
app.use(express.json());

const simSchema = z.object({
  incomeDeltaPct: z.number().min(-0.3).max(0.3),
  expenseDeltaPct: z.number().min(-0.3).max(0.3),
  cutDiscretionaryPct: z.number().min(0).max(0.3)
});

async function bootstrap() {
  await seedDemoData(prisma);
  const snapshotCount = await prisma.snapshot.count();
  if (snapshotCount === 0) {
    await generateSnapshotAndAlerts(prisma);
  }
}

app.get('/health', (_req, res) => {
  res.json({ ok: true, service: 'financial-clarity-agent' });
});

app.get('/metrics', async (_req, res) => {
  const state = await computeCurrentState(prisma);
  const recentSnapshots = await prisma.snapshot.findMany({ orderBy: { createdAt: 'desc' }, take: 3 });

  res.json({
    metrics: state.metrics,
    lifestyleCreep: detectLifestyleCreep(recentSnapshots),
    leaks: detectLeaks(state.expenses)
  });
});

app.post('/simulate', async (req, res) => {
  const parsed = simSchema.safeParse(req.body);
  if (!parsed.success) {
    return res.status(400).json({ error: parsed.error.flatten() });
  }

  const state = await computeCurrentState(prisma);
  return res.json(
    runSimulation({
      sim: parsed.data,
      incomes: state.incomes,
      expenses: state.expenses,
      debts: state.debts,
      assets: state.assets
    })
  );
});

app.get('/incomes', async (_req, res) => res.json(await prisma.incomeSource.findMany({ orderBy: { id: 'asc' } })));
app.post('/incomes', async (req, res) => {
  const item = await prisma.incomeSource.create({ data: req.body });
  res.status(201).json(item);
});
app.patch('/incomes/:id', async (req, res) => {
  const item = await prisma.incomeSource.update({ where: { id: Number(req.params.id) }, data: req.body });
  res.json(item);
});

app.get('/expenses', async (_req, res) => res.json(await prisma.expenseItem.findMany({ orderBy: { id: 'asc' } })));
app.post('/expenses', async (req, res) => {
  const item = await prisma.expenseItem.create({ data: req.body });
  res.status(201).json(item);
});
app.patch('/expenses/:id', async (req, res) => {
  const item = await prisma.expenseItem.update({ where: { id: Number(req.params.id) }, data: req.body });
  res.json(item);
});

app.get('/debts', async (_req, res) => res.json(await prisma.debt.findMany({ orderBy: { id: 'asc' } })));
app.post('/debts', async (req, res) => {
  const item = await prisma.debt.create({ data: req.body });
  res.status(201).json(item);
});
app.patch('/debts/:id', async (req, res) => {
  const item = await prisma.debt.update({ where: { id: Number(req.params.id) }, data: req.body });
  res.json(item);
});

app.get('/assets', async (_req, res) => res.json(await prisma.asset.findMany({ orderBy: { id: 'asc' } })));
app.post('/assets', async (req, res) => {
  const item = await prisma.asset.create({ data: req.body });
  res.status(201).json(item);
});
app.patch('/assets/:id', async (req, res) => {
  const item = await prisma.asset.update({ where: { id: Number(req.params.id) }, data: req.body });
  res.json(item);
});

app.get('/alerts', async (_req, res) => {
  const alerts = await prisma.alert.findMany({ orderBy: { createdAt: 'desc' } });
  res.json(alerts);
});

app.post('/alerts/:id/dismiss', async (req, res) => {
  const alert = await prisma.alert.update({ where: { id: Number(req.params.id) }, data: { dismissed: true } });
  res.json(alert);
});

app.get('/snapshots', async (_req, res) => {
  const snapshots = await prisma.snapshot.findMany({ orderBy: { createdAt: 'asc' }, take: 90 });
  res.json(snapshots);
});

app.post('/insights/narrative', async (_req, res) => {
  const state = await computeCurrentState(prisma);
  const topAlerts = await prisma.alert.findMany({ where: { dismissed: false }, orderBy: { createdAt: 'desc' }, take: 4 });
  const narrative = await generateNarrative({
    anxietyScore: state.metrics.anxietyScore,
    runwayMonths: state.metrics.runwayMonths,
    burnRate: state.metrics.burnRate,
    netWorth: state.metrics.netWorth,
    topAlerts: topAlerts.map((a) => `${a.title}: ${a.message}`)
  });
  res.json(narrative);
});

cron.schedule('0 8 * * *', async () => {
  await generateSnapshotAndAlerts(prisma);
});

bootstrap()
  .then(() => {
    app.listen(port, host, () => {
      console.log(`Server listening at http://${host}:${port}`);
    });
  })
  .catch((err) => {
    console.error('Server bootstrap failed:', err);
    process.exit(1);
  });
