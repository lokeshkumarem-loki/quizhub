(async function () {
  const user = await Layout.requireAuth('admin');
  const c = Layout.mount({ role: 'admin', user, active: 'users', title: 'Users' });
  const state = { page: 1, search: '', status: '' };
  c.innerHTML = `
    <div class="page-head"><div><h1>Users</h1><p>Manage who can take quizzes.</p></div><button class="btn primary" id="add">${UI.icon('user-plus')} Add user</button></div>
    <div class="toolbar"><div class="search">${UI.icon('search')}<input id="q" placeholder="Search name or username" aria-label="Search"></div>
      <select id="status" aria-label="Status"><option value="">All statuses</option><option value="active">Active</option><option value="inactive">Inactive</option></select></div>
    <div class="card"><div id="list"></div><div id="pager"></div></div>`;
  UI.icons();
  const list = c.querySelector('#list');

  async function load() {
    list.innerHTML = UI.loading();
    try {
      const { data, meta } = await API.get('/users', state);
      list.innerHTML = data.length ? `<div class="table-wrap"><table><thead><tr><th>Full name</th><th>Username</th><th>Role</th><th>Status</th><th>Created</th><th class="right">Actions</th></tr></thead><tbody>
        ${data.map((u) => `<tr><td><b>${UI.esc(u.fullName)}</b></td><td>@${UI.esc(u.username)}</td><td><span class="badge blue">${UI.esc(u.role)}</span></td>
        <td>${UI.statusBadge(u.isActive ? 'active' : 'inactive')}</td><td class="muted nowrap">${UI.fmtDay(u.createdAt)}</td>
        <td class="right nowrap"><a class="btn sm" href="user-detail.html?id=${u.id}">${UI.icon('history')} History</a>
          <button class="btn sm icon" data-edit="${u.id}" title="Edit" aria-label="Edit">${UI.icon('pencil')}</button>
          <button class="btn sm icon" data-toggle="${u.id}" title="${u.isActive ? 'Deactivate' : 'Activate'}" aria-label="Toggle active">${UI.icon(u.isActive ? 'user-x' : 'user-check')}</button>
          <button class="btn sm icon" data-del="${u.id}" title="Delete" aria-label="Delete">${UI.icon('trash-2')}</button></td></tr>`).join('')}
        </tbody></table></div>` : UI.empty('users', 'No users found', 'Add a user to get started.');
      UI.pager(c.querySelector('#pager'), meta, (p) => { state.page = p; load(); });
      const byId = Object.fromEntries(data.map((u) => [u.id, u]));
      list.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => form(byId[b.dataset.edit])));
      list.querySelectorAll('[data-toggle]').forEach((b) => b.addEventListener('click', async () => {
        const u = byId[b.dataset.toggle];
        try { await API.put('/users/' + u.id, { isActive: !u.isActive }); UI.toast(`${u.fullName} ${u.isActive ? 'deactivated' : 'activated'}`); load(); } catch (e) { UI.toast(e.message, 'error'); }
      }));
      list.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
        const u = byId[b.dataset.del];
        if (!(await UI.confirmDialog({ title: 'Delete user', message: `Delete <b>${UI.esc(u.fullName)}</b>? This cannot be undone.`, confirmText: 'Delete', danger: true }))) return;
        try { await API.del('/users/' + u.id); UI.toast('User deleted'); load(); } catch (e) { UI.toast(e.message, 'error'); }
      }));
      UI.icons();
    } catch (e) { list.innerHTML = UI.errorBox(e.message); UI.icons(); }
  }

  function form(u) {
    const m = UI.modal({
      title: u ? 'Edit user' : 'Add user',
      body: `<div class="form-error hidden" id="fe"></div><form id="uf" novalidate>
        <div class="field"><label for="f-name">Full name</label><input id="f-name" value="${UI.esc(u?.fullName || '')}" required maxlength="100"></div>
        <div class="field"><label for="f-user">Username</label><input id="f-user" value="${UI.esc(u?.username || '')}" required maxlength="30" autocapitalize="none"><div class="hint">3-30 characters: letters, numbers, dot, dash, underscore. Must be unique.</div></div>
        <div class="field"><label><input type="checkbox" id="f-active" style="width:auto" ${u?.isActive === false ? '' : 'checked'}> Active (can sign in)</label></div></form>`,
      footer: `<button class="btn" data-close>Cancel</button><button class="btn primary" id="save">Save</button>`,
    });
    const save = async () => {
      const fe = m.el.querySelector('#fe'); fe.classList.add('hidden');
      const body = { fullName: m.el.querySelector('#f-name').value.trim(), username: m.el.querySelector('#f-user').value.trim(), isActive: m.el.querySelector('#f-active').checked };
      try {
        await UI.withButton(m.el.querySelector('#save'), () => (u ? API.put('/users/' + u.id, body) : API.post('/users', body)));
        m.close(); UI.toast(u ? 'User updated' : 'User created'); load();
      } catch (e) { fe.textContent = e.message; fe.classList.remove('hidden'); }
    };
    m.el.querySelector('#save').addEventListener('click', save);
    m.el.querySelector('#uf').addEventListener('submit', (e) => { e.preventDefault(); save(); });
  }

  c.querySelector('#add').addEventListener('click', () => form());
  c.querySelector('#q').addEventListener('input', UI.debounce((e) => { state.search = e.target.value.trim(); state.page = 1; load(); }));
  c.querySelector('#status').addEventListener('change', (e) => { state.status = e.target.value; state.page = 1; load(); });
  load();
})();
