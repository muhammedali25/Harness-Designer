/* One preference for browser, desktop, and the scripted drawing playback. */
(function (root) {
  'use strict';
  const key = 'harness.motion.reduce';
  const system = root.matchMedia?.('(prefers-reduced-motion: reduce)');
  let manual = false;
  try { manual = root.localStorage.getItem(key) === '1'; } catch (_) {}
  const listeners = new Set();
  const marks = new WeakMap();
  const animations = new Set();
  const reduced = () => manual || !!system?.matches;
  const preference = {
    get matches() { return reduced(); },
    addEventListener(type, fn) { if (type === 'change') listeners.add(fn); },
    removeEventListener(type, fn) { if (type === 'change') listeners.delete(fn); }
  };
  function refresh() {
    const value = reduced();
    document.documentElement.dataset.motion = value ? 'reduce' : 'normal';
    if (value) animations.forEach(animation => animation.cancel());
    listeners.forEach(listener => listener({ matches: value }));
  }
  function toggle() {
    manual = !manual;
    try { root.localStorage.setItem(key, manual ? '1' : '0'); } catch (_) {}
    refresh();
  }
  function play(node, frames, duration = 180) {
    if (!node?.animate || !node.isConnected || reduced()) return null;
    const animation = node.animate(frames, { duration, easing: 'cubic-bezier(.22,.7,.25,1)' });
    animations.add(animation);
    animation.finished.then(() => animations.delete(animation), () => animations.delete(animation));
    return animation;
  }
  function reveal(node) { return play(node, [{ opacity: .62, translate: '0 3px' }, { opacity: 1, translate: '0 0' }]); }
  function focus(node) {
    if (!node) return;
    node.classList.add('motion-focus');
    play(node, [{ opacity: .45 }, { opacity: 1 }], 260);
  }
  function activate(row, active) {
    if (!row || !active) return;
    let mark = marks.get(row);
    if (!mark) {
      mark = document.createElement('span');
      mark.className = 'motion-nav-mark';
      mark.setAttribute('aria-hidden', 'true');
      row.append(mark);
      marks.set(row, mark);
    }
    mark.style.setProperty('--motion-nav-x', active.offsetLeft + 'px');
    mark.style.setProperty('--motion-nav-width', active.offsetWidth + 'px');
  }
  const taught = new Set();
  document.addEventListener('click', event => {
    const item = event.target?.closest?.('#menubar .dropdown-item');
    const shortcut = item?.querySelector('.dd-key')?.textContent?.trim();
    if (!shortcut || taught.has(shortcut)) return;
    taught.add(shortcut);
    const area = item.getBoundingClientRect();
    const key = document.createElement('kbd');
    key.className = 'motion-shortcut';
    key.textContent = shortcut;
    key.style.top = Math.max(4, area.top) + 'px';
    key.style.left = Math.max(4, Math.min(root.innerWidth - 100, area.right - 100)) + 'px';
    document.body.append(key);
    reveal(key);
    root.setTimeout(() => key.remove(), 1300);
  }, true);
  document.addEventListener('toggle', event => {
    const details = event.target;
    if (details?.tagName === 'DETAILS' && details.open) {
      Array.from(details.children).filter(child => child.tagName !== 'SUMMARY')
        .slice(0, 4).forEach(reveal);
    }
  }, true);
  system?.addEventListener?.('change', refresh);
  refresh();
  root.HMotion = { reduced, manual: () => manual, toggle, play, reveal, focus, activate, preference };
})(window);
