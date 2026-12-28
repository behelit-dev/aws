// AWN social: profiles, friends, chats, groups and sharing anime.
// index.html loads this file after extras.js.
(function () {
  var A = window.AWN;
  if (!A) { return; }
  var sb = A.sb;

  function $(id) { return document.getElementById(id); }
  function P(x) { return Promise.resolve(x); }
  function nameOf(p) { return p ? (p.display_name || p.handle) : 'unknown'; }
  function fail(e) {
    var m = e && e.message ? e.message : String(e);
    if (/schema cache|does not exist|Could not find/i.test(m)) { m += ' - run Step 9 in Supabase first.'; }
    showErr(m);
  }
  function safeCover(u) {
    try {
      var x = new URL(u);
      return x.protocol === 'https:' && /(^|[.])anilist[.]co$/.test(x.hostname) ? u : '';
    } catch (e) { return ''; }
  }

  // ---------- styles ----------
  var st = document.createElement('style');
  st.textContent = [
    '.rv-item[data-uid] .av, .rv-item[data-uid] .rv-top b { cursor: pointer; }',
    '.rv-item[data-uid] .rv-top b:hover { color: #ff4d5e; }',
    '.chat-badge { background: #e11d2e; color: #fff; border-radius: 10px; padding: 0 6px; font-size: 11px; margin-left: 4px; }',
    '.chat-badge:empty { display: none; }',
    '.chat-layout { display: grid; grid-template-columns: 300px 1fr; gap: 14px; align-items: start; }',
    '.chat-list { padding: 8px; margin: 0; }',
    '.chat-thread { padding: 0; margin: 0; display: flex; flex-direction: column; min-height: 420px; }',
    '.chat-actions { display: flex; gap: 8px; padding: 6px 6px 10px; }',
    '.chat-row { display: flex; align-items: center; gap: 10px; padding: 10px; border-radius: 8px; cursor: pointer; }',
    '.chat-row:hover, .chat-row.on { background: #1f1f1f; }',
    '.chat-row .cr-main { flex: 1; min-width: 0; }',
    '.chat-row b { display: block; font-size: 14px; }',
    '.chat-row small { display: block; color: #8a8a8a; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }',
    '.unread-dot { background: #e11d2e; color: #fff; border-radius: 10px; padding: 1px 7px; font-size: 12px; font-weight: 700; }',
    '.ct-head { display: flex; align-items: center; gap: 10px; padding: 12px 14px; border-bottom: 1px solid #2a2a2a; }',
    '.ct-title { flex: 1; min-width: 0; font-weight: 700; cursor: pointer; }',
    '.ct-title small { display: block; color: #8a8a8a; font-weight: 400; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }',
    '.ct-msgs { flex: 1; overflow-y: auto; padding: 14px; max-height: 55vh; min-height: 260px; display: flex; flex-direction: column; gap: 8px; }',
    '.cm { max-width: 78%; padding: 8px 12px; border-radius: 12px; background: #1f1f1f; align-self: flex-start; overflow-wrap: anywhere; }',
    '.cm.mine { background: #e11d2e; align-self: flex-end; }',
    '.cm-name { font-size: 12px; color: #ff8a95; font-weight: 700; margin-bottom: 2px; }',
    '.cm-text { white-space: pre-wrap; line-height: 1.4; }',
    '.cm-time { font-size: 11px; opacity: 0.6; margin-top: 3px; text-align: right; }',
    '.chat-anime { display: flex; gap: 10px; cursor: pointer; align-items: center; min-width: 200px; }',
    '.chat-anime img { width: 52px; height: 74px; object-fit: cover; border-radius: 6px; background: #000; }',
    '.chat-anime b { display: block; }',
    '.chat-anime small { display: block; opacity: 0.8; }',
    '.chat-anime span { font-size: 12px; opacity: 0.7; }',
    '.ct-compose { display: flex; gap: 8px; padding: 12px; border-top: 1px solid #2a2a2a; }',
    '.ct-compose input { flex: 1; min-width: 0; padding: 10px 12px; border: 2px solid #333; border-radius: 4px; background: #0f0f0f; color: #f2f2f2; font-family: inherit; outline: none; }',
    '.ct-compose input:focus { border-color: #e11d2e; }',
    '.pick-row { display: flex; align-items: center; gap: 10px; padding: 8px 4px; }',
    '.pick-row label { flex: 1; cursor: pointer; }',
    '.sc-pad { padding: 16px; }',
    '.sc-pad input[type=text] { width: 100%; padding: 10px 12px; margin-bottom: 10px; border: 2px solid #333; border-radius: 4px; background: #0f0f0f; color: #f2f2f2; font-family: inherit; outline: none; }',
    '.fr-row { display: flex; align-items: center; gap: 12px; padding: 10px 0; border-bottom: 1px solid #242424; flex-wrap: wrap; }',
    '.fr-row .fr-main { flex: 1; min-width: 140px; cursor: pointer; }',
    '.fr-row small { color: #8a8a8a; display: block; }',
    '.up-head { display: flex; align-items: center; gap: 16px; margin-bottom: 12px; }',
    '.up-bio { color: #ddd; margin: 8px 0 14px; white-space: pre-wrap; overflow-wrap: anywhere; }',
    '.up-rv { padding: 10px 0; border-top: 1px solid #242424; }',
    '.up-rv a { color: #ff6b78; cursor: pointer; font-weight: 700; }',
    '#share-panel { margin-top: 10px; background: #1b1b1b; border-radius: 8px; padding: 8px 12px; }',
    '@media (max-width: 760px) {',
    '  .chat-layout { grid-template-columns: 1fr; }',
    '  .chat-layout.in-thread .chat-list { display: none; }',
    '  .chat-layout:not(.in-thread) .chat-thread { display: none; }',
    '  .ct-msgs { max-height: 50vh; }',
    '  .cm { max-width: 88%; }',
    '}'
  ].join('\n');
  document.head.appendChild(st);

  // ---------- state ----------
  var me = null;
  var cache = {};
  var convs = [];
  var cur = null;
  var seen = {};
  var lastId = 0;
  var tab = 'chats';
  var unreadTotal = 0;
  var pendingIn = 0;
  var wantConv = null;
  var channel = null;

  // ---------- helpers ----------
  function showModal(html) {
    $('modal-body').innerHTML = html;
    $('modal').classList.add('open');
  }
  function closeModal() { $('modal').classList.remove('open'); }
  function chatsVisible() { var v = $('v-chats'); return !!v && v.classList.contains('show'); }

  function av(p, size) {
    var label = nameOf(p).charAt(0).toUpperCase();
    var s = 'width:' + size + 'px;height:' + size + 'px;';
    if (p && p.avatar_url) { return '<img class="av" style="' + s + '" src="' + esc(p.avatar_url) + '" alt="">'; }
    return '<span class="av av-letter" style="' + s + 'font-size:' + Math.round(size * 0.45) + 'px">' + esc(label) + '</span>';
  }

  function renderBadge() {
    var n = unreadTotal + pendingIn;
    var b = $('chat-badge');
    if (b) { b.textContent = n ? String(n) : ''; }
    var rb = $('req-badge');
    if (rb) { rb.textContent = pendingIn ? String(pendingIn) : ''; }
  }

  function getMe() {
    return sb.auth.getSession().then(function (r) {
      var s = r.data.session;
      if (!s) {
        if (me) { me = null; cur = null; convs = []; unreadTotal = 0; pendingIn = 0; renderBadge(); }
        return null;
      }
      if (me && me.id === s.user.id) { return me; }
      return sb.from('profiles').select('id, handle, display_name, bio, avatar_url').eq('id', s.user.id).maybeSingle().then(function (p) {
        me = p.data || null;
        if (me) { cache[me.id] = me; subscribeRT(); }
        return me;
      });
    });
  }

  function loadProfiles(ids) {
    var need = ids.filter(function (id, i) { return id && !cache[id] && ids.indexOf(id) === i; });
    if (!need.length) { return Promise.resolve(); }
    return sb.from('profiles').select('id, handle, display_name, bio, avatar_url').in('id', need).then(function (r) {
      (r.data || []).forEach(function (p) { cache[p.id] = p; });
    });
  }

  function loadFriendships() {
    return sb.from('friendships').select('*').then(function (r) {
      var rows = r.data || [];
      var ids = [];
      rows.forEach(function (f) { ids.push(f.requester_id, f.addressee_id); });
      return loadProfiles(ids).then(function () { return rows; });
    });
  }

  function relation(rows, uid) {
    for (var i = 0; i < rows.length; i++) {
      var f = rows[i];
      if ((f.requester_id === me.id && f.addressee_id === uid) || (f.requester_id === uid && f.addressee_id === me.id)) {
        if (f.status === 'accepted') { return { state: 'friends', row: f }; }
        return { state: f.requester_id === me.id ? 'sent' : 'incoming', row: f };
      }
    }
    return { state: 'none' };
  }

  function pollRequests() {
    if (!me) { return; }
    loadFriendships().then(function (rows) {
      pendingIn = rows.filter(function (f) { return f.status === 'pending' && f.addressee_id === me.id; }).length;
      renderBadge();
    });
  }

  // Open an anime window by its key (negative key means manga)
  function trigger(key) {
    var t = document.createElement('div');
    t.className = 'opendetail';
    t.setAttribute('data-id', key);
    t.style.display = 'none';
    document.body.appendChild(t);
    t.click();
    document.body.removeChild(t);
  }
  function openAnime(key) {
    var id = Math.abs(key);
    var type = key < 0 ? 'MANGA' : 'ANIME';
    anilist('query ($id: Int, $type: MediaType) { Media(id: $id, type: $type) { ' + fields + ' } }', { id: id, type: type })
      .then(function (d) {
        var a = d.data.Media;
        mediaById[mkey(a)] = a;
        trigger(mkey(a));
      })
      .catch(function (e) { fail(e); });
  }

  function goSignIn() { closeModal(); document.querySelector('#nav a[data-view="mail"]').click(); }

  // ---------- friend actions ----------
  function friendAction(act, fid, uid) {
    var q;
    if (act === 'add') { q = sb.from('friendships').insert({ requester_id: me.id, addressee_id: uid }); }
    else if (act === 'accept') { q = sb.from('friendships').update({ status: 'accepted' }).eq('id', fid); }
    else if (act === 'msg') { openChatWith(uid); return P(); }
    else { q = sb.from('friendships').delete().eq('id', fid); }
    return q.then(function (r) {
      if (r.error) { fail(r.error.message.indexOf('duplicate') > -1 ? { message: 'A request between you two already exists.' } : r.error); }
    });
  }

  // ---------- someone's profile ----------
  function openUser(uid, backKey) {
    showModal('<p class="hint">Loading...</p>');
    me = null;
    getMe().then(function () {
      return Promise.all([
        loadProfiles([uid]),
        sb.from('reviews').select('media_id, media_title, rating, body, created_at').eq('user_id', uid).order('created_at', { ascending: false }).limit(30),
        me ? loadFriendships() : Promise.resolve([])
      ]);
    }).then(function (res) {
      var p = cache[uid];
      if (!p) { showModal('<p>Profile not found.</p>'); return; }
      var rv = res[1].data || [];
      var rel = me ? relation(res[2], uid) : { state: 'anon' };
      var actions;
      if (me && me.id === uid) { actions = '<span class="hint">This is you.</span>'; }
      else if (!me) { actions = '<button class="btn small" id="up-signin">Sign in to add friends</button>'; }
      else if (rel.state === 'none') { actions = '<button class="btn small" id="up-add">Add friend</button>'; }
      else if (rel.state === 'sent') { actions = '<span class="hint">Friend request sent.</span> <button class="btn ghost small" id="up-cancel">Cancel</button>'; }
      else if (rel.state === 'incoming') { actions = '<button class="btn small" id="up-accept">Accept request</button> <button class="btn ghost small" id="up-decline">Decline</button>'; }
      else { actions = '<button class="btn small" id="up-msg">Message</button> <button class="btn ghost small" id="up-remove">Unfriend</button>'; }
      showModal(
        (backKey ? '<button class="linkbtn" id="up-back">Back to anime</button>' : '') +
        '<div class="up-head">' + av(p, 72) + '<div><h2 style="margin:0">' + esc(nameOf(p)) + '</h2><div class="hint">' + esc(p.handle) + '@awn</div></div></div>' +
        (p.bio ? '<div class="up-bio">' + esc(p.bio) + '</div>' : '') +
        '<div>' + actions + '</div>' +
        '<h3 class="rv-head">Reviews (' + rv.length + ')</h3>' +
        (rv.length ? rv.map(function (r) {
          return '<div class="up-rv"><a data-key="' + esc(r.media_id) + '">' + esc(r.media_title) + '</a> <span class="rv-score">' + esc(r.rating) + ' / 10</span>' + (r.body ? '<div class="rv-body">' + esc(r.body) + '</div>' : '') + '</div>';
        }).join('') : '<p class="hint">No reviews yet.</p>')
      );
      function again(act, fid) { return function () { friendAction(act, fid, uid).then(function () { openUser(uid, backKey); pollRequests(); }); }; }
      var row = rel.row;
      if ($('up-back')) { $('up-back').onclick = function () { trigger(backKey); }; }
      if ($('up-signin')) { $('up-signin').onclick = goSignIn; }
      if ($('up-add')) { $('up-add').onclick = again('add'); }
      if ($('up-cancel')) { $('up-cancel').onclick = again('cancel', row && row.id); }
      if ($('up-accept')) { $('up-accept').onclick = again('accept', row && row.id); }
      if ($('up-decline')) { $('up-decline').onclick = again('decline', row && row.id); }
      if ($('up-remove')) { $('up-remove').onclick = again('remove', row && row.id); }
      if ($('up-msg')) { $('up-msg').onclick = function () { openChatWith(uid); }; }
      document.querySelectorAll('#modal-body .up-rv a[data-key]').forEach(function (a) {
        a.onclick = function () { openAnime(Number(a.getAttribute('data-key'))); };
      });
    }).catch(fail);
  }

  // Clicking a reviewer's picture or name inside an anime window
  document.addEventListener('click', function (e) {
    var t = e.target.closest ? e.target.closest('.rv-item[data-uid] .av, .rv-item[data-uid] .rv-top b') : null;
    if (!t) { return; }
    openUser(t.closest('.rv-item').getAttribute('data-uid'), window.AWN_KEY);
  });

  // ---------- the Chats tab ----------
  var sec = document.createElement('section');
  sec.className = 'view';
  sec.id = 'v-chats';
  sec.innerHTML = '<h2>Chats</h2><div id="sc-root"></div>';
  document.querySelector('.wrap').appendChild(sec);

  var nav = $('nav');
  var navLink = document.createElement('a');
  navLink.setAttribute('data-view', 'chats');
  navLink.innerHTML = 'Chats <span class="chat-badge" id="chat-badge"></span>';
  nav.insertBefore(navLink, nav.querySelector('a[data-view="mail"]'));
  navLink.addEventListener('click', function () { show('chats'); openChatsView(); });

  function gotoChats(id) {
    wantConv = id;
    tab = 'chats';
    show('chats');
    openChatsView();
  }

  function openChatsView() {
    var root = $('sc-root');
    me = null;
    getMe().then(function () {
      if (!me) {
        root.innerHTML = '<div class="card"><p>Sign in to use friends and chats.</p><button class="btn" id="sc-signin">Sign in</button></div>';
        $('sc-signin').onclick = goSignIn;
        return;
      }
      root.innerHTML =
        '<div class="mailtabs"><button id="sc-t-chats">Chats</button><button id="sc-t-friends">Friends <span class="chat-badge" id="req-badge"></span></button></div>' +
        '<div id="sc-body"></div>';
      $('sc-t-chats').onclick = function () { tab = 'chats'; renderTab(); };
      $('sc-t-friends').onclick = function () { tab = 'friends'; renderTab(); };
      renderBadge();
      renderTab();
    }).catch(fail);
  }

  function renderTab() {
    $('sc-t-chats').className = tab === 'chats' ? 'on' : '';
    $('sc-t-friends').className = tab === 'friends' ? 'on' : '';
    if (tab === 'chats') { renderChats(); } else { renderFriends(); }
  }

  function refreshChats() {
    return P(sb.rpc('my_chats')).then(function (r) {
      if (r.error) { throw r.error; }
      convs = r.data || [];
      unreadTotal = convs.reduce(function (s, c) { return s + Number(c.unread || 0); }, 0);
      renderBadge();
      return loadProfiles(convs.map(function (c) { return c.other_id; }));
    });
  }

  function listSig() {
    return convs.map(function (c) { return c.id + '|' + c.unread + '|' + c.last_preview + '|' + c.last_at; }).join(';') + (cur ? cur.id : '');
  }

  function renderChats() {
    $('sc-body').innerHTML =
      '<div class="chat-layout' + (cur ? ' in-thread' : '') + '" id="chat-layout">' +
      '<div class="card chat-list" id="chat-list">Loading...</div>' +
      '<div class="card chat-thread" id="chat-thread"><p class="hint sc-pad">Pick a chat, or start a new one.</p></div></div>';
    refreshChats().then(function () {
      drawList();
      var w = wantConv;
      wantConv = null;
      if (w) { openConv(w); } else if (cur) { openConv(cur.id); }
    }).catch(fail);
  }

  function drawList() {
    var box = $('chat-list');
    if (!box) { return; }
    var html = '<div class="chat-actions"><button class="btn small" id="cl-new">New chat</button><button class="btn ghost small" id="cl-group">New group</button></div>';
    if (!convs.length) { html += '<p class="hint sc-pad">No chats yet. Add a friend, then press New chat.</p>'; }
    convs.forEach(function (c) {
      var p = cache[c.other_id];
      var title = c.kind === 'group' ? (c.title || 'Group') : nameOf(p);
      var pic = c.kind === 'group'
        ? '<span class="av av-letter" style="width:40px;height:40px;font-size:18px">' + esc(title.charAt(0).toUpperCase()) + '</span>'
        : av(p, 40);
      var open = cur && cur.id === c.id;
      html += '<div class="chat-row' + (open ? ' on' : '') + '" data-id="' + esc(c.id) + '">' + pic +
        '<div class="cr-main"><b>' + esc(title) + '</b><small>' + esc(c.last_preview || 'No messages yet') + '</small></div>' +
        (Number(c.unread) && !open ? '<span class="unread-dot">' + esc(c.unread) + '</span>' : '') + '</div>';
    });
    box.innerHTML = html;
    box.querySelectorAll('.chat-row').forEach(function (row) {
      row.onclick = function () { openConv(row.getAttribute('data-id')); };
    });
    $('cl-new').onclick = newChatPicker;
    $('cl-group').onclick = newGroupForm;
  }

  function backToList() {
    cur = null;
    var l = $('chat-layout');
    if (l) { l.classList.remove('in-thread'); }
    var t = $('chat-thread');
    if (t) { t.innerHTML = '<p class="hint sc-pad">Pick a chat, or start a new one.</p>'; }
    drawList();
  }

  function markRead(id) {
    return P(sb.from('conversation_members').update({ last_read_at: new Date().toISOString() }).eq('conversation_id', id).eq('user_id', me.id)).then(function () {});
  }

  function openConv(id) {
    var c = convs.filter(function (x) { return x.id === id; })[0];
    if (!c) { return; }
    var layout = $('chat-layout');
    if (!layout) { return; }
    layout.classList.add('in-thread');
    seen = {};
    lastId = 0;
    cur = { id: id, kind: c.kind, title: c.title, members: [] };
    drawList();
    sb.from('conversation_members').select('user_id').eq('conversation_id', id).then(function (mr) {
      cur.members = (mr.data || []).map(function (m) { return m.user_id; });
      return loadProfiles(cur.members);
    }).then(function () {
      return sb.from('chat_messages').select('*').eq('conversation_id', id).order('id', { ascending: false }).limit(60);
    }).then(function (r) {
      if (r.error) { throw r.error; }
      var msgs = (r.data || []).reverse();
      return loadProfiles(msgs.map(function (m) { return m.sender_id; })).then(function () { return msgs; });
    }).then(function (msgs) {
      if (!cur || cur.id !== id) { return; }
      var title;
      var sub;
      if (c.kind === 'group') {
        title = c.title || 'Group';
        sub = cur.members.map(function (m) { return nameOf(cache[m]); }).join(', ');
      } else {
        var op = cache[c.other_id];
        title = nameOf(op);
        sub = (op ? op.handle : '') + '@awn';
      }
      $('chat-thread').innerHTML =
        '<div class="ct-head"><button class="linkbtn" id="ct-back">Back</button><div class="ct-title" id="ct-title">' + esc(title) + '<small>' + esc(sub) + '</small></div>' +
        (c.kind === 'group' ? '<button class="linkbtn" id="ct-leave">Leave</button>' : '') + '</div>' +
        '<div class="ct-msgs" id="ct-msgs"></div>' +
        '<div class="ct-compose"><input id="ct-input" type="text" maxlength="2000" placeholder="Message..." autocomplete="off"><button class="btn small" id="ct-send">Send</button></div>';
      msgs.forEach(addMsg);
      $('ct-back').onclick = backToList;
      if (c.kind === 'group') { $('ct-leave').onclick = leaveGroup; }
      else { $('ct-title').onclick = function () { openUser(c.other_id); }; }
      $('ct-send').onclick = sendText;
      $('ct-input').addEventListener('keydown', function (e) { if (e.key === 'Enter') { sendText(); } });
      $('ct-msgs').addEventListener('click', function (e) {
        var card = e.target.closest('.chat-anime');
        if (card) { openAnime(Number(card.getAttribute('data-key'))); }
      });
      markRead(id).then(refreshChats).then(drawList).catch(function () {});
    }).catch(fail);
  }

  function addMsg(m) {
    if (seen[m.id]) { return; }
    seen[m.id] = true;
    if (m.id > lastId) { lastId = m.id; }
    var box = $('ct-msgs');
    if (!box) { return; }
    var mine = m.sender_id === me.id;
    var isGroup = cur && cur.kind === 'group';
    var inner;
    if (m.kind === 'anime') {
      var img = safeCover(m.cover_url);
      inner = '<div class="chat-anime" data-key="' + esc(m.media_id) + '">' + (img ? '<img src="' + esc(img) + '" alt="">' : '') +
        '<div><b>' + esc(m.media_title) + '</b><small>' + esc(m.media_info || '') + '</small><span>Tap to open</span></div></div>';
    } else {
      inner = '<div class="cm-text">' + esc(m.body) + '</div>';
    }
    var t = new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    var near = box.scrollHeight - box.scrollTop - box.clientHeight < 80;
    box.insertAdjacentHTML('beforeend',
      '<div class="cm ' + (mine ? 'mine' : 'theirs') + '">' +
      (!mine && isGroup ? '<div class="cm-name">' + esc(nameOf(cache[m.sender_id])) + '</div>' : '') +
      inner + '<div class="cm-time">' + esc(t) + '</div></div>');
    if (near || mine) { box.scrollTop = box.scrollHeight; }
  }

  function sendText() {
    var inp = $('ct-input');
    var text = inp.value.trim();
    if (!text || !cur) { return; }
    inp.value = '';
    sb.from('chat_messages').insert({ conversation_id: cur.id, sender_id: me.id, kind: 'text', body: text }).select().single().then(function (r) {
      if (r.error) { inp.value = text; fail(r.error); return; }
      addMsg(r.data);
      refreshChats().then(drawList).catch(function () {});
    });
  }

  function leaveGroup() {
    if (!cur || !window.confirm('Leave this group?')) { return; }
    var id = cur.id;
    sb.from('conversation_members').delete().eq('conversation_id', id).eq('user_id', me.id).then(function (r) {
      if (r.error) { fail(r.error); return; }
      cur = null;
      refreshChats().then(function () { backToList(); }).catch(fail);
    });
  }

  function friendIds() {
    return loadFriendships().then(function (rows) {
      return rows.filter(function (f) { return f.status === 'accepted'; }).map(function (f) { return f.requester_id === me.id ? f.addressee_id : f.requester_id; });
    });
  }

  function newChatPicker() {
    cur = null;
    $('chat-layout').classList.add('in-thread');
    $('chat-thread').innerHTML = '<div class="sc-pad"><button class="linkbtn" id="np-back">Back</button><h2>New chat</h2><div id="np-list">Loading...</div></div>';
    $('np-back').onclick = backToList;
    friendIds().then(function (ids) {
      var box = $('np-list');
      if (!ids.length) { box.innerHTML = '<p class="hint">You have no friends yet. Open the Friends tab to add some.</p>'; return; }
      box.innerHTML = ids.map(function (id) {
        return '<div class="pick-row">' + av(cache[id], 36) + '<span style="flex:1">' + esc(nameOf(cache[id])) + '</span><button class="btn small" data-uid="' + esc(id) + '">Chat</button></div>';
      }).join('');
      box.querySelectorAll('button[data-uid]').forEach(function (b) {
        b.onclick = function () { openChatWith(b.getAttribute('data-uid')); };
      });
    }).catch(fail);
  }

  function newGroupForm() {
    cur = null;
    $('chat-layout').classList.add('in-thread');
    var thread = $('chat-thread');
    thread.innerHTML =
      '<div class="sc-pad"><button class="linkbtn" id="ng-back">Back</button><h2>New group</h2>' +
      '<input id="ng-name" type="text" maxlength="40" placeholder="Group name"><div id="ng-list">Loading...</div>' +
      '<div id="ng-note"></div><button class="btn" id="ng-create">Create group</button></div>';
    $('ng-back').onclick = backToList;
    friendIds().then(function (ids) {
      $('ng-list').innerHTML = ids.length ? ids.map(function (id) {
        return '<div class="pick-row"><input type="checkbox" id="ng-' + esc(id) + '" value="' + esc(id) + '"><label for="ng-' + esc(id) + '">' + esc(nameOf(cache[id])) + '</label></div>';
      }).join('') : '<p class="hint">Add some friends first.</p>';
    }).catch(fail);
    $('ng-create').onclick = function () {
      var name = $('ng-name').value.trim();
      var picked = Array.prototype.slice.call(thread.querySelectorAll('#ng-list input:checked')).map(function (i) { return i.value; });
      if (!name) { A.say('ng-note', 'Give the group a name.', false); return; }
      if (!picked.length) { A.say('ng-note', 'Pick at least one friend.', false); return; }
      P(sb.rpc('start_group_chat', { group_title: name, member_ids: picked })).then(function (r) {
        if (r.error) { A.say('ng-note', r.error.message, false); return; }
        gotoChats(r.data);
      });
    };
  }

  function openChatWith(uid) {
    closeModal();
    P(sb.rpc('start_direct_chat', { other: uid })).then(function (r) {
      if (r.error) { fail(r.error); return; }
      gotoChats(r.data);
    });
  }

  // ---------- the Friends tab ----------
  function renderFriends() {
    var body = $('sc-body');
    body.innerHTML =
      '<div class="card"><h2>Find people</h2><div class="searchbox" style="max-width:420px;margin:0"><input id="fs-q" type="text" placeholder="AWN name" style="border-radius:4px 0 0 4px"><button id="fs-go" type="button">Find</button></div><div id="fs-res"></div></div>' +
      '<div id="fr-lists">Loading...</div>';

    function search() {
      var q = $('fs-q').value.trim().toLowerCase().replace(/[^a-z0-9_]/g, '');
      var res = $('fs-res');
      if (!q) { res.innerHTML = ''; return; }
      res.innerHTML = '<p class="hint">Searching...</p>';
      Promise.all([
        sb.from('profiles').select('id, handle, display_name, avatar_url').ilike('handle', '%' + q + '%').limit(10),
        loadFriendships()
      ]).then(function (r) {
        var list = (r[0].data || []).filter(function (p) { return p.id !== me.id; });
        list.forEach(function (p) { cache[p.id] = p; });
        if (!list.length) { res.innerHTML = '<p class="hint">Nobody found.</p>'; return; }
        res.innerHTML = list.map(function (p) {
          var rel = relation(r[1], p.id);
          var btn = rel.state === 'none' ? '<button class="btn small" data-act="add" data-uid="' + esc(p.id) + '">Add friend</button>'
            : rel.state === 'friends' ? '<span class="hint">Friends</span>'
            : rel.state === 'sent' ? '<span class="hint">Request sent</span>'
            : '<button class="btn small" data-act="accept" data-fid="' + esc(rel.row.id) + '">Accept</button>';
          return '<div class="fr-row">' + av(p, 38) + '<div class="fr-main" data-uid="' + esc(p.id) + '"><b>' + esc(nameOf(p)) + '</b><small>' + esc(p.handle) + '@awn</small></div>' + btn + '</div>';
        }).join('');
      }).catch(fail);
    }

    $('fs-go').onclick = search;
    $('fs-q').addEventListener('keydown', function (e) { if (e.key === 'Enter') { search(); } });
    body.onclick = function (e) {
      var b = e.target.closest('button[data-act]');
      if (b) {
        var act = b.getAttribute('data-act');
        friendAction(act, b.getAttribute('data-fid'), b.getAttribute('data-uid')).then(function () {
          if (act !== 'msg') { renderFriends(); pollRequests(); }
        });
        return;
      }
      var m = e.target.closest('.fr-main');
      if (m) { openUser(m.getAttribute('data-uid')); }
    };
    loadFriendships().then(drawFriends).catch(fail);
  }

  function drawFriends(rows) {
    var box = $('fr-lists');
    if (!box) { return; }
    var inc = rows.filter(function (f) { return f.status === 'pending' && f.addressee_id === me.id; });
    var out = rows.filter(function (f) { return f.status === 'pending' && f.requester_id === me.id; });
    var fr = rows.filter(function (f) { return f.status === 'accepted'; });
    pendingIn = inc.length;
    renderBadge();
    function other(f) { return f.requester_id === me.id ? f.addressee_id : f.requester_id; }
    function row(f, buttons) {
      var p = cache[other(f)];
      return '<div class="fr-row">' + av(p, 38) + '<div class="fr-main" data-uid="' + esc(other(f)) + '"><b>' + esc(nameOf(p)) + '</b><small>' + esc(p ? p.handle : '') + '@awn</small></div>' + buttons + '</div>';
    }
    box.innerHTML =
      '<div class="card"><h2>Friend requests (' + inc.length + ')</h2>' +
      (inc.length ? inc.map(function (f) {
        return row(f, '<button class="btn small" data-act="accept" data-fid="' + esc(f.id) + '">Accept</button> <button class="btn ghost small" data-act="decline" data-fid="' + esc(f.id) + '">Decline</button>');
      }).join('') : '<p class="hint">No new requests.</p>') + '</div>' +
      '<div class="card"><h2>Friends (' + fr.length + ')</h2>' +
      (fr.length ? fr.map(function (f) {
        return row(f, '<button class="btn small" data-act="msg" data-uid="' + esc(other(f)) + '">Message</button> <button class="btn ghost small" data-act="remove" data-fid="' + esc(f.id) + '">Unfriend</button>');
      }).join('') : '<p class="hint">No friends yet. Find people above, or click a reviewer name inside any anime.</p>') + '</div>' +
      (out.length ? '<div class="card"><h2>Sent requests (' + out.length + ')</h2>' + out.map(function (f) {
        return row(f, '<button class="btn ghost small" data-act="cancel" data-fid="' + esc(f.id) + '">Cancel</button>');
      }).join('') + '</div>' : '');
  }

  // ---------- Share button in the anime window ----------
  function sendAnime(cid, a) {
    var info = [a.format ? a.format.replace(/_/g, ' ') : '', a.seasonYear || '', (a.genres || []).slice(0, 3).join(', ')].filter(Boolean).join(' - ');
    return sb.from('chat_messages').insert({
      conversation_id: cid,
      sender_id: me.id,
      kind: 'anime',
      media_id: mkey(a),
      media_title: String(a.title.english || a.title.romaji).slice(0, 200),
      cover_url: safeCover(a.coverImage.large) || null,
      site_url: a.siteUrl,
      media_info: info.slice(0, 200)
    }).then(function (r) { if (r.error) { throw r.error; } });
  }

  function buildSharePanel(a, panel) {
    panel.innerHTML = '<p class="hint">Loading...</p>';
    getMe().then(function () {
      if (!me) { panel.innerHTML = '<p class="hint">Sign in to share anime with friends.</p>'; return; }
      return Promise.all([refreshChats(), loadFriendships()]).then(function (res) {
        var haveDirect = {};
        convs.forEach(function (c) { if (c.kind === 'direct') { haveDirect[c.other_id] = true; } });
        var items = convs.map(function (c) {
          return { label: c.kind === 'group' ? (c.title || 'Group') + ' (group)' : nameOf(cache[c.other_id]), conv: c.id };
        });
        res[1].filter(function (f) { return f.status === 'accepted'; }).forEach(function (f) {
          var uid = f.requester_id === me.id ? f.addressee_id : f.requester_id;
          if (!haveDirect[uid]) { items.push({ label: nameOf(cache[uid]), uid: uid }); }
        });
        if (!items.length) { panel.innerHTML = '<p class="hint">Add a friend first, then you can share anime with them.</p>'; return; }
        panel.innerHTML = '<b>Send to:</b>' + items.map(function (it, i) {
          return '<div class="pick-row"><span style="flex:1">' + esc(it.label) + '</span><button class="btn small" data-i="' + i + '">Send</button></div>';
        }).join('');
        panel.querySelectorAll('button[data-i]').forEach(function (b) {
          b.onclick = function () {
            var it = items[Number(b.getAttribute('data-i'))];
            b.disabled = true;
            var getConv = it.conv ? Promise.resolve(it.conv) : P(sb.rpc('start_direct_chat', { other: it.uid })).then(function (r) { if (r.error) { throw r.error; } return r.data; });
            getConv.then(function (cid) { return sendAnime(cid, a); }).then(function () { b.textContent = 'Sent'; }).catch(function (e) { b.disabled = false; fail(e); });
          };
        });
      });
    }).catch(fail);
  }

  new MutationObserver(function () {
    var info = document.querySelector('#modal-body .d-info');
    if (!info || $('share-btn')) { return; }
    var a = mediaById[window.AWN_KEY];
    if (!a) { return; }
    var btn = document.createElement('button');
    btn.id = 'share-btn';
    btn.type = 'button';
    btn.className = 'btn ghost small';
    btn.textContent = 'Share';
    btn.style.marginLeft = '8px';
    var panel = document.createElement('div');
    panel.id = 'share-panel';
    panel.style.display = 'none';
    var link = info.querySelector('a.btn');
    if (link) { link.insertAdjacentElement('afterend', btn); } else { info.appendChild(btn); }
    btn.insertAdjacentElement('afterend', panel);
    btn.onclick = function () {
      if (panel.style.display === 'none') { panel.style.display = 'block'; buildSharePanel(a, panel); }
      else { panel.style.display = 'none'; }
    };
  }).observe($('modal-body'), { childList: true, subtree: true });

  // ---------- live messages ----------
  function onNewMessage(m) {
    var inCur = cur && m.conversation_id === cur.id && !seen[m.id];
    var first = inCur ? loadProfiles([m.sender_id]).then(function () { addMsg(m); return markRead(cur.id); }) : Promise.resolve();
    first.then(refreshChats).then(function () { if (chatsVisible() && tab === 'chats') { drawList(); } }).catch(function () {});
  }

  function subscribeRT() {
    if (channel) { return; }
    try {
      channel = sb.channel('awn-chat').on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'chat_messages' }, function (p) {
        if (me) { onNewMessage(p.new); }
      }).subscribe();
    } catch (e) { channel = null; }
  }

  // Backup check every few seconds, in case live updates are off
  var tick = 0;
  setInterval(function () {
    getMe().then(function () {
      if (!me) { return; }
      tick++;
      if (chatsVisible() && tab === 'chats' && cur) {
        var id = cur.id;
        P(sb.from('chat_messages').select('*').eq('conversation_id', id).gt('id', lastId).order('id', { ascending: true })).then(function (r) {
          var rows = r.data || [];
          if (!rows.length || !cur || cur.id !== id) { return; }
          loadProfiles(rows.map(function (m) { return m.sender_id; })).then(function () {
            rows.forEach(addMsg);
            markRead(id);
          });
        });
      }
      var before = listSig();
      refreshChats().then(function () {
        if (chatsVisible() && tab === 'chats' && listSig() !== before) { drawList(); }
      }).catch(function () {});
      if (tick % 4 === 0) { pollRequests(); }
    }).catch(function () {});
  }, 8000);

  // =====================================================================
  // CHAT UPGRADE (Steps 15 and 16): pictures in chats, clear / archive / delete,
  // group pictures, photos, videos, voice messages and GIFs.
  // These versions replace the older functions of the same name above
  // (when a function appears twice, the last one is the one that runs).
  // =====================================================================
  var GIPHY_KEY = 'A5CKsOEBkBHq38QGls3r1ZoRE9Bw4a1j'; // paste your free GIPHY key between the quotes to turn on the GIF button
  var MEDIA = 'chat-media';
  var MIME = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp', 'image/gif': 'gif', 'video/mp4': 'mp4', 'video/webm': 'webm', 'video/quicktime': 'mov', 'audio/webm': 'webm', 'audio/mp4': 'm4a', 'audio/ogg': 'ogg', 'audio/mpeg': 'mp3' };
  var showArchived = false;
  var urlCache = {};
  var rec = null;
  var recChunks = [];

  var st2 = document.createElement('style');
  st2.textContent = [
    '.cm-row { display: flex; align-items: flex-end; gap: 8px; align-self: flex-start; max-width: 92%; }',
    '.cm-row.mine { flex-direction: row-reverse; align-self: flex-end; }',
    '.cm-row .cm { max-width: none; min-width: 0; }',
    '.cm-img, .cm-vid { display: block; max-width: 260px; width: 100%; max-height: 320px; object-fit: contain; border-radius: 10px; background: #000; cursor: pointer; }',
    '.cm-aud { width: 240px; max-width: 100%; }',
    '.ct-menu { gap: 8px; flex-wrap: wrap; padding: 10px 14px; border-bottom: 1px solid #2a2a2a; }',
    '.ct-compose { align-items: center; }',
    '.ct-compose .btn { flex-shrink: 0; padding: 8px 10px; font-size: 13px; }',
    '.gif-panel { border-top: 1px solid #2a2a2a; padding: 10px 12px; max-height: 280px; overflow-y: auto; }',
    '.gif-panel input { width: 100%; padding: 9px 12px; margin-bottom: 8px; border: 2px solid #333; border-radius: 4px; background: #0f0f0f; color: #f2f2f2; font-family: inherit; outline: none; }',
    '.gif-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }',
    '.gif-grid img { width: 100%; height: 92px; object-fit: cover; border-radius: 6px; cursor: pointer; background: #1b1b1b; }',
    '.chat-actions { flex-wrap: wrap; }',
    '.ct-head .av { flex-shrink: 0; }',
    '#ct-mic.rec { background: #e11d2e; color: #fff; }',
    'html[data-theme="light"] .ct-menu, html[data-theme="light"] .gif-panel { border-color: #e0e0e3; }',
    'html[data-theme="light"] .gif-panel input { background: #fff; border-color: #ccc; color: #111; }'
  ].join('\n');
  document.head.appendChild(st2);

  function safeGif(u) {
    try {
      var x = new URL(u);
      return x.protocol === 'https:' && /(^|[.])giphy[.]com$/.test(x.hostname) ? u : '';
    } catch (e) { return ''; }
  }

  // Private files need a temporary link to be shown
  function getUrl(path) {
    var c = urlCache[path];
    if (c && c.exp > Date.now() + 60000) { return Promise.resolve(c.url); }
    return sb.storage.from(MEDIA).createSignedUrl(path, 3600).then(function (r) {
      if (r.error || !r.data) { throw r.error || new Error('No link'); }
      urlCache[path] = { url: r.data.signedUrl, exp: Date.now() + 3600000 };
      return r.data.signedUrl;
    });
  }

  function hydrate() {
    var box = $('ct-msgs');
    if (!box) { return; }
    var stick = box.scrollHeight - box.scrollTop - box.clientHeight < 240;
    box.querySelectorAll('[data-path]:not([data-done])').forEach(function (el) {
      el.setAttribute('data-done', '1');
      var fix = function () { if (stick) { box.scrollTop = box.scrollHeight; } };
      el.addEventListener('load', fix);
      el.addEventListener('loadedmetadata', fix);
      getUrl(el.getAttribute('data-path')).then(function (u) { el.src = u; }).catch(function () { el.alt = 'Could not load'; });
    });
  }

  function refreshChats() {
    return P(sb.rpc('my_chats')).then(function (r) {
      if (r.error) { throw r.error; }
      convs = r.data || [];
      unreadTotal = convs.reduce(function (s, c) { return s + (c.archived ? 0 : Number(c.unread || 0)); }, 0);
      renderBadge();
      return loadProfiles(convs.map(function (c) { return c.other_id; }));
    });
  }

  function convTitle(c) { return c.kind === 'group' ? (c.title || 'Group') : nameOf(cache[c.other_id]); }

  function convPic(c, size) {
    if (c.kind === 'group') {
      if (c.avatar_url) { return '<img class="av" style="width:' + size + 'px;height:' + size + 'px" src="' + esc(c.avatar_url) + '" alt="">'; }
      return '<span class="av av-letter" style="width:' + size + 'px;height:' + size + 'px;font-size:' + Math.round(size * 0.45) + 'px">' + esc(convTitle(c).charAt(0).toUpperCase()) + '</span>';
    }
    return av(cache[c.other_id], size);
  }

  function drawList() {
    var box = $('chat-list');
    if (!box) { return; }
    var archivedCount = convs.filter(function (c) { return c.archived; }).length;
    var shown = convs.filter(function (c) { return !!c.archived === showArchived; });
    var html = '<div class="chat-actions"><button class="btn small" id="cl-new">New chat</button><button class="btn ghost small" id="cl-group">New group</button>' +
      '<button class="btn ghost small" id="cl-arch">' + (showArchived ? 'Back to chats' : 'Archived (' + archivedCount + ')') + '</button></div>';
    if (!shown.length) { html += '<p class="hint sc-pad">' + (showArchived ? 'No archived chats.' : 'No chats yet. Add a friend, then press New chat.') + '</p>'; }
    shown.forEach(function (c) {
      var open = cur && cur.id === c.id;
      html += '<div class="chat-row' + (open ? ' on' : '') + '" data-id="' + esc(c.id) + '">' + convPic(c, 40) +
        '<div class="cr-main"><b>' + esc(convTitle(c)) + '</b><small>' + esc(c.last_preview || 'No messages yet') + '</small></div>' +
        (Number(c.unread) && !open ? '<span class="unread-dot">' + esc(c.unread) + '</span>' : '') + '</div>';
    });
    box.innerHTML = html;
    box.querySelectorAll('.chat-row').forEach(function (row) {
      row.onclick = function () { openConv(row.getAttribute('data-id')); };
    });
    $('cl-new').onclick = newChatPicker;
    $('cl-group').onclick = newGroupForm;
    $('cl-arch').onclick = function () { showArchived = !showArchived; drawList(); };
  }

  function openConv(id) {
    var c = convs.filter(function (x) { return x.id === id; })[0];
    var layout = $('chat-layout');
    if (!c || !layout) { return; }
    layout.classList.add('in-thread');
    seen = {};
    lastId = 0;
    cur = { id: id, kind: c.kind, title: c.title, members: [], cleared: c.cleared_at || null, archived: !!c.archived, owner: !!c.is_owner };
    drawList();
    sb.from('conversation_members').select('user_id').eq('conversation_id', id).then(function (mr) {
      cur.members = (mr.data || []).map(function (m) { return m.user_id; });
      return loadProfiles(cur.members);
    }).then(function () {
      var q = sb.from('chat_messages').select('*').eq('conversation_id', id);
      if (cur.cleared) { q = q.gt('created_at', cur.cleared); }
      return q.order('id', { ascending: false }).limit(60);
    }).then(function (r) {
      if (r.error) { throw r.error; }
      var msgs = (r.data || []).reverse();
      return loadProfiles(msgs.map(function (m) { return m.sender_id; })).then(function () { return msgs; });
    }).then(function (msgs) {
      if (!cur || cur.id !== id) { return; }
      var title;
      var sub;
      if (c.kind === 'group') {
        title = c.title || 'Group';
        sub = cur.members.map(function (m) { return nameOf(cache[m]); }).join(', ');
      } else {
        var op = cache[c.other_id];
        title = nameOf(op);
        sub = (op ? op.handle : '') + '@awn';
      }
      $('chat-thread').innerHTML =
        '<div class="ct-head"><button class="linkbtn" id="ct-back">Back</button>' + convPic(c, 36) +
        '<div class="ct-title" id="ct-title">' + esc(title) + '<small>' + esc(sub) + '</small></div>' +
        '<button class="btn ghost small" id="ct-opt">Options</button></div>' +
        '<div class="ct-menu" id="ct-menu" style="display:none"></div>' +
        '<div class="ct-msgs" id="ct-msgs"></div>' +
        '<div id="gif-slot"></div>' +
        '<div class="ct-compose">' +
        '<button class="btn ghost small" id="ct-attach" type="button" title="Photo or video">+</button>' +
        '<button class="btn ghost small" id="ct-gif" type="button">GIF</button>' +
        '<button class="btn ghost small" id="ct-mic" type="button">Mic</button>' +
        '<input id="ct-input" type="text" maxlength="2000" placeholder="Message..." autocomplete="off">' +
        '<button class="btn small" id="ct-send">Send</button></div>' +
        '<input type="file" id="ct-file" accept="image/*,video/*" hidden>' +
        '<input type="file" id="ct-gpic" accept="image/png,image/jpeg,image/webp" hidden>';
      msgs.forEach(addMsg);
      hydrate();
      $('ct-back').onclick = backToList;
      if (c.kind === 'direct') { $('ct-title').onclick = function () { openUser(c.other_id); }; }
      $('ct-opt').onclick = chatMenu;
      $('ct-send').onclick = sendText;
      $('ct-input').addEventListener('keydown', function (e) { if (e.key === 'Enter') { sendText(); } });
      $('ct-attach').onclick = function () { $('ct-file').click(); };
      $('ct-file').onchange = function () { var f = this.files[0]; this.value = ''; if (f) { sendFile(f); } };
      $('ct-gpic').onchange = function () { var f = this.files[0]; this.value = ''; if (f) { setGroupPicture(f); } };
      $('ct-gif').onclick = toggleGif;
      $('ct-mic').onclick = toggleMic;
      $('ct-msgs').addEventListener('click', function (e) {
        var card = e.target.closest('.chat-anime');
        if (card) { openAnime(Number(card.getAttribute('data-key'))); return; }
        var img = e.target.closest('img.cm-img');
        if (img && img.src) { window.open(img.src, '_blank'); }
      });
      markRead(id).then(refreshChats).then(drawList).catch(function () {});
    }).catch(fail);
  }

  function chatMenu() {
    var m = $('ct-menu');
    if (m.style.display !== 'none') { m.style.display = 'none'; return; }
    m.innerHTML =
      '<button class="btn ghost small" data-a="clear">Clear chat</button>' +
      '<button class="btn ghost small" data-a="archive">' + (cur.archived ? 'Unarchive' : 'Archive') + '</button>' +
      '<button class="btn ghost small" data-a="delete">' + (cur.kind === 'group' ? 'Leave group' : 'Delete chat') + '</button>' +
      (cur.kind === 'group' && cur.owner ? '<button class="btn ghost small" data-a="gpic">Group picture</button>' : '');
    m.style.display = 'flex';
    m.onclick = function (e) {
      var b = e.target.closest('button[data-a]');
      if (b) { chatAction(b.getAttribute('data-a')); }
    };
  }

  function chatAction(a) {
    var id = cur.id;
    if (a === 'gpic') { $('ct-gpic').click(); return; }
    if (a === 'clear') {
      if (!window.confirm('Clear this chat for you? Other people keep their copy.')) { return; }
      P(sb.from('conversation_members').update({ cleared_at: new Date().toISOString() }).eq('conversation_id', id).eq('user_id', me.id)).then(function (r) {
        if (r.error) { fail(r.error); return; }
        refreshChats().then(function () { openConv(id); }).catch(fail);
      });
    } else if (a === 'archive') {
      P(sb.from('conversation_members').update({ archived: !cur.archived }).eq('conversation_id', id).eq('user_id', me.id)).then(function (r) {
        if (r.error) { fail(r.error); return; }
        refreshChats().then(function () { backToList(); }).catch(fail);
      });
    } else if (a === 'delete') {
      if (!window.confirm(cur.kind === 'group' ? 'Leave this group?' : 'Delete this chat from your list? The other person keeps their copy.')) { return; }
      P(sb.rpc('delete_chat', { conv: id })).then(function (r) {
        if (r.error) { fail(r.error); return; }
        cur = null;
        refreshChats().then(function () { backToList(); }).catch(fail);
      });
    }
  }

  function setGroupPicture(file) {
    if (!file || !cur) { return; }
    var types = { 'image/png': 'png', 'image/jpeg': 'jpg', 'image/webp': 'webp' };
    if (!types[file.type]) { fail({ message: 'Use a PNG, JPG or WebP picture.' }); return; }
    if (file.size > 2 * 1024 * 1024) { fail({ message: 'Picture must be under 2 MB.' }); return; }
    var id = cur.id;
    var path = me.id + '/group-' + id + '-' + Date.now() + '.' + types[file.type];
    sb.storage.from('avatars').upload(path, file, { contentType: file.type }).then(function (r) {
      if (r.error) { throw r.error; }
      var url = sb.storage.from('avatars').getPublicUrl(path).data.publicUrl;
      return P(sb.rpc('set_group_picture', { conv: id, url: url }));
    }).then(function (r) {
      if (r.error) { throw r.error; }
      return refreshChats();
    }).then(function () { openConv(id); }).catch(fail);
  }

  function addMsg(m) {
    if (seen[m.id]) { return; }
    seen[m.id] = true;
    if (m.id > lastId) { lastId = m.id; }
    var box = $('ct-msgs');
    if (!box) { return; }
    var mine = m.sender_id === me.id;
    var isGroup = cur && cur.kind === 'group';
    var inner;
    if (m.kind === 'anime') {
      var cover = safeCover(m.cover_url);
      inner = '<div class="chat-anime" data-key="' + esc(m.media_id) + '">' + (cover ? '<img src="' + esc(cover) + '" alt="">' : '') +
        '<div><b>' + esc(m.media_title) + '</b><small>' + esc(m.media_info || '') + '</small><span>Tap to open</span></div></div>';
    } else if (m.kind === 'image') {
      inner = '<img class="cm-img" data-path="' + esc(m.media_path) + '" alt="Photo">';
    } else if (m.kind === 'video') {
      inner = '<video class="cm-vid" data-path="' + esc(m.media_path) + '" controls preload="metadata" playsinline></video>';
    } else if (m.kind === 'audio') {
      inner = '<audio class="cm-aud" data-path="' + esc(m.media_path) + '" controls preload="none"></audio>';
    } else if (m.kind === 'gif') {
      var g = safeGif(m.gif_url);
      inner = g ? '<img class="cm-img" src="' + esc(g) + '" alt="GIF"><div class="cm-time">via GIPHY</div>' : '<div class="cm-text">GIF unavailable</div>';
    } else {
      inner = '<div class="cm-text">' + esc(m.body) + '</div>';
    }
    var t = new Date(m.created_at).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    var near = box.scrollHeight - box.scrollTop - box.clientHeight < 80;
    box.insertAdjacentHTML('beforeend',
      '<div class="cm-row ' + (mine ? 'mine' : 'theirs') + '">' + av(cache[m.sender_id], 28) +
      '<div class="cm ' + (mine ? 'mine' : 'theirs') + '">' +
      (!mine && isGroup ? '<div class="cm-name">' + esc(nameOf(cache[m.sender_id])) + '</div>' : '') +
      inner + '<div class="cm-time">' + esc(t) + '</div></div></div>');
    hydrate();
    if (near || mine) { box.scrollTop = box.scrollHeight; }
  }

  // Photos, videos and voice messages
  function sendFile(file, convId) {
    var id = convId || (cur && cur.id);
    if (!id || !file) { return; }
    var type = String(file.type).split(';')[0];
    var ext = MIME[type];
    if (!ext) { fail({ message: 'That file type is not supported. Use JPG, PNG, WebP, GIF, MP4, WebM or MOV.' }); return; }
    var kind = type.indexOf('image/') === 0 ? 'image' : type.indexOf('video/') === 0 ? 'video' : 'audio';
    var limit = kind === 'video' ? 25 : kind === 'audio' ? 10 : 8;
    if (file.size > limit * 1024 * 1024) { fail({ message: 'That file is too big. The limit for this type is ' + limit + ' MB.' }); return; }
    var inp = $('ct-input');
    if (inp) { inp.placeholder = 'Uploading...'; }
    var path = me.id + '/' + id + '/' + Date.now() + '-' + Math.random().toString(36).slice(2, 8) + '.' + ext;
    sb.storage.from(MEDIA).upload(path, file, { contentType: type }).then(function (r) {
      if (r.error) { throw r.error; }
      return sb.from('chat_messages').insert({ conversation_id: id, sender_id: me.id, kind: kind, media_path: path, body: '' }).select().single();
    }).then(function (r) {
      if (r.error) { throw r.error; }
      if (cur && cur.id === id) { addMsg(r.data); }
      refreshChats().then(drawList).catch(function () {});
    }).catch(fail).then(function () {
      var i2 = $('ct-input');
      if (i2) { i2.placeholder = 'Message...'; }
    });
  }

  function toggleMic() {
    var btn = $('ct-mic');
    if (rec) { rec.stop(); return; }
    if (!navigator.mediaDevices || !window.MediaRecorder) { fail({ message: 'Voice messages are not supported in this browser.' }); return; }
    var convId = cur.id;
    navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
      var mime = '';
      if (MediaRecorder.isTypeSupported('audio/webm;codecs=opus')) { mime = 'audio/webm;codecs=opus'; }
      else if (MediaRecorder.isTypeSupported('audio/mp4')) { mime = 'audio/mp4'; }
      rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream);
      recChunks = [];
      var stopTimer = setTimeout(function () { if (rec) { rec.stop(); } }, 180000);
      rec.ondataavailable = function (e) { if (e.data && e.data.size) { recChunks.push(e.data); } };
      rec.onstop = function () {
        clearTimeout(stopTimer);
        stream.getTracks().forEach(function (t) { t.stop(); });
        var type = String(rec.mimeType || mime || 'audio/webm').split(';')[0];
        var blob = new Blob(recChunks, { type: type });
        rec = null;
        var b = $('ct-mic');
        if (b) { b.textContent = 'Mic'; b.classList.remove('rec'); }
        if (blob.size < 1500) { return; }
        sendFile(new File([blob], 'voice', { type: type }), convId);
      };
      rec.start();
      btn.textContent = 'Stop';
      btn.classList.add('rec');
    }).catch(function () { fail({ message: 'Microphone access was not allowed.' }); });
  }

  // GIFs from GIPHY
  function sendGif(u) {
    if (!cur) { return; }
    var id = cur.id;
    sb.from('chat_messages').insert({ conversation_id: id, sender_id: me.id, kind: 'gif', gif_url: u, body: '' }).select().single().then(function (r) {
      if (r.error) { fail(r.error); return; }
      if (cur && cur.id === id) { addMsg(r.data); }
      refreshChats().then(drawList).catch(function () {});
    });
  }

  function toggleGif() {
    var slot = $('gif-slot');
    if (slot.innerHTML) { slot.innerHTML = ''; return; }
    if (!GIPHY_KEY) {
      slot.innerHTML = '<div class="gif-panel"><p class="hint">GIFs need a free GIPHY key. Paste it into the GIPHY_KEY line in social.js (Step 16 explains how). You can already send GIF files with the + button.</p></div>';
      return;
    }
    slot.innerHTML = '<div class="gif-panel"><input type="text" id="gif-q" placeholder="Search GIFs..." autocomplete="off"><div class="gif-grid" id="gif-grid">Loading...</div><div class="hint" style="margin-top:6px">Powered by GIPHY</div></div>';
    var timer = null;
    function load(q) {
      var url = 'https://api.giphy.com/v1/gifs/' + (q ? 'search' : 'trending') + '?api_key=' + encodeURIComponent(GIPHY_KEY) + '&limit=24&rating=pg-13' + (q ? '&q=' + encodeURIComponent(q) : '');
      fetch(url).then(function (r) { return r.json(); }).then(function (j) {
        var items = (j.data || []).filter(function (g) { return g.images && g.images.fixed_height_small && g.images.fixed_height; });
        $('gif-grid').innerHTML = items.length ? items.map(function (g) {
          return '<img src="' + esc(g.images.fixed_height_small.url) + '" data-full="' + esc(g.images.fixed_height.url) + '" alt="' + esc(g.title || 'GIF') + '">';
        }).join('') : 'No GIFs found.';
      }).catch(function () { var gr = $('gif-grid'); if (gr) { gr.textContent = 'Could not load GIFs.'; } });
    }
    load('');
    $('gif-q').addEventListener('input', function () {
      var q = this.value.trim();
      clearTimeout(timer);
      timer = setTimeout(function () { load(q); }, 350);
    });
    $('gif-grid').addEventListener('click', function (e) {
      var img = e.target.closest('img[data-full]');
      if (!img) { return; }
      var u = safeGif(img.getAttribute('data-full'));
      if (!u) { return; }
      sendGif(u);
      slot.innerHTML = '';
    });
  }

  getMe().then(function () { if (me) { refreshChats().catch(function () {}); pollRequests(); } }).catch(function () {});

  // Lets the search bars and links open someone's profile
  A.openUser = openUser;
  var userParam = new URLSearchParams(window.location.search).get('user');
  if (userParam) { openUser(userParam); }
})();
