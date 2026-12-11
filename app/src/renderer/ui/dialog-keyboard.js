/* Modal odak döngüsü ve katalog sonuçlarının ortak klavye davranışı. */
(function () {
  const controls = 'button, input, select, textarea, summary, a[href], [tabindex], [contenteditable="true"]';

  function available(element) {
    return !!(element?.isConnected && !element.disabled && element.getClientRects().length);
  }

  function trapTab(event, dialog) {
    if (event.key !== 'Tab') return;
    const nodes = Array.from(dialog.querySelectorAll(controls))
      .filter(node => available(node) && node.tabIndex >= 0);
    const current = nodes.indexOf(document.activeElement);
    if (!nodes.length || (current !== -1 &&
        (event.shiftKey ? current > 0 : current < nodes.length - 1))) return;
    event.preventDefault();
    (event.shiftKey ? nodes[nodes.length - 1] : nodes[0]).focus();
  }

  function navigateResults(event, search, list, selector) {
    if (event.isComposing || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return false;
    const key = event.key;
    if (!['ArrowDown', 'ArrowUp', 'Home', 'End', 'Enter'].includes(key)) return false;
    const current = document.activeElement;
    const results = Array.from(list.querySelectorAll(selector)).filter(available);
    if (!results.length) return false;
    const index = results.indexOf(current);
    const inSearch = current === search;
    if (index === -1 && !inSearch) return false;
    if (inSearch && (key === 'Home' || key === 'End')) return false;
    event.preventDefault();
    if (key === 'Enter') {
      const result = inSearch ? results[0] : results[index];
      result.focus();
      result.click();
      return true;
    }
    let next;
    if (key === 'Home' || (inSearch && key === 'ArrowDown')) next = 0;
    else if (key === 'End' || inSearch) next = results.length - 1;
    else if (key === 'ArrowUp' && index === 0) {
      search.focus();
      return true;
    } else next = Math.min(results.length - 1, index + (key === 'ArrowDown' ? 1 : -1));
    results[next].focus();
    return true;
  }

  function restoreFocus(opener, fallback) {
    const dropdown = opener?.closest?.('.dropdown')?.querySelector('[data-dd-toggle]');
    const target = [opener, dropdown, fallback].find(available);
    target?.focus({ preventScroll: true });
  }

  window.HDialogKeyboard = { trapTab, navigateResults, restoreFocus };
})();
