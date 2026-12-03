import test from 'node:test';
import assert from 'node:assert/strict';

import {
  parseOpenAPI,
  buildBaselinePayload,
  generateNegativeMutations,
} from '../../src/generator/generate-tests.ts';
import { diffOpenAPISpecs } from '../../src/generator/openapi-diff.ts';
import { demoOpenApiSpec } from '../../examples/demo-app/server.ts';

test('parseOpenAPI groups operations by tag and extracts schemas', () => {
  const grouped = parseOpenAPI(demoOpenApiSpec as any);
  assert.ok(grouped['demo-system'], 'Expected demo-system tag');
  assert.ok(grouped['demo-auth'], 'Expected demo-auth tag');
  assert.ok(grouped['demo-tasks'], 'Expected demo-tasks tag');
  assert.equal(grouped['demo-tasks'].length, 3);

  const byIdOp = grouped['demo-tasks'].find((op) => op.path === '/api/tasks/{id}');
  assert.ok(byIdOp);
  assert.deepEqual(byIdOp.pathParams, ['id']);
});

test('buildBaselinePayload resolves defaults and enums', () => {
  const createTaskSchema = demoOpenApiSpec.paths['/api/tasks'].post.requestBody.content['application/json'].schema;
  const payload = buildBaselinePayload(createTaskSchema, demoOpenApiSpec as any);
  assert.equal(payload.title, 'Automated QA Task');
  assert.equal(payload.priority, 'medium');
  assert.equal(payload.completed, false);
});

test('generateNegativeMutations produces required, type, and enum mutations', () => {
  const grouped = parseOpenAPI(demoOpenApiSpec as any);
  const createOp = grouped['demo-tasks'].find((op) => op.method === 'post' && op.path === '/api/tasks')!;
  const mutations = generateNegativeMutations(createOp, demoOpenApiSpec as any);

  assert.ok(mutations.some((m) => m.label.includes('empty payload')));
  assert.ok(mutations.some((m) => m.label.includes('missing required field')));
  assert.ok(mutations.some((m) => m.label.includes('type mismatch on "completed"')));
  assert.ok(mutations.some((m) => m.label.includes('invalid enum value on "priority"')));
});

test('diffOpenAPISpecs detects breaking and non-breaking contract changes', () => {
  const v1 = {
    paths: {
      '/users': {
        get: {
          responses: {
            '200': {
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: { id: { type: 'integer' }, name: { type: 'string' } },
                  },
                },
              },
            },
          },
        },
        post: {
          requestBody: {
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['name'],
                  properties: { name: { type: 'string' } },
                },
              },
            },
          },
        },
      },
      '/legacy': { get: {} },
    },
  };

  const v2 = {
    paths: {
      '/users': {
        get: {
          responses: {
            '200': {
              content: {
                'application/json': {
                  schema: {
                    type: 'object',
                    properties: { id: { type: 'string' } }, // type changed + name removed
                  },
                },
              },
            },
          },
        },
        post: {
          requestBody: {
            content: {
              'application/json': {
                schema: {
                  type: 'object',
                  required: ['name', 'email'], // new required field
                  properties: {
                    name: { type: 'string' },
                    email: { type: 'string' },
                    nickname: { type: 'string' }, // optional addition
                  },
                },
              },
            },
          },
        },
      },
      '/health': { get: {} }, // new endpoint
    },
  };

  const diff = diffOpenAPISpecs(v1, v2);
  assert.equal(diff.hasBreakingChanges, true);
  assert.ok(diff.breaking.some((b) => b.includes('Removed endpoint: GET /legacy')));
  assert.ok(diff.breaking.some((b) => b.includes('new required request field "email"')));
  assert.ok(diff.breaking.some((b) => b.includes('removed response field "name"')));
  assert.ok(diff.breaking.some((b) => b.includes('changed type (integer -> string)')));
  assert.ok(diff.nonBreaking.some((n) => n.includes('Added endpoint: GET /health')));
  assert.ok(diff.nonBreaking.some((n) => n.includes('added optional request field "nickname"')));
});
