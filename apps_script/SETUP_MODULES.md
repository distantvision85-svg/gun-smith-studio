# Installing the 5 Gun-Smith Studio Apps Script Modules (v5.4)

All 5 `.gs` files drop directly into your existing Apps Script project (bound to **Gun & Gunstock Specification Database**) alongside `Code.gs` (v5.3):

1. Open **Gun & Gunstock Specification Database** in Google Sheets -> **Extensions -> Apps Script**.
2. Click the **`+` -> Script** button 5 times and create:
   - `SheetMenu` (paste `SheetMenu.gs`)
   - `ShardBuilder` (paste `ShardBuilder.gs`)
   - `SnapshotBackup` (paste `SnapshotBackup.gs`)
   - `SchematicIndexer` (paste `SchematicIndexer.gs`)
   - `PresetSync` (paste `PresetSync.gs`)
3. **(Optional) Expose the new Web App routes in `Code.gs`:**
   - Inside `doGet(e)`:
     ```javascript
     if (action === 'getshard') return jsonOut(getCategoryShard_(params.category));
     if (action === 'getuserpresets') return jsonOut(getUserPresetsStore_());
     if (action === 'health') return jsonOut(validateDriveJsonHealth());
     ```
   - Inside `doPost(e)`:
     ```javascript
     if (action === 'saveuserpreset') return jsonOut(withScriptLock_(function() { return saveUserPreset_(body); }));
     if (action === 'saveshopproject') return jsonOut(withScriptLock_(function() { return saveShopProject_(body); }));
     ```
4. Press `Ctrl+S`, reload your Google Sheet tab to see the new **Gun-Smith Studio** menu at the top, and redeploy your Web App (**Deploy -> Manage deployments -> Edit -> New version**) if you added the `doGet`/`doPost` routes.
5. **Recommended Nightly Triggers:** Attach time-driven daily triggers to `runManualSnapshotBackup`, `rebuildCategoryShards`, and `indexReferencePhotosAndSchematics`.
