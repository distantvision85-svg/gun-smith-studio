function mountAIStockDesignerPanel() {
  if (document.getElementById('gss-ai-btn')) return;
  const b = document.createElement('button');
  b.id = 'gss-ai-btn'; b.textContent = 'AI Stock Designer';
  b.style.cssText = 'position:fixed;right:14px;bottom:14px;z-index:9999;background:#1d4ed8;color:#fff;border:1px solid #3b82f6;border-radius:8px;padding:8px 12px;font:600 12px sans-serif;cursor:pointer';
  const p = document.createElement('div');
  p.id = 'gss-ai-panel';
  p.style.cssText = 'display:none;position:fixed;right:14px;bottom:54px;z-index:9999;width:310px;max-width:92vw;background:#0f172a;color:#e2e8f0;border:1px solid #334155;border-radius:10px;padding:10px;font:12px sans-serif';
  p.innerHTML = `<div style="display:flex;justify-content:space-between;margin-bottom:6px"><b>AI Stock Designer</b><button id="gss-x" style="background:none;border:none;color:#94a3b8;cursor:pointer">x</button></div><select id="gss-cat" style="width:100%;margin-bottom:6px;padding:5px;background:#1e293b;color:#fff;border:1px solid #475569;border-radius:6px"><option value="">Auto Category</option><option value="vintage">Vintage</option><option value="traditional">Traditional</option><option value="modern">Modern Chassis</option></select><textarea id="gss-pr" rows="3" placeholder="e.g., Bavarian hogback for Steyr M95M" style="width:100%;box-sizing:border-box;margin-bottom:6px;padding:5px;background:#1e293b;color:#fff;border:1px solid #475569;border-radius:6px"></textarea><div style="display:flex;gap:6px;margin-bottom:6px"><button id="gss-go" style="flex:1;padding:6px;background:#2563eb;color:#fff;border:none;border-radius:6px;cursor:pointer">Design</button><button id="gss-cad" disabled style="flex:1;padding:6px;background:#0f766e;color:#fff;border:none;border-radius:6px;opacity:.5">Compile CAD</button></div><pre id="gss-out" style="margin:0;max-height:150px;overflow:auto;background:#020617;padding:6px;border-radius:6px;font-size:11px;white-space:pre-wrap">Ready.</pre>`;
  document.body.append(b, p);
  let last = null;
  const out = p.querySelector('#gss-out'), cad = p.querySelector('#gss-cad');
  b.onclick = () => { p.style.display = p.style.display === 'none' ? 'block' : 'none'; };
  p.querySelector('#gss-x').onclick = () => { p.style.display = 'none'; };
  p.querySelector('#gss-go').onclick = async () => {
    const pr = p.querySelector('#gss-pr').value.trim(), cat = p.querySelector('#gss-cat').value || null;
    if (!pr) return (out.textContent = 'Enter a prompt first.');
    out.textContent = 'Designing + auditing...'; cad.disabled = true; cad.style.opacity = '.5';
    try {
      if (!window.GSSStockDesigner) throw new Error('Stock designer client not loaded');
      const d = window.activeModelDatums || { receiver_width_in: 1.35, barrel_breech_od_in: 1.20 };
      last = await window.GSSStockDesigner.designStock(pr, d, { category: cat });
      out.textContent = JSON.stringify({ category: last.category, benchmarks: last.benchmarks_used, audit: last.audit, resolved: last.resolved }, null, 2);
      cad.disabled = false; cad.style.opacity = '1';
    } catch (e) { out.textContent = `Error: ${e.message}`; }
  };
  cad.onclick = async () => {
    if (!last?.spec || cad.disabled) return;
    cad.disabled = true; cad.style.opacity = '.5';
    out.textContent = 'Compiling B-Rep CAD...';
    try {
      if (!window.GSSStockDesigner) throw new Error('Stock designer client not loaded');
      const d = window.activeModelDatums || { receiver_width_in: 1.35, barrel_breech_od_in: 1.20 };
      const r = await window.GSSStockDesigner.compileStockSpec(last.spec, d); if (r.glb_base64 && window.gssLoadAICompiledGlb) window.gssLoadAICompiledGlb(r.glb_base64); out.textContent = JSON.stringify({ engine: r.engine, bounds_in: r.bounds_in, cnc_bed_pass: r.cnc_bed_pass, loaded: Boolean(r.glb_base64) }, null, 2);
    } catch (e) { out.textContent = `CAD Error: ${e.message}`; }
    finally { cad.disabled = false; cad.style.opacity = '1'; }
  };
}
document.readyState === 'loading' ? document.addEventListener('DOMContentLoaded', mountAIStockDesignerPanel) : mountAIStockDesignerPanel();
