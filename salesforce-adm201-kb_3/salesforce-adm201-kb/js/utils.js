/* ============================================================
   utils.js — small shared helpers (DOM, formatting, dialogs)
   ============================================================ */

const Utils = (() => {

  function el(tag, attrs = {}, children = []) {
    const node = document.createElement(tag);
    Object.entries(attrs).forEach(([k, v]) => {
      if (k === 'class') node.className = v;
      else if (k === 'html') node.innerHTML = v;
      else if (k.startsWith('on') && typeof v === 'function') node.addEventListener(k.slice(2), v);
      else if (v !== null && v !== undefined) node.setAttribute(k, v);
    });
    (Array.isArray(children) ? children : [children]).forEach(c => {
      if (c === null || c === undefined) return;
      node.appendChild(typeof c === 'string' ? document.createTextNode(c) : c);
    });
    return node;
  }

  function escapeHTML(str) {
    return String(str ?? '').replace(/[&<>"']/g, s => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[s]));
  }

  function debounce(fn, wait = 400) {
    let t;
    return (...args) => {
      clearTimeout(t);
      t = setTimeout(() => fn(...args), wait);
    };
  }

  function formatMinutes(mins) {
    mins = mins || 0;
    if (mins < 60) return `${mins}m`;
    const h = Math.floor(mins / 60);
    const m = mins % 60;
    return m ? `${h}h ${m}m` : `${h}h`;
  }

  function formatDate(ts) {
    const d = new Date(ts);
    return d.toLocaleDateString(undefined, { year: 'numeric', month: 'short', day: 'numeric' }) +
      ' · ' + d.toLocaleTimeString(undefined, { hour: '2-digit', minute: '2-digit' });
  }

  function timeAgo(ts) {
    const diff = Date.now() - ts;
    const mins = Math.floor(diff / 60000);
    if (mins < 1) return 'just now';
    if (mins < 60) return `${mins}m ago`;
    const hrs = Math.floor(mins / 60);
    if (hrs < 24) return `${hrs}h ago`;
    const days = Math.floor(hrs / 24);
    if (days < 30) return `${days}d ago`;
    return formatDate(ts);
  }

  const MASTERY_META = {
    unknown: { label: "Don't know", color: 'var(--danger)', dot: '🔴' },
    learning: { label: 'Learning', color: 'var(--warning)', dot: '🟡' },
    mastered: { label: 'Mastered', color: 'var(--success)', dot: '🟢' },
  };

  /* ---------------------- modal (generic form dialog) ---------------------- */

  function openModal(innerNode, { onClose } = {}) {
    const overlay = document.getElementById('modalOverlay');
    const box = document.getElementById('modalBox');
    box.innerHTML = '';
    box.appendChild(innerNode);
    overlay.classList.add('open');
    document.body.classList.add('modal-lock');
    const closeHandler = (e) => {
      if (e.target === overlay) closeModal();
    };
    overlay.addEventListener('click', closeHandler, { once: true });
    const escHandler = (e) => {
      if (e.key === 'Escape') closeModal();
    };
    document.addEventListener('keydown', escHandler);
    overlay._escHandler = escHandler;
    overlay._onClose = onClose;
    const firstInput = box.querySelector('input, textarea, select');
    if (firstInput) setTimeout(() => firstInput.focus(), 30);
  }

  function closeModal() {
    const overlay = document.getElementById('modalOverlay');
    overlay.classList.remove('open');
    document.body.classList.remove('modal-lock');
    if (overlay._escHandler) document.removeEventListener('keydown', overlay._escHandler);
    if (overlay._onClose) overlay._onClose();
  }

  /* ---------------------- confirm dialog ---------------------- */

  function confirmDialog({ title, message, confirmLabel = 'Delete', danger = true }) {
    return new Promise((resolve) => {
      const overlay = document.getElementById('confirmOverlay');
      const box = document.getElementById('confirmBox');
      box.innerHTML = '';
      box.appendChild(el('div', { class: 'confirm-title' }, title));
      box.appendChild(el('div', { class: 'confirm-message' }, message));
      const actions = el('div', { class: 'confirm-actions' });
      const cancelBtn = el('button', { class: 'ghost-btn' }, 'Cancel');
      const okBtn = el('button', { class: danger ? 'danger-btn' : 'primary-btn' }, confirmLabel);
      actions.appendChild(cancelBtn);
      actions.appendChild(okBtn);
      box.appendChild(actions);
      overlay.classList.add('open');
      document.body.classList.add('modal-lock');

      function cleanup(result) {
        overlay.classList.remove('open');
        document.body.classList.remove('modal-lock');
        overlay.removeEventListener('click', overlayClick);
        document.removeEventListener('keydown', escHandler);
        resolve(result);
      }
      function overlayClick(e) { if (e.target === overlay) cleanup(false); }
      function escHandler(e) { if (e.key === 'Escape') cleanup(false); }

      cancelBtn.addEventListener('click', () => cleanup(false));
      okBtn.addEventListener('click', () => cleanup(true));
      overlay.addEventListener('click', overlayClick);
      document.addEventListener('keydown', escHandler);
      setTimeout(() => okBtn.focus(), 30);
    });
  }

  /* ---------------------- toast ---------------------- */

  function toast(message, type = 'default') {
    const stack = document.getElementById('toast-stack');
    const node = el('div', { class: `toast toast-${type}` }, message);
    stack.appendChild(node);
    requestAnimationFrame(() => node.classList.add('show'));
    setTimeout(() => {
      node.classList.remove('show');
      setTimeout(() => node.remove(), 250);
    }, 2600);
  }

  return { el, escapeHTML, debounce, formatMinutes, formatDate, timeAgo, MASTERY_META, openModal, closeModal, confirmDialog, toast };
})();
