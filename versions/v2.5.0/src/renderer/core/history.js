/* Harness Designer - Geri Al / Yinele (Undo / Redo)
 *
 * Anlık görüntü (snapshot) tabanlı. Her düzenleme sonrası projenin tam bir
 * kopyası yığına alınır. Aynı etiketli ardışık düzenlemeler (ör. bir metin
 * kutusuna yazarken) COALESCE_MS içinde birleştirilir; böylece yazarken her
 * harf ayrı bir geri alma adımı olmaz.
 */
(function () {
  const MAX_DEPTH = 80;
  const COALESCE_MS = 700;

  let stack = [];
  let index = -1;
  let lastLabel = null;
  let lastTime = 0;
  let getState = null;
  let applyState = null;
  let onUpdate = null;
  let suspended = false;

  const clone = (o) => JSON.parse(JSON.stringify(o));

  function init(opts) {
    getState = opts.getState;
    applyState = opts.applyState;
    onUpdate = opts.onUpdate || function () {};
    reset();
  }

  /* Yeni proje yüklendiğinde geçmişi sıfırlar. */
  function reset() {
    stack = getState ? [clone(getState())] : [];
    index = stack.length - 1;
    lastLabel = null;
    lastTime = 0;
    onUpdate(status());
  }

  /* Bir düzenleme tamamlandıktan SONRA çağrılır. */
  function commit(label) {
    if (suspended || !getState) return;
    const now = Date.now();
    const snap = clone(getState());

    const coalesce = label && label === lastLabel && (now - lastTime) < COALESCE_MS && index >= 0;
    if (coalesce) {
      stack[index] = snap;
      lastTime = now;
      onUpdate(status());
      return;
    }

    /* Yinele kuyruğunu at */
    if (index < stack.length - 1) stack = stack.slice(0, index + 1);

    stack.push(snap);
    if (stack.length > MAX_DEPTH) stack.shift();
    index = stack.length - 1;
    lastLabel = label || null;
    lastTime = now;
    onUpdate(status());
  }

  function canUndo() { return index > 0; }
  function canRedo() { return index >= 0 && index < stack.length - 1; }

  function undo() {
    if (!canUndo()) return false;
    index--;
    lastLabel = null;
    suspended = true;
    applyState(clone(stack[index]));
    suspended = false;
    onUpdate(status());
    return true;
  }

  function redo() {
    if (!canRedo()) return false;
    index++;
    lastLabel = null;
    suspended = true;
    applyState(clone(stack[index]));
    suspended = false;
    onUpdate(status());
    return true;
  }

  /* Toplu işlemler sırasında ara anlık görüntüleri engellemek için. */
  function batch(label, fn) {
    suspended = true;
    try { fn(); } finally { suspended = false; }
    commit(label);
  }

  function status() {
    return { canUndo: canUndo(), canRedo: canRedo(), depth: stack.length, index };
  }

  window.HHistory = { init, reset, commit, undo, redo, canUndo, canRedo, batch, status };
})();
