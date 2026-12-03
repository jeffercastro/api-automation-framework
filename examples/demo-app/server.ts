/**
 * Demo Task & Auth API (Zero-Dependency Node HTTP Server)
 * =======================================================
 * Realistic QA target application featuring:
 *   - User Registration & Login (Bearer token auth)
 *   - Protected User Profile & Task CRUD (/api/tasks)
 *   - Strict input validation (400/422), 401/403 auth checks, and 404 handling
 *   - Live OpenAPI 3.0 specification served at GET /openapi.json
 *
 * Run:
 *   node --experimental-strip-types examples/demo-app/server.ts
 */
import * as http from 'http';
import * as crypto from 'crypto';

const PORT = Number(process.env.DEMO_PORT) || 4000;

interface Task {
  id: number;
  title: string;
  priority: 'low' | 'medium' | 'high';
  completed: boolean;
  createdAt: string;
}

const users = new Map<string, { username: string; password: string; role: string }>([
  ['qa_admin', { username: 'qa_admin', password: 'Password123!', role: 'admin' }],
]);

const validTokens = new Map<string, string>([
  ['demo-qa-static-token', 'qa_admin'],
]);

const tasks = new Map<number, Task>([
  [1, { id: 1, title: 'Verify login contract', priority: 'high', completed: false, createdAt: new Date().toISOString() }],
  [2, { id: 2, title: 'Run negative fuzz suite', priority: 'medium', completed: true, createdAt: new Date().toISOString() }],
]);
let nextTaskId = 3;

export const demoOpenApiSpec = {
  openapi: '3.0.3',
  info: {
    title: 'Demo QA Task & Auth API',
    version: '1.0.0',
    description: 'Target REST API with Bearer auth, validation, and CRUD for automated QA testing.',
  },
  servers: [{ url: `http://127.0.0.1:${PORT}` }],
  paths: {
    '/health': {
      get: {
        tags: ['demo-system'],
        summary: 'Health check',
        operationId: 'getHealth',
        responses: {
          '200': {
            description: 'Service is healthy',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['status', 'uptime'],
                  properties: {
                    status: { type: 'string' },
                    uptime: { type: 'number' },
                  },
                },
              },
            },
          },
        },
      },
    },
    '/api/auth/login': {
      post: {
        tags: ['demo-auth'],
        summary: 'Authenticate and receive a Bearer token',
        operationId: 'loginUser',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['username', 'password'],
                properties: {
                  username: { type: 'string', minLength: 3, default: 'qa_admin' },
                  password: { type: 'string', minLength: 6, default: 'Password123!' },
                },
              },
            },
          },
        },
        responses: {
          '200': {
            description: 'Login successful',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['token', 'tokenType', 'username'],
                  properties: {
                    token: { type: 'string' },
                    tokenType: { type: 'string' },
                    username: { type: 'string' },
                  },
                },
              },
            },
          },
        },
      },
    },
    '/api/profile': {
      get: {
        tags: ['demo-auth'],
        summary: 'Get authenticated user profile',
        operationId: 'getProfile',
        responses: {
          '200': {
            description: 'User profile',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['username', 'role'],
                  properties: {
                    username: { type: 'string' },
                    role: { type: 'string' },
                  },
                },
              },
            },
          },
        },
      },
    },
    '/api/tasks': {
      get: {
        tags: ['demo-tasks'],
        summary: 'List all tasks (protected)',
        operationId: 'listTasks',
        responses: {
          '200': {
            description: 'Task list',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['count', 'items'],
                  properties: {
                    count: { type: 'integer' },
                    items: { type: 'array', items: { type: 'object' } },
                  },
                },
              },
            },
          },
        },
      },
      post: {
        tags: ['demo-tasks'],
        summary: 'Create a new task (protected)',
        operationId: 'createTask',
        requestBody: {
          required: true,
          content: {
            'application/json': {
              schema: {
                type: 'object',
                required: ['title', 'priority'],
                properties: {
                  title: { type: 'string', minLength: 3, default: 'Automated QA Task' },
                  priority: { type: 'string', enum: ['low', 'medium', 'high'], default: 'medium' },
                  completed: { type: 'boolean', default: false },
                },
              },
            },
          },
        },
        responses: {
          '201': {
            description: 'Created task',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['id', 'title', 'priority', 'completed'],
                  properties: {
                    id: { type: 'integer' },
                    title: { type: 'string' },
                    priority: { type: 'string' },
                    completed: { type: 'boolean' },
                  },
                },
              },
            },
          },
        },
      },
    },
    '/api/tasks/{id}': {
      get: {
        tags: ['demo-tasks'],
        summary: 'Get a single task by ID (protected)',
        operationId: 'getTaskById',
        parameters: [{ name: 'id', in: 'path', required: true, schema: { type: 'integer' } }],
        responses: {
          '200': {
            description: 'Task details',
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['id', 'title', 'priority', 'completed'],
                  properties: {
                    id: { type: 'integer' },
                    title: { type: 'string' },
                    priority: { type: 'string' },
                    completed: { type: 'boolean' },
                  },
                },
              },
            },
          },
        },
      },
    },
  },
};

function sendJson(res: http.ServerResponse, status: number, body: any): void {
  res.writeHead(status, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify(body));
}

function sendHtml(res: http.ServerResponse, status: number, html: string): void {
  res.writeHead(status, { 'Content-Type': 'text/html; charset=utf-8' });
  res.end(html);
}

const LOGIN_PAGE_HTML = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Demo QA App — Login</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #0b1120; color: #e2e8f0; display: flex; align-items: center; justify-content: center; min-height: 100vh; margin: 0; }
    .card { background: #111827; border: 1px solid #1e293b; border-radius: 16px; padding: 32px; width: 100%; max-width: 380px; box-shadow: 0 20px 40px rgba(0,0,0,0.4); }
    h1 { margin: 0 0 6px; font-size: 22px; color: #10b981; }
    p.sub { margin: 0 0 22px; font-size: 13px; color: #94a3b8; }
    label { display: block; font-size: 12px; color: #cbd5e1; margin-bottom: 6px; text-transform: uppercase; letter-spacing: 0.04em; }
    input { width: 100%; box-sizing: border-box; padding: 10px 12px; border-radius: 10px; border: 1px solid #334155; background: #0f172a; color: #fff; font-size: 14px; margin-bottom: 16px; }
    input:focus { outline: 2px solid #10b981; border-color: transparent; }
    button { width: 100%; padding: 11px; border: none; border-radius: 10px; background: #10b981; color: #052e16; font-weight: 700; font-size: 14px; cursor: pointer; }
    button:hover { background: #34d399; }
    .error { display: none; margin-top: 14px; padding: 10px 12px; border-radius: 10px; background: rgba(244,63,94,0.15); border: 1px solid rgba(244,63,94,0.35); color: #fda4af; font-size: 13px; }
    .hint { margin-top: 18px; font-size: 11px; color: #64748b; text-align: center; }
  </style>
</head>
<body>
  <div class="card">
    <h1>Demo QA Portal</h1>
    <p class="sub">Inicia sesión para gestionar tus tareas</p>
    <form id="login-form" novalidate>
      <label for="username">Usuario</label>
      <input id="username" name="username" type="text" placeholder="qa_admin" autocomplete="username" />
      <label for="password">Contraseña</label>
      <input id="password" name="password" type="password" placeholder="••••••••" autocomplete="current-password" />
      <button id="btn-login" type="submit">Iniciar Sesión</button>
    </form>
    <div id="login-error" class="error" role="alert"></div>
    <div class="hint">Demo user: <code>qa_admin</code> / <code>Password123!</code></div>
  </div>
  <script>
    const form = document.getElementById('login-form');
    const errBox = document.getElementById('login-error');
    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      errBox.style.display = 'none';
      const username = document.getElementById('username').value.trim();
      const password = document.getElementById('password').value;
      if (!username || !password) {
        errBox.textContent = 'Debes ingresar usuario y contraseña.';
        errBox.style.display = 'block';
        return;
      }
      try {
        const resp = await fetch('/api/auth/login', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password }),
        });
        const data = await resp.json();
        if (!resp.ok) {
          errBox.textContent = data.error || 'Error de autenticación';
          errBox.style.display = 'block';
          return;
        }
        localStorage.setItem('qa_token', data.token);
        localStorage.setItem('qa_user', data.username);
        window.location.href = '/app';
      } catch (err) {
        errBox.textContent = 'Error de red: ' + err.message;
        errBox.style.display = 'block';
      }
    });
  </script>
</body>
</html>`;

const APP_PAGE_HTML = `<!DOCTYPE html>
<html lang="es">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Demo QA App — Dashboard</title>
  <style>
    body { font-family: system-ui, -apple-system, sans-serif; background: #0b1120; color: #e2e8f0; max-width: 760px; margin: 40px auto; padding: 0 20px; }
    .top { display: flex; justify-content: space-between; align-items: center; border-bottom: 1px solid #1e293b; padding-bottom: 16px; margin-bottom: 24px; }
    h1 { margin: 0; font-size: 22px; color: #10b981; }
    button { padding: 8px 14px; border-radius: 8px; border: 1px solid #334155; background: #1e293b; color: #fff; cursor: pointer; }
    .card { background: #111827; border: 1px solid #1e293b; border-radius: 14px; padding: 20px; }
    .task { padding: 10px 0; border-bottom: 1px solid #1e293b; display: flex; justify-content: space-between; }
  </style>
</head>
<body>
  <div class="top">
    <div>
      <h1 id="welcome-title">Bienvenido</h1>
      <small id="session-status" style="color:#94a3b8">Sesión autenticada</small>
    </div>
    <button id="btn-logout">Cerrar Sesión</button>
  </div>
  <div class="card">
    <h2 style="margin-top:0;font-size:16px">Mis Tareas</h2>
    <div id="tasks-list">Cargando tareas...</div>
  </div>
  <script>
    const token = localStorage.getItem('qa_token');
    const user = localStorage.getItem('qa_user');
    if (!token) {
      window.location.href = '/login';
    } else {
      document.getElementById('welcome-title').textContent = 'Bienvenido, ' + (user || 'Usuario');
      fetch('/api/tasks', { headers: { Authorization: 'Bearer ' + token } })
        .then(r => r.json())
        .then(data => {
          const list = document.getElementById('tasks-list');
          list.innerHTML = (data.items || []).map(t => '<div class="task"><span>' + t.title + '</span><small>' + t.priority + '</small></div>').join('');
        });
    }
    document.getElementById('btn-logout').addEventListener('click', () => {
      localStorage.removeItem('qa_token');
      localStorage.removeItem('qa_user');
      window.location.href = '/login';
    });
  </script>
</body>
</html>`;

function readJsonBody(req: http.IncomingMessage): Promise<any> {
  return new Promise((resolve, reject) => {
    let raw = '';
    req.on('data', (chunk) => (raw += chunk));
    req.on('end', () => {
      if (!raw.trim()) return resolve({});
      try {
        resolve(JSON.parse(raw));
      } catch {
        reject(new Error('Invalid JSON'));
      }
    });
  });
}

function authenticate(req: http.IncomingMessage): string | null {
  const auth = req.headers['authorization'];
  if (!auth || !auth.startsWith('Bearer ')) return null;
  const token = auth.slice('Bearer '.length).trim();
  return validTokens.get(token) || null;
}

export function createDemoServer(): http.Server {
  return http.createServer(async (req, res) => {
    const url = new URL(req.url || '/', `http://127.0.0.1:${PORT}`);
    const pathname = url.pathname;
    const method = (req.method || 'GET').toUpperCase();

    if (method === 'GET' && pathname === '/health') {
      return sendJson(res, 200, { status: 'ok', uptime: process.uptime() });
    }

    if (method === 'GET' && (pathname === '/login' || pathname === '/')) {
      return sendHtml(res, 200, LOGIN_PAGE_HTML);
    }

    if (method === 'GET' && pathname === '/app') {
      return sendHtml(res, 200, APP_PAGE_HTML);
    }

    if (method === 'GET' && pathname === '/openapi.json') {
      return sendJson(res, 200, demoOpenApiSpec);
    }

    if (method === 'POST' && pathname === '/api/auth/login') {
      let body: any;
      try {
        body = await readJsonBody(req);
      } catch {
        return sendJson(res, 400, { error: 'Malformed JSON body' });
      }
      if (!body || typeof body.username !== 'string' || typeof body.password !== 'string') {
        return sendJson(res, 422, { error: 'username and password strings are required' });
      }
      if (body.username.length < 3 || body.password.length < 6) {
        return sendJson(res, 422, { error: 'username/password too short' });
      }
      const user = users.get(body.username);
      if (!user || user.password !== body.password) {
        return sendJson(res, 401, { error: 'Invalid credentials' });
      }
      const token = crypto.randomBytes(16).toString('hex');
      validTokens.set(token, user.username);
      return sendJson(res, 200, { token, tokenType: 'Bearer', username: user.username });
    }

    // Protected routes
    const authedUser = authenticate(req);
    if (!authedUser) {
      return sendJson(res, 401, { error: 'Unauthorized: valid Bearer token required' });
    }

    if (method === 'GET' && pathname === '/api/profile') {
      const u = users.get(authedUser)!;
      return sendJson(res, 200, { username: u.username, role: u.role });
    }

    if (method === 'GET' && pathname === '/api/tasks') {
      const list = Array.from(tasks.values());
      return sendJson(res, 200, { count: list.length, items: list });
    }

    if (method === 'POST' && pathname === '/api/tasks') {
      let body: any;
      try {
        body = await readJsonBody(req);
      } catch {
        return sendJson(res, 400, { error: 'Malformed JSON body' });
      }
      if (typeof body.title !== 'string' || body.title.trim().length < 3) {
        return sendJson(res, 422, { error: 'title must be a string with at least 3 characters' });
      }
      if (!['low', 'medium', 'high'].includes(body.priority)) {
        return sendJson(res, 422, { error: 'priority must be one of: low, medium, high' });
      }
      if (body.completed !== undefined && typeof body.completed !== 'boolean') {
        return sendJson(res, 422, { error: 'completed must be a boolean' });
      }
      const task: Task = {
        id: nextTaskId++,
        title: body.title.trim(),
        priority: body.priority,
        completed: Boolean(body.completed),
        createdAt: new Date().toISOString(),
      };
      tasks.set(task.id, task);
      return sendJson(res, 201, task);
    }

    const taskMatch = pathname.match(/^\/api\/tasks\/([^/]+)$/);
    if (method === 'GET' && taskMatch) {
      const id = Number(taskMatch[1]);
      if (!Number.isInteger(id) || id <= 0) {
        return sendJson(res, 400, { error: 'Task ID must be a positive integer' });
      }
      const found = tasks.get(id);
      if (!found) {
        return sendJson(res, 404, { error: `Task ${id} not found` });
      }
      return sendJson(res, 200, found);
    }

    return sendJson(res, 404, { error: 'Route not found' });
  });
}

if (import.meta.url === `file://${process.argv[1].replace(/\\/g, '/')}` || process.argv[1]?.endsWith('server.ts')) {
  const server = createDemoServer();
  server.listen(PORT, '127.0.0.1', () => {
    console.log(`Demo Task & Auth API running at http://127.0.0.1:${PORT}`);
    console.log(`OpenAPI spec available at http://127.0.0.1:${PORT}/openapi.json`);
  });
}
