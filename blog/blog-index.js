// Blog listing: topic filters, search, and progressive "show more".
(function () {
  var list = document.getElementById('blog-posts');
  if (!list) return;
  var cards = Array.prototype.slice.call(list.querySelectorAll('.post-card'));
  var chips = Array.prototype.slice.call(document.querySelectorAll('.blog-chip'));
  var search = document.getElementById('blog-search');
  var more = document.getElementById('blog-more');
  var empty = document.getElementById('blog-empty');
  var count = document.getElementById('blog-count');
  var PAGE = 18;
  var aliases = {
    "indie-app-building": "indie-apps",
    "web-and-practical-tech": "web-publishing",
    "maker-practice": "3d-printing",
    "maker-workflows": "3d-printing",
    "3d-printing-guides": "3d-printing",
    "product-workflows": "indie-apps",
    "business-workflows": "business",
    "consulting-decisions": "business",
    "product-notes": "business",
    "software-and-product-notes": "indie-apps"
  };
  var topic = 'all';
  var shown = PAGE;

  function matches(card) {
    var cardTopic = card.getAttribute('data-topic');
    if (topic !== 'all' && (aliases[cardTopic] || cardTopic) !== topic) return false;
    var q = (search && search.value || '').trim().toLowerCase();
    if (!q) return true;
    var hay = card.getAttribute('data-search') || '';
    return q.split(/\s+/).every(function (w) { return hay.indexOf(w) !== -1; });
  }

  function render() {
    var visible = 0;
    var matched = 0;
    cards.forEach(function (card) {
      var ok = matches(card);
      if (ok) matched++;
      var show = ok && matched <= shown;
      card.hidden = !show;
      card.classList.toggle('is-featured', show && visible === 0 && topic === 'all' && !(search && search.value.trim()));
      if (show) visible++;
    });
    if (more) {
      more.hidden = matched <= shown;
      more.textContent = 'Show more posts (' + Math.max(0, matched - shown) + ' remaining)';
    }
    if (empty) empty.hidden = matched !== 0;
    if (count) count.textContent = matched === cards.length ? 'Showing ' + visible + ' of ' + matched + ' posts, newest first' : 'Showing ' + visible + ' of ' + matched + ' matching posts';
  }

  chips.forEach(function (chip) {
    chip.addEventListener('click', function () {
      topic = chip.getAttribute('data-filter');
      shown = PAGE;
      chips.forEach(function (c) { c.setAttribute('aria-pressed', c === chip ? 'true' : 'false'); });
      render();
    });
  });
  if (search) search.addEventListener('input', function () { shown = PAGE; render(); });
  if (more) more.addEventListener('click', function () {
    var before = shown;
    shown += PAGE;
    render();
    var target = cards.filter(function (c) { return !c.hidden; })[before];
    if (target) { var link = target.querySelector('h2 a'); if (link) link.focus({ preventScroll: true }); }
  });
  document.documentElement.classList.add('blog-js');
  render();
})();
