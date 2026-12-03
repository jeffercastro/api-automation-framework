/**
 * OpenAPI Breaking-Change Detector
 * =================================
 * Compares two OpenAPI 3.x specifications (previous vs current) to identify
 * breaking contract changes (removed endpoints, new required request fields,
 * changed property types, removed response fields) and non-breaking additions.
 */

export interface OpenAPIDiffResult {
  breaking: string[];
  nonBreaking: string[];
  hasBreakingChanges: boolean;
}

function resolveSchemaRef(schema: any, spec: any): any {
  if (!schema || typeof schema !== 'object') return schema;
  if (!schema.$ref || typeof schema.$ref !== 'string' || !schema.$ref.startsWith('#/')) {
    return schema;
  }
  const parts = schema.$ref.replace('#/', '').split('/');
  let cur = spec;
  for (const p of parts) {
    if (cur && typeof cur === 'object' && p in cur) cur = cur[p];
    else return schema;
  }
  return cur;
}

function extractEndpoints(spec: any): Map<string, any> {
  const map = new Map<string, any>();
  const methods = ['get', 'post', 'put', 'delete', 'patch'];
  for (const [p, item] of Object.entries<any>(spec?.paths || {})) {
    for (const m of methods) {
      if (item?.[m]) {
        map.set(`${m.toUpperCase()} ${p}`, item[m]);
      }
    }
  }
  return map;
}

export function diffOpenAPISpecs(oldSpec: any, newSpec: any): OpenAPIDiffResult {
  const breaking: string[] = [];
  const nonBreaking: string[] = [];

  const oldEndpoints = extractEndpoints(oldSpec);
  const newEndpoints = extractEndpoints(newSpec);

  // 1. Removed or Added Endpoints
  for (const [key] of oldEndpoints) {
    if (!newEndpoints.has(key)) {
      breaking.push(`Removed endpoint: ${key}`);
    }
  }
  for (const [key] of newEndpoints) {
    if (!oldEndpoints.has(key)) {
      nonBreaking.push(`Added endpoint: ${key}`);
    }
  }

  // 2. Compare shared endpoints
  for (const [key, oldOp] of oldEndpoints) {
    const newOp = newEndpoints.get(key);
    if (!newOp) continue;

    // Request body schema comparison
    const oldReqRaw = oldOp.requestBody?.content?.['application/json']?.schema;
    const newReqRaw = newOp.requestBody?.content?.['application/json']?.schema;
    const oldReq = resolveSchemaRef(oldReqRaw, oldSpec);
    const newReq = resolveSchemaRef(newReqRaw, newSpec);

    if (newReq?.properties) {
      const oldRequired = new Set<string>(Array.isArray(oldReq?.required) ? oldReq.required : []);
      const newRequired = new Set<string>(Array.isArray(newReq?.required) ? newReq.required : []);
      const oldProps = oldReq?.properties || {};
      const newProps = newReq.properties || {};

      for (const reqField of newRequired) {
        if (!oldRequired.has(reqField)) {
          breaking.push(`${key}: new required request field "${reqField}"`);
        }
      }

      for (const [propName, newPropRaw] of Object.entries<any>(newProps)) {
        const newProp = resolveSchemaRef(newPropRaw, newSpec);
        if (!(propName in oldProps)) {
          if (!newRequired.has(propName)) {
            nonBreaking.push(`${key}: added optional request field "${propName}"`);
          }
        } else {
          const oldProp = resolveSchemaRef(oldProps[propName], oldSpec);
          if (oldProp?.type && newProp?.type && oldProp.type !== newProp.type) {
            breaking.push(`${key}: request field "${propName}" changed type (${oldProp.type} -> ${newProp.type})`);
          }
        }
      }
    }

    // Response schema comparison (200 or 201)
    const oldRespRaw =
      oldOp.responses?.['200']?.content?.['application/json']?.schema ||
      oldOp.responses?.['201']?.content?.['application/json']?.schema;
    const newRespRaw =
      newOp.responses?.['200']?.content?.['application/json']?.schema ||
      newOp.responses?.['201']?.content?.['application/json']?.schema;

    const oldResp = resolveSchemaRef(oldRespRaw, oldSpec);
    const newResp = resolveSchemaRef(newRespRaw, newSpec);

    if (oldResp?.properties && newResp?.properties) {
      for (const [propName, oldPropRaw] of Object.entries<any>(oldResp.properties)) {
        if (!(propName in newResp.properties)) {
          breaking.push(`${key}: removed response field "${propName}"`);
        } else {
          const oldProp = resolveSchemaRef(oldPropRaw, oldSpec);
          const newProp = resolveSchemaRef(newResp.properties[propName], newSpec);
          if (oldProp?.type && newProp?.type && oldProp.type !== newProp.type) {
            breaking.push(`${key}: response field "${propName}" changed type (${oldProp.type} -> ${newProp.type})`);
          }
        }
      }
      for (const propName of Object.keys(newResp.properties)) {
        if (!(propName in oldResp.properties)) {
          nonBreaking.push(`${key}: added response field "${propName}"`);
        }
      }
    }
  }

  return {
    breaking,
    nonBreaking,
    hasBreakingChanges: breaking.length > 0,
  };
}
