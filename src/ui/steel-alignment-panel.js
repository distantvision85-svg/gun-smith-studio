/**
 * Gun-Smith Studio v78 — Unified Stock & Steel Alignment Panel
 * Supports three live transform modes:
 *   - 'steel' -> Move barreled action & inlet cutter relative to stock
 *   - 'stock' -> Move stock relative to barreled action
 *   - 'both'  -> Move stock + barreled action together as one locked assembly (preserving bedding)
 */

const STORAGE_KEY = 'gss_alignment_v114';

export const DEFAULT_ALIGNMENT = {
  mode: 'steel', // 'steel' | 'stock' | 'both'
  x: 0.0,
  y: 0.0,
  z: 0.0,
  pitch: 0.0,
  stockX: 0.0,
  stockY: 0.0,
  stockZ: 0.0,
  stockPitch: 0.0,
  liveBoolean: true,
  showCutterXray: false
};

export function loadSteelAlignment() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    return raw ? { ...DEFAULT_ALIGNMENT, ...JSON.parse(raw) } : { ...DEFAULT_ALIGNMENT };
  } catch {
    return { ...DEFAULT_ALIGNMENT };
  }
}

export function saveSteelAlignment(val) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(val));
  } catch {
    // ignore quota errors
  }
}

export function mountSteelAlignmentPanel({
  container = document.getElementById('control-sidebar'),
  initialState = loadSteelAlignment(),
  onChange = () => {}
} = {}) {
  if (!container) return null;
  const existing = document.getElementById('sec-steel-alignment');
  if (existing) existing.remove();

  const state = { ...DEFAULT_ALIGNMENT, ...initialState };
  // Track last slider values when in 'both' mode so deltas apply cleanly to both steel & stock
  const lastBoth = { x: state.x, y: state.y, z: state.z, pitch: state.pitch };

  const card = document.createElement('details');
  card.id = 'sec-steel-alignment';
  card.className = 'sidebar-sec bg-[#192230] border border-[#263142] mb-2';
  card.open = false;

  const fmt = (v, dec, unit) => `${v >= 0 ? '+' : ''}${Number(v).toFixed(dec)}${unit}`;

  card.innerHTML = `
    <summary class="flex items-center justify-between text-xs font-semibold text-slate-200 select-none">
      <span>Stock &amp; Steel Alignment</span>
      <span id="aln-mode-badge" class="text-[10px] font-mono text-sky-400">STEEL</span>
    </summary>
    <div class="px-3 pb-3 pt-1.5 space-y-2.5 text-xs">
      <div class="grid grid-cols-3 gap-1 bg-[#111722] p-1 rounded border border-slate-700/70 text-[11px]">
        <button type="button" data-aln-mode="steel" class="aln-tab py-1 rounded font-medium">Steel</button>
        <button type="button" data-aln-mode="stock" class="aln-tab py-1 rounded font-medium">Stock</button>
        <button type="button" data-aln-mode="both" class="aln-tab py-1 rounded font-medium">Both</button>
      </div>

      ${sliderRow('aln-x', 'Fore / Aft (X)', state.x, -2.5, 2.5, 0.01, '"')}
      ${sliderRow('aln-y', 'Vertical / Bedding (Y)', state.y, -1.0, 1.0, 0.005, '"')}
      ${sliderRow('aln-z', 'Windage / Lateral (Z)', state.z, -0.5, 0.5, 0.005, '"')}
      ${sliderRow('aln-pitch', 'Pitch Angle', state.pitch, -5.0, 5.0, 0.1, '°')}

      <div id="aln-summary" class="text-[10px] font-mono text-slate-400 bg-[#111722] px-2 py-1.5 rounded border border-slate-800 leading-relaxed"></div>

      <div class="flex items-center justify-between pt-1 border-t border-slate-700/60">
        <label class="flex items-center gap-1.5 text-slate-300 cursor-pointer">
          <input id="aln-live-bool" type="checkbox" ${state.liveBoolean ? 'checked' : ''} class="accent-sky-500" />
          <span>Auto-Cut Inlet</span>
        </label>
        <label class="flex items-center gap-1.5 text-slate-300 cursor-pointer">
          <input id="aln-xray" type="checkbox" ${state.showCutterXray ? 'checked' : ''} class="accent-sky-500" />
          <span>Cutter X-Ray</span>
        </label>
      </div>

      <div class="grid grid-cols-2 gap-1.5">
        <button id="aln-reset-active" type="button" class="py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-600/70 text-[11px] font-medium">
          Zero Active
        </button>
        <button id="aln-reset" type="button" class="py-1.5 rounded bg-slate-800 hover:bg-slate-700 text-sky-300 border border-slate-600/70 text-[11px] font-medium">
          Reset All (0,0,0)
        </button>
      </div>
    </div>
  `;

  container.appendChild(card);

  const tabs = Array.from(card.querySelectorAll('.aln-tab'));
  const badge = card.querySelector('#aln-mode-badge');
  const summaryEl = card.querySelector('#aln-summary');
  const inputs = {
    x: card.querySelector('#aln-x'),
    y: card.querySelector('#aln-y'),
    z: card.querySelector('#aln-z'),
    pitch: card.querySelector('#aln-pitch')
  };
  const labels = {
    x: card.querySelector('#aln-x-val'),
    y: card.querySelector('#aln-y-val'),
    z: card.querySelector('#aln-z-val'),
    pitch: card.querySelector('#aln-pitch-val')
  };

  const syncUI = () => {
    const m = state.mode;
    badge.textContent = m === 'both' ? 'BOTH LOCKED' : m.toUpperCase();
    tabs.forEach((btn) => {
      const active = btn.dataset.alnMode === m;
      btn.className = active
        ? 'aln-tab py-1 rounded font-semibold bg-sky-600 text-white'
        : 'aln-tab py-1 rounded font-medium text-slate-400 hover:text-slate-200';
    });

    const cur = m === 'stock'
      ? { x: state.stockX, y: state.stockY, z: state.stockZ, pitch: state.stockPitch }
      : { x: state.x, y: state.y, z: state.z, pitch: state.pitch };

    inputs.x.value = String(cur.x);
    inputs.y.value = String(cur.y);
    inputs.z.value = String(cur.z);
    inputs.pitch.value = String(cur.pitch);

    labels.x.textContent = fmt(cur.x, 2, '"');
    labels.y.textContent = fmt(cur.y, 3, '"');
    labels.z.textContent = fmt(cur.z, 3, '"');
    labels.pitch.textContent = fmt(cur.pitch, 1, '°');

    summaryEl.innerHTML =
      `Steel: X ${fmt(state.x, 2, '"')} Y ${fmt(state.y, 3, '"')} Z ${fmt(state.z, 3, '"')} P ${fmt(state.pitch, 1, '°')}<br>` +
      `Stock: X ${fmt(state.stockX, 2, '"')} Y ${fmt(state.stockY, 3, '"')} Z ${fmt(state.stockZ, 3, '"')} P ${fmt(state.stockPitch, 1, '°')}`;
  };

  const emit = () => {
    saveSteelAlignment(state);
    syncUI();
    onChange({ ...state });
  };

  tabs.forEach((btn) => {
    btn.addEventListener('click', () => {
      state.mode = btn.dataset.alnMode;
      lastBoth.x = state.x;
      lastBoth.y = state.y;
      lastBoth.z = state.z;
      lastBoth.pitch = state.pitch;
      saveSteelAlignment(state);
      syncUI();
    });
  });

  const bindRange = (key, stockKey) => {
    inputs[key].addEventListener('input', () => {
      const val = parseFloat(inputs[key].value);
      if (state.mode === 'steel') {
        state[key] = val;
      } else if (state.mode === 'stock') {
        state[stockKey] = val;
      } else {
        // Move Both Together: apply exact delta to both steel and stock
        const delta = val - lastBoth[key];
        state[key] = +(state[key] + delta).toFixed(4);
        state[stockKey] = +(state[stockKey] + delta).toFixed(4);
        lastBoth[key] = val;
      }
      emit();
    });
  };

  bindRange('x', 'stockX');
  bindRange('y', 'stockY');
  bindRange('z', 'stockZ');
  bindRange('pitch', 'stockPitch');

  card.querySelector('#aln-live-bool').addEventListener('change', (e) => {
    state.liveBoolean = e.target.checked;
    emit();
  });
  card.querySelector('#aln-xray').addEventListener('change', (e) => {
    state.showCutterXray = e.target.checked;
    emit();
  });

  card.querySelector('#aln-reset-active').addEventListener('click', () => {
    if (state.mode === 'stock') {
      state.stockX = 0; state.stockY = 0; state.stockZ = 0; state.stockPitch = 0;
    } else if (state.mode === 'steel') {
      state.x = 0; state.y = 0; state.z = 0; state.pitch = 0;
    } else {
      state.x = 0; state.y = 0; state.z = 0; state.pitch = 0;
      state.stockX = 0; state.stockY = 0; state.stockZ = 0; state.stockPitch = 0;
      lastBoth.x = 0; lastBoth.y = 0; lastBoth.z = 0; lastBoth.pitch = 0;
    }
    emit();
  });

  card.querySelector('#aln-reset').addEventListener('click', () => {
    const keepMode = state.mode;
    Object.assign(state, DEFAULT_ALIGNMENT, { mode: keepMode });
    lastBoth.x = 0; lastBoth.y = 0; lastBoth.z = 0; lastBoth.pitch = 0;
    card.querySelector('#aln-live-bool').checked = true;
    card.querySelector('#aln-xray').checked = false;
    emit();
  });

  syncUI();
  return { card, getState: () => ({ ...state }) };
}

function sliderRow(id, label, value, min, max, step, unit) {
  const dec = step < 0.01 ? 3 : (step < 0.1 ? 2 : 1);
  const formatted = `${value >= 0 ? '+' : ''}${Number(value).toFixed(dec)}${unit}`;
  return `
    <div>
      <div class="flex justify-between text-[11px] text-slate-300 mb-0.5">
        <span>${label}</span>
        <span id="${id}-val" class="font-mono text-sky-300">${formatted}</span>
      </div>
      <input id="${id}" type="range" min="${min}" max="${max}" step="${step}" value="${value}" />
    </div>
  `;
}
