/**
 * @module state/store
 * Reactive application state container with bounded JSON-snapshot Undo/Redo
 * history (`MAX_HISTORY = 50`) and best-effort `localStorage` persistence.
 *
 * Snapshots are serialized as JSON strings so nested parameter mutations cannot
 * alias historical entries, and `undo()`/`redo()` mutate the existing `state`
 * object in place so existing module references remain valid.
 */

/**
 * Creates a studio state store initialized from defaults merged with any
 * persisted state under `storageKey`.
 *
 * @param {object} [initialState={}] - Default state properties.
 * @param {string|null} [storageKey='gun_smith_studio_v52_state'] - `localStorage` key, or falsy to disable persistence.
 * @returns {{
 *   state: object,
 *   subscribe: (fn: (state: object) => void) => () => void,
 *   commit: (patch: object) => boolean,
 *   undo: () => boolean,
 *   redo: () => boolean,
 *   canUndo: () => boolean,
 *   canRedo: () => boolean
 * }} Store handle.
 */
export function createStudioStore(initialState = {}, storageKey = 'gun_smith_studio_v52_state') {
  const undoStack = [];
  const redoStack = [];
  const listeners = new Set();
  const MAX_HISTORY = 50;

  const persist = () => {
    if (!storageKey || typeof localStorage === 'undefined') return;
    try { localStorage.setItem(storageKey, JSON.stringify(state)); } catch (_) {}
  };

  let saved = {};
  if (storageKey && typeof localStorage !== 'undefined') {
    try {
      const raw = localStorage.getItem(storageKey);
      if (raw) saved = JSON.parse(raw);
    } catch (_) {}
  }

  const state = { ...initialState, ...saved };

  function snapshot() {
    return JSON.stringify(state);
  }

  function notify() {
    listeners.forEach(fn => {
      try { fn(state); } catch (e) { console.error(e); }
    });
  }

  return {
    state,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    commit(patch) {
      const prevSnap = snapshot();
      const nextCandidate = { ...state, ...patch };
      if (JSON.stringify(nextCandidate) === prevSnap) return false;
      undoStack.push(prevSnap);
      if (undoStack.length > MAX_HISTORY) undoStack.shift();
      redoStack.length = 0;
      Object.assign(state, patch);
      persist();
      notify();
      return true;
    },
    undo() {
      if (!undoStack.length) return false;
      redoStack.push(snapshot());
      const prev = JSON.parse(undoStack.pop());
      for (const k of Object.keys(state)) {
        if (!(k in prev)) delete state[k];
      }
      Object.assign(state, prev);
      persist();
      notify();
      return true;
    },
    redo() {
      if (!redoStack.length) return false;
      undoStack.push(snapshot());
      const next = JSON.parse(redoStack.pop());
      for (const k of Object.keys(state)) {
        if (!(k in next)) delete state[k];
      }
      Object.assign(state, next);
      persist();
      notify();
      return true;
    },
    canUndo: () => undoStack.length > 0,
    canRedo: () => redoStack.length > 0,
  };
}
