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
