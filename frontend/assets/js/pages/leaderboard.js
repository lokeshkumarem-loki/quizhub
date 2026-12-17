// Shared by admin and user panels; role is derived from the URL folder.
(async function () {
  const role = location.pathname.includes('/admin/') ? 'admin' : 'user';
  const user = await Layout.requireAuth(role);
  const c = Layout.mount({ role, user, active: 'leaderboard', title: 'Leaderboard' });
  c.innerHTML = `<div class="page-head"><div><h1>Leaderboard</h1><p>Best attempt per user. Highest score wins; ties are broken by the shorter completion time.</p></div></div>
    <div class="toolbar"><select id="quiz" aria-label="Quiz"><option value="">All quizzes</option></select></div><div id="board">${UI.loading()}</div>`;
  const board = c.querySelector('#board');
  try {
    const { data } = await API.get('/quizzes', { limit: 100 });
    c.querySelector('#quiz').insertAdjacentHTML('beforeend', data.map((q) => `<option value="${q.id}">${UI.esc(q.title)}</option>`).join(''));
  } catch { /* filter is optional */ }

  async function load() {
    board.innerHTML = UI.loading();
    try {
      const { data } = await API.get('/leaderboard', { quizId: c.querySelector('#quiz').value });
      if (!data.entries.length) { board.innerHTML = `<div class="card">${UI.empty('trophy', 'No results yet', 'Rankings appear once quizzes are submitted.')}</div>`; UI.icons(); return; }
      const medal = ['', '\u{1F947}', '\u{1F948}', '\u{1F949}'];
      const podium = data.top3.slice(0, 3).map((e) => `<div class="card place p${e.rank}"><div class="medal">${medal[e.rank] || '#' + e.rank}</div><b>${UI.esc(e.fullName)}</b>
        <div class="small muted">${UI.esc(e.quizTitle)}</div><div class="score">${e.obtainedMarks}/${e.totalMarks}</div><div class="small muted">${UI.pct(e.percentage)} &middot; ${UI.fmtDuration(e.completionTimeSeconds)}</div></div>`).join('');
      board.innerHTML = `<div class="podium">${podium}</div><div class="card"><div class="table-wrap"><table><thead><tr><th>Rank</th><th>User</th><th>Quiz</th><th>Score</th><th>Percentage</th><th>Time</th></tr></thead><tbody>
        ${data.entries.map((e) => `<tr class="${e.isMe ? 'me' : ''}"><td><span class="rank">${e.rank}</span></td><td><b>${UI.esc(e.fullName)}</b>${e.isMe ? ' <span class="badge blue">You</span>' : ''}</td><td>${UI.esc(e.quizTitle)}</td>
        <td>${e.obtainedMarks}/${e.totalMarks}</td><td>${UI.pct(e.percentage)}</td><td>${UI.fmtDuration(e.completionTimeSeconds)}</td></tr>`).join('')}</tbody></table></div></div>`;
      UI.icons();
    } catch (e) { board.innerHTML = UI.errorBox(e.message); UI.icons(); }
  }
  c.querySelector('#quiz').addEventListener('change', load);
  load();
})();
