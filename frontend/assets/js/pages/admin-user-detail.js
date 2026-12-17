(async function () {
  const user = await Layout.requireAuth('admin');
  const c = Layout.mount({ role: 'admin', user, active: 'users', title: 'User History' });
  const id = new URLSearchParams(location.search).get('id');
  c.innerHTML = UI.loading();
  try {
    const { data } = await API.get(`/users/${id}/results`);
    const { user: u, results } = data;
    const avg = results.length ? results.reduce((s, r) => s + r.percentage, 0) / results.length : 0;
    c.innerHTML = `<div class="page-head"><div><a href="users.html" class="small">${UI.icon('arrow-left')} Back to users</a><h1 style="margin-top:6px">${UI.esc(u.fullName)}</h1>
      <p>@${UI.esc(u.username)} &middot; ${UI.statusBadge(u.isActive ? 'active' : 'inactive')} &middot; joined ${UI.fmtDay(u.createdAt)}</p></div></div>
      <div class="grid cols-3" style="margin-bottom:16px">
        <div class="card stat"><div class="ico">${UI.icon('pen-line')}</div><div><div class="val">${results.length}</div><div class="lbl">Attempts</div></div></div>
        <div class="card stat"><div class="ico amber">${UI.icon('percent')}</div><div><div class="val">${UI.pct(avg)}</div><div class="lbl">Average score</div></div></div>
        <div class="card stat"><div class="ico green">${UI.icon('award')}</div><div><div class="val">${results.filter((r) => r.status === 'passed').length}</div><div class="lbl">Passed</div></div></div></div>
      <div class="card"><div class="card-head"><h2>Quiz history</h2></div>${results.length ? `<div class="table-wrap"><table><thead><tr><th>Quiz</th><th>Marks</th><th>Percentage</th><th>Time</th><th>Result</th><th>Submitted</th></tr></thead><tbody>
      ${results.map((r) => `<tr><td>${UI.esc(r.quiz.title)}</td><td>${r.obtainedMarks}/${r.totalMarks}</td><td>${UI.pct(r.percentage)}</td><td>${UI.fmtDuration(r.completionTimeSeconds)}</td><td>${UI.statusBadge(r.status)}</td><td class="muted nowrap">${UI.fmtDate(r.submittedAt)}</td></tr>`).join('')}</tbody></table></div>` : UI.empty('history', 'No attempts yet')}</div>`;
    UI.icons();
  } catch (e) { c.innerHTML = UI.errorBox(e.message); UI.icons(); }
})();
