/**
 * PresetSync.gs — Cloud Sync for Custom Stock Presets, Steel Alignments & Machine-Shop Projects
 * Persists user-created presets and Virtual Machine Shop states into Apps/user_presets.json
 * so builds sync seamlessly across browsers and PCs.
 *
 * Wire into Code.gs doGet(e) & doPost(e):
 *   In doGet(e):  if (action === 'getuserpresets') return jsonOut(getUserPresetsStore_());
 *   In doPost(e): if (action === 'saveuserpreset') return jsonOut(withScriptLock_(() => saveUserPreset_(body)));
 *                 if (action === 'saveshopproject') return jsonOut(withScriptLock_(() => saveShopProject_(body)));
 */

const USER_STORE_FILENAME = 'user_presets.json';

function getUserPresetsStore_() {
  return readDriveJson_(USER_STORE_FILENAME) || {
    version: '1.0',
    updatedAt: null,
    presets: {},
    steelAlignments: {},
    shopProjects: {}
  };
}

/**
 * Save or update a custom stock preset (and optional steelOffset alignment).
 * Expected body: { id: "my_vl63_sporter", name: "...", rifleId: "vl63", params: {...}, steelOffset: {...} }
 */
function saveUserPreset_(body) {
  if (!body || !body.id) {
    throw new Error('saveUserPreset requires a preset "id".');
  }
  const store = getUserPresetsStore_();
  const nowIso = new Date().toISOString();
  const id = slugify_(body.id);

  store.presets = store.presets || {};
  store.presets[id] = Object.assign({}, body, {
    id: id,
    updatedAt: nowIso
  });

  if (body.rifleId && body.steelOffset) {
    store.steelAlignments = store.steelAlignments || {};
    store.steelAlignments[body.rifleId] = Object.assign({}, body.steelOffset, { updatedAt: nowIso });
  }

  store.updatedAt = nowIso;
  writeDriveJson_(USER_STORE_FILENAME, store);

  return {
    status: 'saved',
    id: id,
    totalPresets: Object.keys(store.presets).length,
    updatedAt: nowIso
  };
}

/**
 * Save or update a Virtual 3D Machine Shop project (lathe/mill/CNC state).
 * Expected body: { id: "m95m_pillar_job", machine: "bridgeport", state: {...} }
 */
function saveShopProject_(body) {
  if (!body || !body.id) {
    throw new Error('saveShopProject requires a project "id".');
  }
  const store = getUserPresetsStore_();
  const nowIso = new Date().toISOString();
  const id = slugify_(body.id);

  store.shopProjects = store.shopProjects || {};
  store.shopProjects[id] = Object.assign({}, body, {
    id: id,
    updatedAt: nowIso
  });

  store.updatedAt = nowIso;
  writeDriveJson_(USER_STORE_FILENAME, store);

  return {
    status: 'saved',
    id: id,
    totalShopProjects: Object.keys(store.shopProjects).length,
    updatedAt: nowIso
  };
}

/**
 * Delete a custom preset or shop project by id.
 */
function deleteUserPreset_(id) {
  const store = getUserPresetsStore_();
  const key = slugify_(id || '');
  if (store.presets && store.presets[key]) {
    delete store.presets[key];
    store.updatedAt = new Date().toISOString();
    writeDriveJson_(USER_STORE_FILENAME, store);
    return { status: 'deleted', id: key };
  }
  return { status: 'not_found', id: key };
}
