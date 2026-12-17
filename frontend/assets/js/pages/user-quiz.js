(async function () {
  const user = await Layout.requireAuth('user');
  const app = document.getElementById('app');
  const attemptId = new URLSearchParams(location.search).get('attempt');
  if (!attemptId) { location.replace('dashboard.html'); return; }
  document.title = 'Quiz | QuizHub';

  let a, idx = 0, offset = 0, submitting = false, timerId;
  const answers = {}, flagged = new Set();

  const goResult = (resultId) => location.replace('result.html?id=' + resultId);

  try {
    const { data } = await API.get('/attempts/' + attemptId);
    if (data.status !== 'in_progress') return goResult(data.resultId);
    a = data;
  } catch (e) { app.innerHTML = `<div class="content">${UI.errorBox(e.message)}<p class="right"><a class="btn" href="dashboard.html">Back</a></p></div>`; UI.icons(); return; }

  offset = new Date(a.serverTime).getTime() - Date.now(); // align the countdown with server time
  a.questions.forEach((q) => { if (q.selectedOptionId) answers[q.id] = q.selectedOptionId; if (q.flagged) flagged.add(q.id); });

  const remaining = () => Math.max(0, Math.floor((new Date(a.expiresAt).getTime() - (Date.now() + offset)) / 1000));
  const fmt = (s) => `${String(Math.floor(s / 3600)).padStart(2, '0')}:${String(Math.floor((s % 3600) / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;

  app.innerHTML = `
    <div class="quiz-bar"><b style="flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${UI.esc(a.quizTitle)}</b>
      <span class="timer" id="timer" role="timer" aria-live="off">${UI.icon('timer')}<span id="tv">--:--:--</span></span>
      <button class="btn primary" id="submit">${UI.icon('send')} Submit</button></div>
    <div class="quiz-layout"><div><div class="card card-pad" id="qcard"></div></div>
      <aside class="quiz-side"><div class="card card-pad"><h3 style="margin-bottom:12px">Questions</h3><div class="palette" id="palette"></div>
        <div class="legend"><span><i style="background:var(--primary)"></i>Answered</span><span><i style="background:var(--warning)"></i>Review</span><span><i></i>Unanswered</span></div>
        <p class="small muted" id="summary" style="margin-bottom:0"></p></div></aside></div>`;

  const qcard = document.getElementById('qcard');

  // ---- Quiz integrity guard -------------------------------------------------
  // Browsers cannot technically block OS screenshots or phone cameras. These measures make cheating
  // harder and, more importantly, every focus loss is recorded on the server; the limit auto-submits.
  document.body.classList.add('quiz-locked');
  const shield = document.createElement('div');
  shield.id = 'shield';
  document.body.appendChild(shield);
  let away = false, maxViol = 3, vCount = 0;

  const block = (e) => { e.preventDefault(); };
  ['copy', 'cut', 'paste', 'contextmenu', 'dragstart', 'selectstart'].forEach((ev) => document.addEventListener(ev, block));

  function showShield(html) { shield.innerHTML = '<div class="box">' + html + '</div>'; shield.classList.add('show'); UI.icons(); }
  function hideShield() { shield.classList.remove('show'); document.body.classList.remove('away'); }

  async function report(type) {
    try {
      const { data } = await API.post('/attempts/' + attemptId + '/violations', { type });
      vCount = data.count; maxViol = data.max;
      if (data.submitted) {
        submitting = true; clearInterval(timerId);
        showShield(UI.icon('octagon-alert', 'big') + '<h2>Quiz submitted</h2><p>You left the quiz too many times, so it was submitted automatically.</p>');
        setTimeout(() => goResult(data.resultId), 1800);
      }
      return data;
    } catch (e) { if (e.code === 'ATTEMPT_CLOSED') return finish(true); return null; }
  }

  async function leftQuiz(type) {
    if (away || submitting) return;
    away = true;
    document.body.classList.add('away');
    showShield(UI.icon('eye-off', 'big') + '<h2>Quiz paused</h2><p>Leaving the quiz window was recorded. Return to this tab to continue.</p>');
    await report(type);
  }
  function backInQuiz() {
    if (!away || submitting) return;
    away = false;
    showShield(UI.icon('triangle-alert', 'big') + '<h2>Warning ' + vCount + ' of ' + maxViol + '</h2><p>Switching tabs or windows is not allowed during the quiz. After ' + maxViol + ' warnings your quiz is submitted automatically. Your timer kept running.</p><button class="btn primary" id="resume">Continue quiz</button>');
    shield.querySelector('#resume').addEventListener('click', hideShield);
  }
  document.addEventListener('visibilitychange', () => (document.hidden ? leftQuiz('tab_switch') : backInQuiz()));
  window.addEventListener('blur', () => leftQuiz('window_blur'));
  window.addEventListener('focus', backInQuiz);

  document.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase(), mod = e.ctrlKey || e.metaKey;
    if (k === 'printscreen' || (e.metaKey && e.shiftKey && ['3', '4', '5', 's'].includes(k))) {
      try { navigator.clipboard.writeText(''); } catch { /* ignore */ }
      UI.toast('Screenshots are not allowed during the quiz. This was recorded.', 'error');
      report('screenshot_key'); e.preventDefault(); return;
    }
    if ((mod && ['c', 'x', 'v', 'a', 's', 'p', 'u'].includes(k)) || k === 'f12' || (mod && e.shiftKey && ['i', 'j', 'c'].includes(k))) {
      e.preventDefault(); UI.toast('This action is disabled during the quiz.', 'error');
    }
  });
  // ---------------------------------------------------------------------------


  function renderPalette() {
    document.getElementById('palette').innerHTML = a.questions.map((q, i) =>
      `<button class="pal ${answers[q.id] ? 'answered' : ''} ${flagged.has(q.id) ? 'flagged' : ''} ${i === idx ? 'current' : ''}" data-i="${i}" aria-label="Question ${i + 1}${answers[q.id] ? ', answered' : ''}${flagged.has(q.id) ? ', marked for review' : ''}">${i + 1}</button>`).join('');
    document.querySelectorAll('.pal').forEach((b) => b.addEventListener('click', () => { idx = +b.dataset.i; render(); }));
    const n = Object.keys(answers).length;
    document.getElementById('summary').textContent = `${n} of ${a.questions.length} answered` + (flagged.size ? `, ${flagged.size} marked for review` : '');
  }

  function render() {
    const q = a.questions[idx];
    qcard.innerHTML = `<div style="display:flex;justify-content:space-between;align-items:center"><span class="badge blue">Question ${idx + 1} of ${a.questions.length}</span><span class="muted small">${q.marks} mark${q.marks === 1 ? '' : 's'}</span></div>
      <div class="q-text">${UI.esc(q.text)}</div>
      <div role="radiogroup" aria-label="Answer options">${q.options.map((o) => `<button class="option ${answers[q.id] === o.id ? 'selected' : ''}" role="radio" aria-checked="${answers[q.id] === o.id}" data-o="${o.id}"><span class="dot"></span><span>${UI.esc(o.text)}</span></button>`).join('')}</div>
      <div class="actions" style="justify-content:space-between;margin-top:18px">
        <button class="btn" id="prev" ${idx === 0 ? 'disabled' : ''}>${UI.icon('chevron-left')} Previous</button>
        <span class="actions"><button class="btn" id="clear" ${answers[q.id] ? '' : 'disabled'}>Clear</button>
        <button class="btn ${flagged.has(q.id) ? 'primary' : ''}" id="flag">${UI.icon('flag')} ${flagged.has(q.id) ? 'Marked' : 'Mark for review'}</button></span>
        <button class="btn primary" id="next" ${idx === a.questions.length - 1 ? 'disabled' : ''}>Next ${UI.icon('chevron-right')}</button></div>`;
    UI.icons(); renderPalette();
    qcard.querySelectorAll('[data-o]').forEach((b) => b.addEventListener('click', () => save(q.id, { selectedOptionId: b.dataset.o })));
    qcard.querySelector('#clear').addEventListener('click', () => save(q.id, { selectedOptionId: null }));
    qcard.querySelector('#flag').addEventListener('click', () => save(q.id, { flagged: !flagged.has(q.id) }));
    qcard.querySelector('#prev').addEventListener('click', () => { idx--; render(); });
    qcard.querySelector('#next').addEventListener('click', () => { idx++; render(); });
  }

  // Optimistic update; roll back if the server rejects it.
  async function save(qid, change) {
    if (submitting) return;
    const prevAns = answers[qid], prevFlag = flagged.has(qid);
    if ('selectedOptionId' in change) { if (change.selectedOptionId) answers[qid] = change.selectedOptionId; else delete answers[qid]; }
    if ('flagged' in change) { change.flagged ? flagged.add(qid) : flagged.delete(qid); }
    render();
    try { await API.post(`/attempts/${attemptId}/answers`, { questionId: qid, ...change }); }
    catch (e) {
      if (e.code === 'ATTEMPT_EXPIRED' || e.code === 'ATTEMPT_CLOSED') return finish(true);
      if (prevAns) answers[qid] = prevAns; else delete answers[qid];
      prevFlag ? flagged.add(qid) : flagged.delete(qid);
      render(); UI.toast('Could not save your answer: ' + e.message, 'error');
    }
  }

  async function finish(auto) {
    if (submitting) return;
    submitting = true; clearInterval(timerId);
    app.querySelectorAll('button').forEach((b) => { b.disabled = true; });
    UI.toast(auto ? 'Time is up. Submitting your quiz...' : 'Submitting your quiz...');
    for (let tries = 0; tries < 4; tries++) {
      try { const { data } = await API.post(`/attempts/${attemptId}/submit`); return goResult(data.resultId); }
      catch (e) { if (e.status && e.status < 500 && e.status !== 0) { UI.toast(e.message, 'error'); break; } await new Promise((r) => setTimeout(r, 1500)); }
    }
    submitting = false; app.querySelectorAll('button').forEach((b) => { b.disabled = false; });
    UI.toast('Submission failed. Please try again.', 'error');
  }

  function tick() {
    const s = remaining(), t = document.getElementById('timer');
    document.getElementById('tv').textContent = fmt(s);
    t.classList.toggle('warn', s <= 300 && s > 60); t.classList.toggle('danger', s <= 60);
    if (s <= 0) finish(true);
  }

  document.getElementById('submit').addEventListener('click', async () => {
    const un = a.questions.length - Object.keys(answers).length;
    const ok = await UI.confirmDialog({ title: 'Submit quiz?', confirmText: 'Submit now',
      message: `You have answered <b>${a.questions.length - un}</b> of <b>${a.questions.length}</b> questions.${un ? ` <b>${un}</b> unanswered.` : ''}${flagged.size ? ` ${flagged.size} marked for review.` : ''}<br>You cannot change answers after submitting.` });
    if (ok) finish(false);
  });

  render(); tick(); timerId = setInterval(tick, 1000);
})();
