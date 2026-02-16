'use client';

import React, { FormEvent, useEffect, useMemo, useState } from 'react';
import {
  Line,
  LineChart,
  PolarAngleAxis,
  RadialBar,
  RadialBarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from 'recharts';

type MetricsPayload = {
  metrics: {
    totalIncome: number;
    totalExpenses: number;
    burnRate: number;
    liquidAssets: number;
    runwayMonths: number;
    netWorth: number;
    anxietyScore: number;
    anxietyState: string;
    timeToFreedomMonths: number | null;
  };
  lifestyleCreep: {
    flagged: boolean;
    deltaPct: number;
  };
  leaks: { category: string; monthly: number; threshold: number }[];
};

type Alert = {
  id: number;
  title: string;
  message: string;
  severity: string;
  dismissed: boolean;
};

type Snapshot = {
  id: number;
  createdAt: string;
  netWorth: number;
  anxietyScore: number;
};

type ItemBase = {
  id: number;
  name: string;
  active: boolean;
};

type Income = ItemBase & { amountMonthly: number };
type Expense = ItemBase & { amountMonthly: number; type: 'fixed' | 'variable'; category: string };
type Debt = ItemBase & { balance: number; apr: number; minimumPayment: number };
type Asset = ItemBase & { amount: number; type: 'cash' | 'investment' | 'other' };

const apiBase = process.env.NEXT_PUBLIC_API_BASE_URL ?? 'http://127.0.0.1:4000';

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await fetch(`${apiBase}${path}`, {
    ...init,
    headers: {
      'Content-Type': 'application/json',
      ...(init?.headers ?? {})
    },
    cache: 'no-store'
  });

  if (!response.ok) {
    throw new Error(`${response.status} ${response.statusText}`);
  }

  return response.json() as Promise<T>;
}

export default function HomePage() {
  const [metrics, setMetrics] = useState<MetricsPayload | null>(null);
  const [alerts, setAlerts] = useState<Alert[]>([]);
  const [snapshots, setSnapshots] = useState<Snapshot[]>([]);
  const [simulation, setSimulation] = useState<{ month: number; netWorth: number }[]>([]);
  const [simResult, setSimResult] = useState<{
    metrics: { burnRate: number; runwayMonths: number; netWorth: number };
    monteCarlo: { runwayCrashProbability: number };
  } | null>(null);
  const [simValues, setSimValues] = useState({ incomeDeltaPct: 0, expenseDeltaPct: 0, cutDiscretionaryPct: 0 });
  const [narrative, setNarrative] = useState<string>('');
  const [incomes, setIncomes] = useState<Income[]>([]);
  const [expenses, setExpenses] = useState<Expense[]>([]);
  const [debts, setDebts] = useState<Debt[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);

  const [incomeForm, setIncomeForm] = useState({ name: '', amountMonthly: 0 });
  const [expenseForm, setExpenseForm] = useState({ name: '', amountMonthly: 0, type: 'variable', category: 'subscriptions' });
  const [debtForm, setDebtForm] = useState({ name: '', balance: 0, apr: 0, minimumPayment: 0 });
  const [assetForm, setAssetForm] = useState({ name: '', amount: 0, type: 'cash' as 'cash' | 'investment' | 'other' });

  async function refresh() {
    const [metricsData, alertData, snapshotData, incomesData, expensesData, debtsData, assetsData] = await Promise.all([
      api<MetricsPayload>('/metrics'),
      api<Alert[]>('/alerts'),
      api<Snapshot[]>('/snapshots'),
      api<Income[]>('/incomes'),
      api<Expense[]>('/expenses'),
      api<Debt[]>('/debts'),
      api<Asset[]>('/assets')
    ]);

    setMetrics(metricsData);
    setAlerts(alertData);
    setSnapshots(snapshotData);
    setIncomes(incomesData);
    setExpenses(expensesData);
    setDebts(debtsData);
    setAssets(assetsData);
  }

  async function runSimulation() {
    const result = await api<{
      projection: { month: number; netWorth: number }[];
      metrics: { burnRate: number; runwayMonths: number; netWorth: number };
      monteCarlo: { runwayCrashProbability: number };
    }>('/simulate', {
      method: 'POST',
      body: JSON.stringify(simValues)
    });
    setSimulation(result.projection);
    setSimResult({ metrics: result.metrics, monteCarlo: result.monteCarlo });
  }

  useEffect(() => {
    refresh().catch(console.error);
  }, []);

  useEffect(() => {
    runSimulation().catch(console.error);
  }, [simValues.incomeDeltaPct, simValues.expenseDeltaPct, simValues.cutDiscretionaryPct]);

  const anxietyData = useMemo(
    () => [{ name: 'anxiety', value: metrics?.metrics.anxietyScore ?? 0, fill: '#ef4444' }],
    [metrics?.metrics.anxietyScore]
  );

  const combinedTrajectory = useMemo(() => {
    if (simulation.length === 0) return [];
    return simulation;
  }, [simulation]);

  async function submitIncome(event: FormEvent) {
    event.preventDefault();
    await api('/incomes', {
      method: 'POST',
      body: JSON.stringify({ ...incomeForm, active: true })
    });
    setIncomeForm({ name: '', amountMonthly: 0 });
    await refresh();
  }

  async function submitExpense(event: FormEvent) {
    event.preventDefault();
    await api('/expenses', {
      method: 'POST',
      body: JSON.stringify({ ...expenseForm, amountMonthly: Number(expenseForm.amountMonthly), active: true })
    });
    setExpenseForm({ name: '', amountMonthly: 0, type: 'variable', category: 'subscriptions' });
    await refresh();
  }

  async function submitDebt(event: FormEvent) {
    event.preventDefault();
    await api('/debts', {
      method: 'POST',
      body: JSON.stringify({ ...debtForm, active: true })
    });
    setDebtForm({ name: '', balance: 0, apr: 0, minimumPayment: 0 });
    await refresh();
  }

  async function submitAsset(event: FormEvent) {
    event.preventDefault();
    await api('/assets', {
      method: 'POST',
      body: JSON.stringify({ ...assetForm, active: true })
    });
    setAssetForm({ name: '', amount: 0, type: 'cash' });
    await refresh();
  }

  async function toggleItem(kind: 'incomes' | 'expenses' | 'debts' | 'assets', id: number, active: boolean) {
    await api(`/${kind}/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ active })
    });
    await refresh();
  }

  async function dismissAlert(id: number) {
    await api(`/alerts/${id}/dismiss`, { method: 'POST' });
    await refresh();
  }

  async function loadNarrative() {
    const response = await api<{ narrative: string }>('/insights/narrative', { method: 'POST' });
    setNarrative(response.narrative);
  }

  return (
    <main className="page">
      <header className="hero">
        <h1>Financial Clarity Agent</h1>
        <p>Local-first signals for burn, runway, leaks, and stress forecasting.</p>
      </header>

      <section className="card grid-two">
        <div>
          <h2>Anxiety Score</h2>
          <div className="ringWrap">
            <ResponsiveContainer width="100%" height={180}>
              <RadialBarChart innerRadius="70%" outerRadius="100%" barSize={18} data={anxietyData} startAngle={180} endAngle={0}>
                <PolarAngleAxis type="number" domain={[0, 100]} angleAxisId={0} tick={false} />
                <RadialBar background dataKey="value" cornerRadius={9} />
              </RadialBarChart>
            </ResponsiveContainer>
            <strong>{metrics?.metrics.anxietyScore ?? 0}</strong>
            <span>{metrics?.metrics.anxietyState ?? 'Calm'}</span>
          </div>
        </div>
        <div className="metricsList">
          <p>Burn Rate: <strong>{(metrics?.metrics.burnRate ?? 0).toFixed(2)}</strong></p>
          <p>Runway: <strong>{Number.isFinite(metrics?.metrics.runwayMonths ?? 0) ? (metrics?.metrics.runwayMonths ?? 0).toFixed(1) : 'Infinity'} mo</strong></p>
          <p>Net Worth: <strong>{(metrics?.metrics.netWorth ?? 0).toFixed(2)}</strong></p>
          <p>Time To Freedom: <strong>{metrics?.metrics.timeToFreedomMonths ?? 'N/A'} mo</strong></p>
          <p>Lifestyle Creep: <strong>{metrics?.lifestyleCreep.flagged ? `Flagged (${metrics.lifestyleCreep.deltaPct}%)` : 'No flag'}</strong></p>
        </div>
      </section>

      <section className="card">
        <h2>12-Month Trajectory</h2>
        <div className="chartBox">
          <ResponsiveContainer width="100%" height={250}>
            <LineChart data={combinedTrajectory}>
              <XAxis dataKey="month" />
              <YAxis />
              <Tooltip />
              <Line type="monotone" dataKey="netWorth" stroke="#0f766e" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="card">
        <h2>Simulator</h2>
        <label>Income Delta: {(simValues.incomeDeltaPct * 100).toFixed(0)}%</label>
        <input type="range" min={-30} max={30} value={simValues.incomeDeltaPct * 100} onChange={(e) => setSimValues((s) => ({ ...s, incomeDeltaPct: Number(e.target.value) / 100 }))} />
        <label>Expense Delta: {(simValues.expenseDeltaPct * 100).toFixed(0)}%</label>
        <input type="range" min={-30} max={30} value={simValues.expenseDeltaPct * 100} onChange={(e) => setSimValues((s) => ({ ...s, expenseDeltaPct: Number(e.target.value) / 100 }))} />
        <label>Cut Discretionary: {(simValues.cutDiscretionaryPct * 100).toFixed(0)}%</label>
        <input type="range" min={0} max={30} value={simValues.cutDiscretionaryPct * 100} onChange={(e) => setSimValues((s) => ({ ...s, cutDiscretionaryPct: Number(e.target.value) / 100 }))} />
        {simResult ? (
          <p className="narrative">
            Sim Burn: {simResult.metrics.burnRate.toFixed(2)} | Sim Runway: {Number.isFinite(simResult.metrics.runwayMonths) ? simResult.metrics.runwayMonths.toFixed(1) : 'Infinity'} mo | Crash Risk (&lt;1 mo runway): {simResult.monteCarlo.runwayCrashProbability.toFixed(1)}%
          </p>
        ) : null}
      </section>

      <section className="card grid-two">
        <form onSubmit={submitIncome} className="formCard">
          <h3>Add Income</h3>
          <input placeholder="Name" value={incomeForm.name} onChange={(e) => setIncomeForm((f) => ({ ...f, name: e.target.value }))} required />
          <input type="number" step="0.01" placeholder="Monthly amount" value={incomeForm.amountMonthly} onChange={(e) => setIncomeForm((f) => ({ ...f, amountMonthly: Number(e.target.value) }))} required />
          <button type="submit">Add Income</button>
        </form>

        <form onSubmit={submitExpense} className="formCard">
          <h3>Add Expense</h3>
          <input placeholder="Name" value={expenseForm.name} onChange={(e) => setExpenseForm((f) => ({ ...f, name: e.target.value }))} required />
          <input type="number" step="0.01" placeholder="Monthly amount" value={expenseForm.amountMonthly} onChange={(e) => setExpenseForm((f) => ({ ...f, amountMonthly: Number(e.target.value) }))} required />
          <select value={expenseForm.type} onChange={(e) => setExpenseForm((f) => ({ ...f, type: e.target.value }))}>
            <option value="fixed">fixed</option>
            <option value="variable">variable</option>
          </select>
          <input placeholder="Category" value={expenseForm.category} onChange={(e) => setExpenseForm((f) => ({ ...f, category: e.target.value }))} required />
          <button type="submit">Add Expense</button>
        </form>
      </section>

      <section className="card grid-two">
        <form onSubmit={submitDebt} className="formCard">
          <h3>Add Debt</h3>
          <input placeholder="Name" value={debtForm.name} onChange={(e) => setDebtForm((f) => ({ ...f, name: e.target.value }))} required />
          <input type="number" step="0.01" placeholder="Balance" value={debtForm.balance} onChange={(e) => setDebtForm((f) => ({ ...f, balance: Number(e.target.value) }))} required />
          <input type="number" step="0.01" placeholder="APR" value={debtForm.apr} onChange={(e) => setDebtForm((f) => ({ ...f, apr: Number(e.target.value) }))} required />
          <input type="number" step="0.01" placeholder="Minimum Payment" value={debtForm.minimumPayment} onChange={(e) => setDebtForm((f) => ({ ...f, minimumPayment: Number(e.target.value) }))} required />
          <button type="submit">Add Debt</button>
        </form>

        <form onSubmit={submitAsset} className="formCard">
          <h3>Add Asset</h3>
          <input placeholder="Name" value={assetForm.name} onChange={(e) => setAssetForm((f) => ({ ...f, name: e.target.value }))} required />
          <input type="number" step="0.01" placeholder="Amount" value={assetForm.amount} onChange={(e) => setAssetForm((f) => ({ ...f, amount: Number(e.target.value) }))} required />
          <select value={assetForm.type} onChange={(e) => setAssetForm((f) => ({ ...f, type: e.target.value as Asset['type'] }))}>
            <option value="cash">cash</option>
            <option value="investment">investment</option>
            <option value="other">other</option>
          </select>
          <button type="submit">Add Asset</button>
        </form>
      </section>

      <section className="card">
        <h2>Active Toggles</h2>
        <div className="grid-two">
          <div className="toggleList">
            <h3>Incomes</h3>
            {incomes.map((item) => (
              <label key={`income-${item.id}`} className="toggleRow">
                <span>{item.name}</span>
                <input type="checkbox" checked={item.active} onChange={(e) => toggleItem('incomes', item.id, e.target.checked)} />
              </label>
            ))}
          </div>
          <div className="toggleList">
            <h3>Expenses</h3>
            {expenses.map((item) => (
              <label key={`expense-${item.id}`} className="toggleRow">
                <span>{item.name}</span>
                <input type="checkbox" checked={item.active} onChange={(e) => toggleItem('expenses', item.id, e.target.checked)} />
              </label>
            ))}
          </div>
          <div className="toggleList">
            <h3>Debts</h3>
            {debts.map((item) => (
              <label key={`debt-${item.id}`} className="toggleRow">
                <span>{item.name}</span>
                <input type="checkbox" checked={item.active} onChange={(e) => toggleItem('debts', item.id, e.target.checked)} />
              </label>
            ))}
          </div>
          <div className="toggleList">
            <h3>Assets</h3>
            {assets.map((item) => (
              <label key={`asset-${item.id}`} className="toggleRow">
                <span>{item.name}</span>
                <input type="checkbox" checked={item.active} onChange={(e) => toggleItem('assets', item.id, e.target.checked)} />
              </label>
            ))}
          </div>
        </div>
      </section>

      <section className="card">
        <div className="row">
          <h2>Insights & Alerts</h2>
          <button onClick={loadNarrative}>Generate Narrative</button>
        </div>
        {narrative ? <p className="narrative">{narrative}</p> : null}
        {metrics?.leaks.length ? (
          <p className="narrative">
            Leaks: {metrics.leaks.map((leak) => `${leak.category} ${leak.monthly.toFixed(0)}/${leak.threshold.toFixed(0)}`).join(', ')}
          </p>
        ) : null}
        <ul className="alerts">
          {alerts.filter((a) => !a.dismissed).map((alert) => (
            <li key={alert.id}>
              <strong>{alert.title}</strong>
              <p>{alert.message}</p>
              <small>{alert.severity}</small>
              <button onClick={() => dismissAlert(alert.id)}>Dismiss</button>
            </li>
          ))}
        </ul>
      </section>

      <section className="card">
        <h2>Snapshot Trend</h2>
        <div className="chartBox">
          <ResponsiveContainer width="100%" height={220}>
            <LineChart data={snapshots.slice(-30)}>
              <XAxis dataKey="id" />
              <YAxis />
              <Tooltip />
              <Line type="monotone" dataKey="anxietyScore" stroke="#be123c" strokeWidth={2} dot={false} />
            </LineChart>
          </ResponsiveContainer>
        </div>
      </section>
    </main>
  );
}
