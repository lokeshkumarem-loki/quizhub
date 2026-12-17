(async function () {
  const user = await Layout.requireAuth('user');
  const c = Layout.mount({ role: 'user', user, active: 'dashboard', title: 'Dashboard' });
  c.innerHTML = UI.loading();
  try {
    const { data: d } = await API.get('/dashboard/user');
    const stat = (ic, cls, val, lbl) => `<div class="card stat"><div class="ico ${cls}">${UI.icon(ic)}</div><div><div class="val">${val}</div><div class="lbl">${lbl}</div></div></div>`;
    c.innerHTML = `
      <div class="page-head"><div><h1>Welcome, ${UI.esc(user.fullName.split(' ')[0])} \u{1F44B}</h1><p>Pick a quiz below and test yourself.</p></div></div>
      <div class="grid cols-4" style="margin-bottom:22px">
        ${stat('clipboard-list', '', d.counts.available, 'Available quizzes')}${stat('check-check', 'green', d.counts.completed, 'Completed')}
        ${stat('hourglass', 'amber', d.counts.pending, 'Pending')}${stat('percent', '', UI.pct(d.stats.averagePercentage), 'Average score')}</div>
      <h2 style="margin-bottom:12px">Available quizzes</h2>
      ${d.availableQuizzes.length ? `<div class="grid cols-3" style="margin-bottom:26px">${d.availableQuizzes.map((q) => `
        <div class="card quiz-card"><div style="display:flex;justify-content:space-between;gap:8px"><h3>${UI.esc(q.title)}</h3>${q.completed ? '<span class="badge green">Completed</span>' : '<span class="badge blue">New</span>'}</div>
          <p class="muted small" style="margin:0">${UI.esc(q.description || 'No description')}</p>
          <div class="meta"><span>${UI.icon('timer')} ${UI.fmtDuration(q.totalSeconds)}</span><span>${UI.icon('list-checks')} ${q.questionCount} questions</span><span>${UI.icon('star')} ${q.totalMarks} marks</span></div>
          <div class="small muted">Attempts ${q.attemptsUsed}/${q.maxAttempts}</div>
          <div style="margin-top:auto">${q.canStart ? `<button class="btn primary block" data-start="${q.id}">${q.inProgressAttemptId ? 'Resume quiz' : 'Start quiz'}</button>` : '<button class="btn block" disabled>No attempts left</button>'}</div></div>`).join('')}</div>`
        : `<div class="card" style="margin-bottom:26px">${UI.empty('clipboard-list', 'No quizzes available', 'Check back later for new quizzes.')}</div>`}
      <div class="grid cols-2"><div class="card"><div class="card-head"><h2>Recent results</h2><a class="small" href="history.html">View all</a></div>
        ${d.recentResults.length ? `<div class="table-wrap"><table><tbody>${d.recentResults.map((r) => `<tr><td><a href="result.html?id=${r.id}">${UI.esc(r.quizTitle)}</a><div class="small muted">${UI.fmtDate(r.submittedAt)}</div></td><td>${r.obtainedMarks}/${r.totalMarks}</td><td>${UI.statusBadge(r.status)}</td></tr>`).join('')}</tbody></table></div>` : UI.empty('history', 'No results yet')}</div>
        <div class="card card-pad"><h2 style="margin-bottom:14px">Your statistics</h2>
          <p class="muted" style="margin:0 0 6px">Attempts completed: <b style="color:var(--text)">${d.stats.attempts}</b></p>
          <p class="muted" style="margin:0 0 6px">Best score: <b style="color:var(--text)">${UI.pct(d.stats.bestPercentage)}</b></p>
          <p class="muted" style="margin:0 0 6px">Passed: <b style="color:var(--text)">${d.stats.passed}</b></p>
          <p class="muted" style="margin:0">Average: <b style="color:var(--text)">${UI.pct(d.stats.averagePercentage)}</b></p></div></div>`;
    UI.icons();
    c.querySelectorAll('[data-start]').forEach((b) => b.addEventListener('click', async () => {
      try { const { data } = await UI.withButton(b, () => API.post('/attempts/start', { quizId: b.dataset.start })); location.href = 'quiz.html?attempt=' + data.id; }
      catch (e) { UI.toast(e.message, 'error'); }
    }));
  } catch (e) { c.innerHTML = UI.errorBox(e.message); UI.icons(); }
})();
