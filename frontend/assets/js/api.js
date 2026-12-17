(function () {
  const TOKEN_KEY = 'qms_token';
  const Session = {
    get token() { return localStorage.getItem(TOKEN_KEY); },
    set(token) { localStorage.setItem(TOKEN_KEY, token); },
    clear() { localStorage.removeItem(TOKEN_KEY); },
  };

  class ApiError extends Error {
    constructor(message, status, code, details) { super(message); this.status = status; this.code = code; this.details = details; }
  }

  async function raw(method, path, body) {
    let res;
    try {
      res = await fetch(window.APP_CONFIG.API_BASE_URL + path, {
        method,
        headers: { ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}), ...(Session.token ? { Authorization: 'Bearer ' + Session.token } : {}) },
        body: body !== undefined ? JSON.stringify(body) : undefined,
      });
    } catch {
      throw new ApiError('Cannot reach the server. Check your connection and try again.', 0, 'NETWORK');
    }
    return res;
  }

  async function request(method, path, body, { noRedirect } = {}) {
    const res = await raw(method, path, body);
    let json = null;
    try { json = await res.json(); } catch { /* non-JSON */ }
    if (!res.ok || !json || json.success === false) {
      const e = (json && json.error) || {};
      if (res.status === 401 && !noRedirect && Session.token) {
        Session.clear();
        location.href = (location.pathname.includes('/admin/') || location.pathname.includes('/user/') ? '../' : '') + 'index.html?expired=1';
      }
      throw new ApiError(e.message || `Request failed (${res.status})`, res.status, e.code, e.details);
    }
    return json;
  }

  const qs = (o = {}) => {
    const p = new URLSearchParams();
    Object.entries(o).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== '') p.set(k, v); });
    const s = p.toString();
    return s ? '?' + s : '';
  };

  window.Session = Session;
  window.ApiError = ApiError;
  window.API = {
    get: (p, q) => request('GET', p + qs(q)),
    post: (p, b) => request('POST', p, b ?? {}),
    put: (p, b) => request('PUT', p, b),
    patch: (p, b) => request('PATCH', p, b),
    del: (p) => request('DELETE', p),
    login: (p, b) => request('POST', p, b, { noRedirect: true }),
    async download(path, q, filename) {
      const res = await raw('GET', path + qs(q));
      if (!res.ok) { let m = 'Download failed'; try { m = (await res.json()).error.message; } catch {} throw new ApiError(m, res.status); }
      const url = URL.createObjectURL(await res.blob());
      const a = Object.assign(document.createElement('a'), { href: url, download: filename });
      document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);
    },
  };
})();
