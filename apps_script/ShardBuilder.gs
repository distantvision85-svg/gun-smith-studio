/**
 * ShardBuilder.gs — Automated Category Shard Builder for Drive Catalogs/
 * Splits gun_gunstock_database.json into normalized category JSON shards inside
 * Apps/Catalogs/ so the browser only fetches the active firearm category.
 */

const SHARD_CONFIG = {
  CATALOGS_SUBFOLDER_NAME: 'Catalogs',
  MANIFEST_NAME: 'shards_manifest.json'
};

/**
 * Rebuild all category shards inside Apps/Catalogs/ under ScriptLock.
 * Safe to run from SheetMenu.gs or attach to a nightly time-driven trigger.
 */
function rebuildCategoryShards() {
  return withScriptLock_(function() {
    const db = readDriveJson_(CONFIG.DB_FILENAME) || { encyclopedia_entries: [] };
    const entries = Array.isArray(db.encyclopedia_entries) ? db.encyclopedia_entries : [];
    const catalogsFolder = getOrCreateSubfolder_(CONFIG.APPS_FOLDER_ID, SHARD_CONFIG.CATALOGS_SUBFOLDER_NAME);
    const nowIso = new Date().toISOString();

    const buckets = {};
    entries.forEach(function(raw) {
      const item = normalizeFirearmEntry_(raw);
      const cat = String(item.category || 'Custom').trim();
      const slug = slugify_(cat) || 'custom';
      if (!buckets[slug]) {
        buckets[slug] = { category: cat, slug: slug, entries: [] };
      }
      buckets[slug].entries.push(item);
    });

    const manifestShards = [];
    Object.keys(buckets).sort().forEach(function(slug) {
      const bucket = buckets[slug];
      bucket.entries.sort(function(a, b) {
        return String(a.model || a.id).localeCompare(String(b.model || b.id));
      });
      const filename = 'catalog_' + slug + '.json';
      const payload = {
        version: '5.4',
        category: bucket.category,
        slug: slug,
        updatedAt: nowIso,
        count: bucket.entries.length,
        entries: bucket.entries
      };
      writeJsonToFolder_(catalogsFolder, filename, payload);
      manifestShards.push({
        slug: slug,
        category: bucket.category,
        filename: filename,
        count: bucket.entries.length
      });
    });

    writeJsonToFolder_(catalogsFolder, SHARD_CONFIG.MANIFEST_NAME, {
      version: '5.4',
      updatedAt: nowIso,
      totalModels: entries.length,
      shardCount: manifestShards.length,
      shards: manifestShards
    });

    return {
      status: 'rebuilt',
      totalModels: entries.length,
      shardCount: manifestShards.length,
      shards: manifestShards
    };
  });
}

/**
 * Optional GET endpoint helper: ?action=getShard&category=<slug>
 */
function getCategoryShard_(categorySlug) {
  const slug = slugify_(categorySlug || '');
  if (!slug) return { error: 'Missing ?category=<slug>' };
  const catalogsFolder = getOrCreateSubfolder_(CONFIG.APPS_FOLDER_ID, SHARD_CONFIG.CATALOGS_SUBFOLDER_NAME);
  const files = catalogsFolder.getFilesByName('catalog_' + slug + '.json');
  if (!files.hasNext()) return { error: 'Shard not found: ' + slug };
  return JSON.parse(files.next().getBlob().getDataAsString('UTF-8'));
}

function getOrCreateSubfolder_(parentId, name) {
  const parent = DriveApp.getFolderById(parentId);
  const iter = parent.getFoldersByName(name);
  return iter.hasNext() ? iter.next() : parent.createFolder(name);
}

function writeJsonToFolder_(folder, filename, obj) {
  const content = JSON.stringify(obj, null, 2);
  const files = folder.getFilesByName(filename);
  if (files.hasNext()) {
    files.next().setContent(content);
  } else {
    folder.createFile(filename, content, MimeType.PLAIN_TEXT);
  }
}
