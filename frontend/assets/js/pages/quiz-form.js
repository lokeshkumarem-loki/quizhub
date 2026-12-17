// Shared create/edit quiz modal.
window.QuizForm = {
  open(q, onSaved) {
    const v = (x, d = '') => UI.esc(x ?? d);
    const m = UI.modal({
      title: q ? 'Edit quiz' : 'New quiz', 
      body: `<div class="form-error hidden" id="fe"></div><form id="qf" novalidate>
        <div class="field"><label for="t">Title</label><input id="t" value="${v(q?.title)}" maxlength="150" required></div>
        <div class="field"><label for="d">Description</label><textarea id="d" maxlength="2000">${v(q?.description)}</textarea></div>
        <div class="hint">Time and marks are set on each question. The quiz total is calculated from the questions you add.</div></form>`,
      footer: `<button class="btn" data-close>Cancel</button><button class="btn primary" id="save">${q ? 'Save changes' : 'Create quiz'}</button>`,
    });
    const g = (id) => m.el.querySelector('#' + id).value;
    const save = async () => {
      const fe = m.el.querySelector('#fe'); fe.classList.add('hidden');
      const body = { title: g('t').trim(), description: g('d').trim() };
      try {
        const { data } = await UI.withButton(m.el.querySelector('#save'), () => (q ? API.put('/quizzes/' + q.id, body) : API.post('/quizzes', body)));
        m.close(); UI.toast(q ? 'Quiz updated' : 'Quiz created'); onSaved && onSaved(data);
      } catch (e) { fe.textContent = e.message; fe.classList.remove('hidden'); }
    };
    m.el.querySelector('#save').addEventListener('click', save);
    m.el.querySelector('#qf').addEventListener('submit', (e) => { e.preventDefault(); save(); });
  },
};
