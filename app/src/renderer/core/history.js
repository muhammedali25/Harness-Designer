/* Harness Designer - Geri Al / Yinele. Her adım projenin bir kopyasıdır. */
(function () {
  const MAX_DEPTH = 80;
  const COALESCE_MS = 700;

  let stack = [];
  let index = -1;
  let lastGroup = null;
  let lastTime = 0;
  let getState = null;
  let applyState = null;
  let onUpdate = () => {};
  let suspended = 0;

  const clone = (value) => JSON.parse(JSON.stringify(value));

  function init(opts) {
    getState = opts.getState;
    applyState = opts.applyState;
    onUpdate = opts.onUpdate || (() => {});
    reset();
  }

  function breakGroup() {
    lastGroup = null;
    lastTime = 0;
  }

  function reset() {
    stack = getState ? [clone(getState())] : [];
    index = stack.length - 1;
    breakGroup();
    onUpdate(status());
  }

  /* Yalnız çağıranın kimliğini verdiği metin alanı birleştirilir. Komut
     etiketleri bilgi amaçlıdır ve aynı etiketteki iki komut ayrı kalır. */
  function commit(label, options) {
    if (suspended || !getState) return;
    const group = options && options.group;
    const now = Date.now();
    const snapshot = clone(getState());
    if (group && group === lastGroup && index === stack.length - 1 && index > 0 &&
        now - lastTime < COALESCE_MS) {
      stack[index] = snapshot;
    } else {
      stack = stack.slice(0, index + 1);
      stack.push(snapshot);
      if (stack.length > MAX_DEPTH) stack.shift();
      index = stack.length - 1;
    }
    lastGroup = group || null;
    lastTime = now;
    onUpdate(status());
  }

  function canUndo() { return !suspended && index > 0; }
  function canRedo() { return !suspended && index >= 0 && index < stack.length - 1; }

  function restore(snapshot) {
    suspended++;
    try { applyState(clone(snapshot)); }
    finally { suspended--; }
  }

  function go(next) {
    restore(stack[next]);
    index = next;
    breakGroup();
    onUpdate(status());
    return true;
  }

  function undo() { return canUndo() && go(index - 1); }
  function redo() { return canRedo() && go(index + 1); }

  /* Dış çağrı tek adım oluşturur. Hata dışarı çıkarsa proje işlem
     öncesindeki haline döner ve yineleme kuyruğu kullanılabilir kalır. */
  function batch(label, fn) {
    if (suspended || !getState) return fn();
    const before = clone(getState());
    let result;
    suspended++;
    try {
      result = fn();
    } catch (error) {
      restore(before);
      breakGroup();
      throw error;
    } finally {
      suspended--;
    }
    commit(label);
    return result;
  }

  function status() {
    return { canUndo: canUndo(), canRedo: canRedo(), depth: stack.length, index };
  }

  window.HHistory = { init, reset, commit, undo, redo, canUndo, canRedo, batch, breakGroup, status };
})();
