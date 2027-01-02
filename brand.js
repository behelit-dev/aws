// EQKCO brand: one file that sets the site name everywhere.
// To rename the site again later, change NAME and the RULES below.
(function () {
  var NAME = 'EQKCO';
  var RULES = [
    [/AWN \(Anime World News\)/g, NAME],
    [/AWN - Anime World News/g, NAME + ' - anime news and community'],
    [/Anime World News/g, 'Anime News'],
    [/AWN Mail/g, 'EQ Mail'],
    [/AWN name/g, 'EQ name'],
    [/AWN address/g, 'EQ Mail address'],
    [/@awn\b/gi, '@eq'],
    [/\bAWN\b/g, NAME]
  ];
  var ATTRS = ['placeholder', 'title', 'aria-label', 'alt'];
  // Text written by people or by other websites is left exactly as it is
  var SKIP = 'script, style, textarea, .rv-body, .cm-text, .reader .text, .mail-row, .up-bio, .newscard, .news, .d-desc, .ai-m.me';

  function fix(s) {
    if (!/awn|Anime World News/i.test(s)) { return s; }
    RULES.forEach(function (r) { s = s.replace(r[0], r[1]); });
    return s;
  }

  function fixText(node) {
    var p = node.parentElement;
    if (!p || p.closest(SKIP)) { return; }
    var v = node.nodeValue;
    var n = fix(v);
    if (n !== v) { node.nodeValue = n; }
  }

  function fixTree(root) {
    if (!root) { return; }
    if (root.nodeType === 3) { fixText(root); return; }
    if (root.nodeType !== 1) { return; }
    if (root.closest && root.closest(SKIP)) { return; }
    var walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
    var nodes = [];
    while (walker.nextNode()) { nodes.push(walker.currentNode); }
    nodes.forEach(fixText);

    var els = Array.prototype.slice.call(root.querySelectorAll('[placeholder], [title], [aria-label], [alt]'));
    if (root.matches && root.matches('[placeholder], [title], [aria-label], [alt]')) { els.push(root); }
    els.forEach(function (el) {
      ATTRS.forEach(function (a) {
        var v = el.getAttribute(a);
        if (!v) { return; }
        var n = fix(v);
        if (n !== v) { el.setAttribute(a, n); }
      });
    });

    // The letter inside the round logo mark
    root.querySelectorAll('svg text').forEach(function (t) {
      if (t.textContent.trim() === 'A') { t.textContent = 'E'; }
    });
  }

  function start() {
    document.title = fix(document.title);
    var d = document.querySelector('meta[name="description"]');
    if (d) { d.setAttribute('content', fix(d.getAttribute('content') || '')); }

    var style = document.createElement('style');
    style.textContent = '.logo-text::after, .brand b::after { content: "' + '\u2122' + '"; font-size: 11px; font-weight: 700; margin-left: 2px; vertical-align: top; }';
    document.head.appendChild(style);

    fixTree(document.body);
    new MutationObserver(function (muts) {
      muts.forEach(function (m) {
        if (m.type === 'characterData') { fixText(m.target); return; }
        m.addedNodes.forEach(function (n) { fixTree(n); });
      });
    }).observe(document.body, { childList: true, subtree: true, characterData: true });
  }

  if (document.body) { start(); } else { document.addEventListener('DOMContentLoaded', start); }
})();
