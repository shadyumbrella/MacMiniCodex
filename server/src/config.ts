export const DEFAULT_LEAK_THRESHOLDS: Record<string, number> = {
  subscriptions: 50,
  convenience: 150,
  dining: 250
};

export const DEFAULT_MONTE_CARLO_RUNS = 300;

export function freedomConfig() {
  return {
    runwayMonths: Number(process.env.FREEDOM_RUNWAY_MONTHS ?? 12),
    burnRateMax: Number(process.env.FREEDOM_BURN_RATE_MAX ?? 0)
  };
}

export function leakThresholdsConfig() {
  return {
    subscriptions: Number(process.env.LEAK_THRESHOLD_SUBSCRIPTIONS ?? DEFAULT_LEAK_THRESHOLDS.subscriptions),
    convenience: Number(process.env.LEAK_THRESHOLD_CONVENIENCE ?? DEFAULT_LEAK_THRESHOLDS.convenience),
    dining: Number(process.env.LEAK_THRESHOLD_DINING ?? DEFAULT_LEAK_THRESHOLDS.dining)
  };
}
