(async function () {
  const user = await Layout.requireAuth('admin');
  const c = Layout.mount({ role: 'admin', user, active: 'quizzes', title: 'Quizzes' });
  const state = { page: 1, search: '', status: '' };
  c.innerHTML = `
    <div class="page-head"><div><h1>Quizzes</h1><p>Create quizzes, add questions and publish them.</p></div><button class="btn primary" id="add">${UI.icon('plus')} New quiz</button></div>
    <div class="toolbar"><div class="search">${UI.icon('search')}<input id="q" placeholder="Search quizzes" aria-label="Search"></div>
      <select id="status" aria-label="Status"><option value="">All statuses</option><option value="draft">Draft</option><option value="published">Published</option><option value="closed">Closed</option></select></div>
    <div class="card"><div id="list"></div><div id="pager"></div></div>`;
  UI.icons();
  const list = c.querySelector('#list');

  async function load() {
    list.innerHTML = UI.loading();
    try {
      const { data, meta } = await API.get('/quizzes', state);
      list.innerHTML = data.length ? `<div class="table-wrap"><table><thead><tr><th>Title</th><th>Questions</th><th>Total marks</th><th>Total time</th><th>Status</th><th class="right">Actions</th></tr></thead><tbody>
      ${data.map((q) => `<tr><td><a href="quiz-detail.html?id=${q.id}"><b>${UI.esc(q.title)}</b></a></td><td>${q.questionCount}</td><td>${q.totalMarks}</td><td>${UI.fmtDuration(q.totalSeconds)}</td><td>${UI.statusBadge(q.status)}</td>
        <td class="right nowrap"><a class="btn sm" href="quiz-detail.html?id=${q.id}">${UI.icon('list-checks')} Manage</a>
        ${q.status === 'published' ? `<button class="btn sm" data-status="closed" data-id="${q.id}">Close</button>` : `<button class="btn sm primary" data-status="published" data-id="${q.id}">Publish</button>`}
        <button class="btn sm icon" data-del="${q.id}" aria-label="Delete" title="Delete">${UI.icon('trash-2')}</button></td></tr>`).join('')}</tbody></table></div>`
        : UI.empty('clipboard-list', 'No quizzes yet', 'Create your first quiz.');
      UI.pager(c.querySelector('#pager'), meta, (p) => { state.page = p; load(); });
      list.querySelectorAll('[data-status]').forEach((b) => b.addEventListener('click', async () => {
        try { await API.patch(`/quizzes/${b.dataset.id}/status`, { status: b.dataset.status }); UI.toast('Quiz ' + b.dataset.status); load(); } catch (e) { UI.toast(e.message, 'error'); }
      }));
      list.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
        if (!(await UI.confirmDialog({ title: 'Delete quiz', message: 'This permanently deletes the quiz, its questions, all attempts and results.', confirmText: 'Delete quiz', danger: true }))) return;
        try { await API.del('/quizzes/' + b.dataset.del); UI.toast('Quiz deleted'); load(); } catch (e) { UI.toast(e.message, 'error'); }
      }));
      UI.icons();
    } catch (e) { list.innerHTML = UI.errorBox(e.message); UI.icons(); }
  }

  c.querySelector('#add').addEventListener('click', () => window.QuizForm.open(null, (q) => { location.href = 'quiz-detail.html?id=' + q.id; }));
  c.querySelector('#q').addEventListener('input', UI.debounce((e) => { state.search = e.target.value.trim(); state.page = 1; load(); }));
  c.querySelector('#status').addEventListener('change', (e) => { state.status = e.target.value; state.page = 1; load(); });
  load();
})();
