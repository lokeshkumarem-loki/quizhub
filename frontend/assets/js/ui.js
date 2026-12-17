(function () {
  const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const icons = () => { if (window.lucide) window.lucide.createIcons(); };
  const icon = (name, cls = '') => `<i data-lucide="${name}" class="${cls}"></i>`;

  const fmtDate = (d) => d ? new Date(d).toLocaleString(undefined, { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' }) : '-';
  const fmtDay = (d) => d ? new Date(d).toLocaleDateString(undefined, { day: '2-digit', month: 'short', year: 'numeric' }) : '-';
  const fmtDuration = (sec) => { sec = Math.max(0, Math.round(sec || 0)); const m = Math.floor(sec / 60), s = sec % 60; return m >= 60 ? `${Math.floor(m / 60)}h ${m % 60}m ${s}s` : `${m}m ${String(s).padStart(2, '0')}s`; };
  const pct = (n) => (Math.round((n || 0) * 10) / 10) + '%';
  const toLocalInput = (d) => { if (!d) return ''; const x = new Date(d); x.setMinutes(x.getMinutes() - x.getTimezoneOffset()); return x.toISOString().slice(0, 16); };
  const debounce = (fn, ms = 300) => { let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); }; };

  function toast(message, type = 'success') {
    let box = document.querySelector('.toasts');
    if (!box) { box = document.createElement('div'); box.className = 'toasts'; box.setAttribute('role', 'status'); box.setAttribute('aria-live', 'polite'); document.body.appendChild(box); }
    const t = document.createElement('div');
    t.className = 'toast ' + type;
    t.innerHTML = icon(type === 'error' ? 'circle-alert' : 'circle-check') + `<div>${esc(message)}</div>`;
    box.appendChild(t); icons();
    setTimeout(() => t.remove(), type === 'error' ? 6000 : 3500);
  }

  function modal({ title, body, footer = '', wide = false, onClose }) {
    const ov = document.createElement('div');
    ov.className = 'overlay';
    ov.innerHTML = `<div class="modal ${wide ? 'wide' : ''}" role="dialog" aria-modal="true" aria-label="${esc(title)}">
      <div class="modal-head"><h2>${esc(title)}</h2><button class="btn icon ghost" data-close aria-label="Close">${icon('x')}</button></div>
      <div class="modal-body">${body}</div>${footer ? `<div class="modal-foot">${footer}</div>` : ''}</div>`;
    document.body.appendChild(ov);
    const close = () => { ov.remove(); document.removeEventListener('keydown', onKey); onClose && onClose(); };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    ov.addEventListener('mousedown', (e) => { if (e.target === ov) close(); });
    ov.querySelectorAll('[data-close]').forEach((b) => b.addEventListener('click', close));
    icons();
    const first = ov.querySelector('input,select,textarea,button.primary'); first && first.focus();
    return { el: ov, close };
  }

  function confirmDialog({ title = 'Are you sure?', message = '', confirmText = 'Confirm', danger = false }) {
    return new Promise((resolve) => {
      let done = false;
      const m = modal({
        title, body: `<p style="margin:0">${message}</p>`,
        footer: `<button class="btn" data-close>Cancel</button><button class="btn ${danger ? 'danger' : 'primary'}" data-ok>${esc(confirmText)}</button>`,
        onClose: () => { if (!done) resolve(false); },
      });
      m.el.querySelector('[data-ok]').addEventListener('click', () => { done = true; m.close(); resolve(true); });
    });
  }

  const loading = () => `<div class="loading"><div class="spinner" aria-label="Loading"></div></div>`;
  const empty = (ic, title, text = '') => `<div class="empty">${icon(ic)}<h3>${esc(title)}</h3><p>${esc(text)}</p></div>`;
  const errorBox = (msg) => `<div class="empty">${icon('triangle-alert')}<h3>Something went wrong</h3><p>${esc(msg)}</p></div>`;

  function pager(el, meta, onPage) {
    if (!meta || meta.pages <= 1) { el.innerHTML = meta ? `<span class="muted small">${meta.total} record${meta.total === 1 ? '' : 's'}</span>` : ''; el.className = 'pager'; return; }
    el.className = 'pager';
    el.innerHTML = `<span class="muted small">Page ${meta.page} of ${meta.pages} &middot; ${meta.total} records</span>
      <span class="actions"><button class="btn sm" data-p="-1" ${meta.page <= 1 ? 'disabled' : ''}>${icon('chevron-left')} Prev</button><button class="btn sm" data-p="1" ${meta.page >= meta.pages ? 'disabled' : ''}>Next ${icon('chevron-right')}</button></span>`;
    el.querySelectorAll('[data-p]').forEach((b) => b.addEventListener('click', () => onPage(meta.page + Number(b.dataset.p))));
    icons();
  }

  const statusBadge = (s) => ({
    published: '<span class="badge green">Published</span>', draft: '<span class="badge">Draft</span>', closed: '<span class="badge red">Closed</span>',
    passed: '<span class="badge green">Passed</span>', failed: '<span class="badge red">Failed</span>',
    active: '<span class="badge green">Active</span>', inactive: '<span class="badge red">Inactive</span>',
    open: '<span class="badge green">Open</span>', upcoming: '<span class="badge amber">Upcoming</span>', ended: '<span class="badge red">Ended</span>',
  }[s] || `<span class="badge">${esc(s)}</span>`);

  async function withButton(btn, fn) {
    btn.disabled = true;
    try { return await fn(); } finally { btn.disabled = false; }
  }

  window.UI = { esc, icon, icons, fmtDate, fmtDay, fmtDuration, pct, toLocalInput, debounce, toast, modal, confirmDialog, loading, empty, errorBox, pager, statusBadge, withButton };
})();
