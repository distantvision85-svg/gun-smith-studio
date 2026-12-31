import { resolveStockDimensions } from '../config/stock-schemas.js?v=144';

const API_BASE = location.hostname.endsWith('github.io')
  ? 'https://apps-backend-659234514529.us-west1.run.app'
  : '';

async function postJson(path, payload, authHeader = null) {
  const headers = { 'Content-Type': 'application/json' };
  const tok = (authHeader || localStorage.getItem('gss_api_token') || '').trim();
  if (tok) headers['Authorization'] = /^(Bearer|Basic)\s/i.test(tok) ? tok : `Bearer ${tok}`;
  const resp = await fetch(`${API_BASE}${path}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(payload),
  });
  const data = await resp.json().catch(() => ({ ok: false, error: `HTTP ${resp.status}` }));
  if (resp.status === 401) throw new Error(tok ? 'HTTP 401: token rejected by apps-backend' : 'HTTP 401: set Cloud Run Token in Settings (gear icon)');
  if (!resp.ok) throw new Error((data.error || `HTTP ${resp.status}`) + (data.detail ? ` — ${data.detail}` : ''));
  return data;
}

export async function designStock(prompt, actionDatums = {}, opts = {}) {
  const res = await postJson('/api/stock/design', {
    prompt,
    category: opts.category || null,
    action_datums: actionDatums,
    auto_repair: opts.autoRepair ?? true,
    model: opts.model || 'gemini-2.5-flash',
  }, opts.authHeader);
  return {
    ...res,
    resolved: res.spec ? resolveStockDimensions(res.spec, actionDatums) : null,
  };
}

export async function auditStock(spec, actionDatums = {}, opts = {}) {
  return postJson('/api/stock/audit', {
    spec,
    action_datums: actionDatums,
    auto_repair: opts.autoRepair ?? true,
  }, opts.authHeader);
}

export async function compileStockSpec(spec, actionDatums = {}, opts = {}) {
  return postJson('/api/cad/compile', {
    formats: opts.formats || ['glb'],
    inline_glb: true,
    recipe: { ...actionDatums, stock_spec: spec },
  }, opts.authHeader);
}

if (typeof window !== 'undefined') {
  window.GSSStockDesigner = { designStock, auditStock, compileStockSpec, resolveStockDimensions };
}
