(async function () {
  const user = await Layout.requireAuth('user');
  const c = Layout.mount({ role: 'user', user, active: 'history', title: 'Result' });
  const id = new URLSearchParams(location.search).get('id');
  c.innerHTML = UI.loading();
  try {
    const { data: r } = await API.get('/results/' + id);
    const pass = r.status === 'passed', col = pass ? 'var(--success)' : 'var(--danger)';
    const stat = (v, l, ic, cls = '') => `<div class="card stat"><div class="ico ${cls}">${UI.icon(ic)}</div><div><div class="val">${v}</div><div class="lbl">${l}</div></div></div>`;
    c.innerHTML = `
      <div class="card result-hero"><div class="ring" style="background:conic-gradient(${col} ${Math.min(100, r.percentage) * 3.6}deg,var(--border) 0)"><span style="color:${col}">${UI.pct(r.percentage)}</span></div>
        <h1>${pass ? 'Congratulations, you passed!' : 'You did not pass this time'}</h1><p class="muted" style="margin:6px 0 0">${UI.esc(r.quiz.title)} &middot; passing mark ${r.passingPercentage ?? '-'}%${r.attemptStatus === 'expired' ? ' &middot; auto-submitted when time ran out' : ''}</p></div>
      <div class="grid cols-4" style="margin:16px 0">
        ${stat(`${r.obtainedMarks}/${r.totalMarks}`, 'Marks obtained', 'star', 'amber')}${stat(r.correctCount, 'Correct', 'circle-check', 'green')}
        ${stat(r.incorrectCount, 'Incorrect', 'circle-x', 'red')}${stat(r.unansweredCount, 'Unanswered', 'circle-help')}</div>
      <div class="card card-pad small muted" style="margin-bottom:16px">Completion time: <b>${UI.fmtDuration(r.completionTimeSeconds)}</b> &middot; Submitted ${UI.fmtDate(r.submittedAt)}</div>
      <h2 style="margin-bottom:12px">Answer review</h2>
      ${r.review.map((q, i) => `<div class="card card-pad" style="margin-bottom:12px"><div style="display:flex;justify-content:space-between;gap:8px"><b>${i + 1}. ${UI.esc(q.text)}</b>
        ${q.selectedOptionId ? (q.isCorrect ? '<span class="badge green">Correct</span>' : '<span class="badge red">Incorrect</span>') : '<span class="badge">Unanswered</span>'}</div>
        <div style="margin-top:10px">${q.options.map((o) => `<div class="option ${o.id === q.correctOptionId ? 'correct' : o.id === q.selectedOptionId ? 'wrong' : ''}" style="cursor:default">
          <span>${UI.icon(o.id === q.correctOptionId ? 'check' : o.id === q.selectedOptionId ? 'x' : 'minus')}</span><span>${UI.esc(o.text)}</span>${o.id === q.selectedOptionId ? '<span class="badge" style="margin-left:auto">Your answer</span>' : ''}</div>`).join('')}</div>
        ${q.explanation ? `<div class="small muted">${UI.icon('lightbulb')} ${UI.esc(q.explanation)}</div>` : ''}</div>`).join('')}
      <div class="actions"><a class="btn primary" href="dashboard.html">Back to dashboard</a><a class="btn" href="leaderboard.html">${UI.icon('trophy')} Leaderboard</a></div>`;
    UI.icons();
  } catch (e) { c.innerHTML = UI.errorBox(e.message); UI.icons(); }
})();
