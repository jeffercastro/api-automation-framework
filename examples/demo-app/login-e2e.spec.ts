/**
 * Automated Login UI E2E Tests with Step-by-Step Screenshots & Error Moment Tracking
 * ====================================================================================
 * Runs against the local Demo QA Portal (/login -> /app), captures a screenshot at every
 * step, logs structured results with an in-page screenshot modal, and pinpoints the
 * exact step & timestamp on failure.
 */
import * as fs from 'fs';
import * as path from 'path';
import { test, expect, Page, TestInfo } from '@playwright/test';

interface StepLog {
  testId: string;
  testTitle: string;
  stepNumber: number;
  stepName: string;
  status: 'PASS' | 'FAIL';
  timestamp: string;
  durationMs: number;
  screenshotPath: string;
  errorMessage?: string;
}

const simulateFail = process.env.DEMO_SIMULATE_FAIL === '1';
const REPORT_DIR = path.resolve(process.cwd(), 'demo-ui-reports');
const SCREENSHOT_DIR = path.join(REPORT_DIR, 'screenshots');
const allLogs: StepLog[] = [];

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

async function runTrackedStep(
  page: Page,
  testInfo: TestInfo,
  testId: string,
  stepNumber: number,
  stepName: string,
  action: () => Promise<void>
): Promise<void> {
  const start = Date.now();
  const timestamp = new Date().toISOString();
  fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });

  await test.step(`Paso ${stepNumber}: ${stepName}`, async () => {
    try {
      await action();
      const shotName = `${testId}-paso-${stepNumber}.png`;
      const shotPath = path.join(SCREENSHOT_DIR, shotName);
      await page.screenshot({ path: shotPath, fullPage: true });
      await testInfo.attach(`Paso ${stepNumber} - ${stepName}`, {
        path: shotPath,
        contentType: 'image/png',
      });

      allLogs.push({
        testId,
        testTitle: testInfo.title,
        stepNumber,
        stepName,
        status: 'PASS',
        timestamp,
        durationMs: Date.now() - start,
        screenshotPath: `screenshots/${shotName}`,
      });
    } catch (err: any) {
      const shotName = `${testId}-ERROR-paso-${stepNumber}.png`;
      const shotPath = path.join(SCREENSHOT_DIR, shotName);
      await page.screenshot({ path: shotPath, fullPage: true }).catch(() => {});
      await testInfo.attach(`ERROR en Paso ${stepNumber} - ${stepName}`, {
        path: shotPath,
        contentType: 'image/png',
      }).catch(() => {});

      const errMsg = err?.message || String(err);
      console.error(`[ERROR DETECTADO] Test=${testId} | Paso ${stepNumber}: "${stepName}" | Hora=${timestamp} | Detalle=${errMsg}`);

      allLogs.push({
        testId,
        testTitle: testInfo.title,
        stepNumber,
        stepName,
        status: 'FAIL',
        timestamp,
        durationMs: Date.now() - start,
        screenshotPath: `screenshots/${shotName}`,
        errorMessage: errMsg,
      });

      throw new Error(`Fallo en Paso ${stepNumber} ("${stepName}") a las ${timestamp}: ${errMsg}`);
    }
  });
}

test.afterAll(() => {
  fs.mkdirSync(REPORT_DIR, { recursive: true });

  const jsonName = simulateFail ? 'login-qa-results-with-error.json' : 'login-qa-results.json';
  const htmlName = simulateFail ? 'login-qa-results-with-error.html' : 'login-qa-results.html';

  fs.writeFileSync(path.join(REPORT_DIR, jsonName), JSON.stringify(allLogs, null, 2), 'utf-8');

  const passCount = allLogs.filter((l) => l.status === 'PASS').length;
  const failLogs = allLogs.filter((l) => l.status === 'FAIL');
  const failCount = failLogs.length;

  const failureBanner = failCount > 0
    ? `<div class="alert-fail">
         <strong>⚠️ Se detectaron ${failCount} fallo(s) durante la ejecución:</strong>
         <ul>
           ${failLogs.map((f) => `<li><strong>${escapeHtml(f.testId)} — Paso ${f.stepNumber} (${escapeHtml(f.stepName)})</strong> a las <code>${escapeHtml(f.timestamp)}</code>: ${escapeHtml(f.errorMessage || '')}</li>`).join('')}
         </ul>
       </div>`
    : `<div class="alert-pass">✅ Todos los pasos ejecutados finalizaron exitosamente sin errores.</div>`;

  const rows = allLogs
    .map(
      (l) => `
      <tr class="${l.status === 'FAIL' ? 'row-fail' : ''}">
        <td><strong>${escapeHtml(l.testId)}</strong></td>
        <td>Paso ${l.stepNumber}: ${escapeHtml(l.stepName)}</td>
        <td><span class="badge ${l.status === 'PASS' ? 'pass' : 'fail'}">${l.status}</span></td>
        <td>${l.durationMs} ms</td>
        <td>${escapeHtml(l.timestamp)}</td>
        <td>
          <button type="button" class="btn-shot" onclick="openShot('${escapeHtml(l.screenshotPath)}', '${escapeHtml(l.testId)} — Paso ${l.stepNumber}: ${escapeHtml(l.stepName)}')">
            🔍 Ver captura
          </button>
        </td>
        <td class="err">${l.errorMessage ? escapeHtml(l.errorMessage) : '-'}</td>
      </tr>`
    )
    .join('');

  const html = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <title>Reporte QA Login E2E${simulateFail ? ' (Con Fallo)' : ''}</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #0b1120; color: #e2e8f0; max-width: 1180px; margin: 32px auto; padding: 0 20px; }
    h1 { color: #10b981; margin-bottom: 4px; }
    .kpis { display: grid; grid-template-columns: repeat(auto-fit, minmax(170px, 1fr)); gap: 14px; margin: 18px 0; }
    .kpi { background: #111827; border: 1px solid #1e293b; border-radius: 12px; padding: 14px 18px; }
    .kpi small { color: #94a3b8; text-transform: uppercase; font-size: 11px; display: block; }
    .kpi strong { font-size: 22px; color: #fff; margin-top: 4px; display: block; }
    .alert-pass { background: rgba(16,185,129,0.12); border: 1px solid rgba(16,185,129,0.35); color: #6ee7b7; padding: 14px 16px; border-radius: 12px; margin-bottom: 18px; font-size: 13px; }
    .alert-fail { background: rgba(244,63,94,0.12); border: 1px solid rgba(244,63,94,0.35); color: #fda4af; padding: 14px 16px; border-radius: 12px; margin-bottom: 18px; font-size: 13px; }
    .alert-fail ul { margin: 8px 0 0 18px; padding: 0; }
    table { width: 100%; border-collapse: collapse; background: #111827; border-radius: 12px; overflow: hidden; font-size: 13px; border: 1px solid #1e293b; }
    th, td { padding: 10px 12px; border-bottom: 1px solid #1e293b; text-align: left; }
    th { background: #0f172a; color: #94a3b8; text-transform: uppercase; font-size: 11px; }
    .badge { padding: 3px 9px; border-radius: 999px; font-weight: 700; font-size: 11px; }
    .pass { background: rgba(16,185,129,0.15); color: #34d399; }
    .fail { background: rgba(244,63,94,0.2); color: #fb7185; }
    .row-fail { background: rgba(244,63,94,0.08); }
    .err { color: #fda4af; max-width: 300px; word-break: break-word; font-size: 12px; }
    .btn-shot { background: #1e293b; color: #38bdf8; border: 1px solid #334155; border-radius: 8px; padding: 5px 10px; font-size: 12px; cursor: pointer; font-weight: 600; }
    .btn-shot:hover { background: #334155; color: #fff; }
    .modal-backdrop { display: none; position: fixed; inset: 0; background: rgba(2, 6, 23, 0.85); backdrop-filter: blur(4px); z-index: 999; align-items: center; justify-content: center; padding: 24px; }
    .modal-backdrop.open { display: flex; }
    .modal-box { background: #111827; border: 1px solid #334155; border-radius: 16px; max-width: 920px; width: 100%; overflow: hidden; box-shadow: 0 25px 60px rgba(0,0,0,0.65); }
    .modal-header { display: flex; justify-content: space-between; align-items: center; padding: 14px 18px; border-bottom: 1px solid #1e293b; background: #0f172a; }
    .modal-title { font-weight: 600; font-size: 14px; color: #f8fafc; }
    .modal-close { background: #f43f5e; color: #fff; border: none; border-radius: 8px; padding: 6px 12px; font-weight: 700; cursor: pointer; font-size: 12px; }
    .modal-close:hover { background: #e11d48; }
    .modal-body { padding: 16px; text-align: center; background: #020617; max-height: 80vh; overflow: auto; }
    .modal-body img { max-width: 100%; border-radius: 8px; border: 1px solid #1e293b; }
  </style>
</head>
<body>
  <h1>Reporte de Pruebas Automatizadas — Login E2E</h1>
  <p style="color:#94a3b8">Registro paso a paso con visor de capturas integrado y punto exacto de fallo.</p>

  <div class="kpis">
    <div class="kpi"><small>Pasos Ejecutados</small><strong>${allLogs.length}</strong></div>
    <div class="kpi"><small>Exitosos</small><strong style="color:#34d399">${passCount}</strong></div>
    <div class="kpi"><small>Fallidos</small><strong style="color:${failCount > 0 ? '#fb7185' : '#94a3b8'}">${failCount}</strong></div>
  </div>

  ${failureBanner}

  <table>
    <thead>
      <tr>
        <th>Caso</th>
        <th>Paso Ejecutado</th>
        <th>Estado</th>
        <th>Duración</th>
        <th>Momento (UTC)</th>
        <th>Captura</th>
        <th>Detalle de Error</th>
      </tr>
    </thead>
    <tbody>${rows}</tbody>
  </table>

  <div id="shot-modal" class="modal-backdrop" onclick="if (event.target === this) closeShot()">
    <div class="modal-box">
      <div class="modal-header">
        <span id="modal-title" class="modal-title">Captura de Pantalla</span>
        <button type="button" class="modal-close" onclick="closeShot()">✕ Cerrar</button>
      </div>
      <div class="modal-body">
        <img id="modal-img" src="" alt="Captura del paso" />
      </div>
    </div>
  </div>

  <script>
    function openShot(src, title) {
      document.getElementById('modal-img').src = src;
      document.getElementById('modal-title').textContent = title;
      document.getElementById('shot-modal').classList.add('open');
    }
    function closeShot() {
      document.getElementById('shot-modal').classList.remove('open');
      document.getElementById('modal-img').src = '';
    }
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeShot(); });
  </script>
</body>
</html>`;
  fs.writeFileSync(path.join(REPORT_DIR, htmlName), html, 'utf-8');
});

test.describe('Login QA E2E — Capturas y Trazabilidad de Errores', () => {
  test('TC-01: Login exitoso redirige al dashboard y carga tareas', async ({ page }, testInfo) => {
    await runTrackedStep(page, testInfo, 'TC-01', 1, 'Abrir página de Login', async () => {
      await page.goto('/login');
      await expect(page.locator('#login-form')).toBeVisible();
    });

    await runTrackedStep(page, testInfo, 'TC-01', 2, 'Ingresar credenciales válidas (qa_admin)', async () => {
      await page.fill('#username', 'qa_admin');
      await page.fill('#password', 'Password123!');
    });

    await runTrackedStep(page, testInfo, 'TC-01', 3, 'Hacer clic en Iniciar Sesión y validar Dashboard', async () => {
      await page.click('#btn-login');
      await expect(page).toHaveURL(/\/app/);
      await expect(page.locator('#welcome-title')).toContainText('Bienvenido, qa_admin');
      await expect(page.locator('#tasks-list .task').first()).toBeVisible();
    });
  });

  test('TC-02: Login con contraseña incorrecta muestra error y bloquea acceso', async ({ page }, testInfo) => {
    await runTrackedStep(page, testInfo, 'TC-02', 1, 'Abrir página de Login', async () => {
      await page.goto('/login');
      await expect(page.locator('#btn-login')).toBeVisible();
    });

    await runTrackedStep(page, testInfo, 'TC-02', 2, 'Ingresar contraseña incorrecta', async () => {
      await page.fill('#username', 'qa_admin');
      await page.fill('#password', 'ClaveIncorrecta999');
    });

    await runTrackedStep(page, testInfo, 'TC-02', 3, 'Enviar formulario y verificar mensaje de error', async () => {
      await page.click('#btn-login');
      await expect(page.locator('#login-error')).toBeVisible();
      await expect(page.locator('#login-error')).toContainText('Invalid credentials');
      await expect(page).toHaveURL(/\/login/);
    });
  });

  test('TC-03: Validación de campos vacíos muestra alerta sin navegar', async ({ page }, testInfo) => {
    await runTrackedStep(page, testInfo, 'TC-03', 1, 'Abrir página de Login', async () => {
      await page.goto('/login');
    });

    await runTrackedStep(page, testInfo, 'TC-03', 2, 'Hacer clic en Iniciar Sesión con campos vacíos', async () => {
      await page.click('#btn-login');
      await expect(page.locator('#login-error')).toBeVisible();
      await expect(page.locator('#login-error')).toContainText('Debes ingresar usuario y contraseña.');
    });
  });

  if (simulateFail) {
    test('TC-04 (Fallo Intencional): Simulación de fallo en validación de sesión', async ({ page }, testInfo) => {
      await runTrackedStep(page, testInfo, 'TC-04', 1, 'Abrir página de Login', async () => {
        await page.goto('/login');
        await expect(page.locator('#login-form')).toBeVisible();
      });

      await runTrackedStep(page, testInfo, 'TC-04', 2, 'Ingresar usuario inexistente para provocar fallo', async () => {
        await page.fill('#username', 'usuario_fantasma');
        await page.fill('#password', 'ClaveErronea123');
      });

      await runTrackedStep(page, testInfo, 'TC-04', 3, 'Validar redirección esperada al Dashboard (falla a propósito)', async () => {
        await page.click('#btn-login');
        await expect(page, 'Se esperaba redirección a /app pero el login fue rechazado').toHaveURL(/\/app/, { timeout: 2000 });
      });
    });
  }
});
