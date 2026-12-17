(async function () {
  UI.icons();
  const err = document.getElementById('err');
  const showErr = (m) => { err.textContent = m; err.classList.toggle('hidden', !m); };
  if (new URLSearchParams(location.search).get('expired')) showErr('Your session has expired. Please sign in again.');

  // Already signed in? Go straight to the right place.
  if (Session.token) {
    try { const { data } = await API.get('/auth/me'); location.replace(data.user.role === 'admin' ? 'admin/dashboard.html' : 'user/dashboard.html'); return; } catch { Session.clear(); }
  }

  function choose(role) {
    const admin = role === 'admin';
    document.getElementById('picker').classList.add('hidden');
    document.getElementById('formsWrap').classList.remove('hidden');
    document.getElementById('userForm').classList.toggle('hidden', admin);
    document.getElementById('adminForm').classList.toggle('hidden', !admin);
    document.getElementById('formTitle').textContent = admin ? 'Admin sign in' : 'User sign in';
    document.getElementById('formSub').textContent = admin ? 'Enter the admin password.' : 'Enter a username and your full name. New users are registered automatically.';
    showErr('');
    document.getElementById(admin ? 'a-password' : 'u-username').focus();
  }
  document.querySelectorAll('.role-card').forEach((b) => b.addEventListener('click', () => choose(b.dataset.role)));
  document.getElementById('back').addEventListener('click', () => {
    document.getElementById('formsWrap').classList.add('hidden');
    document.getElementById('picker').classList.remove('hidden');
    showErr('');
  });

  async function submit(e, path, payload, dest) {
    e.preventDefault(); showErr('');
    const btn = e.target.querySelector('button[type=submit]');
    const label = btn.textContent; btn.disabled = true; btn.textContent = 'Please wait...';
    try {
      const { data } = await API.login(path, payload());
      Session.set(data.token);
      location.href = dest;
    } catch (ex) {
      if (ex.message.toLowerCase().includes('password')) document.getElementById('pwField').classList.remove('hidden');
      showErr(ex.message);
      btn.disabled = false; btn.textContent = label;
    }
  }
  const val = (id) => document.getElementById(id).value.trim();
  document.getElementById('userForm').addEventListener('submit', (e) => {
    if (!val('u-username') || !val('u-fullname')) { e.preventDefault(); return showErr('Enter both your username and full name.'); }
    submit(e, '/auth/user/login', () => ({ username: val('u-username'), fullName: val('u-fullname'), ...(val('u-password') ? { password: document.getElementById('u-password').value } : {}) }), 'user/dashboard.html');
  });
  document.getElementById('adminForm').addEventListener('submit', (e) => {
    if (!document.getElementById('a-password').value) { e.preventDefault(); return showErr('Enter the admin password.'); }
    submit(e, '/auth/admin/login', () => ({ password: document.getElementById('a-password').value }), 'admin/dashboard.html');
  });
})();
