// AWN assistant: a small AI chat for anime questions.
// Needs the ask-ai function from Step 18. index.html loads this file after social.js.
(function () {
  var A = window.AWN;
  if (!A) { return; }
  var sb = A.sb;
  function $(id) { return document.getElementById(id); }

  var st = document.createElement('style');
  st.textContent = [
    '#ai-fab { position: fixed; right: 16px; bottom: 16px; z-index: 80; width: 56px; height: 56px; border-radius: 50%; border: none; background: #e11d2e; color: #fff; font-weight: 800; font-size: 16px; cursor: pointer; box-shadow: 0 6px 20px rgba(0, 0, 0, 0.5); }',
    '#ai-fab:hover { background: #ff2a3f; }',
    '#ai-panel { position: fixed; right: 16px; bottom: 84px; z-index: 80; width: 370px; max-width: calc(100vw - 16px); height: 70vh; max-height: 560px; display: none; flex-direction: column; background: #141414; border: 1px solid #333; border-radius: 14px; box-shadow: 0 16px 40px rgba(0, 0, 0, 0.6); overflow: hidden; color: #f2f2f2; }',
    '#ai-panel.open { display: flex; }',
    '.ai-head { display: flex; align-items: center; gap: 8px; padding: 12px 14px; border-bottom: 1px solid #2a2a2a; font-weight: 800; }',
    '.ai-head span { flex: 1; }',
    '.ai-head button { background: none; border: none; color: #bbb; font-size: 24px; cursor: pointer; line-height: 1; }',
    '.ai-msgs { flex: 1; overflow-y: auto; padding: 12px; display: flex; flex-direction: column; gap: 8px; }',
    '.ai-m { max-width: 88%; padding: 8px 12px; border-radius: 12px; line-height: 1.45; font-size: 14px; overflow-wrap: anywhere; }',
    '.ai-m.bot { background: #1f1f1f; align-self: flex-start; }',
    '.ai-m.me { background: #e11d2e; color: #fff; align-self: flex-end; }',
    '.ai-title { color: #ff6b78; font-weight: 700; cursor: pointer; text-decoration: underline; }',
    '.ai-chips { display: flex; flex-wrap: wrap; gap: 6px; }',
    '.ai-chip { padding: 6px 12px; border: 1px solid #333; border-radius: 16px; background: #1b1b1b; color: #ddd; font-size: 13px; cursor: pointer; }',
    '.ai-chip:hover { border-color: #e11d2e; }',
    '.ai-note { padding: 6px 12px; color: #8a8a8a; font-size: 11px; border-top: 1px solid #2a2a2a; }',
    '.ai-form { display: flex; gap: 8px; padding: 10px; border-top: 1px solid #2a2a2a; }',
    '.ai-form input { flex: 1; min-width: 0; padding: 10px 12px; border: 2px solid #333; border-radius: 4px; background: #0f0f0f; color: #f2f2f2; font-family: inherit; font-size: 16px; outline: none; }',
    '.ai-form input:focus { border-color: #e11d2e; }',
    'html[data-theme="light"] #ai-panel { background: #fff; border-color: #ddd; color: #1a1a1a; }',
    'html[data-theme="light"] .ai-head, html[data-theme="light"] .ai-note, html[data-theme="light"] .ai-form { border-color: #e0e0e3; }',
    'html[data-theme="light"] .ai-m.bot { background: #ececef; color: #1a1a1a; }',
    'html[data-theme="light"] .ai-chip { background: #f4f4f5; color: #333; border-color: #ccc; }',
    'html[data-theme="light"] .ai-form input { background: #fff; border-color: #ccc; color: #111; }',
    '@media (max-width: 760px) { #ai-panel { right: 8px; left: 8px; width: auto; bottom: 80px; height: 72vh; } }'
  ].join('\n');
  document.head.appendChild(st);

  var fab = document.createElement('button');
  fab.id = 'ai-fab';
  fab.type = 'button';
  fab.setAttribute('aria-label', 'Ask the AWN assistant');
  fab.textContent = 'AI';
  document.body.appendChild(fab);

  var panel = document.createElement('div');
  panel.id = 'ai-panel';
  panel.innerHTML =
    '<div class="ai-head"><span>AWN Assistant</span><button id="ai-x" type="button" aria-label="Close">&times;</button></div>' +
    '<div class="ai-msgs" id="ai-msgs"></div>' +
    '<div class="ai-note">AI can make mistakes. Your questions are sent to Google Gemini, so do not share personal details.</div>' +
    '<form class="ai-form" id="ai-form"><input id="ai-input" type="text" maxlength="500" placeholder="Ask about any anime..." autocomplete="off"><button class="btn small" type="submit">Ask</button></form>';
  document.body.appendChild(panel);

  var history = [];
  var busy = false;
  var started = false;

  // Turns **Title** into a tappable title and keeps line breaks
  function fmt(text) {
    var s = esc(text);
    s = s.replace(/\*\*([^*]+)\*\*/g, '<span class="ai-title" data-t="$1">$1</span>');
    return s.replace(/\n/g, '<br>');
  }

  function scroll() { var b = $('ai-msgs'); b.scrollTop = b.scrollHeight; }

  function add(who, html) {
    var d = document.createElement('div');
    d.className = 'ai-m ' + who;
    d.innerHTML = html;
    $('ai-msgs').appendChild(d);
    scroll();
    return d;
  }

  function explain(err) {
    if (err && err.context && typeof err.context.json === 'function') {
      return err.context.json().then(function (j) { return (j && j.error) || err.message; }, function () { return err.message; });
    }
    return Promise.resolve((err && err.message) || 'Something went wrong.');
  }

  function ask(q) {
    q = String(q).trim();
    if (!q || busy) { return; }
    sb.auth.getSession().then(function (r) {
      if (!r.data.session) {
        add('bot', 'Please sign in first, then ask me anything about anime. Use Sign in at the top of the page.');
        return;
      }
      busy = true;
      add('me', esc(q));
      history.push({ role: 'user', content: q });
      var thinking = add('bot', 'Thinking...');
      sb.functions.invoke('ask-ai', { body: { messages: history.slice(-10) } }).then(function (res) {
        if (res.error) { return explain(res.error).then(function (m) { throw new Error(m); }); }
        var reply = res.data && res.data.reply ? res.data.reply : 'Sorry, I have no answer for that.';
        history.push({ role: 'assistant', content: reply });
        thinking.innerHTML = fmt(reply);
      }).catch(function (e) {
        history.pop();
        thinking.textContent = e.message || 'Something went wrong. Try again.';
      }).then(function () { busy = false; scroll(); });
    });
  }

  function start() {
    if (started) { return; }
    started = true;
    add('bot', 'Hi! I am the AWN Assistant. Ask me for recommendations, what to watch next, or what a show is about.');
    var chips = document.createElement('div');
    chips.className = 'ai-chips';
    ['Recommend a cozy anime', 'What to watch after Attack on Titan?', 'Explain what isekai means', 'Best short anime under 13 episodes'].forEach(function (t) {
      var c = document.createElement('button');
      c.type = 'button';
      c.className = 'ai-chip';
      c.textContent = t;
      c.onclick = function () { ask(t); };
      chips.appendChild(c);
    });
    $('ai-msgs').appendChild(chips);
  }

  fab.onclick = function () {
    panel.classList.toggle('open');
    if (panel.classList.contains('open')) { start(); $('ai-input').focus(); }
  };
  $('ai-x').onclick = function () { panel.classList.remove('open'); };

  // Lets the search bars ask the assistant a question
  A.askAI = function (q) { panel.classList.add('open'); start(); ask(q); };
  var askParam = new URLSearchParams(window.location.search).get('ask');
  if (askParam) { setTimeout(function () { A.askAI(askParam); }, 600); }
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') { panel.classList.remove('open'); } });
  $('ai-form').addEventListener('submit', function (e) {
    e.preventDefault();
    var inp = $('ai-input');
    var q = inp.value;
    inp.value = '';
    ask(q);
  });

  // Tapping a bold title searches for it
  $('ai-msgs').addEventListener('click', function (e) {
    var t = e.target.closest('.ai-title');
    var form = document.querySelector('header form.searchbox');
    if (!t || !form) { return; }
    form.q.value = t.getAttribute('data-t');
    form.dispatchEvent(new Event('submit', { cancelable: true }));
    panel.classList.remove('open');
  });
})();
