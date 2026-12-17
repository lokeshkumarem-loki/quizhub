(function () {
  const ADMIN_NAV = [
    ['dashboard', 'Dashboard', 'layout-dashboard', 'dashboard.html'],
    ['users', 'Users', 'users', 'users.html'],
    ['quizzes', 'Quizzes', 'clipboard-list', 'quizzes.html'],
    ['results', 'Results', 'chart-column', 'results.html'],
    ['leaderboard', 'Leaderboard', 'trophy', 'leaderboard.html'],
  ];
  const USER_NAV = [
    ['dashboard', 'Dashboard', 'layout-dashboard', 'dashboard.html'],
    ['history', 'My Results', 'history', 'history.html'],
    ['leaderboard', 'Leaderboard', 'trophy', 'leaderboard.html'],
  ];

  /** Redirects to login unless a valid session with the required role exists. Returns the user. */
  async function requireAuth(role) {
    const login = '../index.html';
    if (!Session.token) { location.replace(login); return new Promise(() => {}); }
    try {
      const { data } = await API.get('/auth/me');
      if (data.user.role !== role) { location.replace(data.user.role === 'admin' ? '../admin/dashboard.html' : '../user/dashboard.html'); return new Promise(() => {}); }
      return data.user;
    } catch (e) {
      if (e.status === 401) return new Promise(() => {});
      throw e;
    }
  }

  async function logout() {
    try { await API.post('/auth/logout'); } catch { /* ignore */ }
    Session.clear();
    location.href = '../index.html';
  }

  /** Renders the app shell and returns the content element. */
  function mount({ role, user, active, title }) {
    const isAdmin = role === 'admin';
    const nav = isAdmin ? ADMIN_NAV : USER_NAV;
    const links = nav.map(([k, label, ic, href]) => `<a href="${href}" class="${k === active ? 'active' : ''}" ${k === active ? 'aria-current="page"' : ''}>${UI.icon(ic)}<span class="t">${label}</span></a>`).join('');
    const initials = user.fullName.split(' ').map((p) => p[0]).slice(0, 2).join('').toUpperCase();
    document.getElementById('app').innerHTML = `
      <div class="shell ${isAdmin ? '' : 'user-shell'}">
        <aside class="sidebar" id="sidebar"><div class="brand"><span class="logo">${UI.icon('graduation-cap')}</span>QuizHub</div>
          <nav class="nav">${links}</nav><div class="spacer"></div>
          <button class="btn block" id="logoutBtn">${UI.icon('log-out')}<span class="t">Sign out</span></button></aside>
                <div class="main">
          <header class="topbar">
            ${isAdmin ? '' : `<span class="brand" style="padding:0"><span class="logo">${UI.icon('graduation-cap')}</span>QuizHub</span>`}
            ${isAdmin ? `<span class="title">${UI.esc(title)}</span>` : `<nav class="topnav">${links}</nav>`}
            <span class="grow"></span>
            <span class="userchip"><span class="avatar">${UI.esc(initials)}</span><span class="name small"><b>${UI.esc(user.fullName)}</b><br><span class="muted">${isAdmin ? 'Administrator' : '@' + UI.esc(user.username)}</span></span></span>
            ${isAdmin ? '' : `<button class="btn icon ghost" id="logoutBtn2" aria-label="Sign out">${UI.icon('log-out')}</button>`}
          </header>
          <main class="content" id="content"></main>
        </div>
      </div>`;
    document.title = title + ' | QuizHub';
    document.getElementById('logoutBtn').addEventListener('click', logout);
    document.getElementById('logoutBtn2')?.addEventListener('click', logout);
    UI.icons();
    return document.getElementById('content');
  }

  window.Layout = { requireAuth, mount, logout };
})();
