/* Chapter page: read the chapter by its outline sections; tap any verse to open its layers. */
(function () {
  "use strict";
  var MTB = window.MTB, esc = MTB.esc, T = MTB.T, N = MTB.N, LOC = MTB.locale, EN = LOC.lang === "en";
  var q = new URLSearchParams(location.search);
  var SLUG = q.get("book") || "", CH = parseInt(q.get("c") || "0", 10);
  var head = document.getElementById("ch-head"), main = document.getElementById("ch-main"), pop = document.getElementById("ws-pop");
  var bar = document.getElementById("readbar");
  var FINE = window.matchMedia("(hover: hover) and (pointer: fine)").matches;

  var TRANSLATIONS = [["nkjv", "NKJV"], ["nlt", "NLT"], ["esv", "ESV"], ["niv", "NIV"], ["nasb", "NASB"], ["amp", "AMP"], ["kjv", "KJV"], ["tlv", "TLV"], ["ylt", "YLT"]];
  if (!EN) TRANSLATIONS = [[LOC.bible.key, LOC.bible.abbreviation]];   // each language has one approved Bible
  var STORE = EN ? "mtb-settings" : "mtb-" + LOC.lang + "-settings";
  var LAYERS = [
    ["meaning", "Meaning"], ["explain", "Explanation"], ["notes", "Study Notes"],
    ["lesson", "Lessons"], ["refl", "Spirit & Life"], ["culture", "Culture"]
  ];
  var SHOW_CULTURE = false;   // Culture is being revised (Dec 24, 2026). Set to true to show its button and section again.
  if (!SHOW_CULTURE) LAYERS = LAYERS.filter(function (l) { return l[0] !== "culture"; });
  var DEFAULTS = { meaning: 1, explain: 0, lesson: 1, refl: 1, notes: 0, culture: 1, ws: 1, tr: "nkjv" };

  var settings = (function () {
    var s = Object.assign({}, DEFAULTS);
    try { Object.assign(s, JSON.parse(localStorage.getItem(STORE) || "{}")); } catch (e) { /* ignore */ }
    if (!EN) s.tr = LOC.bible.key;
    return s;
  })();
  function save() { try { localStorage.setItem(STORE, JSON.stringify(settings)); } catch (e) { /* ignore */ } }

  var D = null, BIBLE = {}, WORDS = null, WORD_LINKS = {}, DICTIONARY = null;
  var open = {}, reflOpen = {}, reflFilter = {}, groupOpen = {}, refocus = null;

  function bookTitle(name) { return EN ? (name === "Psalms" ? "Psalm" : name) : MTB.bookTitle(SLUG, name); }
  /* MTB files use English (NKJV) numbers. Where another Bible numbers differently, D.numbers holds what its readers see. */
  function chapterNo() { return D && D.numbers ? D.numbers.chapter : CH; }
  function verseNo(n) { return D && D.numbers && D.numbers.verses[n] || String(n); }
  function ref(a, b) { a = verseNo(a); b = verseNo(b); return a === b ? a : a.split("–")[0] + "–" + b.split("–").pop(); }

  /* ---------- Scripture text ---------- */
  // Translations served live from API.Bible (licensed). The others still come from the stored JSON files.
  var API_TR = { niv: 1, nlt: 1, amp: 1, kjv: 1 };
  // Notices for the stored JSON copies (prototype only; confirm each against its license before launch).
  var NOTICES = {
    nkjv: "Scripture taken from the New King James Version®. Copyright © 1982 by Thomas Nelson. Used by permission. All rights reserved.",
    esv: "Scripture quotations are from the ESV® Bible (The Holy Bible, English Standard Version®), © 2001 by Crossway, a publishing ministry of Good News Publishers. Used by permission. All rights reserved.",
    nlt: "Scripture quotations are taken from the Holy Bible, New Living Translation, copyright © 1996, 2004, 2015 by Tyndale House Foundation. Used by permission of Tyndale House Publishers, Carol Stream, Illinois 60188. All rights reserved.",
    niv: "Scripture quotations taken from The Holy Bible, New International Version® NIV®. Copyright © 1973, 1978, 1984, 2011 by Biblica, Inc.™ Used by permission. All rights reserved worldwide.",
    nasb: "Scripture quotations taken from the (NASB®) New American Standard Bible®, Copyright © 1960, 1971, 1977, 1995, 2020 by The Lockman Foundation. Used by permission. All rights reserved. lockman.org",
    amp: "Scripture quotations taken from the Amplified® Bible (AMP), Copyright © 2015 by The Lockman Foundation. Used by permission. lockman.org",
    tlv: "Scripture taken from the Holy Scriptures, Tree of Life Version. Copyright © 2014, 2016 by the Tree of Life Bible Society. Used by permission of the Tree of Life Bible Society.",
    kjv: "King James Version (public domain).",
    ylt: "Young’s Literal Translation (public domain)."
  };
  if (!EN) NOTICES[LOC.bible.key] = LOC.bible.notice;
  var COPY = {}, SOURCE = {};

  function loadStored(tr) {
    // One small file per chapter for the newer languages: the reader never downloads a whole Bible.
    if (!EN && LOC.bible.layout === "chapter") {
      return fetch(MTB.at("bibles", MTB.root + "data/bible/" + SLUG + "-" + CH + ".json")).then(function (r) {
        if (!r.ok) throw new Error(tr);
        return r.json();
      }).then(function (j) { COPY[tr] = NOTICES[tr] || ""; return j.verses; });
    }
    var textSlug = tr === "nkjv" && SLUG === "song-of-solomon" ? "song-of-songs" : SLUG;
    return fetch(MTB.at("bibles", MTB.root + "assets/js/bibles-json/" + tr + "/" + textSlug + ".json")).then(function (r) {
      if (!r.ok) throw new Error(tr);
      return r.json();
    }).then(function (j) { COPY[tr] = NOTICES[tr] || ""; return (j.chapters || {})[String(CH)] || {}; });
  }

  function loadApi(tr) {
    return fetch("/.netlify/functions/bible?tr=" + tr + "&book=" + encodeURIComponent(SLUG) + "&c=" + CH).then(function (r) {
      return r.json().then(function (j) { if (!r.ok || !j.verses) throw new Error(j.error || "API " + r.status); return j; });
    }).then(function (j) {
      COPY[tr] = j.copyright || NOTICES[tr] || "";
      SOURCE[tr] = "api";
      if (j.fumsToken && window.fums) window.fums("trackView", j.fumsToken);
      return j.verses;
    });
  }

  function loadBible(tr) {
    if (!BIBLE[tr]) {
      BIBLE[tr] = EN && API_TR[tr]
        ? loadApi(tr).catch(function (e) {
            if (window.console) console.warn("API.Bible:", e.message, "- using stored copy");
            SOURCE[tr] = "stored";
            return loadStored(tr);
          })
        : loadStored(tr);
    }
    return BIBLE[tr];
  }

  function copyNotice() {
    var t = COPY[settings.tr];
    if (!t) return "";
    var note = EN && API_TR[settings.tr] && SOURCE[settings.tr] === "stored" ? " <span class=\"sc-warn\">(Live text unavailable; showing the stored copy.)</span>" : "";
    return '<p class="sc-copy">' + esc(t) + note + "</p>";
  }

  function verseHtml(text, n) {
    if (!text) return '<span class="ln">—</span>';
    var t = String(text);
    var words = settings.tr === "nkjv" ? (WORD_LINKS[n] || []) : [];
    // Use verified positions in the exact NKJV verse text. A stale span fails closed.
    if (words.length) {
      var pos = 0, marked = "";
      words.forEach(function (w) {
        var start = w[0], end = w[1], strong = w[2], surface = w[3];
        if (start < pos || end <= start || t.slice(start, end) !== surface || !/^[gh]\d{4,5}$/.test(strong)) return;
        marked += t.slice(pos, start) + "\u0001" + strong + ":" + start + ":" + end + "\u0002" + surface + "\u0003";
        pos = end;
      });
      t = marked + t.slice(pos);
    }
    var lines;
    // The NKJV file marks poetry lines with double spaces, but it also has stray double spaces
    // (after a verse's first word, and before a lowercase word mid-sentence). Those are not line breaks.
    t = t.replace(/^([^\s\u0001]*(?:\u0001[^\u0002]*\u0002[^\u0003]*\u0003)?[^\s\u0001]*)\s{2,}/, "$1 ")
         .replace(/\s{2,}(?=(?:\u0001[^\u0002]*\u0002)?[a-z])/g, " ");
    if (/\S\s{2,}\S/.test(t)) lines = t.split(/\s{2,}/);
    else if (/[;:,.!?”][A-Za-z“]/.test(t)) lines = t.split(/(?<=[;:,.!?”])(?=[A-Za-z“])/);
    else lines = [t];
    return lines.map(function (ln) {
      var h = esc(ln.trim())
        .replace(/\{([^}]*)\}/g, "<em>$1</em>")
        .replace(/\u0001([a-z]\d+):(\d+:\d+)\u0002([^\u0003]*)\u0003/gi, function (_, s, span, w) {
          return '<span class="ws" data-s="' + s.toLowerCase() + '" data-span="' + span + '">' + w + "</span>";
        });
      return '<span class="ln">' + h + "</span>";
    }).join("");
  }

  /* ---------- Spirit & Life cards (stored as "reflections") ---------- */
  function reflList(items, key) {
    if (!items || !items.length) return "";
    var f = reflFilter[key] || "All", cats = ["All"];
    items.forEach(function (r) { if (cats.indexOf(r.cat) < 0) cats.push(r.cat); });
    var html = "";
    if (cats.length > 2 && items.length > 3) {
      html += '<div class="filters" role="group" aria-label="' + esc(T("Filter Spirit & Life")) + '">' + cats.map(function (c) {
        return '<button type="button" class="filt" data-filter="' + esc(key) + '" data-cat="' + esc(c) + '" aria-pressed="' + (c === f) + '">' + esc(c === "All" ? T("All") : c) + "</button>";
      }).join("") + "</div>";
    }
    items.forEach(function (r, i) {
      if (f !== "All" && r.cat !== f) return;
      var id = key + "-" + i, o = !!reflOpen[id];
      html += '<div class="refl' + (o ? " open" : "") + '">' +
        '<button type="button" data-refl="' + esc(id) + '" aria-expanded="' + o + '"><span class="r-main"><span class="r-top">' +
        (r.cat ? '<span class="tag">' + esc(r.cat) + "</span>" : "") + '<span class="r-title">' + esc(r.title) + "</span></span>" +
        '<span class="r-q">' + esc(r.q || "") + "</span></span>" +
        '<span class="r-cue">' + T(o ? "Close" : "Read") + (o ? " ▴" : " ▾") + "</span></button>" +
        '<div class="r-body prose"' + (o ? "" : " hidden") + ">" + r.html + "</div></div>";
    });
    return html;
  }

  /* ---------- Chapter Lessons: one short lesson, sometimes two, for a verse or a small group of verses ---------- */
  function lessonCard(l) {
    return '<div class="lc lesson"><h3>' + esc(T("Lesson")) + (l.span ? " · " + chapterNo() + ":" + ref(l.span[0], l.span[1]) : "") + '</h3><div class="prose">' + l.html + "</div></div>" + (l.more || []).map(lessonCard).join("");
  }

  /* ---------- One verse's layers ---------- */
  function layersCard(n) {
    var v = D.verses[n] || {}, html = "";
    if (settings.meaning && v.brief) html += '<div class="lc meaning"><h3>' + esc(T("The Meaning")) + '</h3><p>' + esc(v.brief) + "</p></div>";
    if (settings.explain && v.explain) html += '<div class="lc"><h3>' + esc(T("Verse Explanation")) + '</h3><div class="prose">' + v.explain + "</div></div>";
    if (settings.notes && v.notes) html += '<div class="lc notes"><h3>' + esc(T("Study Notes")) + '</h3><div class="prose">' + v.notes + "</div></div>";
    if (settings.lesson && v.lesson) html += lessonCard(v.lesson);
    if (settings.refl && v.reflections && v.reflections.length) {
      html += '<div class="lc"><h3>' + esc(T("Spirit & Life")) + ' · ' + v.reflections.length + "</h3>" + reflList(v.reflections, "v" + n) + "</div>";
    }
    if (!html) {
      var any = v.brief || v.explain || v.lesson || (v.reflections && v.reflections.length) || v.notes;
      html = '<div class="lc"><p class="set-hint">' + esc(T(any ? "All the layers for this verse are turned off. Turn some on in Reading settings above." : "No study notes for this verse yet.")) + "</p></div>";
    }
    return '<div class="layers-card" id="lc-' + n + '">' + html + "</div>";
  }

  /* ---------- Quick look: the lettered circles on each verse ----------
     i = Meaning, Explanation and Study Notes together; s = the Lesson, then Spirit & Life. A tap pops it up without opening the verse,
     whatever the Layers settings are. Tap outside, the ×, the same letter or Esc to close.
     English only for now: the other languages have no approved label for Spirit & Life yet. */
  var QUICK = [["info", "i", "Meaning, Explanation and Study Notes"], ["refl", "s", "Lesson and Spirit & Life"]];
  var quick = null, quickBox = null;   // quick = { v: verse, k: part } while the pop-up is open
  function quickHas(n, k) {
    var v = D.verses[n] || {};
    return k === "info" ? !!(v.brief || v.explain || v.notes) : !!(v.lesson || (v.reflections && v.reflections.length));
  }
  function quickOn() { return EN && Object.keys(D.verses).some(function (n) { return quickHas(n, "info") || quickHas(n, "refl"); }); }
  function quickButtons(n) {
    if (!QUICK.some(function (q) { return quickHas(n, q[0]); })) return "";
    return '<span class="v-quick" role="group" aria-label="Quick look at verse ' + n + '">' + QUICK.map(function (q) {
      if (!quickHas(n, q[0])) return '<span class="vq-none"></span>';   // keeps each letter in its usual place
      var v = D.verses[n], label = q[0] !== "refl" || (v.lesson && v.reflections) ? q[2] : v.lesson ? "Lesson" : "Spirit & Life";
      return '<button type="button" class="vq" data-q="' + q[0] + '" data-qv="' + n + '" aria-haspopup="dialog" title="' + esc(label) + '" aria-label="' + esc(label + ", verse " + n) + '">' + q[1] + "</button>";
    }).join("") + "</span>";
  }
  function quickButton() { return quick && main.querySelector('.vq[data-qv="' + quick.v + '"][data-q="' + quick.k + '"]'); }
  function markQuick() {
    main.querySelectorAll(".vq.on").forEach(function (b) { b.classList.remove("on"); });
    var b = quickButton(); if (b) b.classList.add("on");
  }
  function showQuick(n, k) {
    var v = D.verses[n], fresh = !quick;
    if (!quickBox) {
      quickBox = document.createElement("div");
      quickBox.className = "vq-pop"; quickBox.tabIndex = -1; quickBox.setAttribute("role", "dialog");
      quickBox.addEventListener("click", onQuickClick);
      document.body.appendChild(quickBox);
    }
    quick = { v: n, k: k };
    var key = "q" + n, body = "";
    if (k === "info") {
      if (v.brief) body += '<div class="lc meaning"><h3>' + esc(T("The Meaning")) + "</h3><p>" + esc(v.brief) + "</p></div>";
      if (v.explain) body += '<div class="lc"><h3>' + esc(T("Verse Explanation")) + '</h3><div class="prose">' + v.explain + "</div></div>";
      if (v.notes) body += '<div class="lc notes"><h3>' + esc(T("Study Notes")) + '</h3><div class="prose">' + v.notes + "</div></div>";
    } else {
      if (v.lesson) body += lessonCard(v.lesson);
      if (v.reflections && v.reflections.length) {
        if (v.reflections.length === 1 && !v.lesson && reflOpen[key + "-0"] === undefined) reflOpen[key + "-0"] = true;
        body += '<div class="lc"><h3>' + esc(T("Spirit & Life")) + "</h3>" + reflList(v.reflections, key) + "</div>";
      }
    }
    var title = bookTitle(D.book) + " " + chapterNo() + ":" + verseNo(n);
    quickBox.setAttribute("aria-label", title);
    quickBox.innerHTML = '<div class="vq-head"><strong>' + esc(title) + '</strong><button type="button" class="vq-x" aria-label="Close">×</button></div>' +
      '<div class="vq-body">' + body + "</div>";
    quickBox.hidden = false;
    markQuick();
    placeQuick();
    if (fresh) quickBox.focus({ preventScroll: true });
  }
  function placeQuick() {
    var st = quickBox.style, row = document.querySelector("#v" + quick.v + " .v-line").getBoundingClientRect();
    st.left = st.top = st.maxHeight = "";
    if (window.innerWidth < 700) {   // phone: a sheet at the bottom; move the verse up if the sheet covers it
      var hidden = row.bottom - quickBox.getBoundingClientRect().top + 8;
      if (hidden > 0) window.scrollBy(0, Math.min(hidden, Math.max(0, row.top - bar.getBoundingClientRect().bottom)));
      return;
    }
    var top = bar.getBoundingClientRect().bottom + 8, h = quickBox.offsetHeight;
    // Too little room above or below for a comfortable read: bring the verse up to the top of the page first.
    if (Math.max(window.innerHeight - row.bottom - 16, row.top - top - 8) < Math.min(h, 420) && row.top > top) {
      window.scrollBy(0, row.top - top);
      row = document.querySelector("#v" + quick.v + " .v-line").getBoundingClientRect();
    }
    var below = window.innerHeight - row.bottom - 16, above = row.top - top - 8,
      under = below >= Math.min(h, 320) || below >= above;
    st.maxHeight = Math.max(200, under ? below : above) + "px";
    h = quickBox.offsetHeight;
    var text = document.querySelector("#v" + quick.v + " .v-text").getBoundingClientRect();
    st.left = window.pageXOffset + Math.max(12, Math.min(text.left - 16, window.innerWidth - quickBox.offsetWidth - 24)) + "px";
    st.top = window.pageYOffset + (under ? row.bottom : row.top - h) + "px";
  }
  function hideQuick(refocusLetter) {
    if (!quick) return;
    var b = quickButton();
    quick = null; quickBox.hidden = true; markQuick();
    if (refocusLetter && b) b.focus({ preventScroll: true });
  }
  function onQuickClick(e) {
    var b = e.target.closest("button");
    if (!b) return;
    if (b.classList.contains("vq-x")) { hideQuick(true); return; }
    var again = "";
    if (b.dataset.refl) { reflOpen[b.dataset.refl] = !reflOpen[b.dataset.refl]; again = '[data-refl="' + b.dataset.refl + '"]'; }
    else if (b.dataset.filter) { reflFilter[b.dataset.filter] = b.dataset.cat; again = '[data-cat="' + b.dataset.cat + '"]'; }
    else return;
    var y = quickBox.querySelector(".vq-body").scrollTop;
    showQuick(quick.v, quick.k);
    quickBox.querySelector(".vq-body").scrollTop = y;
    var f = quickBox.querySelector(again); if (f) f.focus({ preventScroll: true });
  }
  // A tap outside only closes the pop-up; it does not also open the verse that was tapped.
  document.addEventListener("click", function (e) {
    if (!quick || quickBox.contains(e.target) || e.target.closest(".vq")) return;
    hideQuick(false);
    if (main.contains(e.target) && !e.target.closest("a")) { e.stopPropagation(); e.preventDefault(); }
  }, true);
  window.addEventListener("resize", function () { if (quick) placeQuick(); });

  /* ---------- Page ---------- */
  function nameOf(x) { return MTB.bookTitle(x.slug, x.name) + " " + x.d; }
  function renderInsights(entries) {
    if (!entries.length) return "";
    return '<details class="ch-insights" id="expository-insights">' +
      '<summary>' + esc(T("Expository Insights")) + '</summary><div class="ch-insights-list">' +
      entries.map(function (entry) {
        return '<details class="ch-insight"><summary><span class="ch-insight-ref">' + esc(entry.reference) +
          '</span><span>' + esc(entry.title) + '</span></summary><div class="prose">' +
          entry.paragraphs.map(function (paragraph) { return "<p>" + esc(paragraph) + "</p>"; }).join("") +
          "</div></details>";
      }).join("") + "</div></details>";
  }

  function renderHead(lib, insights) {
    var title = bookTitle(D.book) + " " + chapterNo();
    document.title = title + " · Mastering the Bible";
    var flat = [];
    MTB.books(lib).forEach(function (b) { b.ready.forEach(function (r) { flat.push({ slug: b.slug, name: b.name, n: r.n, d: r.d || r.n }); }); });
    var idx = -1;
    flat.forEach(function (x, i) { if (x.slug === SLUG && x.n === CH) idx = i; });
    var prev = flat[idx - 1], next = flat[idx + 1];
    var ov = D.overview || { glance: [], cards: [] }, g = {};
    ov.glance.forEach(function (x) { g[x.label.toLowerCase()] = x.html; });
    var html = '<nav class="crumbs" aria-label="' + esc(T("Breadcrumb")) + '"><a href="index.html#library">' + esc(T("Library")) + '</a><span aria-hidden="true">›</span>' +
      (EN || (LOC.pages || []).indexOf("book") >= 0 ? '<a href="' + MTB.bookUrl(SLUG) + '">' + esc(D.book) + "</a>" : "<span>" + esc(D.book) + "</span>") + '<span aria-hidden="true">›</span><span>' + esc(T("Chapter {0}", chapterNo())) + "</span></nav>" +
      '<div class="ch-titlebar"><h1 id="ch-title">' + esc(title) + '</h1><div class="ch-step">' +
      (prev ? '<a href="' + MTB.chapterUrl(prev.slug, prev.n) + '" aria-label="' + esc(T("Previous") + ": " + nameOf(prev)) + '">‹ ' + esc(T("Prev")) + "</a>" : "<span>‹ " + esc(T("Prev")) + "</span>") +
      (next ? '<a href="' + MTB.chapterUrl(next.slug, next.n) + '" aria-label="' + esc(T("Next") + ": " + nameOf(next)) + '">' + esc(T("Next")) + " ›</a>" : "<span>" + esc(T("Next")) + " ›</span>") +
      "</div></div>";
    if (D.numbers && String(D.numbers.chapter) !== String(CH)) html += '<p class="ch-numbering">' + esc(T("{0} {1} in English Bibles", bookTitle(D.book), CH)) + "</p>";
    if (g["main idea"]) html += '<div class="ch-main-idea">' + g["main idea"].replace(/<\/?p>/g, "") + "</div>";
    var glance = "";
    if (g["setting"]) glance += "<div><b>" + esc(T("Setting")) + "</b><div>" + g["setting"] + "</div></div>";
    if (g["key verse"]) glance += '<div class="key"><b>' + esc(T("Key verse")) + '</b>' + g["key verse"] + "</div>";
    if (glance) html += '<div class="ch-glance">' + glance + "</div>";
    // Widest view first: the chapter's overview, its outline, then Key Decisions just above the text.
    var cards = ov.cards.filter(function (c) { return (c.key || c.title) !== "Chapter Sections"; });
    if (cards.length) {
      html += '<button type="button" class="deeper-btn" aria-expanded="false" aria-controls="deeper">' + esc(T("Go deeper into {0}", title)) + " ▾</button>" +
        '<div class="deeper" id="deeper" hidden>' + cards.map(function (c) {
          return '<article><h2>' + esc(c.title) + '</h2><div class="prose">' + c.html + "</div></article>";
        }).join("") + "</div>";
    }
    if (D.sections.length > 1) {
      html += '<nav class="outline" aria-label="' + esc(T("Chapter outline")) + '">' + D.sections.map(function (s) {
        return '<a href="#s' + s.start + '"><span>' + ref(s.start, s.end) + "</span>" + esc(s.title) + "</a>";
      }).join("") + "</nav>";
    }
    html += renderInsights(insights);
    var bk = MTB.books(lib).filter(function (x) { return x.slug === SLUG; })[0];
    var kq = bk && bk.keyq_ch && bk.keyq_ch[String(CH)];
    if (kq) html += '<a class="ch-kq" href="' + MTB.bookUrl(SLUG) + "#key-questions/" + encodeURIComponent(kq.id) + '">' + esc(T("Key Decisions on {0}", title)) + " (" + kq.n + ") →</a>";
    head.innerHTML = html;
    var db = head.querySelector(".deeper-btn");
    if (db) db.addEventListener("click", function () {
      var d = document.getElementById("deeper"), o = d.hidden;
      d.hidden = !o;
      db.setAttribute("aria-expanded", String(o));
      db.textContent = T(o ? "Hide details for {0}" : "Go deeper into {0}", title) + (o ? " ▴" : " ▾");
    });
    return { prev: prev, next: next };
  }

  function has(layer) {
    if (layer === "culture") return !!(D.culture && D.culture.length);
    var key = { meaning: "brief", explain: "explain", lesson: "lesson", refl: "reflections", notes: "notes" }[layer];
    if (layer === "refl" && ((D.whole && D.whole.length) || D.sections.some(function (s) { return s.groups && s.groups.length; }))) return true;
    for (var k in D.verses) { var v = D.verses[k][key]; if (v && (!Array.isArray(v) || v.length)) return true; }
    return false;
  }

  var ICON_LAYERS = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3 2 8l10 5 10-5-10-5z"/><path d="m2 16 10 5 10-5"/><path d="m2 12 10 5 10-5"/></svg>';

  function renderBar() {
    var avail = LAYERS.filter(function (l) { return has(l[0]); });
    var on = avail.filter(function (l) { return settings[l[0]]; }).length;  // shown as "on / all six layers"
    var nk = settings.tr === "nkjv", panelOpen = !!(bar.querySelector(".rb-panel") && !bar.querySelector(".rb-panel").hidden);
    bar.hidden = false;
    bar.innerHTML = '<div class="wrap rb-inner">' +
      '<button type="button" class="rb-btn" id="rb-layers" aria-expanded="' + panelOpen + '" aria-controls="rb-panel">' + ICON_LAYERS +
        '<span>' + esc(T("Layers")) + '</span><span class="rb-count" title="' + esc(T("{0} of the {1} study layers written for this chapter show when you open a verse. Click to choose.", on, avail.length)) + '">' + esc(T("{0} on", on)) + "</span></button>" +
      '<label class="sr-only" for="tr-sel">' + esc(T("Translation")) + '</label><select class="rb-sel" id="tr-sel">' +
        TRANSLATIONS.map(function (t) { return '<option value="' + t[0] + '"' + (t[0] === settings.tr ? " selected" : "") + ">" + t[1] + "</option>"; }).join("") + "</select>" +
      (!EN ? "" : '<button type="button" class="rb-btn rb-ws" data-layer="ws" aria-pressed="' + (!!settings.ws && nk) + '"' + (nk ? "" : ' disabled title="Word-study underlines are available in the NKJV"') +
        ' aria-label="Word-study underlines"><span class="rb-u" aria-hidden="true">ab</span><span class="rb-long">Word studies</span></button>') +
      '<span class="rb-grow"></span>' +
      '<button type="button" class="rb-btn" id="open-all">' + esc(T(allOpen() ? "Close all" : "Open all")) + "</button>" +
      "</div>" +
      '<div class="rb-panel" id="rb-panel" role="group" aria-label="' + esc(T("Layers")) + '"' + (panelOpen ? "" : " hidden") + '><div class="rb-panel-in">' +
        '<p class="rb-panel-title">' + esc(T("When I open a verse, show")) + '</p>' +
        LAYERS.map(function (l) {
          if (avail.indexOf(l) < 0) return !EN || l[0] === "refl" || l[0] === "lesson" ? "" : '<button type="button" class="tog tog-none" disabled title="Not yet written for this chapter">' + l[1] + '<span class="sr-only"> (not yet written for this chapter)</span></button>';
          return '<button type="button" class="tog" data-layer="' + l[0] + '" aria-pressed="' + !!settings[l[0]] + '">' + esc(T(l[1])) + "</button>";
        }).join("") +
        '<button type="button" class="rb-done" id="rb-done">' + esc(T("Done")) + '</button>' +
      "</div></div>";
  }

  function render() {
    loadBible(settings.tr).catch(function () { return {}; }).then(function (text) {
      var html = "", quickLook = quickOn();
      D.sections.forEach(function (s) {
        html += '<section class="sec" id="s' + s.start + '" aria-labelledby="sh' + s.start + '">';
        if (s.title || D.sections.length > 1) {
          html += '<div class="sec-head"><div class="eyebrow">' + esc(bookTitle(D.book)) + " " + chapterNo() + ":" + ref(s.start, s.end) + "</div>" +
            (s.title ? '<h2 id="sh' + s.start + '">' + esc(s.title) + "</h2>" : '<h2 id="sh' + s.start + '" class="sr-only">' + esc(T("Verses")) + '</h2>') +
            (s.summary ? '<details class="sec-sum"><summary>' + esc(T("Section summary")) + '</summary><div class="prose">' + s.summary + "</div></details>" : "") + "</div>";
        } else {
          html += '<h2 id="sh' + s.start + '" class="sr-only">' + esc(bookTitle(D.book) + " " + chapterNo()) + "</h2>";
        }
        for (var n = s.start; n <= s.end; n++) {
          var o = !!open[n];
          html += '<div class="verse' + (o ? " open" : "") + '" id="v' + n + '"><div class="v-line">' +
            '<button type="button" class="v-row" data-v="' + n + '" aria-expanded="' + o + '" aria-controls="lc-' + n + '">' +
            '<span class="v-num">' + verseNo(n) + '</span><span class="v-text">' + verseHtml(text[String(n)], String(n)) + "</span>" +
            '<span class="v-cue">' + T(o ? "Close" : "Study") + (o ? " ▴" : " ▾") + "</span></button>" + (quickLook ? quickButtons(String(n)) : "") + "</div>" +
            (o ? layersCard(String(n)) : "") + "</div>";
        }
        if (settings.refl) {
          (s.groups || []).forEach(function (gr, gi) {
            var gk = "s" + s.start + "-" + gi, go = !!groupOpen[gk];
            html += '<div class="sec-refl' + (go ? " open" : "") + '"><button type="button" class="grp-btn" data-group="' + gk + '" aria-expanded="' + go + '">' +
              '<span class="grp-title">' + esc(T("Spirit & Life") + " · " + bookTitle(D.book) + " " + chapterNo() + ":" + gr.range) + '</span> <span class="grp-count">· ' + gr.items.length + "</span> " +
              '<span class="grp-cue">' + T(go ? "Close" : "Open") + (go ? " ▴" : " ▾") + "</span></button>" +
              (go ? '<div class="grp-body">' + reflList(gr.items, gk) + "</div>" : "") + "</div>";
          });
        }
        html += "</section>";
      });
      if (settings.refl && D.whole && D.whole.length) {
        var wo = !!groupOpen.whole;
        html += '<section class="whole' + (wo ? " open" : "") + '" aria-labelledby="whole-h"><button type="button" class="grp-btn" data-group="whole" aria-expanded="' + wo + '">' +
          '<span class="grp-main"><span class="eyebrow">' + esc(bookTitle(D.book)) + " " + chapterNo() + ":" + ref(1, D.verseCount) + " · " + D.whole.length + '</span><span class="grp-h2" id="whole-h">' + esc(T("Spirit & Life") + ": " + T(SLUG === "psalms" ? "The Whole Psalm" : "The Whole Chapter")) + "</span></span>" +
          '<span class="grp-cue">' + T(wo ? "Close" : "Open") + (wo ? " ▴" : " ▾") + "</span></button>" +
          (wo ? '<div class="grp-body">' + reflList(D.whole, "whole") + "</div>" : "") + "</section>";
      }
      if (SHOW_CULTURE && settings.culture && D.culture && D.culture.length) {
        html += '<section aria-labelledby="cult-h" class="culture"><div><div class="eyebrow">' + esc(T("Culture")) + '</div><h2 class="h2" id="cult-h">' + esc(T("Living {0}", bookTitle(D.book) + " " + chapterNo())) + "</h2></div>" +
          D.culture.map(function (c) {
            return '<article class="culture-card"><h3>' + esc(c.title) + "</h3>" + (c.statement ? '<div class="stmt prose">' + c.statement + "</div>" : "") +
              (c.label ? "<h4>" + esc(c.label) + "</h4>" : "") + '<div class="prose">' + c.html + "</div></article>";
          }).join("") + "</section>";
      }
      if (D.closing && settings.refl) html += '<section class="prose">' + D.closing + "</section>";
      html += copyNotice();
      var nav = PAGE.nav;
      html += '<nav class="ch-foot" aria-label="' + esc(T("Chapters")) + '">' +
        (nav.prev ? '<a class="btn btn-outline" href="' + MTB.chapterUrl(nav.prev.slug, nav.prev.n) + '">‹ ' + esc(nameOf(nav.prev)) + "</a>" : "<span></span>") +
        (nav.next ? '<a class="btn btn-outline" href="' + MTB.chapterUrl(nav.next.slug, nav.next.n) + '">' + esc(nameOf(nav.next)) + " ›</a>" : "") + "</nav>";
      var y = window.scrollY;
      main.innerHTML = html;
      main.classList.toggle("has-quick", quickLook);
      markQuick();
      main.classList.toggle("ws-on", !!settings.ws && settings.tr === "nkjv");
      renderBar();
      if (refocus) { var f = bar.querySelector(refocus); if (f) f.focus(); refocus = null; }
      window.scrollTo(0, y);
    });
  }

  function allOpen() {
    for (var n = 1; n <= D.verseCount; n++) if (!open[n]) return false;
    return true;
  }

  var PAGE = { nav: {} };

  /* ---------- Events ---------- */
  main.addEventListener("click", function (e) {
    var t = e.target;
    var ws = t.closest(".ws");
    if (ws && main.classList.contains("ws-on")) { e.stopPropagation(); e.preventDefault(); onWordClick(ws); return; }
    var b = t.closest("button");
    if (!b) return;
    if (b.dataset.q) {
      hideWord();
      if (quick && quick.v === b.dataset.qv && quick.k === b.dataset.q) hideQuick(true); else showQuick(b.dataset.qv, b.dataset.q);
    } else if (b.dataset.v) {
      var n = b.dataset.v;
      open[n] = !open[n];
      if (history.replaceState) history.replaceState(null, "", open[n] ? "#v" + n : location.pathname + location.search);
      render();
    } else if (b.dataset.refl) {
      reflOpen[b.dataset.refl] = !reflOpen[b.dataset.refl]; render();
    } else if (b.dataset.filter) {
      reflFilter[b.dataset.filter] = b.dataset.cat; render();
    } else if (b.dataset.group) {
      groupOpen[b.dataset.group] = !groupOpen[b.dataset.group]; render();
    }
  });

  bar.addEventListener("click", function (e) {
    var b = e.target.closest("button");
    if (!b) return;
    var panel = bar.querySelector(".rb-panel");
    if (b.id === "rb-layers") {
      panel.hidden = !panel.hidden;
      b.setAttribute("aria-expanded", String(!panel.hidden));
      if (!panel.hidden) { var firstTog = panel.querySelector(".tog"); if (firstTog) firstTog.focus(); }
    } else if (b.id === "rb-done") {
      panel.hidden = true; bar.querySelector("#rb-layers").setAttribute("aria-expanded", "false"); bar.querySelector("#rb-layers").focus();
    } else if (b.dataset.layer) {
      settings[b.dataset.layer] = settings[b.dataset.layer] ? 0 : 1; save();
      refocus = '[data-layer="' + b.dataset.layer + '"]';
      render();
    } else if (b.id === "open-all") {
      var to = !allOpen();
      for (var i = 1; i <= D.verseCount; i++) open[i] = to;
      render();
    }
  });
  bar.addEventListener("change", function (e) {
    if (e.target.id === "tr-sel") { settings.tr = e.target.value; save(); render(); }
  });
  document.addEventListener("click", function (e) {
    var panel = bar.querySelector(".rb-panel");
    if (panel && !panel.hidden && e.composedPath().indexOf(bar) < 0) { panel.hidden = true; bar.querySelector("#rb-layers").setAttribute("aria-expanded", "false"); }
  });

  /* ---------- Word-study pop-up ----------
     Computer with a mouse: hover a dotted word for the summary, click it for the full study.
     Phone or tablet: tap a dotted word for the summary card, then tap through for the full study. */
  var hoverT = null, hideT = null, popFor = null;
  function words() { return WORDS || (WORDS = fetch(MTB.at("words", "data/words.json"), { cache: "no-cache" }).then(function (r) { return r.json(); }).catch(function () { return {}; })); }
  function dictionary() {
    return DICTIONARY || (DICTIONARY = fetch(MTB.root + "assets/data/step-dictionary.json").then(function (r) {
      if (!r.ok) throw new Error("dictionary");
      return r.json();
    }).catch(function () { DICTIONARY = null; return { entries: {} }; }));
  }
  function wordUrl(s) { return "word.html?s=" + encodeURIComponent(s); }
  var wordRequest = 0;
  async function showWord(el, byHover) {
    var s = el.dataset.s;
    var request = ++wordRequest;
    var studies = await words();
    // The chapter links use padded IDs. Some published files still use unpadded IDs.
    var studyKey = studies[s] && studies[s].p === true ? s : s.replace(/^([gh])0+(?=\d)/, "$1");
    var info = studies[studyKey];
    if (info && info.study_spans) {
      var verse = el.closest("[data-v]").dataset.v;
      var spanKey = [SLUG, CH, verse, el.dataset.span, el.textContent].join(":");
      if (info.study_spans.indexOf(spanKey) === -1) info = null;
    }
    if (request !== wordRequest || !el.isConnected || (byHover && !el.matches(":hover"))) return;
    if (info && info.p === true && !byHover && FINE) {
      location.href = wordUrl(studyKey);
      return;
    }
    if (!info || info.p !== true) {
      var data = await dictionary(), entry = data.entries[s];
      if (request !== wordRequest || !el.isConnected || (byHover && !el.matches(":hover"))) return;
      var basis = s.charAt(0) === "g" ? "the Greek Textus Receptus" : "the Leningrad text (Qere)";
      var count = entry ? entry.count.toLocaleString("en-US") + (entry.count === 1 ? " occurrence" : " occurrences") : "";
      pop.innerHTML = (byHover ? "" : '<button type="button" class="wp-x" aria-label="Close">×</button>') +
        '<div class="wp-top"><span class="wp-word">' + esc(entry ? entry.word : el.textContent) +
        '</span><span class="wp-strong">' + esc(s.toUpperCase()) + '</span></div>' +
        (entry ? '<div class="wp-tr">' + esc(entry.transliteration) + '</div><p class="wp-gloss">' + esc(entry.meaning) +
          '</p><p class="wp-sum">' + esc(entry.definition) + '</p><p class="wp-sum">' + esc(count + " in " + basis) + '</p>' : '') +
        '<p class="wp-sum">MTB study not yet available.</p>' +
        (entry ? '<a href="' + esc(data.credit_url) + '">' + esc(data.credit) + '</a>' : '');
    } else {
      pop.innerHTML = (byHover ? "" : '<button type="button" class="wp-x" aria-label="Close">×</button>') +
        '<div class="wp-top"><span class="wp-word">' + esc(info.w || el.textContent) + '</span><span class="wp-strong">' + esc(s.toUpperCase()) + "</span></div>" +
        '<div class="wp-tr">' + esc(info.t || "") + (info.l ? " · " + esc(info.l) : "") + "</div>" +
        (info.sum ? '<p class="wp-sum">' + esc(trim(info.sum, byHover ? 240 : 420)) + "</p>" : (info.g ? '<p class="wp-sum">Translated: ' + esc(shortGloss(info.g)) + "</p>" : "")) +
        '<a href="' + wordUrl(studyKey) + '">' + (byHover ? "Click the word for the full study" : "Read the full word study →") + "</a>";
    }
    popFor = el;
    pop.classList.toggle("hovering", !!byHover);
    pop.hidden = false;
    var r = el.getBoundingClientRect(), pw = pop.offsetWidth, ph = pop.offsetHeight;
    var left = Math.max(12, Math.min(window.innerWidth - pw - 12, r.left + r.width / 2 - pw / 2));
    var top = r.bottom + 8 + ph < window.innerHeight ? r.bottom + 8 : Math.max(12, r.top - ph - 8);
    pop.style.left = left + "px"; pop.style.top = top + "px";
    var x = pop.querySelector(".wp-x");
    if (x) { x.addEventListener("click", hideWord); var a = pop.querySelector("a"); (a || x).focus(); }
  }
  function trim(t, n) { if (t.length <= n) return t; var c = t.slice(0, n); return c.slice(0, c.lastIndexOf(" ")).replace(/[,;:]$/, "") + "…"; }
  function shortGloss(g) {
    var seen = {}, out = [];
    String(g).split(/,\s*/).forEach(function (w) { var k = w.toLowerCase().replace(/[’']s$/, ""); if (!seen[k]) { seen[k] = 1; out.push(w); } });
    return out.slice(0, 8).join(", ") + (out.length > 8 ? ", …" : "");
  }
  function hideWord() { wordRequest++; pop.hidden = true; popFor = null; }
  function onWordClick(ws) {
    clearTimeout(hoverT);
    clearTimeout(hideT);
    if (popFor === ws && !pop.hidden && !pop.classList.contains("hovering")) { hideWord(); return; }
    pop.classList.remove("hovering");
    showWord(ws, false);
  }
  if (FINE) {
    main.addEventListener("mouseover", function (e) {
      var ws = e.target.closest && e.target.closest(".ws");
      if (!ws || !main.classList.contains("ws-on")) return;
      clearTimeout(hideT); clearTimeout(hoverT);
      hoverT = setTimeout(function () { showWord(ws, true); }, 220);
    });
    main.addEventListener("mouseout", function (e) {
      var ws = e.target.closest && e.target.closest(".ws");
      if (!ws) return;
      clearTimeout(hoverT);
      hideT = setTimeout(function () { if (pop.classList.contains("hovering")) hideWord(); }, 200);
    });
  }
  document.addEventListener("click", function (e) { if (!pop.hidden && !pop.contains(e.target) && !e.target.closest(".ws")) hideWord(); });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") { hideWord(); hideQuick(true); var p = bar.querySelector(".rb-panel"); if (p && !p.hidden) { p.hidden = true; bar.querySelector("#rb-layers").focus(); } }
  });
  window.addEventListener("scroll", function () { if (!pop.hidden) hideWord(); }, { passive: true });

  /* ---------- Start ---------- */
  if (!SLUG || !CH) { main.innerHTML = '<p class="notice">' + esc(T("Choose a book and chapter to begin.")) + '</p>'; head.innerHTML = '<h1 id="ch-title">' + esc(T("Choose a passage")) + '</h1>'; return; }
  Promise.all([
    MTB.library(),
    fetch(MTB.at("chapters", "data/chapters/" + SLUG + "-" + CH + ".json"), { cache: "no-cache" }).then(function (r) { if (!r.ok) throw new Error("missing"); return r.json(); }),
    !EN ? {} : fetch(MTB.at("words", MTB.root + "data/word-links/" + encodeURIComponent(SLUG) + ".json")).then(function (r) {
      if (!r.ok) throw new Error("word links");
      return r.json();
    }).catch(function () { return {}; }),
    EN && SLUG === "psalms" && CH === 23   // other languages carry their insights in the chapter file
      ? fetch("data/chapter-insights/psalms-23.json").then(function (r) {
        if (!r.ok) return [];
        return r.json().then(function (entries) { return Array.isArray(entries) ? entries : []; });
      }).catch(function () { return []; })
      : []
  ]).then(function (res) {
    D = res[1];
    WORD_LINKS = res[2][CH] || {};
    PAGE.nav = renderHead(res[0], EN ? res[3] : D.insights || []);
    var m = /^#v(\d+)$/.exec(location.hash);
    if (m) open[m[1]] = true;
    render();
    if (m) setTimeout(function () { var el = document.getElementById("v" + m[1]); if (el) el.scrollIntoView(); }, 150);
  }).catch(function () {
    head.innerHTML = '<h1 id="ch-title">' + esc(T("Not available yet")) + '</h1>';
    main.innerHTML = '<p class="notice">' + esc(T("This chapter’s study isn’t on the site yet.")) + ' <a href="index.html#library">' + esc(T("Back to the Library")) + '</a> ' + (EN ? "or " : "") + '<button type="button" class="btn btn-outline" data-open-picker>' + esc(T("choose another passage")) + '</button>.</p>';
  });
})();
