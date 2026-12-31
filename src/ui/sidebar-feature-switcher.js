// Unified Sidebar Feature Dropdown + Configurable Stack Count (Mobile & Desktop)
export function initSidebarFeatureSwitcher() {
  const sidebar = document.getElementById('control-sidebar');
  const select = document.getElementById('sidebar-feature-select');
  const stackSelect = document.getElementById('set-feature-stack-count');
  if (!sidebar || !select) return;

  const sections = Array.from(sidebar.children).filter(el => el.tagName === 'DETAILS');
  if (!sections.length) return;

  const slugify = (s) => String(s || '').toLowerCase().replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '');
  const meta = sections.map((el, idx) => {
    const labelEl = el.querySelector('summary span');
    const label = (labelEl ? labelEl.textContent : `Feature ${idx + 1}`).trim();
    const key = el.dataset.featureKey || el.id || slugify(label) || `sec_${idx}`;
    el.dataset.featureKey = key;
    return { key, label, el };
  });

  select.replaceChildren();
  meta.forEach(m => {
    const opt = document.createElement('option');
    opt.value = m.key;
    opt.textContent = m.label;
    select.appendChild(opt);
  });

  const safeGet = (k, fb) => { try { return localStorage.getItem(k) || fb; } catch { return fb; } };
  const safeSet = (k, v) => { try { localStorage.setItem(k, v); } catch {} };

  let stackSetting = safeGet('gss_feature_stack_count', '1');
  if (stackSelect) stackSelect.value = stackSetting;

  // Default focused feature: Stock Style Preset (or first section)
  const defaultKey = (meta.find(m => /stock_style/i.test(m.key)) || meta[0]).key;
  let activeKey = safeGet('gss_active_sidebar_feature', defaultKey);
  if (!meta.some(m => m.key === activeKey)) activeKey = defaultKey;
  select.value = activeKey;

  let recentKeys = [activeKey, ...meta.map(m => m.key).filter(k => k !== activeKey)];

  const applyLayout = () => {
    const isAll = stackSetting === 'all';
    const maxVisible = isAll ? meta.length : Math.max(1, parseInt(stackSetting, 10) || 1);
    const visibleKeys = isAll ? meta.map(m => m.key) : recentKeys.slice(0, maxVisible);
    const visibleSet = new Set(visibleKeys);

    // Keep most recently selected feature directly under the dropdown/visualizer
    const order = isAll ? meta.map(m => m.key) : [...visibleKeys, ...meta.map(m => m.key).filter(k => !visibleSet.has(k))];
    order.forEach(k => {
      const item = meta.find(m => m.key === k);
      if (!item) return;
      sidebar.appendChild(item.el);
      const show = visibleSet.has(k);
      item.el.style.display = show ? '' : 'none';
      if (show && (!isAll || k === activeKey)) {
        item.el.open = true;
      }
    });

    // Ensure Three.js canvas recalculates aspect if viewport height shifted
    window.dispatchEvent(new Event('resize'));
  };

  select.addEventListener('change', () => {
    activeKey = select.value;
    safeSet('gss_active_sidebar_feature', activeKey);
    recentKeys = [activeKey, ...recentKeys.filter(k => k !== activeKey)];
    applyLayout();
  });

  if (stackSelect) {
    stackSelect.addEventListener('change', () => {
      stackSetting = stackSelect.value;
      safeSet('gss_feature_stack_count', stackSetting);
      applyLayout();
    });
  }

  applyLayout();
}
