(async function () {
  const user = await Layout.requireAuth('admin');
  const c = Layout.mount({ role: 'admin', user, active: 'quizzes', title: 'Quiz Details' });
  const id = new URLSearchParams(location.search).get('id');
  let quiz, questions = [];

  async function load() {
    try {
      [{ data: quiz }, { data: questions }] = await Promise.all([API.get('/quizzes/' + id), API.get(`/quizzes/${id}/questions`)]);
      render();
    } catch (e) { c.innerHTML = UI.errorBox(e.message); UI.icons(); }
  }

  function render() {
    const locked = quiz.attemptCount > 0;
    c.innerHTML = `
      <div class="page-head"><div><a href="quizzes.html" class="small">${UI.icon('arrow-left')} Back to quizzes</a>
        <h1 style="margin-top:6px">${UI.esc(quiz.title)} ${UI.statusBadge(quiz.status)}</h1><p>${UI.esc(quiz.description || 'No description')}</p></div>
        <div class="actions"><button class="btn" id="edit">${UI.icon('pencil')} Edit details</button>
        ${quiz.status === 'published' ? '<button class="btn" id="close">Close quiz</button>' : '<button class="btn primary" id="publish">Publish</button>'}</div></div>
      <div class="grid cols-4" style="margin-bottom:16px">
        <div class="card stat"><div class="ico">${UI.icon('list-checks')}</div><div><div class="val">${quiz.questionCount}</div><div class="lbl">Questions</div></div></div>
        <div class="card stat"><div class="ico green">${UI.icon('star')}</div><div><div class="val">${quiz.totalMarks}</div><div class="lbl">Total marks</div></div></div>
        <div class="card stat"><div class="ico amber">${UI.icon('timer')}</div><div><div class="val">${UI.fmtDuration(quiz.totalSeconds)}</div><div class="lbl">Total time</div></div></div>
        <div class="card stat"><div class="ico">${UI.icon('users')}</div><div><div class="val">${quiz.attemptCount}</div><div class="lbl">Attempts</div></div></div></div>
      ${locked ? `<div class="form-error" style="background:#FEF3C7;color:#92400E">This quiz has attempts, so its questions are locked to keep results consistent.</div>` : ''}
      <div class="card"><div class="card-head"><h2>Questions</h2><button class="btn primary" id="addq" ${locked ? 'disabled' : ''}>${UI.icon('plus')} Add question</button></div>
      ${questions.length ? questions.map((q, i) => `<div class="qitem"><div class="qnum">${i + 1}</div><div style="flex:1;min-width:0">
        <div><b>${UI.esc(q.questionText)}</b> <span class="badge">${q.marks} mark${q.marks === 1 ? '' : 's'}</span> <span class="badge">${UI.icon('timer')} ${q.durationSeconds || 60}s</span></div>
        <ul class="qopts">${q.options.map((o) => `<li class="${o.id === q.correctOptionId ? 'correct' : ''}">${UI.icon(o.id === q.correctOptionId ? 'circle-check' : 'circle')} ${UI.esc(o.text)}</li>`).join('')}</ul>
        ${q.explanation ? `<div class="small muted" style="margin-top:8px">${UI.icon('lightbulb')} ${UI.esc(q.explanation)}</div>` : ''}</div>
        <div class="nowrap"><button class="btn sm icon" data-up="${i}" ${i === 0 || locked ? 'disabled' : ''} aria-label="Move up">${UI.icon('arrow-up')}</button>
        <button class="btn sm icon" data-down="${i}" ${i === questions.length - 1 || locked ? 'disabled' : ''} aria-label="Move down">${UI.icon('arrow-down')}</button>
        <button class="btn sm icon" data-edit="${i}" ${locked ? 'disabled' : ''} aria-label="Edit">${UI.icon('pencil')}</button>
        <button class="btn sm icon" data-del="${i}" ${locked ? 'disabled' : ''} aria-label="Delete">${UI.icon('trash-2')}</button></div></div>`).join('')
        : UI.empty('circle-help', 'No questions yet', 'Add questions before publishing the quiz.')}</div>`;
    UI.icons();
    c.querySelector('#edit').addEventListener('click', () => QuizForm.open(quiz, load));
    c.querySelector('#publish')?.addEventListener('click', () => setStatus('published'));
    c.querySelector('#close')?.addEventListener('click', () => setStatus('closed'));
    c.querySelector('#addq').addEventListener('click', () => questionForm());
    c.querySelectorAll('[data-edit]').forEach((b) => b.addEventListener('click', () => questionForm(questions[b.dataset.edit])));
    c.querySelectorAll('[data-up]').forEach((b) => b.addEventListener('click', () => move(+b.dataset.up, -1)));
    c.querySelectorAll('[data-down]').forEach((b) => b.addEventListener('click', () => move(+b.dataset.down, 1)));
    c.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', async () => {
      if (!(await UI.confirmDialog({ title: 'Delete question', message: 'Delete this question?', confirmText: 'Delete', danger: true }))) return;
      try { await API.del('/questions/' + questions[b.dataset.del].id); UI.toast('Question deleted'); load(); } catch (e) { UI.toast(e.message, 'error'); }
    }));
  }

  async function setStatus(status) {
    try { await API.patch(`/quizzes/${id}/status`, { status }); UI.toast('Quiz ' + status); load(); } catch (e) { UI.toast(e.message, 'error'); }
  }
  async function move(i, dir) {
    const order = questions.map((q) => q.id);
    [order[i], order[i + dir]] = [order[i + dir], order[i]];
    try { await API.patch(`/quizzes/${id}/questions/reorder`, { order }); load(); } catch (e) { UI.toast(e.message, 'error'); }
  }

  function questionForm(q) {
    let opts = q ? q.options.map((o) => ({ id: o.id, text: o.text })) : [1, 2, 3, 4].map(() => ({ text: '' }));
    let correct = q ? q.options.findIndex((o) => o.id === q.correctOptionId) : 0;
    const m = UI.modal({
      title: q ? 'Edit question' : 'Add question', wide: true,
      body: `<div class="form-error hidden" id="fe"></div>
        <div class="field"><label for="qt">Question</label><textarea id="qt" maxlength="2000">${UI.esc(q?.questionText || '')}</textarea></div>
        <label>Answer options <span class="muted small">(select the correct one)</span></label><div id="opts"></div>
        <button class="btn sm" id="addopt" type="button">${UI.icon('plus')} Add option</button>
        <div class="form-grid" style="margin-top:16px"><div class="field"><label for="mk">Marks</label><input id="mk" type="number" min="0.25" step="0.25" value="${q?.marks ?? 1}"></div>
        <div class="field"><label for="tm">Time (seconds)</label><input id="tm" type="number" min="5" max="3600" value="${q?.durationSeconds ?? 60}"></div>
        <div class="field full"><label for="ex">Explanation (optional)</label><textarea id="ex" maxlength="2000">${UI.esc(q?.explanation || '')}</textarea></div></div>`,
      footer: `<button class="btn" data-close>Cancel</button><button class="btn primary" id="save">Save question</button>`,
    });
    const box = m.el.querySelector('#opts');
    const sync = () => { box.querySelectorAll('input[type=text]').forEach((inp, i) => { opts[i].text = inp.value; }); };
    function drawOpts() {
      box.innerHTML = opts.map((o, i) => `<div class="opt-row"><input type="radio" name="correct" ${i === correct ? 'checked' : ''} data-r="${i}" aria-label="Correct option ${i + 1}">
        <input type="text" value="${UI.esc(o.text)}" maxlength="500" placeholder="Option ${i + 1}" aria-label="Option ${i + 1}">
        <button class="btn sm icon ghost" type="button" data-rm="${i}" ${opts.length <= 2 ? 'disabled' : ''} aria-label="Remove option">${UI.icon('x')}</button></div>`).join('');
      box.querySelectorAll('[data-r]').forEach((r) => r.addEventListener('change', () => { correct = +r.dataset.r; }));
      box.querySelectorAll('[data-rm]').forEach((b) => b.addEventListener('click', () => { sync(); const i = +b.dataset.rm; opts.splice(i, 1); if (correct === i) correct = 0; else if (correct > i) correct--; drawOpts(); }));
      UI.icons();
    }
    drawOpts();
    m.el.querySelector('#addopt').addEventListener('click', () => { if (opts.length >= 10) return UI.toast('Maximum 10 options', 'error'); sync(); opts.push({ text: '' }); drawOpts(); });
    m.el.querySelector('#save').addEventListener('click', async () => {
      sync();
      const fe = m.el.querySelector('#fe'); fe.classList.add('hidden');
      const body = { questionText: m.el.querySelector('#qt').value.trim(), options: opts.map((o) => ({ ...(o.id ? { id: o.id } : {}), text: o.text.trim() })), correctIndex: correct, marks: Number(m.el.querySelector('#mk').value), durationSeconds: Number(m.el.querySelector('#tm').value), explanation: m.el.querySelector('#ex').value.trim() };
      try {
        await UI.withButton(m.el.querySelector('#save'), () => (q ? API.put('/questions/' + q.id, body) : API.post(`/quizzes/${id}/questions`, body)));
        m.close(); UI.toast('Question saved'); load();
      } catch (e) { fe.textContent = e.message; fe.classList.remove('hidden'); }
    });
  }

  c.innerHTML = UI.loading();
  load();
})();
