/* Mastering the Bible — shared page code: top bar, footer, passage picker, library data. */
(function () {
  "use strict";

  var meta = document.querySelector('meta[name="mtb-root"]');
  var ROOT = meta ? meta.getAttribute("content") : "./";   // where the shared content folders live (books/, word-studies/, …)

  /* ---------- Language ----------
     English text is written in the code. Other languages load <language>/data/locale.js first, which holds their labels.
     T("Close") returns the label in the page's language, or the English words when there is no label. */
  var LOCALE = window.MTB_LOCALE || { lang: "en", strings: {} };
  var CONTENT = window.MTB_CONTENT || {};
  function T(text) {
    var s = LOCALE.strings[text];
    if (s === undefined) {
      if (LOCALE.lang !== "en" && window.console) console.warn("MTB: no " + LOCALE.lang + " label for: " + text);
      s = text;
    }
    for (var i = 1; i < arguments.length; i++) s = s.split("{" + (i - 1) + "}").join(arguments[i]);
    return s;
  }
  if (LOCALE.lang !== "en") document.documentElement.style.setProperty("--observe-label", JSON.stringify(T("Observe.") + " "));
  /* Labels with a number: "1 chapter", "5 chapters". Languages such as Russian have more than two forms. */
  function N(n, one, many) {
    var forms = LOCALE.plurals && LOCALE.plurals[one + "|" + many];
    if (!forms) return n + " " + (n === 1 ? one : many);
    var rule = window.Intl && Intl.PluralRules ? new Intl.PluralRules(LOCALE.lang).select(n) : (n === 1 ? "one" : "other");
    return (forms[rule] || forms.other).split("{0}").join(n);
  }
  function at(kind, path) {
    var base = CONTENT[kind];
    return base ? base.split("{lang}").join(LOCALE.lang === "en" ? "" : LOCALE.lang + "/") + path.replace(/^data\//, "") : path;
  }

  var BOOK_ICON = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M2 5.5C2 4.7 2.7 4 3.5 4H9a3 3 0 0 1 3 3v13a2.5 2.5 0 0 0-2.5-2.5h-6A1.5 1.5 0 0 1 2 16z"/><path d="M22 5.5c0-.8-.7-1.5-1.5-1.5H15a3 3 0 0 0-3 3v13a2.5 2.5 0 0 1 2.5-2.5h6a1.5 1.5 0 0 0 1.5-1.5z"/></svg>';
  var MENU_ICON = '<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16M4 12h16M4 17h16"/></svg>';

  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
  }
  function store(key, val) {
    try {
      if (val === undefined) return window.localStorage.getItem(key);
      window.localStorage.setItem(key, val);
    } catch (e) { return null; }
  }

  var NAV = [
    ["Library", ROOT + "index.html#library", ""],
    ["Ask MTB", ROOT + "ask-mtb/", "ask-mtb"],
    ["Word Studies", ROOT + "word-studies/", "word-studies"],
    ["The King’s Wisdom", ROOT + "wisdom.html", "wisdom"],
    ["The Life of Jesus", ROOT + "loc/life-of-jesus.html", "life-of-jesus"],
    ["About", ROOT + "about.html", "about"]
  ];
  // In other languages a section appears only when it has been translated and released.
  function has(page) { return LOCALE.lang === "en" || !page || (LOCALE.pages || []).indexOf(page) >= 0; }
  NAV = NAV.filter(function (n) { return has(n[2]); });

  // data-mtb-word-studies-tab tells the old word-study nav script (if a tool re-adds it) that the link already exists.
  function navLink(n) {
    return '<a href="' + n[1] + '"' + (n[0] === "Word Studies" ? " data-mtb-word-studies-tab" : "") + ">" + esc(T(n[0])) + "</a>";
  }

  var FOOT = [
    ["About Mastering the Bible", "about.html#mtb", "about"], ["About the Bible", "about.html#bible", "about-the-bible"],
    ["The Life of Jesus", "loc/life-of-jesus.html", "life-of-jesus"], ["Resources", "resources/", "resources"],
    ["Ask MTB Support", "ask-mtb/support.html", "ask-mtb"], ["Ask MTB Privacy", "ask-mtb/privacy.html", "ask-mtb"], ["Ask MTB Terms", "ask-mtb/terms.html", "ask-mtb"]
  ];

  var MTB = {
    root: ROOT,
    esc: esc,
    T: T,
    N: N,
    at: at,
    has: has,
    locale: LOCALE,
    /* Name shown before a chapter number: "Psalm 23", not "Psalms 23". */
    bookTitle: function (slug, name) { return slug === "psalms" ? (LOCALE.psalm || "Psalm") : name; },
    chapterUrl: function (slug, n) { return ROOT + "chapter.html?book=" + encodeURIComponent(slug) + "&c=" + n; },
    bookUrl: function (slug) { return ROOT + "book.html?book=" + encodeURIComponent(slug); },
    _lib: null,
    library: function () {
      if (!MTB._lib) {
        MTB._lib = fetch(at("library", ROOT + "data/library.json"), { cache: "no-cache" }).then(function (r) {
          if (!r.ok) throw new Error("library " + r.status);
          return r.json();
        });
      }
      return MTB._lib;
    },
    /* A book is worth opening when it has ready chapters or a book resource. */
    hasContent: function (b) { return b.ready.length > 0 || !!b.overview || !!b.faq; },
    /* The pages a book has, from the widest view to the closest. This one list sets the order
       everywhere the site shows them: the passage chooser and the tabs on the book page. */
    bookParts: function (b) {
      var parts = [];
      function add(there, id, label) { if (there) parts.push({ id: id, label: label }); }
      add(has("bible-context"), "context", "Bible Context");
      add(b.overview, "overview", "Book Overview");
      add(b.outline, "outline", "Book Outline");
      (b.special || []).forEach(function (s) { add(true, "extra-" + s.id, s.label); });
      add(true, "chapters", "Chapters");
      add(b.keyq, "key-questions", "Key Decisions");
      add(b.faq, "faq", "Reader Questions");
      add(b.symbols, "symbolism", "Symbolism");
      add(b.visuals, "visuals", "Visuals");
      add(b.resources, "resources", "Resources");
      return parts;
    },
    /* Flatten: every book with testament + group info. */
    books: function (lib) {
      var out = [];
      lib.testaments.forEach(function (t) {
        t.groups.forEach(function (g) {
          g.books.forEach(function (b) { out.push(Object.assign({ testament: t, group: g }, b)); });
        });
      });
      return out;
    }
  };
  window.MTB = MTB;

  /* ---------- Top bar & footer ---------- */
  function renderChrome() {
    var top = document.getElementById("mtb-top");
    if (top) {
      top.className = "topbar";
      top.innerHTML =
        '<div class="wrap">' +
          '<a class="brand" href="' + ROOT + 'index.html">Mastering the Bible</a>' +
          '<nav class="topnav" aria-label="' + esc(T("Main")) + '">' +
            NAV.map(navLink).join("") +
          "</nav>" +
          '<button type="button" class="picker-btn" data-open-picker aria-haspopup="dialog">' + BOOK_ICON +
            '<span class="long">' + esc(T("Choose a passage")) + '</span><span class="short">' + esc(T("Books")) + '</span></button>' +
          '<button type="button" class="menu-btn" aria-expanded="false" aria-controls="mtb-mobile-nav" aria-label="' + esc(T("Menu")) + '">' + MENU_ICON + "</button>" +
        "</div>" +
        '<nav id="mtb-mobile-nav" class="mobile-nav" aria-label="' + esc(T("Main")) + '">' +
          NAV.map(navLink).join("") +
        "</nav>";
      var mb = top.querySelector(".menu-btn"), mn = top.querySelector(".mobile-nav");
      mb.addEventListener("click", function () {
        var open = !mn.classList.contains("open");
        mn.classList.toggle("open", open);
        mb.setAttribute("aria-expanded", String(open));
      });
      mn.addEventListener("click", function (e) { if (e.target.tagName === "A") { mn.classList.remove("open"); mb.setAttribute("aria-expanded", "false"); } });
    }
    var foot = document.getElementById("mtb-foot");
    if (foot) {
      foot.className = "footer";
      foot.innerHTML =
        '<div class="wrap">' +
          FOOT.filter(function (f) { return has(f[2]); }).map(function (f) { return '<a href="' + ROOT + f[1] + '">' + esc(T(f[0])) + "</a>"; }).join("") +
          '<span class="visits" id="mtb-visits" hidden></span>' +
          '<span class="copy">Mastering the Bible · ' + esc(T("Helping People Hear God’s Voice")) + '</span>' +
          '<span class="copy legal">© 2026 Mastering the Bible (mtb.bible). ' + esc(T("All rights reserved.")) +
            (LOCALE.lang !== "en" ? "" : ' Hebrew and Greek word data from <a href="https://www.stepbible.org" target="_blank" rel="noopener">STEPBible</a> ' +
            '(Tyndale House, Cambridge), used under <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">CC BY 4.0</a>.') + '</span>' +
        "</div>";
      if (document.body.hasAttribute("data-count-visit")) countVisit();
    }
  }

  /* ---------- Visitor count (home page footer) ----------
     Same GoatCounter total the old home page showed ("Unique Human Visitors"), bot-filtered. */
  function countVisit() {
    fetch("https://mtb.goatcounter.com/counter/TOTAL.json")
      .then(function (r) { if (!r.ok) throw new Error(); return r.json(); })
      .then(function (d) {
        var el = document.getElementById("mtb-visits");
        if (!el || !d || d.count == null) return;
        var n = String(d.count);
        el.innerHTML = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>' +
          '<span aria-label="' + esc(n) + ' visitors">' + esc(n) + "</span>";
        el.hidden = false;
      }).catch(function () { /* counter unavailable: show nothing */ });
  }

  /* ---------- Passage picker ---------- */
  var dlg, state = { book: null, readyOnly: store("mtb-ready-only") !== "0" };

  function buildDialog() {
    dlg = document.createElement("dialog");
    dlg.className = "picker";
    dlg.setAttribute("aria-labelledby", "pk-title");
    dlg.innerHTML =
      '<div class="pk-head">' +
        '<button type="button" class="pk-back" hidden>‹ ' + esc(T("All books")) + '</button>' +
        '<h2 class="pk-title" id="pk-title">' + esc(T("Choose a passage")) + '</h2>' +
        '<button type="button" class="pk-icon" aria-label="' + esc(T("Close")) + '">×</button>' +
      "</div>" +
      '<div class="pk-body"><p class="pk-empty">' + esc(T("Loading…")) + '</p></div>';
    document.body.appendChild(dlg);
    dlg.querySelector(".pk-icon").addEventListener("click", function () { dlg.close(); });
    dlg.querySelector(".pk-back").addEventListener("click", function () { state.book = null; draw(); });
    dlg.addEventListener("click", function (e) { if (e.target === dlg) dlg.close(); });   // click on backdrop
    dlg.querySelector(".pk-body").addEventListener("click", function (e) { if (e.target.closest("a")) dlg.close(); });   // a link to a tab of the page already open
    dlg.addEventListener("close", function () { state.book = null; });
  }

  function draw() {
    MTB.library().then(function (lib) {
      var body = dlg.querySelector(".pk-body"), back = dlg.querySelector(".pk-back"), title = dlg.querySelector(".pk-title");
      if (state.book) {
        var b = MTB.books(lib).filter(function (x) { return x.slug === state.book; })[0];
        back.hidden = false;
        title.textContent = b.name;
        var ready = {};
        b.ready.forEach(function (r) { ready[r.n] = r; });
        var html = '<div class="pk-booklinks">';
        MTB.bookParts(b).forEach(function (p) {
          if (p.id === "chapters") return;   // the chapter numbers are listed below the book's pages
          html += '<a href="' + MTB.bookUrl(b.slug) + "#" + esc(p.id) + '">' +
            esc(p.id === "context" ? T("Bible Context: {0}", b.group.name) : p.id.indexOf("extra-") === 0 ? p.label : T(p.label)) + "</a>";
        });
        html += "</div>";
        // Only chapters that can be opened are shown.
        if (b.ready.length) {
          html += '<div class="pk-toolbar"><span class="lede">' + (b.ready.length === b.chapters ? T("All {0} chapters ready", b.chapters)
            : T(b.chapters === 1 ? "{0} of {1} chapter ready" : "{0} of {1} chapters ready", b.ready.length, b.chapters)) + "</span></div>";
          html += '<div class="pk-chapters">' + b.ready.map(function (r) {
            return '<a class="chip" href="' + MTB.chapterUrl(b.slug, r.n) + '" aria-label="' + esc(b.name) + " " + (r.d || r.n) + '">' + (r.d || r.n) + "</a>";
          }).join("") + "</div>";
        } else {
          html += '<p class="lede pk-none">' + esc(T("Chapter studies for {0} are coming.", b.name)) + "</p>";
        }
        body.innerHTML = html;
        body.scrollTop = 0;
        var first = body.querySelector("a.chip");
        if (first) first.focus();
        return;
      }
      back.hidden = true;
      title.textContent = T("Choose a passage");
      var html2 = '<div class="pk-toolbar"><span class="lede">' + esc(T("Tap a book, then a chapter.")) + '</span>' +
        '<button type="button" class="pk-toggle" aria-pressed="' + (!state.readyOnly) + '">' + esc(T(state.readyOnly ? "Show all 66 books" : "Only show what’s ready")) + "</button></div>";
      html2 += '<div class="pk-cols">';
      lib.testaments.forEach(function (t) {
        var groups = "";
        t.groups.forEach(function (g) {
          var books = g.books.filter(function (b) { return !state.readyOnly || MTB.hasContent(b); });
          if (!books.length) return;
          groups += '<div class="pk-group"><h3>' + esc(g.name) + '</h3><div class="pk-books">' +
            books.map(function (b) {
              var ok = MTB.hasContent(b);
              return '<button type="button" class="pk-book" data-book="' + esc(b.slug) + '"' + (ok ? "" : " disabled") +
                ' aria-label="' + esc(b.name) + (ok ? (b.ready.length ? ", " + N(b.ready.length, "chapter ready", "chapters ready") : ", " + T(b.overview ? "Book Overview" : "Reader Questions")) : ", " + T("coming later")) + '">' + esc(b.name) + "</button>";
            }).join("") + "</div></div>";
        });
        if (groups) html2 += '<section><h3 class="pk-test">' + esc(t.name) + "</h3>" + groups + "</section>";
      });
      html2 += "</div>";
      body.innerHTML = html2;
      body.querySelector(".pk-toggle").addEventListener("click", function () {
        state.readyOnly = !state.readyOnly;
        store("mtb-ready-only", state.readyOnly ? "1" : "0");
        draw();
      });
      Array.prototype.forEach.call(body.querySelectorAll(".pk-book:not([disabled])"), function (btn) {
        btn.addEventListener("click", function () { state.book = btn.getAttribute("data-book"); draw(); });
      });
    }).catch(function () {
      dlg.querySelector(".pk-body").innerHTML = '<p class="pk-empty">' + esc(T("The book list could not be loaded. Please refresh the page.")) + '</p>';
    });
  }

  MTB.openPicker = function (slug) {
    if (!dlg) buildDialog();
    state.book = slug || null;
    draw();
    if (typeof dlg.showModal === "function") dlg.showModal(); else dlg.setAttribute("open", "");
  };

  document.addEventListener("click", function (e) {
    var t = e.target.closest ? e.target.closest("[data-open-picker]") : null;
    if (t) { e.preventDefault(); MTB.openPicker(t.getAttribute("data-book") || null); }
  });

  /* ---------- Language selector ----------
     data/languages.json is made from the central language registry. Languages not yet released are listed only in test mode
     (add ?mtb-test=1 to an address once; ?mtb-test=0 turns it off). */
  function languages() {
    var box = document.getElementById("mtb-languages");
    if (!box) return;
    var q = new URLSearchParams(location.search), flag = q.get("mtb-test");
    if (flag !== null) store("mtb-test", flag);
    var test = store("mtb-test") === "1";
    fetch("/data/languages.json", { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error(); return r.json(); }).then(function (all) {
      var list = all.languages.filter(function (l) { return l.visible || test || l.code === LOCALE.lang; });
      if (list.length < 2) return;
      box.className = "mtb-editions";
      box.setAttribute("aria-label", T("Language"));
      box.innerHTML = '<label for="mtb-lang">' + esc(T("Language")) + '</label><select id="mtb-lang">' + list.map(function (l) {
        return '<option value="' + esc(l.code) + '" lang="' + esc(l.html_lang) + '"' + (l.code === LOCALE.lang ? " selected" : "") + ">" + esc(l.native) + (l.visible ? "" : " (test)") + "</option>";
      }).join("") + "</select>";
      box.hidden = false;
      box.querySelector("select").addEventListener("change", function (e) {
        var to = list.filter(function (l) { return l.code === e.target.value; })[0];
        openIn(to, q.get("book"), parseInt(q.get("c") || "0", 10));
      });
    }).catch(function () { /* keep the plain links already on the page */ });
  }
  /* Keep the reader's book, chapter and verse when that chapter exists in the other language. */
  function openIn(to, slug, ch) {
    var base = to.path ? "/" + to.path + "/" : "/";
    if (!slug) { location.href = base; return; }
    fetch(base + "data/library.json", { cache: "no-cache" }).then(function (r) { return r.json(); }).then(function (lib) {
      var b = MTB.books(lib).filter(function (x) { return x.slug === slug; })[0];
      var ok = b && (ch ? b.ready.some(function (r) { return r.n === ch; }) : MTB.hasContent(b));
      var page = ch ? "chapter.html?book=" + encodeURIComponent(slug) + "&c=" + ch + location.hash : "book.html?book=" + encodeURIComponent(slug);
      location.href = ok ? base + page : base + "index.html?missing=" + encodeURIComponent(slug) + (ch ? "&c=" + ch : "");
    }).catch(function () { location.href = base; });
  }

  renderChrome();
  languages();
})();
