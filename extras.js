// AWN extras: Browse and search tab, forgot password, change password.
// index.html loads this file after its main scripts.
(function () {
  function $(id) { return document.getElementById(id); }

  // Site name: brand.js holds the name and renames the text on the page
  (function () {
    ['brand.js', 'awards.js'].forEach(function (f) {
      var s = document.createElement('script');
      s.src = f;
      document.body.appendChild(s);
    });
  })();

  // Find AWN users by name (needs the sign in system from index.html)
  function findPeople(q, n) {
    var A2 = window.AWN;
    var clean = String(q).toLowerCase().replace(/[^a-z0-9_]/g, '');
    if (!A2 || !clean) { return Promise.resolve([]); }
    return Promise.resolve(
      A2.sb.from('profiles').select('id, handle, display_name, avatar_url')
        .or('handle.ilike.*' + clean + '*,display_name.ilike.*' + clean + '*').limit(n || 3)
    ).then(function (r) { return r.data || []; }, function () { return []; });
  }

  // ---------- styles ----------
  var style = document.createElement('style');
  style.textContent = [
    '.browse-controls { display: flex; gap: 10px; flex-wrap: wrap; margin-bottom: 14px; max-width: 1000px; }',
    '.browse-controls input, .browse-controls select { padding: 10px 12px; border: 2px solid #333; border-radius: 4px; background: #0f0f0f; color: #f2f2f2; font-size: 15px; font-family: inherit; outline: none; }',
    '.browse-controls input { flex: 1; min-width: 200px; }',
    '.browse-controls input:focus, .browse-controls select:focus { border-color: #e11d2e; }',
    '.modal-card input[type=password] { width: 100%; padding: 11px 14px; margin-bottom: 12px; border: 2px solid #333; border-radius: 4px; background: #0f0f0f; color: #f2f2f2; font-size: 15px; font-family: inherit; outline: none; }',
    '.modal-card input[type=password]:focus { border-color: #e11d2e; }',
    '.tr-frame { position: relative; width: 100%; padding-top: 56.25%; margin-top: 10px; border-radius: 8px; overflow: hidden; background: #000; }',
    '.tr-frame iframe { position: absolute; top: 0; left: 0; width: 100%; height: 100%; border: 0; }'
  ].join('\n');
  document.head.appendChild(style);

  // ---------- Browse tab ----------
  var GENRES = ['Action', 'Adventure', 'Comedy', 'Drama', 'Fantasy', 'Horror', 'Mahou Shoujo', 'Mecha', 'Music', 'Mystery', 'Psychological', 'Romance', 'Sci-Fi', 'Slice of Life', 'Sports', 'Supernatural', 'Thriller'];
  var page = 1;
  var busy = false;
  var again = false;
  var loaded = false;

  var sec = document.createElement('section');
  sec.className = 'view';
  sec.id = 'v-browse';
  sec.innerHTML =
    '<h2>Browse Anime</h2>' +
    '<div class="browse-controls">' +
    '<input id="b-q" type="text" placeholder="Search by title...">' +
    '<select id="b-type"><option value="ANIME">Anime</option><option value="MANGA">Manga</option></select>' +
    '<select id="b-sort">' +
    '<option value="POPULARITY_DESC">Most popular</option>' +
    '<option value="SCORE_DESC">Top rated</option>' +
    '<option value="TRENDING_DESC">Trending</option>' +
    '<option value="START_DATE_DESC">Newest</option>' +
    '<option value="START_DATE">Oldest</option>' +
    '<option value="TITLE_ROMAJI">A to Z</option>' +
    '</select>' +
    '<select id="b-year"><option value="">Any year</option></select>' +
    '<select id="b-genre"><option value="">Any genre</option></select>' +
    '<button class="btn small" id="b-go" type="button">Search</button>' +
    '</div>' +
    '<div id="b-people"></div>' +
    '<p class="hint" id="b-info"></p>' +
    '<div class="grid" id="b-grid"></div>' +
    '<div style="text-align:center;margin:22px 0"><button class="btn" id="b-more" type="button" style="display:none">Load more</button></div>' +
    '<p class="hint">Cannot find it? <a id="b-web" href="search.html" style="color:#ff4d5e">Search the web instead</a></p>';
  document.querySelector('.wrap').appendChild(sec);

  var ys = $('b-year');
  for (var y = new Date().getFullYear() + 1; y >= 1960; y--) { ys.innerHTML += '<option value="' + y + '">' + y + '</option>'; }
  var gs = $('b-genre');
  GENRES.forEach(function (g) { gs.innerHTML += '<option value="' + esc(g) + '">' + esc(g) + '</option>'; });

  function run(reset) {
    if (busy) { again = true; return; }
    busy = true;
    if (reset) { page = 1; $('b-grid').innerHTML = ''; }
    var q = $('b-q').value.trim();
    var sort = q ? 'SEARCH_MATCH' : $('b-sort').value;
    var year = $('b-year').value;
    var genre = $('b-genre').value;
    var vars = { page: page, type: $('b-type').value, sort: [sort] };
    if (q) { vars.search = q; }
    if (year) { vars.start = year + '%'; }
    if (genre) { vars.genre = genre; }
    $('b-web').href = 'search.html' + (q ? '?q=' + encodeURIComponent(q) : '');
    if (reset) {
      var pb = $('b-people');
      pb.innerHTML = '';
      if (q) {
        findPeople(q, 8).then(function (ppl) {
          if (!ppl.length || $('b-q').value.trim() !== q) { return; }
          pb.innerHTML = '<div class="hint" style="margin:6px 0">People</div><div class="ppl">' + ppl.map(function (p) {
            return '<a class="chip-user" data-uid="' + esc(p.id) + '">' + esc(p.display_name || p.handle) + '</a>';
          }).join('') + '</div>';
        });
      }
    }
    var info = $('b-info');
    var more = $('b-more');
    info.textContent = 'Loading...';
    more.style.display = 'none';
    anilist('query ($page: Int, $type: MediaType, $sort: [MediaSort], $search: String, $start: String, $genre: String) { Page(page: $page, perPage: 30) { pageInfo { hasNextPage } media(type: $type, search: $search, sort: $sort, startDate_like: $start, genre: $genre, isAdult: false) { ' + fields + ' } } }', vars)
      .then(function (data) {
        var p = data.data.Page;
        var grid = $('b-grid');
        p.media.forEach(function (a, i) { grid.insertAdjacentHTML('beforeend', posterHtml(a, i)); });
        var n = grid.children.length;
        info.textContent = n ? 'Showing ' + n + ' results' + (q ? ' for "' + q + '"' : '') : 'No results. Try a different title or filter.';
        more.style.display = p.pageInfo.hasNextPage ? 'inline-block' : 'none';
      })
      .catch(function (e) {
        if (!reset && page > 1) { page--; }
        info.textContent = 'Could not load right now.';
        showErr(e.message);
      })
      .then(function () {
        busy = false;
        if (again) { again = false; run(true); }
      });
  }

  $('b-go').onclick = function () { run(true); };
  $('b-people').addEventListener('click', function (e) {
    var c = e.target.closest('.chip-user');
    if (c && window.AWN && window.AWN.openUser) { window.AWN.openUser(c.getAttribute('data-uid')); }
  });
  $('b-q').addEventListener('keydown', function (e) { if (e.key === 'Enter') { run(true); } });
  ['b-type', 'b-sort', 'b-year', 'b-genre'].forEach(function (id) {
    $(id).addEventListener('change', function () { run(true); });
  });
  $('b-more').onclick = function () { if (!busy) { page++; run(false); } };

  // Browse link in the menu, right after Home
  var nav = $('nav');
  var link = document.createElement('a');
  link.setAttribute('data-view', 'browse');
  link.textContent = 'Browse';
  nav.insertBefore(link, nav.children[1] || null);

  // Search link: opens the big search page
  var bigSearch = document.createElement('a');
  bigSearch.href = 'find.html';
  bigSearch.textContent = 'Search';
  nav.insertBefore(bigSearch, link);
  link.addEventListener('click', function () {
    show('browse');
    if (!loaded) { loaded = true; run(true); }
  });

  // The search bar at the top now searches anime
  var topForm = document.querySelector('header form.searchbox');
  if (topForm) {
    topForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var q = topForm.q.value.trim();
      if (!q) { return; }
      show('browse');
      $('b-q').value = q;
      loaded = true;
      run(true);
    });
  }

  // ---------- Links from find.html: ?q=title&type=MANGA or ?open=123 ----------
  (function () {
    var qs = new URLSearchParams(window.location.search);
    var q = (qs.get('q') || '').trim();
    var open = Number(qs.get('open'));
    if (q) {
      show('browse');
      $('b-q').value = q;
      if (qs.get('type') === 'MANGA') { $('b-type').value = 'MANGA'; }
      loaded = true;
      run(true);
    }
    if (open) {
      anilist('query ($id: Int, $type: MediaType) { Media(id: $id, type: $type) { ' + fields + ' } }', { id: Math.abs(open), type: open < 0 ? 'MANGA' : 'ANIME' })
        .then(function (d) {
          var a = d.data.Media;
          mediaById[mkey(a)] = a;
          var t = document.createElement('div');
          t.className = 'opendetail';
          t.setAttribute('data-id', mkey(a));
          t.style.display = 'none';
          document.body.appendChild(t);
          t.click();
          document.body.removeChild(t);
        })
        .catch(function () {});
    }
  })();

  // ---------- Phone layout, logo, footer pages, install ----------
  var style2 = document.createElement('style');
  style2.textContent = [
    '.logo { display: flex; align-items: center; gap: 8px; background: none; -webkit-background-clip: border-box; background-clip: border-box; color: #fff; }',
    '.logo-text { background: linear-gradient(90deg, #ff4d5e, #e11d2e); -webkit-background-clip: text; background-clip: text; color: transparent; font-weight: 900; letter-spacing: 2px; }',
    '.logo-mark { width: 30px; height: 30px; flex-shrink: 0; }',
    '#menu-btn { display: none; background: #1f1f1f; border: 1px solid #333; border-radius: 4px; padding: 6px 8px; cursor: pointer; align-items: center; }',
    'header form.searchbox { position: relative; }',
    '#sug-box { display: none; position: absolute; top: calc(100% + 6px); left: 0; right: 0; z-index: 60; background: #141414; border: 1px solid #333; border-radius: 8px; overflow: hidden; box-shadow: 0 12px 30px rgba(0, 0, 0, 0.6); }',
    '.sug { display: flex; align-items: center; gap: 12px; padding: 8px 12px; cursor: pointer; }',
    '.sug:hover { background: #1f1f1f; }',
    '.sug img { width: 36px; height: 52px; object-fit: cover; border-radius: 4px; flex-shrink: 0; }',
    '.sug b { display: block; font-size: 14px; }',
    '.sug small { color: #8a8a8a; }',
    '.sug-all { color: #ff6b78; font-weight: 600; justify-content: center; border-top: 1px solid #2a2a2a; }',
    '.sug.person img { height: 36px; border-radius: 50%; }',
    '.ppl { display: flex; gap: 8px; flex-wrap: wrap; margin-bottom: 12px; }',
    '.chip-user { padding: 6px 14px; border: 1px solid #333; border-radius: 20px; background: #141414; color: #ddd; cursor: pointer; font-size: 14px; }',
    '.chip-user:hover { border-color: #e11d2e; color: #fff; }',
    'footer { line-height: 1.8; }',
    '.foot-links { margin-bottom: 6px; }',
    '.foot-links a { margin: 0 10px; cursor: pointer; color: #b5b5b5; white-space: nowrap; }',
    '.foot-links a:hover { color: #ff4d5e; }',
    '.legal p { line-height: 1.6; color: #ddd; margin: 0 0 12px; }',
    '.legal ul { padding-left: 20px; }',
    '.legal li { list-style: disc; margin-bottom: 8px; color: #ddd; line-height: 1.5; }',
    '@media (max-width: 760px) {',
    '  header { padding: 10px 14px; gap: 10px; }',
    '  #menu-btn { display: inline-flex; order: 0; }',
    '  .logo { order: 1; }',
    '  #random-btn { order: 2; margin-left: auto; }',
    '  #profile-corner { order: 3; }',
    '  header form.searchbox { order: 4; flex: 1 1 100%; min-width: 100%; max-width: none; margin-left: 0; }',
    '  nav { order: 5; display: none; width: 100%; flex-direction: column; gap: 2px; }',
    '  nav.open { display: flex; }',
    '  nav a { padding: 12px 14px; font-size: 14px; }',
    '  .wrap { padding: 12px; }',
    '  h2 { font-size: 17px; }',
    '  .grid { grid-template-columns: repeat(auto-fill, minmax(104px, 1fr)); gap: 12px; }',
    '  .poster p { font-size: 11px; padding: 22px 8px 8px; }',
    '  .home { gap: 18px; }',
    '  .card { padding: 14px; }',
    '  #modal { padding: 12px 8px; }',
    '  .modal-card { padding: 16px; }',
    '  .d-cover { width: 110px; }',
    '  .detail { gap: 14px; }',
    '  .browse-controls select, .browse-controls input { flex: 1 1 130px; }',
    '  .sch-time { min-width: 56px; font-size: 14px; }',
    '  .mailbar .who { flex: 1 1 100%; }',
    '  input, select, textarea { font-size: 16px !important; }',
    '}'
  ].join('\n');
  document.head.appendChild(style2);

  // Logo with a small mark
  var logo = document.querySelector('header .logo');
  if (logo) {
    logo.innerHTML = '<svg class="logo-mark" viewBox="0 0 64 64" aria-hidden="true"><rect width="64" height="64" rx="14" fill="#e11d2e"/><text x="32" y="47" text-anchor="middle" font-family="Arial, Helvetica, sans-serif" font-weight="900" font-size="42" fill="#fff">A</text></svg><span class="logo-text">AWN</span>';
  }

  // Menu button for small screens
  var header = document.querySelector('header');
  var menuBtn = document.createElement('button');
  menuBtn.id = 'menu-btn';
  menuBtn.type = 'button';
  menuBtn.setAttribute('aria-label', 'Menu');
  menuBtn.innerHTML = '<svg viewBox="0 0 24 24" width="24" height="24"><path d="M3 6h18M3 12h18M3 18h18" stroke="#fff" stroke-width="2" stroke-linecap="round" fill="none"/></svg>';
  header.insertBefore(menuBtn, header.firstChild);
  menuBtn.onclick = function () { nav.classList.toggle('open'); };
  nav.addEventListener('click', function () { nav.classList.remove('open'); });

  // Light and dark mode
  var style3 = document.createElement('style');
  style3.textContent = [
    '@media (max-width: 760px) { #theme-btn { order: 2; } }',
    'html[data-theme="light"] body { background: #f4f4f5; color: #1a1a1a; }',
    'html[data-theme="light"] header { background: rgba(255, 255, 255, 0.95); }',
    'html[data-theme="light"] nav a { color: #555; }',
    'html[data-theme="light"] nav a:hover { background: #eaeaec; color: #111; }',
    'html[data-theme="light"] nav a.active { color: #fff; }',
    'html[data-theme="light"] #menu-btn { background: #fff; border-color: #ccc; }',
    'html[data-theme="light"] #menu-btn svg path { stroke: #111; }',
    'html[data-theme="light"] .searchbox input { background: #fff; border-color: #ccc; color: #111; }',
    'html[data-theme="light"] .searchbox input::placeholder { color: #888; }',
    'html[data-theme="light"] h2, html[data-theme="light"] .reader h3, html[data-theme="light"] .rv-head, html[data-theme="light"] .newscard h3 { color: #111; }',
    'html[data-theme="light"] .note, html[data-theme="light"] .hint, html[data-theme="light"] .news small, html[data-theme="light"] .mail-row small, html[data-theme="light"] .n-meta, html[data-theme="light"] .rv-top small, html[data-theme="light"] .sch-row small, html[data-theme="light"] .d-meta, html[data-theme="light"] footer, html[data-theme="light"] .fr-row small, html[data-theme="light"] .sug small, html[data-theme="light"] .mail-row .snip, html[data-theme="light"] .mailbar .who { color: #666; }',
    'html[data-theme="light"] .card, html[data-theme="light"] .newscard, html[data-theme="light"] .sch-row, html[data-theme="light"] .modal-card { background: #fff; border-color: #e0e0e3; color: #1a1a1a; }',
    'html[data-theme="light"] .poster { background: #e8e8ea; box-shadow: 0 4px 14px rgba(0, 0, 0, 0.18); }',
    'html[data-theme="light"] .news li, html[data-theme="light"] .mail-row, html[data-theme="light"] .rv-item, html[data-theme="light"] .up-rv, html[data-theme="light"] .fr-row { border-color: #e6e6e8; }',
    'html[data-theme="light"] .rank b { background: #ececee; color: #333; }',
    'html[data-theme="light"] .btn.ghost, html[data-theme="light"] .mailtabs button { background: #e9e9ec; color: #222; }',
    'html[data-theme="light"] .mailtabs button.on { background: #e11d2e; color: #fff; }',
    'html[data-theme="light"] .authbox input, html[data-theme="light"] .compose input, html[data-theme="light"] .compose textarea, html[data-theme="light"] .modal-card input[type=text], html[data-theme="light"] .modal-card input[type=password], html[data-theme="light"] .modal-card textarea, html[data-theme="light"] .modal-card select, html[data-theme="light"] .browse-controls input, html[data-theme="light"] .browse-controls select, html[data-theme="light"] .ct-compose input, html[data-theme="light"] .sc-pad input[type=text] { background: #fff; border-color: #ccc; color: #111; }',
    'html[data-theme="light"] .mail-row:hover, html[data-theme="light"] .chat-row:hover, html[data-theme="light"] .chat-row.on, html[data-theme="light"] .sug:hover { background: #f0f0f2; }',
    'html[data-theme="light"] #sug-box { background: #fff; border-color: #ccc; box-shadow: 0 12px 30px rgba(0, 0, 0, 0.15); }',
    'html[data-theme="light"] .sug-all { border-top-color: #e0e0e3; }',
    'html[data-theme="light"] .pc-btn { background: #fff; border-color: #ccc; color: #111; }',
    'html[data-theme="light"] .static, html[data-theme="light"] .rv-form, html[data-theme="light"] .wl-box, html[data-theme="light"] #share-panel { background: #f0f0f2; color: #222; }',
    'html[data-theme="light"] .modal-x { color: #555; }',
    'html[data-theme="light"] .lbl { color: #444; }',
    'html[data-theme="light"] .d-desc, html[data-theme="light"] .up-bio, html[data-theme="light"] .legal p, html[data-theme="light"] .legal li, html[data-theme="light"] .rv-body, html[data-theme="light"] .newscard p { color: #333; }',
    'html[data-theme="light"] .d-genres span, html[data-theme="light"] .n-tags span { background: #f6e3e5; color: #b3121f; }',
    'html[data-theme="light"] .chip-user { background: #fff; border-color: #ccc; color: #333; }',
    'html[data-theme="light"] .cm { background: #ececef; color: #1a1a1a; }',
    'html[data-theme="light"] .cm.mine { background: #e11d2e; color: #fff; }',
    'html[data-theme="light"] .ct-head, html[data-theme="light"] .ct-compose { border-color: #e0e0e3; }',
    'html[data-theme="light"] #modal { background: rgba(20, 20, 25, 0.55); }',
    'html[data-theme="light"] .foot-links a { color: #555; }'
  ].join('\n');
  document.head.appendChild(style3);

  var htmlEl = document.documentElement;
  var themeBtn = document.createElement('button');
  themeBtn.id = 'theme-btn';
  themeBtn.type = 'button';
  themeBtn.className = 'btn ghost small';
  function paintTheme() {
    var light = htmlEl.getAttribute('data-theme') === 'light';
    themeBtn.textContent = light ? 'Dark' : 'Light';
    var tc = document.querySelector('meta[name="theme-color"]');
    if (tc) { tc.setAttribute('content', light ? '#ffffff' : '#e11d2e'); }
  }
  themeBtn.onclick = function () {
    var light = htmlEl.getAttribute('data-theme') === 'light';
    if (light) { htmlEl.removeAttribute('data-theme'); } else { htmlEl.setAttribute('data-theme', 'light'); }
    try { localStorage.setItem('awn_theme', light ? 'dark' : 'light'); } catch (e) {}
    paintTheme();
  };
  var pcorner = $('profile-corner');
  if (pcorner) { pcorner.parentNode.insertBefore(themeBtn, pcorner); } else { header.appendChild(themeBtn); }
  paintTheme();

  // Search suggestions under the top search bar
  if (topForm) {
    var sInput = topForm.q;
    var sBox = document.createElement('div');
    sBox.id = 'sug-box';
    topForm.appendChild(sBox);
    var sTimer = null;
    var sSeq = 0;
    sInput.setAttribute('autocomplete', 'off');

    function closeSug() { sBox.style.display = 'none'; sBox.innerHTML = ''; }

    sInput.addEventListener('input', function () {
      clearTimeout(sTimer);
      var q = sInput.value.trim();
      if (q.length < 2) { sSeq++; closeSug(); return; }
      sTimer = setTimeout(function () {
        var my = ++sSeq;
        Promise.all([anilist('query ($q: String) { Page(page: 1, perPage: 6) { media(search: $q, type: ANIME, sort: SEARCH_MATCH, isAdult: false) { ' + fields + ' } } }', { q: q }), findPeople(q, 3)])
          .then(function (res) {
            if (my !== sSeq) { return; }
            var d = res[0];
            var ppl = res[1];
            var list = d.data.Page.media;
            // the Ask the AI row is always shown, even when nothing matches
            var peopleHtml = ppl.map(function (p) {
              var nm = p.display_name || p.handle;
              var pic = p.avatar_url ? '<img src="' + esc(p.avatar_url) + '" alt="">' : '<span class="av av-letter" style="width:36px;height:36px;font-size:16px;flex-shrink:0">' + esc(nm.charAt(0).toUpperCase()) + '</span>';
              return '<div class="sug person" data-uid="' + esc(p.id) + '">' + pic + '<div><b>' + esc(nm) + '</b><small>' + esc(p.handle) + '@awn - person</small></div></div>';
            }).join('');
            var aiRow = '<div class="sug ai-row" data-ai="' + esc(q) + '"><span class="av av-letter" style="width:36px;height:36px;font-size:13px;flex-shrink:0">AI</span><div><b>Ask the AI</b><small>' + esc(q) + '</small></div></div>';
            sBox.innerHTML = aiRow + peopleHtml + list.map(function (a) {
              mediaById[mkey(a)] = a;
              var meta = [a.format ? a.format.replace(/_/g, ' ') : '', a.seasonYear || ''].filter(Boolean).join(' - ');
              return '<div class="sug opendetail" data-id="' + mkey(a) + '"><img src="' + esc(a.coverImage.large) + '" alt=""><div><b>' + esc(a.title.english || a.title.romaji) + '</b><small>' + esc(meta) + '</small></div></div>';
            }).join('') + '<div class="sug sug-all" id="sug-all">See all results for "' + esc(q) + '"</div>';
            sBox.style.display = 'block';
            $('sug-all').onclick = function () { closeSug(); topForm.dispatchEvent(new Event('submit', { cancelable: true })); };
          })
          .catch(function () {});
      }, 250);
    });
    sInput.addEventListener('keydown', function (e) { if (e.key === 'Escape') { closeSug(); } });
    topForm.addEventListener('submit', function () { sSeq++; closeSug(); });
    sBox.addEventListener('click', function (e) {
      var ai = e.target.closest('.sug[data-ai]');
      if (ai && window.AWN && window.AWN.askAI) { window.AWN.askAI(ai.getAttribute('data-ai')); }
      var person = e.target.closest('.sug[data-uid]');
      if (person && window.AWN && window.AWN.openUser) { window.AWN.openUser(person.getAttribute('data-uid')); }
      if (e.target.closest('.sug')) { sBox.style.display = 'none'; }
    });
    document.addEventListener('click', function (e) { if (!e.target.closest('header form.searchbox')) { sBox.style.display = 'none'; } });
  }

  // Footer with About, Privacy, Terms, Contact, Credits and Install
  var OWNER_HANDLE = ''; // put your AWN mail name here, like 'lg', so Contact shows it

  var PAGES = {
    about: {
      title: 'About AWN',
      html: '<p>AWN (Anime World News) is a free, independent anime portal. It brings together anime news from several sources, a catalog of anime and manga, a weekly airing schedule, reviews, personal lists and a small internal mail system.</p><p>It is a hobby project made by one person, and it is still growing.</p>'
    },
    privacy: {
      title: 'Privacy',
      html: '<p>This is a plain-language summary of how AWN handles information.</p>' +
        '<p><b>If you only browse:</b> AWN does not ask who you are and has no ads or tracking scripts of its own.</p>' +
        '<p><b>If you create an account:</b> we store your email, your AWN name, an optional display name, bio and picture, your reviews, your watchlist, and the messages you send and receive on AWN Mail. Your password is handled by our sign-in provider, Supabase, which stores it in scrambled form. We cannot read it.</p>' +
        '<p><b>What is public:</b> your AWN name, display name, bio, picture and reviews can be seen by other visitors. Messages are visible to the sender and the recipient only, but the site owner can technically access the database, so do not send secrets or sensitive information.</p>' +
        '<p><b>Other services:</b> your browser talks directly to AniList (anime data and posters), news sites through rss2json, Google Programmable Search (web search), YouTube or Dailymotion (only when you press Watch trailer), Supabase (accounts and data) and GitHub Pages (hosting). They can see your IP address and have their own privacy policies.</p>' +
        '<p><b>Photos, videos, voice messages and GIFs:</b> files you send in chats are stored privately and can be opened only by the people in that chat. The GIF picker loads GIFs from GIPHY, which can see your IP address and your search words.</p>' +
        '<p><b>AI assistant:</b> when you ask the assistant a question, your question and the recent conversation are sent to Google Gemini to produce an answer. Google may use free-tier prompts to improve its products, so please do not type personal details. AWN counts how many questions you ask each day but does not keep the text.</p>' +
        '<p><b>On your device:</b> your browser keeps your sign-in session and the last AniList username you typed.</p>' +
        '<p><b>Deleting your data:</b> you can delete your account yourself at any time. Click your name at the top right, scroll down in your profile, and press Delete my account. It permanently removes your account and everything linked to it, including your profile, reviews, lists, friends, chats and mail. It cannot be undone.</p>'
    },
    terms: {
      title: 'Terms of use',
      html: '<p>By using AWN you agree to these simple rules.</p>' +
        '<p>Be respectful. Do not post spam, hate, harassment, illegal content or private information about other people in reviews, profiles or mail.</p>' +
        '<p>You are responsible for what you post. Reviews are personal opinions.</p>' +
        '<p>The owner may remove content or accounts that break these rules. You can delete your own account at any time from your profile.</p>' +
        '<p>News, anime details, schedules and trailers come from third parties and can be wrong or out of date. Links lead to outside sites that AWN does not control. Anime, images, trailers and news belong to their respective owners.</p>' +
        '<p>AWN is provided as is, with no guarantees, and may change or stop at any time.</p>'
    },
    contact: {
      title: 'Contact',
      html: function () {
        return OWNER_HANDLE
          ? '<p>The best way to reach the site owner is AWN Mail. Sign in, press Compose, and send a message to <b>' + esc(OWNER_HANDLE) + '@awn</b>.</p><p>Use it for questions, bug reports and content removal requests.</p>'
          : '<p>You can reach the site owner on GitHub: <a href="https://github.com/behelit-dev" target="_blank" rel="noopener" style="color:#ff4d5e">github.com/behelit-dev</a>. Open an issue on the AWN project there for questions, bug reports and content removal requests.</p>';
      }
    },
    credits: {
      title: 'Credits',
      html: '<p>AWN is an independent fan project. It is not affiliated with or endorsed by any of the services below.</p><ul>' +
        '<li>Anime and manga data, posters and schedules: AniList</li>' +
        '<li>News: Anime News Network, MyAnimeList and Anime Corner. Headlines and short summaries link back to the original articles.</li>' +
        '<li>Trailers: videos hosted by YouTube and Dailymotion, owned by their publishers</li>' +
        '<li>Accounts and database: Supabase</li>' +
        '<li>Hosting: GitHub Pages</li>' +
        '<li>AI assistant: Google Gemini</li>' +
        '<li>GIFs: GIPHY</li>' +
        '<li>Web search: Google Programmable Search</li>' +
        '<li>News feed conversion: rss2json</li></ul>'
    }
  };

  function openInfo(title, html) {
    $('modal-body').innerHTML = '<h2>' + esc(title) + '</h2><div class="legal">' + html + '</div>';
    $('modal').classList.add('open');
  }

  var foot = document.querySelector('footer');
  if (foot) {
    foot.innerHTML =
      '<div class="foot-links">' +
      '<a href="find.html">Search page</a><a data-page="about">About</a><a data-page="privacy">Privacy</a><a data-page="terms">Terms</a>' +
      '<a data-page="contact">Contact</a><a data-page="credits">Credits</a><a id="install-link">Install app</a></div>' +
      '<div>AWN - Anime World News. An independent fan project, not affiliated with the sites listed in Credits.</div>';
    foot.addEventListener('click', function (e) {
      var a = e.target.closest('a[data-page]');
      if (!a) { return; }
      var p = PAGES[a.getAttribute('data-page')];
      openInfo(p.title, typeof p.html === 'function' ? p.html() : p.html);
    });
  }

  // Install as an app
  var deferredInstall = null;
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferredInstall = e; });
  var installLink = $('install-link');
  if (installLink) {
    if (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches) { installLink.style.display = 'none'; }
    installLink.onclick = function () {
      if (deferredInstall) { deferredInstall.prompt(); deferredInstall = null; return; }
      var ios = /iphone|ipad|ipod/i.test(navigator.userAgent);
      openInfo('Install AWN', ios
        ? '<p>Tap the Share button in Safari, then choose <b>Add to Home Screen</b>.</p>'
        : '<p>Open your browser menu and choose <b>Install app</b> or <b>Add to Home screen</b>.</p><p>If you do not see it, the app may already be installed, or your browser may not support installing.</p>');
    };
  }

  if ('serviceWorker' in navigator) {
    var regSw = function () { navigator.serviceWorker.register('sw.js').catch(function () {}); };
    if (document.readyState === 'complete') { regSw(); } else { window.addEventListener('load', regSw); }
  }

  // ---------- Trailers in the detail window ----------
  function embedUrl(t) {
    if (!t || !t.id) { return ''; }
    if (t.site === 'youtube') { return 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(t.id) + '?autoplay=1&rel=0'; }
    if (t.site === 'dailymotion') { return 'https://www.dailymotion.com/embed/video/' + encodeURIComponent(t.id) + '?autoplay=1'; }
    return '';
  }
  function watchUrl(t) {
    if (t.site === 'youtube') { return 'https://www.youtube.com/watch?v=' + encodeURIComponent(t.id); }
    return 'https://www.dailymotion.com/video/' + encodeURIComponent(t.id);
  }
  function showTrailer(box, t) {
    var src = embedUrl(t);
    if (!src) { box.innerHTML = ''; return; }
    box.innerHTML = '<button class="btn small" id="tr-play" type="button">Watch trailer</button>';
    $('tr-play').onclick = function () {
      box.innerHTML =
        '<div class="tr-frame"><iframe src="' + src + '" title="Trailer" referrerpolicy="strict-origin-when-cross-origin" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe></div>' +
        '<p class="hint">Trailer not playing? <a href="' + watchUrl(t) + '" target="_blank" rel="noopener" style="color:#ff4d5e">Open it on ' + (t.site === 'youtube' ? 'YouTube' : 'Dailymotion') + '</a></p>';
    };
  }

  // Whenever an anime detail window opens, add the trailer button
  new MutationObserver(function () {
    var info = document.querySelector('#modal-body .d-info');
    if (!info || $('tr-box')) { return; }
    var a = mediaById[window.AWN_KEY];
    if (!a) { return; }
    var box = document.createElement('div');
    box.id = 'tr-box';
    box.style.marginTop = '12px';
    info.appendChild(box);
    if (a.trailer !== undefined) { showTrailer(box, a.trailer); return; }
    anilist('query ($id: Int, $type: MediaType) { Media(id: $id, type: $type) { trailer { id site } } }', { id: a.id, type: a.type })
      .then(function (d) {
        a.trailer = d.data.Media.trailer || null;
        if ($('tr-box') === box) { showTrailer(box, a.trailer); }
      })
      .catch(function () {});
  }).observe($('modal-body'), { childList: true, subtree: true });

  // ---------- Where to watch: official streaming links ----------
  new MutationObserver(function () {
    var info = document.querySelector('#modal-body .d-info');
    if (!info || $('ww-box')) { return; }
    var a = mediaById[window.AWN_KEY];
    if (!a) { return; }
    var box = document.createElement('div');
    box.id = 'ww-box';
    box.style.marginTop = '12px';
    info.appendChild(box);
    function draw(links) {
      var list = (links || []).filter(function (l) { return l.type === 'STREAMING' && /^https:[/][/]/.test(l.url); });
      if (!list.length) { return; }
      box.innerHTML = '<div class="hint" style="margin-bottom:6px">Where to watch (official)</div>' + list.map(function (l) {
        return '<a class="btn ghost small" style="margin:0 6px 6px 0" href="' + esc(l.url) + '" target="_blank" rel="noopener">' + esc(l.site) + '</a>';
      }).join('');
    }
    if (a.externalLinks !== undefined) { draw(a.externalLinks); return; }
    anilist('query ($id: Int, $type: MediaType) { Media(id: $id, type: $type) { externalLinks { site url type } } }', { id: a.id, type: a.type })
      .then(function (d) {
        a.externalLinks = d.data.Media.externalLinks || [];
        if ($('ww-box') === box) { draw(a.externalLinks); }
      })
      .catch(function () {});
  }).observe($('modal-body'), { childList: true, subtree: true });

  // ---------- Passwords (needs the sign in system from index.html) ----------
  var A = window.AWN;
  if (!A) { return; }

  function showForgot() {
    A.mailBox.innerHTML =
      '<div class="card authbox"><h2>Reset your password</h2>' +
      '<p class="hint">Enter the email you signed up with. We will send a link to set a new password.</p>' +
      '<input id="m-email" type="email" placeholder="Email">' +
      '<div id="mail-note"></div>' +
      '<button class="btn" id="m-send">Send reset link</button> <button class="linkbtn" id="m-back2">Back to sign in</button></div>';
    $('m-back2').onclick = function () { A.showAuth('login'); };
    $('m-send').onclick = function () {
      var email = $('m-email').value.trim();
      if (!email) { A.say('mail-note', 'Type your email first.', false); return; }
      A.say('mail-note', 'Sending...', true);
      A.sb.auth.resetPasswordForEmail(email, { redirectTo: window.location.origin + window.location.pathname }).then(function (r) {
        if (r.error) { A.say('mail-note', r.error.message, false); return; }
        A.say('mail-note', 'If that email has an account, a reset link is on its way. Check spam too.', true);
      });
    };
  }

  function showNewPassword() {
    A.mailBox.innerHTML =
      '<div class="card authbox"><h2>Set a new password</h2>' +
      '<input id="m-newpass" type="password" placeholder="New password (6+ characters)" autocomplete="new-password">' +
      '<div id="mail-note"></div><button class="btn" id="m-savepass">Save password</button></div>';
    $('m-savepass').onclick = function () {
      var pw = $('m-newpass').value;
      if (pw.length < 6) { A.say('mail-note', 'Password needs at least 6 characters.', false); return; }
      A.sb.auth.updateUser({ password: pw }).then(function (r) {
        if (r.error) { A.say('mail-note', r.error.message, false); return; }
        A.say('mail-note', 'Password changed. Opening your inbox...', true);
        try { history.replaceState(null, '', window.location.pathname + window.location.search); } catch (e) {}
        setTimeout(A.startMail, 900);
      });
    };
  }

  // Add a Forgot password link whenever the sign in screen appears
  new MutationObserver(function () {
    var go = $('m-go');
    if (go && go.textContent === 'Sign in' && !$('m-forgot')) {
      var p = document.createElement('p');
      p.innerHTML = '<button class="linkbtn" id="m-forgot">Forgot password?</button>';
      go.parentNode.appendChild(p);
      $('m-forgot').onclick = showForgot;
    }
  }).observe(A.mailBox, { childList: true, subtree: true });

  // Add Change password to the profile window whenever it opens
  new MutationObserver(function () {
    var note = $('pf-note');
    if (note && $('pf-save') && !$('pf-pass')) {
      var holder = document.createElement('div');
      holder.innerHTML =
        '<label class="lbl">Change password</label>' +
        '<input type="password" id="pf-pass" placeholder="New password (6+ characters)" autocomplete="new-password">' +
        '<button class="btn ghost small" id="pf-passbtn" type="button">Change password</button>';
      note.parentNode.insertBefore(holder, note);
      $('pf-passbtn').onclick = function () {
        var pw = $('pf-pass').value;
        if (pw.length < 6) { A.say('pf-note', 'Password needs at least 6 characters.', false); return; }
        A.sb.auth.updateUser({ password: pw }).then(function (r) {
          if (r.error) { A.say('pf-note', r.error.message, false); return; }
          $('pf-pass').value = '';
          A.say('pf-note', 'Password changed.', true);
        });
      };
    }
  }).observe($('modal-body'), { childList: true, subtree: true });

  // ---------- Sign in with Google or GitHub, and connect them to your account ----------
  var BACK = window.location.origin + window.location.pathname;

  // Add Google and GitHub buttons under the sign in and sign up forms
  new MutationObserver(function () {
    var go = $('m-go');
    if (go && !$('m-oauth')) {
      var box = document.createElement('div');
      box.id = 'm-oauth';
      box.style.marginTop = '14px';
      box.innerHTML =
        '<p class="hint">Or continue with</p>' +
        '<button class="btn ghost small" type="button" data-p="google">Google</button> ' +
        '<button class="btn ghost small" type="button" data-p="github">GitHub</button><div id="oauth-note"></div>';
      go.parentNode.appendChild(box);
      box.onclick = function (e) {
        var b = e.target.closest('button[data-p]');
        if (!b) { return; }
        A.sb.auth.signInWithOAuth({ provider: b.getAttribute('data-p'), options: { redirectTo: BACK } }).then(function (r) {
          if (r.error) { A.say('oauth-note', r.error.message, false); }
        });
      };
    }
  }).observe(A.mailBox, { childList: true, subtree: true });

  // Connected sign-in methods inside the profile window
  new MutationObserver(function () {
    var note = $('pf-note');
    if (!note || !$('pf-save') || $('pf-ident')) { return; }
    var holder = document.createElement('div');
    holder.id = 'pf-ident';
    holder.innerHTML = '<label class="lbl">Connected sign-in methods</label><p class="hint">Loading...</p>';
    note.parentNode.insertBefore(holder, note);
    A.sb.auth.getUserIdentities().then(function (r) {
      var have = {};
      ((r.data && r.data.identities) || []).forEach(function (i) { have[i.provider] = true; });
      var names = { google: 'Google', github: 'GitHub' };
      holder.innerHTML = '<label class="lbl">Connected sign-in methods</label>' +
        ['google', 'github'].map(function (p) {
          return '<div class="pick-row"><span style="flex:1">' + names[p] + '</span>' +
            (have[p] ? '<span class="hint">Connected</span>' : '<button class="btn ghost small" type="button" data-link="' + p + '">Connect</button>') + '</div>';
        }).join('') + '<div id="ident-note"></div>';
      holder.querySelectorAll('button[data-link]').forEach(function (b) {
        b.onclick = function () {
          A.sb.auth.linkIdentity({ provider: b.getAttribute('data-link'), options: { redirectTo: BACK } }).then(function (res) {
            if (res.error) { A.say('ident-note', res.error.message, false); }
          });
        };
      });
    });
  }).observe($('modal-body'), { childList: true, subtree: true });

  // Someone who just signed in with Google or GitHub still needs an AWN name
  A.sb.auth.getSession().then(function (r) {
    var s = r.data.session;
    if (!s) { return; }
    A.sb.from('profiles').select('id').eq('id', s.user.id).maybeSingle().then(function (p) {
      if (!p.error && !p.data) { show('mail'); A.startMail(); }
    });
  });

  // Removes the files this person sent in chats (photos, videos, voice messages)
  function wipeChatMedia(uid) {
    var store = A.sb.storage.from('chat-media');
    return store.list(uid).then(function (l) {
      return Promise.all((l.data || []).map(function (f) {
        return store.list(uid + '/' + f.name).then(function (r) {
          var paths = (r.data || []).map(function (x) { return uid + '/' + f.name + '/' + x.name; });
          return paths.length ? store.remove(paths) : null;
        });
      }));
    }).catch(function () {});
  }

  // ---------- Delete account (inside the profile window) ----------
  new MutationObserver(function () {
    var out = $('pf-out');
    if (!out || !$('pf-save') || $('pf-danger')) { return; }
    var holder = document.createElement('div');
    holder.id = 'pf-danger';
    holder.style.cssText = 'margin-top:22px;padding-top:14px;border-top:1px solid #444';
    holder.innerHTML =
      '<label class="lbl" style="color:#ff6b78">Delete account</label>' +
      '<p class="hint">Permanently deletes your account, reviews, lists, friends, chats and mail. This cannot be undone.</p>' +
      '<button class="btn ghost small" id="pf-del1" type="button">Delete my account</button>';
    out.parentNode.appendChild(holder);
    $('pf-del1').onclick = function () {
      holder.innerHTML =
        '<label class="lbl" style="color:#ff6b78">Are you sure?</label>' +
        '<p class="hint">Type DELETE to confirm. Everything linked to your account will be removed for good.</p>' +
        '<input type="text" id="pf-del-text" placeholder="DELETE" autocomplete="off">' +
        '<div id="del-note"></div>' +
        '<button class="btn small" id="pf-del2" type="button" style="background:#b3121f">Yes, delete everything</button> ' +
        '<button class="btn ghost small" id="pf-del3" type="button">Cancel</button>';
      $('pf-del3').onclick = function () { holder.remove(); };
      $('pf-del2').onclick = function () {
        if ($('pf-del-text').value.trim() !== 'DELETE') { A.say('del-note', 'Type DELETE in capital letters first.', false); return; }
        A.say('del-note', 'Deleting...', true);
        $('pf-del2').disabled = true;
        A.sb.auth.getSession().then(function (r) {
          var s = r.data.session;
          if (!s) { throw new Error('You are signed out. Sign in and try again.'); }
          var uid = s.user.id;
          return A.sb.storage.from('avatars').list(uid).then(function (l) {
            var paths = (l.data || []).map(function (f) { return uid + '/' + f.name; });
            return paths.length ? A.sb.storage.from('avatars').remove(paths) : null;
          }).catch(function () {}).then(function () { return wipeChatMedia(uid); });
        }).then(function () {
          return Promise.resolve(A.sb.rpc('delete_my_account'));
        }).then(function (r) {
          if (r.error) { throw r.error; }
          return A.sb.auth.signOut({ scope: 'local' }).catch(function () {});
        }).then(function () {
          holder.innerHTML = '<p>Your account was deleted. Goodbye, and thanks for being here.</p>';
          setTimeout(function () { window.location.href = window.location.pathname; }, 1800);
        }).catch(function (e) {
          $('pf-del2').disabled = false;
          A.say('del-note', e.message || String(e), false);
        });
      };
    };
  }).observe($('modal-body'), { childList: true, subtree: true });

  // When someone opens a reset link from their email
  function onRecovery() { show('mail'); showNewPassword(); }
  window.AWN_ONRECOVERY = onRecovery;
  if (window.AWN_RECOVERY) { setTimeout(onRecovery, 300); }
})();
