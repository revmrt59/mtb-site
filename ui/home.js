/* Home page: the Library, built from data/library.json */
(function () {
  "use strict";
  var MTB = window.MTB, esc = MTB.esc, T = MTB.T, N = MTB.N;
  var panel = document.getElementById("lib-panel");
  var summary = document.getElementById("lib-summary");
  var tabs = Array.prototype.slice.call(document.querySelectorAll(".tab"));
  var current = "old-testament";

  function render(lib) {
    var t = lib.testaments.filter(function (x) { return x.key === current; })[0];
    var html = "", later = 0;
    t.groups.forEach(function (g) {
      var books = g.books.filter(function (b) { return MTB.hasContent(b); });
      later += g.books.length - books.length;
      if (!books.length) return;
      html += '<div class="lib-group"><div class="lib-group-head"><h3>' + esc(g.name) + "</h3>" +
        (MTB.has("bible-context") ? '<a href="doc.html?p=' + encodeURIComponent(g.context + "index.html") + '">' + esc(T("Bible Context: {0}", g.name)) + " →</a>" : "") + "</div>" +
        '<div class="book-grid">' + books.map(card).join("") + "</div></div>";
    });
    if (!html) html = '<p class="lede">' + esc(T("Studies for these books are coming.")) + '</p>';
    if (later) html += '<p class="lib-more">' + esc(T("{0} in the {1} coming later.", N(later, "more book", "more books"), t.name)) + ' <button type="button" data-open-picker>' + esc(T("See all 66 books")) + '</button></p>';
    panel.innerHTML = html;
  }

  /* The reader changed language on a chapter that this language does not have yet. */
  function missing(lib) {
    var q = new URLSearchParams(location.search), slug = q.get("missing"), box = document.getElementById("mtb-missing");
    var b = slug && MTB.books(lib).filter(function (x) { return x.slug === slug; })[0];
    if (!b || !box) return;
    var c = parseInt(q.get("c") || "0", 10), url = "/" + (c ? "chapter.html?book=" + encodeURIComponent(slug) + "&c=" + c : "book.html?book=" + encodeURIComponent(slug));
    box.innerHTML = esc(T("{0} is not available in this language yet.", (c ? MTB.bookTitle(slug, b.name) + " " + ((b.numbers || {})[c] || c) : b.name))) +
      ' <a href="' + url + '" lang="en">' + esc(T("Read it in English")) + "</a>";
    box.hidden = false;
  }

  function card(b) {
    var full = b.ready.filter(function (r) { return r.complete; }).length;
    var note = b.ready.length ? N(b.ready.length, "chapter ready", "chapters ready") : T("Chapter studies coming");
    var link = b.overview
      ? '<a class="bc-link" href="' + MTB.bookUrl(b.slug) + '">' + esc(T("Book Overview")) + '</a>'
      : (MTB.locale.lang === "en" ? '<span class="bc-link bc-missing">Book Overview coming</span>' : "");
    if (b.faq) note += ' &middot; <a class="bc-link" href="' + MTB.bookUrl(b.slug) + '#faq">' + esc(T("Reader Questions")) + '</a>';
    return '<article class="book-card">' +
      '<div class="bc-top"><h4>' + esc(b.name) + "</h4>" + link + "</div>" +
      '<div class="bc-note">' + note + "</div>" +
      '<div class="chips">' + b.ready.map(function (r) {
        return '<a class="chip" href="' + MTB.chapterUrl(b.slug, r.n) + '" aria-label="' + esc(b.name) + " " + (r.d || r.n) + '">' + (r.d || r.n) + "</a>";
      }).join("") + "</div></article>";
  }

  MTB.library().then(function (lib) {
    var books = MTB.books(lib).filter(function (b) { return b.ready.length; });  // books with chapters, for the summary line
    var chapters = books.reduce(function (n, b) { return n + b.ready.length; }, 0);
    summary.textContent = T("{0} ready in {1}, in Bible order. More are added regularly.", N(chapters, "chapter", "chapters"), N(books.length, "book", "books"));
    tabs.forEach(function (tab) {
      tab.addEventListener("click", function () {
        current = tab.getAttribute("data-t");
        tabs.forEach(function (x) { x.setAttribute("aria-selected", String(x === tab)); });
        panel.setAttribute("aria-labelledby", tab.id);
        render(lib);
      });
    });
    // Other languages start on the testament that has something to read; an empty testament's tab is hidden.
    if (MTB.locale.lang !== "en") {
      var full = lib.testaments.filter(function (t) { return t.groups.some(function (g) { return g.books.some(MTB.hasContent); }); });
      tabs.forEach(function (tab) { tab.hidden = !full.some(function (t) { return t.key === tab.getAttribute("data-t"); }); });
      if (full.length && !full.some(function (t) { return t.key === current; })) {
        current = full[0].key;
        tabs.forEach(function (x) { x.setAttribute("aria-selected", String(x.getAttribute("data-t") === current)); });
      }
    }
    render(lib);
    missing(lib);
  }).catch(function () {
    summary.textContent = T("The library could not be loaded. Please refresh the page.");
  });
})();
