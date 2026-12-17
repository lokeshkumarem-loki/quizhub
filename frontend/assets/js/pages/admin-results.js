(async function () {
  const user = await Layout.requireAuth('admin');
  const c = Layout.mount({ role: 'admin', user, active: 'results', title: 'Results' });
  const state = { page: 1, quizId: '', userId: '' };
  c.innerHTML = `
    <div class="page-head"><div><h1>Results</h1><p>All submitted quiz attempts.</p></div><button class="btn" id="csv">${UI.icon('download')} Export CSV</button></div>
    <div class="toolbar"><select id="quiz" aria-label="Quiz"><option value="">All quizzes</option></select><select id="usr" aria-label="User"><option value="">All users</option></select></div>
    <div class="card"><div id="list"></div><div id="pager"></div></div>`;
  UI.icons();
  const list = c.querySelector('#list');
  try {
    const [qz, us] = await Promise.all([API.get('/quizzes', { limit: 100 }), API.get('/users', { limit: 100 })]);
    c.querySelector('#quiz').insertAdjacentHTML('beforeend', qz.data.map((q) => `<option value="${q.id}">${UI.esc(q.title)}</option>`).join(''));
    c.querySelector('#usr').insertAdjacentHTML('beforeend', us.data.map((u) => `<option value="${u.id}">${UI.esc(u.fullName)} (@${UI.esc(u.username)})</option>`).join(''));
  } catch (e) { UI.toast(e.message, 'error'); }

  async function load() {
    list.innerHTML = UI.loading();
    try {
      const { data, meta } = await API.get('/results', state);
      list.innerHTML = data.length ? `<div class="table-wrap"><table><thead><tr><th>User</th><th>Quiz</th><th>Marks</th><th>Percentage</th><th>Completion time</th><th>Focus warnings</th><th>Result</th><th>Submitted</th><th></th></tr></thead><tbody>
      ${data.map((r) => `<tr><td><b>${UI.esc(r.user.fullName || '-')}</b><div class="small muted">@${UI.esc(r.user.username || '')}</div></td><td>${UI.esc(r.quiz.title || '-')}</td>
        <td>${r.obtainedMarks}/${r.totalMarks}</td><td>${UI.pct(r.percentage)}</td><td>${UI.fmtDuration(r.completionTimeSeconds)}</td><td>${r.violationCount ? `<span class="badge ${r.violationCount >= 3 ? 'red' : 'amber'}">${r.violationCount}</span>` : '<span class="muted">0</span>'}</td><td>${UI.statusBadge(r.status)}</td>
        <td class="muted nowrap">${UI.fmtDate(r.submittedAt)}</td><td><button class="btn sm" data-view="${r.id}">View</button></td></tr>`).join('')}</tbody></table></div>`
        : UI.empty('chart-column', 'No results found', 'Try changing the filters.');
      UI.pager(c.querySelector('#pager'), meta, (p) => { state.page = p; load(); });
      list.querySelectorAll('[data-view]').forEach((b) => b.addEventListener('click', () => detail(b.dataset.view)));
      UI.icons();
    } catch (e) { list.innerHTML = UI.errorBox(e.message); UI.icons(); }
  }

  async function detail(rid) {
    try {
      const { data: r } = await API.get('/results/' + rid);
      UI.modal({ title: `${r.user.fullName} - ${r.quiz.title}`, wide: true,
        body: `<p>${r.obtainedMarks}/${r.totalMarks} (${UI.pct(r.percentage)}) &middot; ${UI.statusBadge(r.status)} &middot; ${UI.fmtDuration(r.completionTimeSeconds)} &middot; ${r.correctCount} correct, ${r.incorrectCount} incorrect, ${r.unansweredCount} unanswered</p>
        ${r.review.map((q, i) => `<div class="card card-pad" style="margin-bottom:10px"><b>${i + 1}. ${UI.esc(q.text)}</b>
          <ul class="qopts">${q.options.map((o) => `<li class="${o.id === q.correctOptionId ? 'correct' : ''}">${UI.icon(o.id === q.correctOptionId ? 'circle-check' : o.id === q.selectedOptionId ? 'circle-x' : 'circle')} ${UI.esc(o.text)}${o.id === q.selectedOptionId ? ' <span class="badge blue">selected</span>' : ''}</li>`).join('')}</ul>
          ${q.selectedOptionId ? '' : '<div class="small muted">Not answered</div>'}</div>`).join('')}` });
    } catch (e) { UI.toast(e.message, 'error'); }
  }

  c.querySelector('#quiz').addEventListener('change', (e) => { state.quizId = e.target.value; state.page = 1; load(); });
  c.querySelector('#usr').addEventListener('change', (e) => { state.userId = e.target.value; state.page = 1; load(); });
  c.querySelector('#csv').addEventListener('click', async (e) => {
    try { await UI.withButton(e.currentTarget, () => API.download('/results/export', { quizId: state.quizId, userId: state.userId }, 'quiz-results.csv')); } catch (ex) { UI.toast(ex.message, 'error'); }
  });
  load();
})();
