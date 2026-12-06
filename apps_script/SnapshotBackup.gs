/**
 * SnapshotBackup.gs — Rolling JSON Backups & Schema Integrity Guard
 * Saves timestamped backups of core Drive JSON databases into Apps/_Snapshots/
 * before major writes or nightly rebuilds, pruning snapshots beyond MAX_SNAPSHOTS.
 */

const BACKUP_CONFIG = {
  SNAPSHOT_FOLDER_NAME: '_Snapshots',
  MAX_SNAPSHOTS: 7,
  TARGET_FILES: [
    'gun_gunstock_database.json',
    'part_contours.json',
    'footprints.json',
    'pipeline_manifest.json',
    'user_presets.json'
  ]
};

/**
 * Trigger-safe manual or nightly backup entry point.
 */
function runManualSnapshotBackup() {
  return withScriptLock_(function() {
    return createRollingSnapshot_('manual');
  });
}

/**
 * Internal snapshot creator (call inside withScriptLock_).
 */
function createRollingSnapshot_(reason) {
  const appsFolder = DriveApp.getFolderById(CONFIG.APPS_FOLDER_ID);
  const snapRoot = getOrCreateSubfolder_(CONFIG.APPS_FOLDER_ID, BACKUP_CONFIG.SNAPSHOT_FOLDER_NAME);
  const stamp = Utilities.formatDate(new Date(), 'UTC', 'yyyy-MM-dd_HHmmss');
  const snapName = 'snapshot_' + stamp + '_' + slugify_(reason || 'auto');
  const snapFolder = snapRoot.createFolder(snapName);

  let backedUp = 0;
  BACKUP_CONFIG.TARGET_FILES.forEach(function(fname) {
    const files = appsFolder.getFilesByName(fname);
    if (!files.hasNext()) return;
    const file = files.next();
    const raw = file.getBlob().getDataAsString('UTF-8');
    // Validate JSON syntax before accepting as a clean snapshot
    JSON.parse(raw);
    snapFolder.createFile(fname, raw, MimeType.PLAIN_TEXT);
    backedUp++;
  });

  const retained = pruneOldSnapshots_(snapRoot, BACKUP_CONFIG.MAX_SNAPSHOTS);
  return {
    status: 'backed_up',
    snapshotName: snapName,
    filesBackedUp: backedUp,
    retainedCount: retained
  };
}

/**
 * Keep only the newest `maxKeep` snapshot subfolders; trash older ones.
 */
function pruneOldSnapshots_(snapRoot, maxKeep) {
  const folders = [];
  const iter = snapRoot.getFolders();
  while (iter.hasNext()) {
    const f = iter.next();
    folders.push({ folder: f, name: f.getName(), created: f.getDateCreated().getTime() });
  }
  folders.sort(function(a, b) { return b.created - a.created; });
  for (let i = maxKeep; i < folders.length; i++) {
    folders[i].folder.setTrashed(true);
  }
  return Math.min(folders.length, maxKeep);
}

/**
 * Quick schema integrity check across Drive JSON files + snapshot count.
 */
function validateDriveJsonHealth() {
  const check = function(fname) {
    try {
      const obj = readDriveJson_(fname);
      return { ok: Boolean(obj), data: obj };
    } catch (e) {
      return { ok: false, error: String(e), data: null };
    }
  };

  const db = check(CONFIG.DB_FILENAME);
  const contours = check(CONFIG.CONTOURS_FILENAME);
  const footprints = check(CONFIG.FOOTPRINTS_FILENAME);

  const snapRoot = getOrCreateSubfolder_(CONFIG.APPS_FOLDER_ID, BACKUP_CONFIG.SNAPSHOT_FOLDER_NAME);
  let snapCount = 0;
  const iter = snapRoot.getFolders();
  while (iter.hasNext()) { iter.next(); snapCount++; }

  return {
    databaseValid: db.ok && Array.isArray(db.data.encyclopedia_entries),
    modelCount: (db.ok && Array.isArray(db.data.encyclopedia_entries)) ? db.data.encyclopedia_entries.length : 0,
    contoursValid: contours.ok && typeof contours.data.components === 'object',
    contourCount: (contours.ok && contours.data.components) ? Object.keys(contours.data.components).length : 0,
    footprintsValid: footprints.ok && typeof footprints.data.footprints === 'object',
    snapshotCount: snapCount
  };
}
