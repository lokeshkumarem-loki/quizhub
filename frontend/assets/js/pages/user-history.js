(async function () {
  const user = await Layout.requireAuth('user');
  const c = Layout.mount({ role: 'user', user, active: 'history', title: 'My Results' });
  const state = { page: 1 };
  c.innerHTML = `<div class="page-head"><div><h1>My results</h1><p>All your previous attempts.</p></div></div><div class="card"><div id="list"></div><div id="pager"></div></div>`;
  const list = c.querySelector('#list');
  async function load() {
    list.innerHTML = UI.loading();
    try {
      const { data, meta } = await API.get('/results', state);
      list.innerHTML = data.length ? `<div class="table-wrap"><table><thead><tr><th>Quiz</th><th>Marks</th><th>Percentage</th><th>Time</th><th>Result</th><th>Submitted</th><th></th></tr></thead><tbody>
      ${data.map((r) => `<tr><td><b>${UI.esc(r.quiz.title)}</b></td><td>${r.obtainedMarks}/${r.totalMarks}</td><td>${UI.pct(r.percentage)}</td><td>${UI.fmtDuration(r.completionTimeSeconds)}</td><td>${UI.statusBadge(r.status)}</td><td class="muted nowrap">${UI.fmtDate(r.submittedAt)}</td><td><a class="btn sm" href="result.html?id=${r.id}">Review</a></td></tr>`).join('')}</tbody></table></div>`
        : UI.empty('history', 'No attempts yet', 'Take a quiz from your dashboard.');
      UI.pager(c.querySelector('#pager'), meta, (p) => { state.page = p; load(); });
      UI.icons();
    } catch (e) { list.innerHTML = UI.errorBox(e.message); UI.icons(); }
  }
  load();
})();
