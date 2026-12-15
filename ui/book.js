/* Book page: Book Overview, Bible Context, Chapters, Key Decisions, Symbolism, Visuals, Resources, and any special tab. */
(function () {
  "use strict";
  var MTB = window.MTB, esc = MTB.esc;
  var SLUG = new URLSearchParams(location.search).get("book") || "";
  var head = document.getElementById("bk-head"), tabsEl = document.getElementById("bk-tabs"), panel = document.getElementById("bk-panel");

  function titleCase(s) { return s.replace(/-/g, " ").replace(/\b\w/g, function (c) { return c.toUpperCase(); }); }

  function formatOutline(box) {
    var heading = box.querySelector("h2#major-movements");
    if (!heading) return;
    var segmenter = typeof Intl.Segmenter === "function"
      ? new Intl.Segmenter("en", { granularity: "sentence" })
      : null;
    var inMovement = false;
    for (var block = heading.nextElementSibling; block && !block.matches("h1, h2");) {
      var next = block.nextElementSibling;
      if (block.matches("h3")) inMovement = true;
      if (inMovement && block.matches("p") && block.textContent.trim()) outlinePoints(block, segmenter);
      block = next;
    }
  }

  function outlinePoints(paragraph, segmenter) {
    var text = paragraph.textContent;
    // Mask punctuation within quotes and references before finding sentence boundaries.
    var masked = text.replace(/"[^"]*"|“[^”]*”|\([^()]*\)/g, function (part) {
      return part.replace(/[.!?]/g, "_");
    });
    var walker = document.createTreeWalker(paragraph, NodeFilter.SHOW_TEXT);
    var nodes = [], offset = 0, node;
    while ((node = walker.nextNode())) {
      nodes.push({ node: node, start: offset });
      offset += node.length;
    }
    var starts = [0];
    if (segmenter) {
      for (var sentence of segmenter.segment(masked)) {
        var index = sentence.index;
        if (!index || !/^[“"‘'\p{Lu}\d]/u.test(text.slice(index))) continue;
        var insideLinkOrAnchor = nodes.some(function (part) {
          var anchor = part.node.parentElement.closest("a, [id]");
          if (!anchor || anchor === paragraph) return false;
          return index > part.start && index < part.start + part.node.length ||
            index === part.start && anchor.textContent !== part.node.textContent;
        });
        if (!insideLinkOrAnchor) starts.push(index);
      }
    }
    starts.push(text.length);

    var list = document.createElement("ul");
    list.className = "bk-outline-points";
    if (paragraph.id) list.id = paragraph.id;
    function pointAt(index, end) {
      return nodes.find(function (part) {
        return end ? index <= part.start + part.node.length : index < part.start + part.node.length;
      });
    }
    for (var i = 1; i < starts.length; i++) {
      var first = pointAt(starts[i - 1], false), last = pointAt(starts[i], true);
      var range = document.createRange();
      range.setStart(first.node, starts[i - 1] - first.start);
      range.setEnd(last.node, starts[i] - last.start);
      var item = document.createElement("li");
      var content = range.cloneContents();
      var ancestor = range.commonAncestorContainer;
      if (ancestor.nodeType === Node.TEXT_NODE) ancestor = ancestor.parentElement;
      while (ancestor && ancestor !== paragraph) {
        var wrapper = ancestor.cloneNode(false);
        wrapper.appendChild(content);
        content = wrapper;
        ancestor = ancestor.parentElement;
      }
      item.appendChild(content);
      list.appendChild(item);
    }
    paragraph.replaceWith(list);
  }

  /* Key Decisions: keep Scripture links on the site. A chapter that is on the site opens at
     the verse; any other passage opens in a small NKJV popup instead of an outside website. */
  var NKJV = {};
  function nkjvBook(slug) {
    var file = slug === "song-of-solomon" ? "song-of-songs" : slug;
    if (!NKJV[file]) NKJV[file] = fetch(MTB.root + "assets/js/bibles-json/nkjv/" + file + ".json").then(function (r) {
      if (!r.ok) throw new Error("text"); return r.json();
    }).then(function (j) { return j.chapters || {}; });
    return NKJV[file];
  }
  function parseRef(text) {
    var m = /^(.+?)\s+(\d+)(?::(\d+))?(?:\s*[–—-]\s*(\d+)(?::(\d+))?)?\s*$/.exec(text.trim());
    if (!m) return null;
    var r = { name: m[1], c: +m[2], v: m[3] ? +m[3] : 0, c2: +m[2], v2: m[3] ? +m[3] : 0 };
    if (m[5]) { r.c2 = +m[4]; r.v2 = +m[5]; } else if (m[4]) { if (m[3]) r.v2 = +m[4]; else { r.c2 = +m[4]; } }
    return r;
  }
  function linkScripture(box, lib) {
    var byName = {};
    MTB.books(lib).forEach(function (x) { byName[x.name.toLowerCase()] = x; byName[x.slug.replace(/-/g, " ")] = x; });
    byName["psalm"] = byName["psalms"]; byName["song of songs"] = byName["song of songs"] || byName["song of solomon"];
    Array.prototype.forEach.call(box.querySelectorAll('a[href^="http"], a[data-faq-ref]'), function (a) {
      var href = a.getAttribute("href") || "";
      if (!a.dataset.faqRef && !/mtb\.bible|masteringthebible|biblegateway\.com|biblehub\.com/i.test(href)) return;
      var r = parseRef(a.dataset.faqRef || a.textContent), bk = r && byName[r.name.toLowerCase()];
      if (!bk) return;
      a.removeAttribute("target"); a.removeAttribute("rel");
      var onSite = bk.ready.some(function (x) { return x.n === r.c; });
      if (onSite) { a.href = MTB.chapterUrl(bk.slug, r.c) + (r.v ? "#v" + r.v : ""); return; }
      a.href = "#"; a.className = (a.className + " kq-ref").trim();
      a.dataset.slug = bk.slug; a.dataset.ref = JSON.stringify(r);
    });
    box.addEventListener("click", function (e) {
      var a = e.target.closest("a.kq-ref");
      if (!a) return;
      e.preventDefault(); e.stopPropagation();
      var r = JSON.parse(a.dataset.ref);
      showPassage(a.dataset.faqRef || a.textContent, a.dataset.slug, r);
    });
  }
  function showPassage(label, slug, r) {
    var ov = document.createElement("div");
    ov.className = "kq-pop-overlay";
    ov.innerHTML = '<div class="kq-pop" role="dialog" aria-modal="true" aria-label="' + esc(label) + '"><button type="button" class="kq-pop-close" aria-label="Close">×</button><h3>' + esc(label) + ' <span>NKJV</span></h3><div class="kq-pop-body">Loading…</div><p class="kq-pop-copy">Scripture taken from the New King James Version®. Copyright © 1982 by Thomas Nelson. Used by permission. All rights reserved.</p></div>';
    function close() { ov.remove(); document.removeEventListener("keydown", key); }
    function key(e) { if (e.key === "Escape") close(); }
    ov.addEventListener("click", function (e) { if (e.target === ov || e.target.closest(".kq-pop-close")) close(); });
    document.addEventListener("keydown", key);
    document.body.appendChild(ov);
    nkjvBook(slug).then(function (ch) {
      var out = [];
      for (var c = r.c; c <= r.c2; c++) {
        var verses = ch[String(c)] || {}, nums = Object.keys(verses).map(Number).sort(function (a, b) { return a - b; });
        nums.forEach(function (v) {
          var from = c === r.c ? (r.v || 1) : 1, to = c === r.c2 ? (r.v2 || (r.v ? r.v : 999)) : 999;
          if (!r.v && c === r.c2 && r.c2 !== r.c) to = 999;
          if (v >= from && v <= to) out.push('<p><sup>' + (r.c2 !== r.c ? c + ":" : "") + v + "</sup> " + esc(String(verses[v]).replace(/\s+/g, " ").trim()) + "</p>");
        });
      }
      ov.querySelector(".kq-pop-body").innerHTML = out.join("") || "<p>This passage could not be found.</p>";
    }).catch(function () { ov.querySelector(".kq-pop-body").innerHTML = "<p>This passage could not be loaded.</p>"; });
  }

  /* Symbolism tab: groups first; open a group to see its symbols; open a symbol to read it. */
  var ABBR = { "gen": "genesis", "exod": "exodus", "ex": "exodus", "lev": "leviticus", "num": "numbers", "deut": "deuteronomy",
    "josh": "joshua", "judg": "judges", "1 sam": "1-samuel", "2 sam": "2-samuel", "1 kgs": "1-kings", "2 kgs": "2-kings",
    "1 chr": "1-chronicles", "2 chr": "2-chronicles", "neh": "nehemiah", "esth": "esther", "ps": "psalms", "psa": "psalms",
    "prov": "proverbs", "eccl": "ecclesiastes", "song": "song-of-solomon", "isa": "isaiah", "jer": "jeremiah",
    "lam": "lamentations", "ezek": "ezekiel", "dan": "daniel", "hos": "hosea", "obad": "obadiah", "mic": "micah",
    "nah": "nahum", "hab": "habakkuk", "zeph": "zephaniah", "hag": "haggai", "zech": "zechariah", "mal": "malachi",
    "matt": "matthew", "rom": "romans", "1 cor": "1-corinthians", "2 cor": "2-corinthians", "gal": "galatians",
    "eph": "ephesians", "phil": "philippians", "col": "colossians", "1 thess": "1-thessalonians", "2 thess": "2-thessalonians",
    "1 tim": "1-timothy", "2 tim": "2-timothy", "phlm": "philemon", "heb": "hebrews", "jas": "james",
    "1 pet": "1-peter", "2 pet": "2-peter", "rev": "revelation" };
  function symBooks(lib) {
    var by = {};
    MTB.books(lib).forEach(function (x) { by[x.name.toLowerCase()] = x; by[x.slug.replace(/-/g, " ")] = x; by[x.slug] = x; });
    Object.keys(ABBR).forEach(function (k) { if (by[ABBR[k]]) by[k] = by[ABBR[k]]; });
    by["psalm"] = by["psalms"]; by["song of songs"] = by["song-of-solomon"];
    return by;
  }
  var REF_RX = /((?:[123] )?[A-Z][a-z]+)\.? (\d+)(?::(\d+))?((?:[–—-]\d+(?::\d+)?)?)/g;
  function refLink(bk, label, c, v, tail) {
    var r = parseRef(bk.name + " " + c + (v ? ":" + v : "") + (tail || "").replace(/[—-]/g, "–"));
    if (!r) return esc(label);
    return '<a href="#" class="sym-ref" data-slug="' + bk.slug + '" data-ref="' + esc(JSON.stringify(r)) + '">' + esc(label) + "</a>";
  }
  // Prose: link only references that name their book ("Heb. 9:4").
  function linkProse(text, by) {
    var out = "", last = 0, m;
    REF_RX.lastIndex = 0;
    while ((m = REF_RX.exec(text))) {
      var bk = by[m[1].toLowerCase()];
      if (!bk || !m[3]) continue;
      out += esc(text.slice(last, m.index)) + refLink(bk, m[0], m[2], m[3], m[4]);
      last = m.index + m[0].length;
    }
    return out + esc(text.slice(last));
  }
  // Reference lists: "Exod. 25:9; 40:34–38; Heb. 8:5" — a bare number carries the last book forward.
  function linkList(text, by) {
    var cur = null;
    return text.split(/\s*;\s*/).map(function (part) {
      var m = /^((?:[123] )?[A-Za-z]+)\.?\s+(.+)$/.exec(part), body = part;
      if (m && by[m[1].toLowerCase()]) { cur = by[m[1].toLowerCase()]; body = m[2]; }
      else if (!/^\d/.test(part)) { cur = null; return esc(part); }
      if (!cur) return esc(part);
      var bk = cur;
      // "25:3, 11–39" → link the first chapter:verse; keep the rest as text linked to the same chapter.
      var mm = /^(\d+)(?::(\d+))?((?:[–—-]\d+(?::\d+)?)?)(.*)$/.exec(body);
      if (!mm) return esc(part);
      var head = part.slice(0, part.length - body.length);
      return refLink(bk, head + mm[1] + (mm[2] ? ":" + mm[2] : "") + mm[3], mm[1], mm[2], mm[3]) + esc(mm[4]);
    }).join("; ");
  }
  function strongLink(s, words) {
    return s.split(/\s*[;,]\s*/).filter(Boolean).map(function (n) {
      var k = n.toLowerCase().replace(/^([hg])0*/, "$1");
      return words[k] ? '<a href="word.html?s=' + encodeURIComponent(k) + '">' + esc(n) + "</a>" : esc(n);
    }).join(", ");
  }
  function renderSymbols(path, lib) {
    panel.innerHTML = '<p class="lede">Loading…</p>';
    Promise.all([
      fetch(MTB.root + path).then(function (r) { if (!r.ok) throw new Error("404"); return r.json(); }),
      fetch(MTB.root + "data/words.json").then(function (r) { return r.json(); }).catch(function () { return {}; })
    ]).then(function (res) {
      var data = res[0], words = res[1], by = symBooks(lib);
      var html = '<div class="sym"><p class="sym-intro">' + esc(data.intro || "Images, objects, and patterns in this book: what they were, what they picture, how they point to Christ, and what they mean for us.") + "</p>";
      data.groups.forEach(function (g) {
        html += '<details class="sym-group" id="sym-' + esc(g.id) + '"><summary><span class="sym-g-title">' + esc(g.title) +
          '</span><span class="sym-count">' + g.items.length + "</span></summary><div class=\"sym-items\">" + (g.intro ? '<p class="sym-g-intro">' + linkProse(g.intro, by) + "</p>" : "");
        g.items.forEach(function (it) {
          html += '<details class="sym-item" id="' + esc(it.id.toLowerCase()) + '"><summary><span class="sym-i-title">' + esc(it.title) + "</span>" +
            (it.hebrew ? '<span class="sym-heb">' + esc(it.hebrew) + "</span>" : "") + '</summary><div class="sym-body">';
          var meta = [];
          if (it.refs) meta.push('<span class="sym-k">Scripture</span> ' + linkList(it.refs, by));
          if (it.strongs) meta.push('<span class="sym-k">Strong’s</span> ' + strongLink(it.strongs, words));
          if (meta.length) html += '<p class="sym-meta">' + meta.join('<span class="sym-dot" aria-hidden="true">·</span>') + "</p>";
          it.layers.forEach(function (l) {
            html += '<div class="sym-layer"><h4>' + esc(l.label) + "</h4><p>" + linkProse(l.text, by) + "</p></div>";
          });
          if (it.cross) html += '<p class="sym-cross"><span class="sym-k">See also</span> ' + linkList(it.cross, by) + "</p>";
          html += "</div></details>";
        });
        html += "</div></details>";
      });
      panel.innerHTML = html + "</div>";
    }).catch(function () { panel.innerHTML = '<p class="bk-missing">The symbols for this book could not be loaded.</p>'; });
  }
  /* Visuals tab: Category → Sublayer → item, all labels from data/visuals.json
     (made from the visuals manifest by Scripts/build_book_visuals.py; filenames are never parsed).
     A category with one visual opens it directly; so does a sublayer with one item. */
  var VIS = null;
  function visualsFor(slug) {
    if (!VIS) VIS = fetch(MTB.root + "data/visuals.json", { cache: "no-cache" }).then(function (r) {
      if (!r.ok) throw new Error("404"); return r.json();
    });
    return VIS.then(function (d) {
      return (d.visuals || []).filter(function (v) { return v.book === slug || (v.books || []).indexOf(slug) >= 0; })
        .sort(function (a, b) { return (a.sort - b.sort) || a.title.localeCompare(b.title); });
    });
  }
  function groupBy(list, key) {
    var order = [], map = {};
    list.forEach(function (v) {
      var k = v[key];
      if (!map[k]) { map[k] = []; order.push(k); }
      map[k].push(v);
    });
    return order.map(function (k) { return { name: k, items: map[k] }; });
  }
  function renderVisuals(b, lib, openId) {
    panel.innerHTML = '<p class="lede">Loading…</p>';
    visualsFor(b.slug).then(function (list) {
      if (!list.length) { panel.innerHTML = '<p class="bk-missing">There are no visuals for ' + esc(b.name) + " yet.</p>"; return; }
      var by = symBooks(lib), cats = groupBy(list, "category");
      cats.forEach(function (c) { c.subs = groupBy(c.items, "sublayer"); });
      panel.innerHTML = '<div class="vis"><p class="vis-intro">Maps, plans, diagrams, and timelines for ' + esc(b.name) +
        '. Choose a topic, then a visual. Tap any image to enlarge it.</p>' +
        '<div class="vis-menu" role="group" aria-label="Visual topics">' + cats.map(function (c, i) {
          return '<button type="button" class="vis-btn vis-cat" data-cat="' + i + '" aria-pressed="false">' + esc(c.name) +
            '<span class="vis-n">' + c.items.length + "</span></button>";
        }).join("") + '</div><div class="vis-subs" hidden></div><div class="vis-items" hidden></div><div class="vis-view" aria-live="polite"></div></div>';
      var root = panel.querySelector(".vis"), subsEl = root.querySelector(".vis-subs"),
        itemsEl = root.querySelector(".vis-items"), view = root.querySelector(".vis-view");
      var cur = { cat: -1, sub: -1, id: "" };

      function press(box, sel, attr, val) {
        Array.prototype.forEach.call(box.querySelectorAll(sel), function (el) { el.setAttribute("aria-pressed", String(el.getAttribute(attr) === String(val))); });
      }
      function pickCat(i, quiet) {
        var c = cats[i];
        cur.cat = i; cur.sub = -1;
        press(root.querySelector(".vis-menu"), ".vis-cat", "data-cat", i);
        // Layer 2 only when a category has something to choose between.
        if (c.items.length === 1) { subsEl.hidden = true; itemsEl.hidden = true; openVisual(c.items[0], quiet); return; }
        if (c.subs.length === 1) { subsEl.hidden = true; pickSub(0, quiet); return; }
        subsEl.innerHTML = c.subs.map(function (s, j) {
          return '<button type="button" class="vis-btn vis-sub" data-sub="' + j + '" aria-pressed="false">' + esc(s.name) + '<span class="vis-n">' + s.items.length + "</span></button>";
        }).join("");
        subsEl.setAttribute("aria-label", c.name + " sections");
        subsEl.setAttribute("role", "group");
        subsEl.hidden = false; itemsEl.hidden = true; view.innerHTML = "";
      }
      function pickSub(j, quiet) {
        var s = cats[cur.cat].subs[j];
        cur.sub = j;
        press(subsEl, ".vis-sub", "data-sub", j);
        if (s.items.length === 1) { itemsEl.hidden = true; openVisual(s.items[0], quiet); return; }
        itemsEl.innerHTML = '<ol class="vis-list" aria-label="' + esc(cats[cur.cat].name + " · " + s.name) + '">' + s.items.map(function (v) {
          return '<li><button type="button" class="vis-item" data-id="' + esc(v.id) + '" aria-pressed="false">' + esc(v.title) + "</button></li>";
        }).join("") + "</ol>";
        itemsEl.hidden = false; view.innerHTML = "";
      }
      function openVisual(v, quiet) {
        cur.id = v.id;
        press(itemsEl, ".vis-item", "data-id", v.id);
        var shared = v.book !== b.slug ? MTB.books(lib).filter(function (x) { return x.slug === v.book; })[0] : null;
        view.innerHTML = '<figure class="vis-fig" id="visual-' + esc(v.id) + '">' +
          '<figcaption class="vis-head"><span class="vis-crumb">' + esc(v.category) + (v.sublayer && v.sublayer !== v.category ? " · " + esc(v.sublayer) : "") + "</span>" +
          '<h2 class="vis-title">' + esc(v.title) + (v.draft ? ' <span class="vis-draft">Draft preview</span>' : "") + "</h2>" +
          (v.refs ? '<p class="vis-refs"><span class="sym-k">Scripture</span> ' + linkList(v.refs, by) + "</p>" : "") + "</figcaption>" +
          '<button type="button" class="vis-img" data-zoom aria-label="Enlarge ' + esc(v.title) + '">' +
          '<img src="' + esc(MTB.root + v.file) + '" alt="' + esc(v.caption || v.title) + '"' + (v.width ? ' width="' + v.width + '" height="' + v.height + '"' : "") + ' decoding="async">' +
          '<span class="vis-expand" aria-hidden="true">⤢ Enlarge</span></button>' +
          (v.key ? '<div class="vis-text"><h3>Key</h3><p>' + linkProse(v.key, by) + "</p></div>" : "") +
          (v.caption ? '<div class="vis-text vis-caption"><p>' + linkProse(v.caption, by) + "</p></div>" : "") +
          (v.note ? '<p class="vis-note">' + linkProse(v.note, by) + "</p>" : "") +
          (shared ? '<p class="vis-note">Shared from <a href="' + MTB.bookUrl(shared.slug) + '#visuals/' + encodeURIComponent(v.id) + '">' + esc(shared.name) + "</a>.</p>" : "") +
          "</figure>";
        view.querySelector("[data-zoom]").addEventListener("click", function () { openZoom(v); });
        if (history.replaceState) history.replaceState(null, "", "#visuals/" + encodeURIComponent(v.id));
        if (!quiet) {
          var top = view.getBoundingClientRect().top + window.pageYOffset - 120;
          if (top > window.pageYOffset + 40 || top < window.pageYOffset) window.scrollTo({ top: top, behavior: "smooth" });
        }
      }

      root.addEventListener("click", function (e) {
        var btn = e.target.closest(".vis-cat, .vis-sub, .vis-item");
        if (!btn) return;
        if (btn.classList.contains("vis-cat")) pickCat(+btn.dataset.cat);
        else if (btn.classList.contains("vis-sub")) pickSub(+btn.dataset.sub);
        else openVisual(list.filter(function (v) { return v.id === btn.dataset.id; })[0]);
      });

      // Open a linked visual (#visuals/<id>); otherwise open the only category, if there is one.
      var target = openId && list.filter(function (v) { return v.id === openId; })[0];
      if (target) {
        var ci = cats.findIndex(function (c) { return c.name === target.category; });
        pickCat(ci, true);
        if (cats[ci].items.length > 1) {
          var sj = cats[ci].subs.findIndex(function (s) { return s.name === target.sublayer; });
          if (cats[ci].subs.length > 1) pickSub(sj, true);
          if (cats[ci].subs[sj].items.length > 1) openVisual(target, true);
        }
      } else if (cats.length === 1) pickCat(0, true);
    }).catch(function () { panel.innerHTML = '<p class="bk-missing">The visuals for this book could not be loaded.</p>'; });
  }

  /* Enlarged view: fits the screen first; tap, pinch, the mouse wheel (with Ctrl), or + / − to zoom;
     drag or scroll to move around; Full screen for projection. */
  function openZoom(v) {
    var ov = document.createElement("div");
    ov.className = "vis-zoom";
    ov.setAttribute("role", "dialog"); ov.setAttribute("aria-modal", "true"); ov.setAttribute("aria-label", v.title);
    ov.innerHTML = '<div class="vz-bar"><p class="vz-title">' + esc(v.title) + (v.refs ? ' <span>' + esc(v.refs) + "</span>" : "") + "</p>" +
      '<div class="vz-tools"><button type="button" data-z="out" aria-label="Zoom out">−</button><button type="button" data-z="fit" aria-label="Fit to screen">Fit</button>' +
      '<button type="button" data-z="in" aria-label="Zoom in">+</button>' +
      (document.fullscreenEnabled ? '<button type="button" data-z="fs" aria-label="Full screen">⛶</button>' : "") +
      '<button type="button" data-z="close" class="vz-close" aria-label="Close">×</button></div></div>' +
      '<div class="vz-stage"><img src="' + esc(MTB.root + (v.full || v.file)) + '" alt="' + esc(v.caption || v.title) + '" draggable="false"></div>';
    var stage = ov.querySelector(".vz-stage"), img = stage.querySelector("img"), lastFocus = document.activeElement;
    var scale = 1, natW = v.width || 0, natH = v.height || 0;

    function fitScale() {
      if (!natW) return 1;
      return Math.min(stage.clientWidth / natW, stage.clientHeight / natH);
    }
    function apply(s, cx, cy) {
      var fit = fitScale(), max = Math.max(fit * 6, 1.5);
      s = Math.min(Math.max(s, fit), max);
      var r = stage.getBoundingClientRect();
      if (cx == null) { cx = r.left + stage.clientWidth / 2; cy = r.top + stage.clientHeight / 2; }
      // Keep the point under the finger or cursor in place while zooming.
      var px = (stage.scrollLeft + cx - r.left - img.offsetLeft) / (natW * scale),
        py = (stage.scrollTop + cy - r.top - img.offsetTop) / (natH * scale);
      scale = s;
      img.style.width = Math.round(natW * s) + "px"; img.style.height = Math.round(natH * s) + "px";
      ov.classList.toggle("is-zoomed", s > fit * 1.01);
      stage.scrollLeft = px * natW * s + img.offsetLeft - (cx - r.left);
      stage.scrollTop = py * natH * s + img.offsetTop - (cy - r.top);
    }
    function fit() { scale = fitScale(); apply(scale); }
    function start() { if (!natW) { natW = img.naturalWidth; natH = img.naturalHeight; } fit(); }

    function close() {
      if (document.fullscreenElement) document.exitFullscreen();
      ov.remove(); document.removeEventListener("keydown", key); window.removeEventListener("resize", fit);
      window.removeEventListener("pointermove", dragMove); window.removeEventListener("pointerup", dragEnd);
      document.documentElement.classList.remove("vz-lock");
      if (lastFocus && lastFocus.focus) lastFocus.focus();
    }
    function key(e) {
      if (e.key === "Escape" && !document.fullscreenElement) close();
      else if (e.key === "+" || e.key === "=") apply(scale * 1.4);
      else if (e.key === "-") apply(scale / 1.4);
      else if (e.key === "0") fit();
    }
    ov.addEventListener("click", function (e) {
      var t = e.target.closest("[data-z]");
      if (!t) return;
      var z = t.dataset.z;
      if (z === "close") close();
      else if (z === "in") apply(scale * 1.5);
      else if (z === "out") apply(scale / 1.5);
      else if (z === "fit") fit();
      else if (z === "fs") { if (document.fullscreenElement) document.exitFullscreen(); else ov.requestFullscreen().catch(function () {}); }
    });

    // Tap or click: zoom in where tapped, or back to fit. Mouse drag pans.
    var drag = null, moved = false;
    stage.addEventListener("pointerdown", function (e) {
      if (e.pointerType !== "mouse" || e.button !== 0) return;
      e.preventDefault();
      drag = { x: e.clientX, y: e.clientY, l: stage.scrollLeft, t: stage.scrollTop }; moved = false;
    });
    function dragMove(e) {
      if (!drag) return;
      if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) > 4) moved = true;
      stage.scrollLeft = drag.l - (e.clientX - drag.x); stage.scrollTop = drag.t - (e.clientY - drag.y);
    }
    function dragEnd() { drag = null; }
    window.addEventListener("pointermove", dragMove);
    window.addEventListener("pointerup", dragEnd);
    stage.addEventListener("click", function (e) {
      if (moved) { moved = false; return; }
      if (e.target !== img) { if (!ov.classList.contains("is-zoomed")) close(); return; }
      if (ov.classList.contains("is-zoomed")) fit(); else apply(Math.max(Math.min(fitScale() * 3, 1), fitScale() * 1.5), e.clientX, e.clientY);
    });
    stage.addEventListener("wheel", function (e) {
      if (!e.ctrlKey && !e.metaKey) return;
      e.preventDefault(); apply(scale * (e.deltaY < 0 ? 1.15 : 1 / 1.15), e.clientX, e.clientY);
    }, { passive: false });

    // Two-finger pinch (one finger scrolls the enlarged image as usual).
    var pinch = null;
    function dist(t) { return Math.hypot(t[0].clientX - t[1].clientX, t[0].clientY - t[1].clientY); }
    stage.addEventListener("touchstart", function (e) {
      if (e.touches.length === 2) pinch = { d: dist(e.touches), s: scale };
    }, { passive: true });
    stage.addEventListener("touchmove", function (e) {
      if (!pinch || e.touches.length !== 2) return;
      e.preventDefault();
      apply(pinch.s * dist(e.touches) / pinch.d, (e.touches[0].clientX + e.touches[1].clientX) / 2, (e.touches[0].clientY + e.touches[1].clientY) / 2);
      moved = true;
    }, { passive: false });
    stage.addEventListener("touchend", function (e) { if (e.touches.length < 2) pinch = null; });

    document.addEventListener("keydown", key);
    window.addEventListener("resize", fit);
    document.documentElement.classList.add("vz-lock");
    document.body.appendChild(ov);
    // Size the image only once the viewer is on the page and the stage has its size.
    if (natW || (img.complete && img.naturalWidth)) start(); else img.addEventListener("load", start);
    ov.querySelector(".vz-close").focus();
  }

  document.addEventListener("click", function (e) {
    var a = e.target.closest && e.target.closest("a.sym-ref");
    if (!a) return;
    e.preventDefault();
    var r = JSON.parse(a.dataset.ref), slug = a.dataset.slug;
    MTB.library().then(function (lib) {
      var bk = MTB.books(lib).filter(function (x) { return x.slug === slug; })[0];
      if (bk && bk.ready.some(function (x) { return x.n === r.c; })) { location.href = MTB.chapterUrl(slug, r.c) + (r.v ? "#v" + r.v : ""); return; }
      showPassage(a.textContent, slug, r);
    });
  });

  MTB.library().then(function (lib) {
    var b = MTB.books(lib).filter(function (x) { return x.slug === SLUG; })[0];
    if (!b) { head.innerHTML = '<h1 id="ch-title">Book not found</h1>'; return; }
    var base = "books/" + b.testament.key + "/" + b.slug + "/000-book/";
    document.title = b.name + " · Mastering the Bible";

    var full = b.ready.filter(function (r) { return r.complete; }).length;
    head.innerHTML = '<nav class="crumbs" aria-label="Breadcrumb"><a href="index.html#library">Library</a><span aria-hidden="true">›</span><span>' + esc(b.name) + "</span></nav>" +
      '<h1 id="ch-title">' + esc(b.name) + "</h1>" +
      '<p class="ch-main-idea">' + esc(b.group.name) + " · " + esc(b.testament.name) + " · " +
      (b.ready.length ? b.ready.length + " of " + b.chapters + (b.chapters === 1 ? " chapter" : " chapters") + " ready" : "chapters coming") + "</p>";

    var tabs = [
      { id: "overview", label: "Book Overview", path: b.overview ? base + "book-overview-" + b.slug + ".html" : "", missing: "The Book Overview for " + b.name + " is still being written." },
      { id: "context", label: "Bible Context", path: b.group.context + "index.html", missing: "Bible Context for this part of Scripture is still being written." }
    ];
    if (b.outline) tabs.push({ id: "outline", label: "Book Outline", path: base + "book-outline-" + b.slug + ".html" });
    (b.special || []).forEach(function (s) {
      if (typeof s === "string") s = { id: s, label: titleCase(s), file: "book-special-" + b.slug + "-" + s + ".html" };
      tabs.push({ id: "extra-" + s.id, label: s.label, path: base + s.file });
    });
    tabs.push({ id: "chapters", label: "Chapters" });
    if (b.faq) tabs.push({ id: "faq", label: "Reader Questions", path: base + b.faq });
    if (b.keyq) tabs.push({ id: "key-questions", label: "Key Decisions", path: base + b.keyq });
    if (b.symbols) tabs.push({ id: "symbolism", label: "Symbolism", json: base + b.symbols });
    if (b.visuals) tabs.push({ id: "visuals", label: "Visuals", visuals: true });
    if (b.resources) tabs.push({ id: "resources", label: "Resources", path: base + b.slug + "-0-book-resources.html" });

    tabsEl.innerHTML = tabs.map(function (t) {
      return '<button type="button" class="bk-tab" role="tab" id="tab-' + t.id + '" data-tab="' + t.id + '" aria-controls="bk-panel">' + esc(t.label) + "</button>";
    }).join("");

    function chapters() {
      var ready = {};
      b.ready.forEach(function (r) { ready[r.n] = r; });
      var html = '<div class="bk-chapters">';
      for (var n = 1; n <= b.chapters; n++) {
        var r = ready[n];
        html += r ? '<a class="chip" href="' + MTB.chapterUrl(b.slug, n) + '">' + n + "</a>" : '<span class="chip off">' + n + "</span>";
      }
      return html + "</div>";
    }

    /* Bible Context: lead with the portion's name and its books instead of "Understanding This Portion". */
    function tidyContext(box) {
      var title = box.querySelector("[class*='canon-title']"), name = title ? title.textContent.trim() : b.group.name;
      Array.prototype.forEach.call(box.querySelectorAll("[class*='-hero'], [class*='section-heading']"), function (n) { n.remove(); });
      var books = b.group.books.map(function (x) {
        return x.ready.length && x.slug !== b.slug ? '<a href="' + MTB.bookUrl(x.slug) + '#context">' + esc(x.name) + "</a>" : (x.slug === b.slug ? "<strong>" + esc(x.name) + "</strong>" : esc(x.name));
      }).join(" · ");
      var intro = document.createElement("div");
      intro.className = "ctx-intro";
      intro.innerHTML = '<h2>' + esc(name) + '</h2><p class="ctx-books">' + books + "</p>";
      box.insertBefore(intro, box.firstChild);
    }

    var activeRequest = 0;
    function show(id) {
      var request = ++activeRequest;
      var t = tabs.filter(function (x) { return x.id === id; })[0] || tabs[0];
      Array.prototype.forEach.call(tabsEl.querySelectorAll(".bk-tab"), function (el) { el.setAttribute("aria-selected", String(el.dataset.tab === t.id)); });
      panel.setAttribute("aria-labelledby", "tab-" + t.id);
      if (history.replaceState) history.replaceState(null, "", "#" + t.id);
      if (t.id === "chapters") { panel.innerHTML = chapters(); return; }
      if (t.json) { renderSymbols(t.json, lib); return; }
      if (t.visuals) { var open = jumpTo; jumpTo = ""; renderVisuals(b, lib, open); return; }
      if (!t.path) { panel.innerHTML = '<p class="bk-missing">' + esc(t.missing) + "</p>"; return; }
      panel.innerHTML = '<p class="lede">Loading…</p>';
      MTB.loadDoc(t.path).then(function (box) {
        if (request !== activeRequest) return;
        if (!box) { panel.innerHTML = '<p class="bk-missing">' + esc(t.missing || "This page isn’t available yet.") + "</p>"; return; }
        box.className = "doc hide-h1";
        if (t.id === "context") tidyContext(box);
        if (t.id === "outline") formatOutline(box);
        if (t.id === "faq") box.querySelectorAll(".faq-item").forEach(function (item) { item.open = false; });
        if (t.id === "key-questions" || t.id === "faq") linkScripture(box, lib);
        panel.innerHTML = "";
        panel.appendChild(box);
        if (jumpTo) {
          var el = document.getElementById(jumpTo);
          jumpTo = "";
          if (el) setTimeout(function () { window.scrollTo({ top: el.getBoundingClientRect().top + window.pageYOffset - 140 }); }, 50);
        }
      });
    }

    tabsEl.addEventListener("click", function (e) {
      var btn = e.target.closest(".bk-tab");
      if (btn) show(btn.dataset.tab);
    });
    // Links inside a document (Key Decisions "Jump to", "Back to top", "Related") scroll
    // within the page instead of changing the tab.
    panel.addEventListener("click", function (e) {
      var a = e.target.closest('a[href^="#"]');
      if (!a) return;
      var id = decodeURIComponent(a.getAttribute("href").slice(1));
      if (!id || tabs.some(function (x) { return x.id === id; })) return;
      var el = document.getElementById(id);
      if (!el) return;
      e.preventDefault();
      if (!el.offsetParent) el = tabsEl;
      window.scrollTo({ top: el.getBoundingClientRect().top + window.pageYOffset - 90, behavior: "smooth" });
    });
    window.addEventListener("hashchange", function () {
      var h = location.hash.replace("#", "");
      if (h && tabs.some(function (x) { return x.id === h; })) show(h);
    });
    var start = location.hash.replace("#", "");
    // A chapter page links to "#key-questions/<heading id>" to open its own questions.
    var jumpTo = "";
    if (start.indexOf("/") > 0) { jumpTo = decodeURIComponent(start.slice(start.indexOf("/") + 1)); start = start.slice(0, start.indexOf("/")); }
    if (!start) start = b.overview ? "overview" : (!b.ready.length && b.faq ? "faq" : "chapters");
    show(start);
  });
})();
