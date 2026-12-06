/**
 * SchematicIndexer.gs — Reference Photo & Schematic Auto-Indexer
 * Scans Memory Processing System/gun-smith-studio-refs/<modelKey>/,
 * updates pipeline_manifest.json with photo coverage & ortho-readiness flags,
 * and appends newly discovered reference folders to the "Diagrams & Schematics" tab.
 */

const REFS_CONFIG = {
  REFS_FOLDER_ID: '1rgenU90TjRvB5b1M5ZPgoWRxi0HYOOW1',
  SCHEMATICS_SHEET_NAME: 'Diagrams & Schematics',
  MIN_PHOTOS_FOR_HULL: 3
};

/**
 * Scan gun-smith-studio-refs/ subfolders, update pipeline_manifest.json,
 * and sync summary links into the Diagrams & Schematics sheet tab.
 */
function indexReferencePhotosAndSchematics() {
  return withScriptLock_(function() {
    const refsRoot = DriveApp.getFolderById(REFS_CONFIG.REFS_FOLDER_ID);
    const subIter = refsRoot.getFolders();
    const nowIso = new Date().toISOString();

    const manifestUpdates = [];
    const discoveredRows = [];
    let foldersScanned = 0;
    let totalFiles = 0;
    let needsOrthoCount = 0;

    while (subIter.hasNext()) {
      const sub = subIter.next();
      const modelId = sub.getName().trim();
      foldersScanned++;

      const files = [];
      let hasSide = false;
      let hasTop = false;
      let hasSchematic = false;

      const fIter = sub.getFiles();
      while (fIter.hasNext()) {
        const f = fIter.next();
        const name = f.getName();
        const lower = name.toLowerCase();
        if (!/\.(jpg|jpeg|png|webp|pdf|svg)$/i.test(lower)) continue;

        totalFiles++;
        if (/side|profile|left|right|ortho/.test(lower)) hasSide = true;
        if (/top|plan|overhead/.test(lower)) hasTop = true;
        if (/schematic|exploded|diagram|parts|blueprint/.test(lower)) hasSchematic = true;

        files.push({
          name: name,
          mimeType: f.getMimeType(),
          url: f.getUrl(),
          updatedAt: f.getLastUpdated().toISOString()
        });
      }

      const photoStatus = files.length >= REFS_CONFIG.MIN_PHOTOS_FOR_HULL
        ? 'ready_for_trace'
        : (files.length > 0 ? 'partial_photos' : 'missing_photos');

      if (!hasSide) needsOrthoCount++;

      manifestUpdates.push({
        modelId: modelId,
        photo_status: photoStatus,
        photo_count: files.length,
        has_side_ortho: hasSide,
        has_top_ortho: hasTop,
        has_exploded_schematic: hasSchematic,
        refs_folder_url: sub.getUrl(),
        last_indexed: nowIso
      });

      discoveredRows.push([
        modelId,
        files.length,
        hasSide ? 'Yes' : 'Needs Side Photo',
        hasTop ? 'Yes' : 'No',
        hasSchematic ? 'Yes' : 'No',
        photoStatus,
        sub.getUrl(),
        nowIso.slice(0, 10)
      ]);
    }

    if (manifestUpdates.length > 0) {
      updateManifestJobs_(manifestUpdates);
    }

    syncSchematicsSheet_(discoveredRows);

    return {
      status: 'indexed',
      foldersScanned: foldersScanned,
      totalFiles: totalFiles,
      needsOrthoCount: needsOrthoCount,
      updatedAt: nowIso
    };
  });
}

function syncSchematicsSheet_(rows) {
  if (!rows || !rows.length) return;
  const ss = SpreadsheetApp.openById(CONFIG.SPEC_SPREADSHEET_ID);
  let sheet = ss.getSheetByName(REFS_CONFIG.SCHEMATICS_SHEET_NAME);
  if (!sheet) {
    sheet = ss.insertSheet(REFS_CONFIG.SCHEMATICS_SHEET_NAME);
    sheet.appendRow([
      'Model ID', 'Ref File Count', 'Side Ortho', 'Top Ortho',
      'Exploded Schematic', 'Pipeline Status', 'Drive Refs Folder', 'Last Indexed'
    ]);
  }

  const existing = sheet.getDataRange().getValues();
  const rowByModel = {};
  for (let i = 1; i < existing.length; i++) {
    const key = String(existing[i][0] || '').trim().toLowerCase();
    if (key) rowByModel[key] = i + 1;
  }

  rows.forEach(function(r) {
    const key = String(r[0]).toLowerCase();
    if (rowByModel[key]) {
      sheet.getRange(rowByModel[key], 1, 1, r.length).setValues([r]);
    } else {
      sheet.appendRow(r);
    }
  });
}
