/**
 * Lightweight Concurrent Load & Latency Benchmark Runner
 * ======================================================
 * Executes batched concurrent API requests, computes throughput (RPS),
 * percentile latencies (P50, P95, P99), 5xx/network error rates, and
 * generates a self-contained visual HTML dashboard in perf-report/index.html.
 */
import * as fs from 'fs';
import * as path from 'path';
import { APIResponse } from '@playwright/test';

export interface BenchmarkOptions {
  label: string;
  concurrency?: number;
  iterations?: number;
  slaMs?: number;
  executeRequest: () => Promise<APIResponse>;
}

export interface BenchmarkMetrics {
  label: string;
  iterations: number;
  concurrency: number;
  slaMs: number;
  totalDurationMs: number;
  rps: number;
  minMs: number;
  avgMs: number;
  p50Ms: number;
  p95Ms: number;
  p99Ms: number;
  maxMs: number;
  serverErrors: number;
  errorRatePct: number;
  passed: boolean;
  timestamp: string;
}

function percentile(sorted: number[], p: number): number {
  if (sorted.length === 0) return 0;
  const idx = Math.ceil((p / 100) * sorted.length) - 1;
  return sorted[Math.max(0, Math.min(idx, sorted.length - 1))];
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function persistAndRenderPerfReport(metrics: BenchmarkMetrics): void {
  try {
    const reportDir = path.resolve(process.cwd(), 'perf-report');
    fs.mkdirSync(reportDir, { recursive: true });
    const jsonPath = path.join(reportDir, 'perf-results.json');
    const htmlPath = path.join(reportDir, 'index.html');

    let records: BenchmarkMetrics[] = [];
    if (fs.existsSync(jsonPath)) {
      const stat = fs.statSync(jsonPath);
      const ageMs = Date.now() - stat.mtimeMs;
      // Start fresh if previous run is older than 2 minutes
      if (ageMs < 120_000) {
        try {
          records = JSON.parse(fs.readFileSync(jsonPath, 'utf-8'));
        } catch {
          records = [];
        }
      }
    }

    const existingIdx = records.findIndex((r) => r.label === metrics.label);
    if (existingIdx >= 0) {
      records[existingIdx] = metrics;
    } else {
      records.push(metrics);
    }

    fs.writeFileSync(jsonPath, JSON.stringify(records, null, 2), 'utf-8');

    const totalReqs = records.reduce((s, r) => s + r.iterations, 0);
    const avgRps = (records.reduce((s, r) => s + r.rps, 0) / Math.max(1, records.length)).toFixed(1);
    const maxP95 = Math.max(...records.map((r) => r.p95Ms)).toFixed(2);
    const passedCount = records.filter((r) => r.passed).length;

    const labelsJson = JSON.stringify(records.map((r) => r.label));
    const p50Json = JSON.stringify(records.map((r) => r.p50Ms));
    const p95Json = JSON.stringify(records.map((r) => r.p95Ms));
    const rpsJson = JSON.stringify(records.map((r) => r.rps));

    const rowsHtml = records
      .map(
        (r) => `
      <tr>
        <td class="mono font-bold">${escapeHtml(r.label)}</td>
        <td>${r.concurrency} / ${r.iterations}</td>
        <td class="mono text-cyan">${r.rps}</td>
        <td class="mono">${r.minMs}ms</td>
        <td class="mono">${r.p50Ms}ms</td>
        <td class="mono ${r.p95Ms > r.slaMs ? 'text-rose' : 'text-emerald'}">${r.p95Ms}ms</td>
        <td class="mono">${r.p99Ms}ms</td>
        <td class="mono ${r.errorRatePct > 0 ? 'text-rose' : 'text-emerald'}">${r.errorRatePct}%</td>
        <td><span class="badge ${r.passed ? 'badge-pass' : 'badge-fail'}">${r.passed ? 'PASS' : 'FAIL'}</span></td>
      </tr>`
      )
      .join('');

    const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>API Performance & Load Benchmark Report</title>
  <script src="https://cdn.jsdelivr.net/npm/chart.js@4.4.1/dist/chart.umd.min.js"></script>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #0b1120; color: #e2e8f0; max-width: 1200px; margin: 32px auto; padding: 0 20px; }
    .header { display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px; border-bottom: 1px solid #1e293b; padding-bottom: 16px; }
    h1 { margin: 0; font-size: 24px; color: #10b981; }
    .sub { color: #94a3b8; font-size: 13px; margin-top: 4px; }
    .kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 16px; margin-bottom: 24px; }
    .card { background: #111827; border: 1px solid #1e293b; border-radius: 14px; padding: 18px 20px; }
    .card small { color: #94a3b8; text-transform: uppercase; font-size: 11px; letter-spacing: 0.05em; display: block; }
    .card strong { font-size: 24px; color: #fff; margin-top: 6px; display: block; }
    .charts { display: grid; grid-template-columns: repeat(auto-fit, minmax(460px, 1fr)); gap: 20px; margin-bottom: 24px; }
    .chart-box { height: 290px; }
    table { width: 100%; border-collapse: collapse; font-size: 13px; }
    th, td { padding: 11px 14px; border-bottom: 1px solid #1e293b; text-align: left; }
    th { color: #94a3b8; font-size: 11px; text-transform: uppercase; background: #0f172a; }
    .mono { font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }
    .font-bold { font-weight: 600; color: #f8fafc; }
    .text-emerald { color: #10b981; }
    .text-rose { color: #f43f5e; }
    .text-cyan { color: #38bdf8; }
    .badge { padding: 3px 10px; border-radius: 999px; font-size: 11px; font-weight: 600; }
    .badge-pass { background: rgba(16,185,129,0.15); color: #34d399; border: 1px solid rgba(16,185,129,0.3); }
    .badge-fail { background: rgba(244,63,94,0.15); color: #fb7185; border: 1px solid rgba(244,63,94,0.3); }
  </style>
</head>
<body>
  <div class="header">
    <div>
      <h1>API Performance & Load Benchmark Report</h1>
      <div class="sub">Generated by API Automation Framework • Updated ${new Date().toISOString()}</div>
    </div>
    <span class="badge ${passedCount === records.length ? 'badge-pass' : 'badge-fail'}">${passedCount}/${records.length} Endpoints Passed</span>
  </div>

  <div class="kpis">
    <div class="card"><small>Endpoints Benchmarked</small><strong>${records.length}</strong></div>
    <div class="card"><small>Total Requests Sent</small><strong>${totalReqs}</strong></div>
    <div class="card"><small>Average Throughput</small><strong class="text-cyan">${avgRps} RPS</strong></div>
    <div class="card"><small>Worst P95 Latency</small><strong>${maxP95} ms</strong></div>
  </div>

  <div class="charts">
    <div class="card">
      <small style="margin-bottom:10px">Latency Percentiles (P50 vs P95 ms)</small>
      <div class="chart-box"><canvas id="latencyChart"></canvas></div>
    </div>
    <div class="card">
      <small style="margin-bottom:10px">Throughput (Requests / Second)</small>
      <div class="chart-box"><canvas id="rpsChart"></canvas></div>
    </div>
  </div>

  <div class="card" style="padding:0;overflow-x:auto;">
    <table>
      <thead>
        <tr>
          <th>Endpoint</th>
          <th>Conc. / Reqs</th>
          <th>Throughput (RPS)</th>
          <th>Min</th>
          <th>P50</th>
          <th>P95</th>
          <th>P99</th>
          <th>Error Rate</th>
          <th>Status</th>
        </tr>
      </thead>
      <tbody>${rowsHtml}</tbody>
    </table>
  </div>

  <script>
    const labels = ${labelsJson};
    new Chart(document.getElementById('latencyChart'), {
      type: 'bar',
      data: {
        labels,
        datasets: [
          { label: 'P50 (ms)', data: ${p50Json}, backgroundColor: '#38bdf8' },
          { label: 'P95 (ms)', data: ${p95Json}, backgroundColor: '#a855f7' }
        ]
      },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { labels: { color: '#cbd5e1' } } }, scales: { x: { ticks: { color: '#64748b' } }, y: { ticks: { color: '#64748b' } } } }
    });
    new Chart(document.getElementById('rpsChart'), {
      type: 'bar',
      data: {
        labels,
        datasets: [{ label: 'RPS', data: ${rpsJson}, backgroundColor: '#10b981' }]
      },
      options: { responsive: true, maintainAspectRatio: false, plugins: { legend: { display: false } }, scales: { x: { ticks: { color: '#64748b' } }, y: { ticks: { color: '#64748b' } } } }
    });
  </script>
</body>
</html>`;

    fs.writeFileSync(htmlPath, html, 'utf-8');
  } catch (err) {
    console.warn('[PERF REPORT WARN] Could not write perf-report/index.html:', err);
  }
}

/**
 * Run a concurrent load benchmark using a worker-pool pattern.
 */
export async function runLoadBenchmark(opts: BenchmarkOptions): Promise<BenchmarkMetrics> {
  const concurrency = Math.max(1, opts.concurrency ?? (Number(process.env.PERF_CONCURRENCY) || 5));
  const iterations = Math.max(1, opts.iterations ?? (Number(process.env.PERF_ITERATIONS) || 20));
  const slaMs = opts.slaMs ?? (Number(process.env.PERF_P95_SLA_MS) || 2500);

  const latencies: number[] = [];
  let serverErrors = 0;
  let nextIdx = 0;

  const suiteStart = performance.now();

  async function worker(): Promise<void> {
    while (true) {
      const current = nextIdx++;
      if (current >= iterations) break;

      const reqStart = performance.now();
      try {
        const resp = await opts.executeRequest();
        const elapsed = performance.now() - reqStart;
        latencies.push(elapsed);
        if (resp.status() >= 500) {
          if (serverErrors === 0) console.warn(`[PERF WARN] ${opts.label} returned HTTP ${resp.status()}`);
          serverErrors++;
        }
      } catch (err: any) {
        const elapsed = performance.now() - reqStart;
        latencies.push(elapsed);
        if (serverErrors === 0) console.warn(`[PERF ERR] ${opts.label} threw:`, err?.message || err);
        serverErrors++;
      }
    }
  }

  const workers = Array.from({ length: Math.min(concurrency, iterations) }, () => worker());
  await Promise.all(workers);

  const totalDurationMs = Math.max(1, performance.now() - suiteStart);
  const sorted = [...latencies].sort((a, b) => a - b);
  const sum = sorted.reduce((acc, v) => acc + v, 0);

  const p95Ms = Number(percentile(sorted, 95).toFixed(2));
  const errorRatePct = Number(((serverErrors / iterations) * 100).toFixed(2));

  const metrics: BenchmarkMetrics = {
    label: opts.label,
    iterations,
    concurrency,
    slaMs,
    totalDurationMs: Number(totalDurationMs.toFixed(1)),
    rps: Number(((iterations / totalDurationMs) * 1000).toFixed(2)),
    minMs: Number((sorted[0] ?? 0).toFixed(2)),
    avgMs: Number((sum / Math.max(1, sorted.length)).toFixed(2)),
    p50Ms: Number(percentile(sorted, 50).toFixed(2)),
    p95Ms,
    p99Ms: Number(percentile(sorted, 99).toFixed(2)),
    maxMs: Number((sorted[sorted.length - 1] ?? 0).toFixed(2)),
    serverErrors,
    errorRatePct,
    passed: errorRatePct === 0 && p95Ms < slaMs,
    timestamp: new Date().toISOString(),
  };

  console.log(
    `[PERF] ${metrics.label} | ${metrics.iterations} reqs (c=${metrics.concurrency}) | ` +
      `RPS=${metrics.rps} | P50=${metrics.p50Ms}ms | P95=${metrics.p95Ms}ms | P99=${metrics.p99Ms}ms | Err=${metrics.errorRatePct}%`
  );

  persistAndRenderPerfReport(metrics);

  return metrics;
}
