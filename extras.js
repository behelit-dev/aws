// AWN extras: Browse and search tab, forgot password, change password.
// index.html loads this file after its main scripts.
(function () {
  function $(id) { return document.getElementById(id); }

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

  // When someone opens a reset link from their email
  function onRecovery() { show('mail'); showNewPassword(); }
  window.AWN_ONRECOVERY = onRecovery;
  if (window.AWN_RECOVERY) { setTimeout(onRecovery, 300); }
})();
