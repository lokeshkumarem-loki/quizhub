(async function () {
  const user = await Layout.requireAuth('admin');
  const c = Layout.mount({ role: 'admin', user, active: 'dashboard', title: 'Dashboard' });
  c.innerHTML = UI.loading();
  try {
    const { data: d } = await API.get('/dashboard/admin');
    const stat = (ic, cls, val, lbl) => `<div class="card stat"><div class="ico ${cls}">${UI.icon(ic)}</div><div><div class="val">${val}</div><div class="lbl">${lbl}</div></div></div>`;
    c.innerHTML = `
      <div class="page-head"><div><h1>Dashboard</h1><p>Overview of users, quizzes and activity.</p></div>
        <div class="actions"><a class="btn" href="users.html">${UI.icon('user-plus')} Add user</a><a class="btn primary" href="quizzes.html">${UI.icon('plus')} New quiz</a></div></div>
      <div class="grid cols-4" style="margin-bottom:16px">
        ${stat('users', '', d.totalUsers, 'Total users')}${stat('user-check', 'green', d.activeUsers, 'Active users')}
        ${stat('clipboard-list', '', d.totalQuizzes, 'Total quizzes')}${stat('megaphone', 'green', d.publishedQuizzes, 'Published quizzes')}
        ${stat('pen-line', 'amber', d.totalAttempts, 'Total attempts')}${stat('check-check', '', d.completedAttempts, 'Completed')}
        ${stat('percent', 'amber', UI.pct(d.averagePercentage), 'Average score')}${stat('award', 'green', d.passRate + '%', 'Pass rate')}
      </div>
      <div class="card"><div class="card-head"><h2>Recent quiz activity</h2><a href="results.html" class="small">View all</a></div>
        ${d.recentActivity.length ? `<div class="table-wrap"><table><thead><tr><th>User</th><th>Quiz</th><th>Score</th><th>Result</th><th>When</th></tr></thead><tbody>
        ${d.recentActivity.map((r) => `<tr><td>${UI.esc(r.user)}</td><td>${UI.esc(r.quiz)}</td><td>${r.obtainedMarks}/${r.totalMarks} (${UI.pct(r.percentage)})</td><td>${UI.statusBadge(r.status)}</td><td class="muted nowrap">${UI.fmtDate(r.submittedAt)}</td></tr>`).join('')}
        </tbody></table></div>` : UI.empty('activity', 'No activity yet', 'Results appear here once users submit quizzes.')}</div>`;
    UI.icons();
  } catch (e) { c.innerHTML = UI.errorBox(e.message); UI.icons(); }
})();
