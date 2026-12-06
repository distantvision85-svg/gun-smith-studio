// Gun-Smith Studio v52 — Reactive State Store & Undo/Redo History Stack
export function createStudioStore(initialState = {}, storageKey = 'gun_smith_studio_v52_state') {
  const undoStack = [];
  const redoStack = [];
  const listeners = new Set();
  const MAX_HISTORY = 50;

  let saved = {};
  try {
    const raw = localStorage.getItem(storageKey);
    if (raw) saved = JSON.parse(raw);
  } catch (_) {}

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
      undoStack.push(snapshot());
      if (undoStack.length > MAX_HISTORY) undoStack.shift();
      redoStack.length = 0;
      Object.assign(state, patch);
      try { localStorage.setItem(storageKey, JSON.stringify(state)); } catch (_) {}
      notify();
    },
    undo() {
      if (!undoStack.length) return false;
      redoStack.push(snapshot());
      Object.assign(state, JSON.parse(undoStack.pop()));
      notify();
      return true;
    },
    redo() {
      if (!redoStack.length) return false;
      undoStack.push(snapshot());
      Object.assign(state, JSON.parse(redoStack.pop()));
      notify();
      return true;
    },
    canUndo: () => undoStack.length > 0,
    canRedo: () => redoStack.length > 0,
  };
}
