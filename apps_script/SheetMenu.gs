/**
 * SheetMenu.gs — Custom "Gun-Smith Studio" Menu in Google Sheets
 * Drop alongside Code.gs (v5.3+). Adds one-click toolbar actions for
 * syncing edited rows, scraping parts, rebuilding shards, backing up JSON,
 * and indexing reference photos without opening the Apps Script editor.
 */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Gun-Smith Studio')
    .addItem('Sync Selected Row -> Drive JSON', 'menuSyncSelectedRow')
    .addItem('Scrape Parts for Selected Row', 'menuScrapeSelectedRow')
    .addItem('Propagate Footprint from Selected Row', 'menuPropagateSelectedFootprint')
    .addSeparator()
    .addItem('Rebuild Index & Category Shards', 'menuRebuildAllIndexes')
    .addItem('Index Reference Photos (gun-smith-studio-refs)', 'menuIndexReferencePhotos')
    .addItem('Create Rolling JSON Backup Snapshot', 'menuCreateSnapshotBackup')
    .addSeparator()
    .addItem('Check Pipeline & Backup Health', 'menuShowHealthDialog')
    .addToUi();
}

function menuSyncSelectedRow() {
  const ui = SpreadsheetApp.getUi();
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  if (sheet.getName() !== 'Rifles Catalog') {
    ui.alert('Switch to the "Rifles Catalog" tab and select a rifle row first.');
    return;
  }
  const rowIdx = sheet.getActiveRange().getRow();
  if (rowIdx <= 1) {
    ui.alert('Select a data row (row 2 or below).');
    return;
  }

  const row = sheet.getRange(rowIdx, 1, 1, 15).getValues()[0];
  const modelName = String(row[3] || '').trim();
  if (!modelName) {
    ui.alert('Selected row has no Model & Platform value in Column D.');
    return;
  }

  const payload = {
    id: slugify_(modelName),
    canadianClass: String(row[0] || 'Non-Restricted').trim(),
    category: String(row[1] || 'Custom').trim(),
    make: String(row[2] || '').trim(),
    model: modelName,
    caliber: String(row[4] || '').trim(),
    actionType: String(row[5] || '').trim(),
    barrelLength_in: parseFloat(row[6]) || undefined,
    overallLength_in: parseFloat(row[7]) || undefined,
    bareWeight_lb: parseFloat(row[8]) || undefined,
    actionScrewSpacing_in: parseFloat(row[9]) || undefined,
    recoilLugNotes: String(row[10] || '').trim(),
    standardLop_in: parseFloat(row[11]) || 13.5,
    inletNotes: String(row[12] || '').trim(),
    fidelity_status: String(row[13] || 'parametric_baseline').trim(),
    primarySource: String(row[14] || 'Rifles Catalog Sheet').trim()
  };

  const res = withScriptLock_(function() {
    createRollingSnapshot_('pre_sheet_sync');
    return saveModelsBatch_([payload]);
  });
  ui.alert('Synced "' + modelName + '" (' + payload.id + ') to Drive JSON.\nTotal models: ' + res.total);
}

function menuScrapeSelectedRow() {
  const ui = SpreadsheetApp.getUi();
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  const rowIdx = sheet.getActiveRange().getRow();
  if (rowIdx <= 1) {
    ui.alert('Select a rifle row first.');
    return;
  }
  const make = String(sheet.getRange(rowIdx, 3).getValue() || '').trim();
  const model = String(sheet.getRange(rowIdx, 4).getValue() || '').trim();
  const query = (make + ' ' + model).trim();
  if (!query) {
    ui.alert('No make/model found on the selected row.');
    return;
  }

  const scraped = scrapeFirearmData(query);
  const summary = scraped.parts.map(function(p) {
    return '#' + p.partNo + ' [' + p.subsystem + '] ' + p.part;
  }).join('\n') || 'No parts matched in Wikipedia extract.';

  ui.alert(
    'Parts Scrape: ' + query,
    'Detected ' + scraped.parts.length + ' subsystems:\n\n' + summary +
    '\n\nSources: ' + scraped.sources.length,
    ui.ButtonSet.OK
  );
}

function menuPropagateSelectedFootprint() {
  const ui = SpreadsheetApp.getUi();
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  const rowIdx = sheet.getActiveRange().getRow();
  if (rowIdx <= 1) {
    ui.alert('Select a source rifle row first.');
    return;
  }
  const modelName = String(sheet.getRange(rowIdx, 4).getValue() || '').trim();
  const modelId = slugify_(modelName);

  const prompt = ui.prompt(
    'Propagate Footprint Template',
    'Enter target footprintId to propagate from "' + modelId + '" (e.g. REM700_SA, SAKO_VL63, MAUSER_98):',
    ui.ButtonSet.OK_CANCEL
  );
  if (prompt.getSelectedButton() !== ui.Button.OK) return;
  const footprintId = prompt.getResponseText().trim();
  if (!footprintId) return;

  const res = withScriptLock_(function() {
    createRollingSnapshot_('pre_propagate_' + footprintId);
    return propagateFootprint_(footprintId, modelId, null);
  });

  ui.alert(
    'Footprint Propagation Complete\n' +
    'Footprint: ' + res.footprintId + '\n' +
    'Templates promoted: ' + res.promotedTemplates + '\n' +
    'Sibling models updated: ' + res.updatedSiblingCount
  );
}

function menuRebuildAllIndexes() {
  const ui = SpreadsheetApp.getUi();
  const idxRes = runChunkedCatalogRebuild();
  const shardRes = rebuildCategoryShards();
  ui.alert(
    'Index & Category Shards Rebuilt\n' +
    'Models indexed: ' + idxRes.models + '\n' +
    'Tags indexed: ' + idxRes.tags + '\n' +
    'Category shards written: ' + shardRes.shardCount
  );
}

function menuIndexReferencePhotos() {
  const ui = SpreadsheetApp.getUi();
  const res = indexReferencePhotosAndSchematics();
  ui.alert(
    'Reference Photo Index Complete\n' +
    'Model folders scanned: ' + res.foldersScanned + '\n' +
    'Total reference files: ' + res.totalFiles + '\n' +
    'Models flagged needing orthographic photos: ' + res.needsOrthoCount
  );
}

function menuCreateSnapshotBackup() {
  const ui = SpreadsheetApp.getUi();
  const res = runManualSnapshotBackup();
  ui.alert(
    'Snapshot Backup Created\n' +
    'Folder: ' + res.snapshotName + '\n' +
    'Files backed up: ' + res.filesBackedUp + '\n' +
    'Retained snapshots: ' + res.retainedCount
  );
}

function menuShowHealthDialog() {
  const ui = SpreadsheetApp.getUi();
  const report = validateDriveJsonHealth();
  ui.alert(
    'Gun-Smith Studio Backend Health',
    'Database valid: ' + report.databaseValid + ' (' + report.modelCount + ' models)\n' +
    'Contours valid: ' + report.contoursValid + ' (' + report.contourCount + ' contours)\n' +
    'Footprints valid: ' + report.footprintsValid + '\n' +
    'Snapshots retained: ' + report.snapshotCount,
    ui.ButtonSet.OK
  );
}
