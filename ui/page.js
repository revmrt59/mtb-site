/* doc.html shows one page piece (?p=path); about.html lists the About pages. */
(function () {
  "use strict";
  var MTB = window.MTB, esc = MTB.esc, T = MTB.T;
  var head = document.getElementById("dc-head"), main = document.getElementById("dc-main");
  var isAbout = /about\.html$/.test(location.pathname);

  if (isAbout) {
    document.title = T("About") + " · Mastering the Bible";
    head.innerHTML = '<h1 id="ch-title">' + esc(T("About")) + "</h1>" + (MTB.locale.lang === "en" ? '<p class="ch-main-idea">About Mastering the Bible, our interpretive guidelines, and the Bible itself.</p>' : "");
    fetch("data/pages.json", { cache: "no-cache" }).then(function (r) { return r.json(); }).then(function (pages) {
      function list(title, id, items) {
        if (!items || !items.length) return "";
        return '<section id="' + id + '" class="about-col"><h2 class="h2">' + esc(title) + '</h2><div class="doc-list stacked">' +
          items.map(function (p) { return '<a href="' + MTB.docUrl(p.path) + '"><strong>' + esc(p.title) + "</strong>" + (p.note ? "<span>" + esc(p.note) + "</span>" : "") + "</a>"; }).join("") +
          "</div></section>";
      }
      main.innerHTML = '<div class="about-cols">' + list(T("About Mastering the Bible"), "mtb", pages.about) + list(T("Interpretive Guidelines"), "guide", pages.guide) + list(T("About the Bible"), "bible", pages.bible) + "</div>";
      if (location.hash) { var el = document.querySelector(location.hash); if (el) el.scrollIntoView(); }
    }).catch(function () { main.innerHTML = '<p class="notice">' + esc(T("The About pages could not be loaded.")) + "</p>"; });
    return;
  }

  var path = new URLSearchParams(location.search).get("p") || "";

  // Interpretive Guidelines pages open in layers: group → topic → teaching.
  var LAYERED = ["about/core-definitions.html", "about/how-mtb-reads-scripture.html", "about/core-teachings.html",
    "about/reading-for-life.html", "about/seeing-jesus-and-gods-character-in-every-passage.html", "about/where-mtb-stands.html"];
  // "Instead of: … We see: …" examples become side-by-side comparison cards.
  function compare(box) {
    var re = /^Instead of:?\s*([\s\S]*?)\s*We see(?: instead)?:\s*([\s\S]*)$/;
    function card(m) {
      var strip = function (t) { return MTB.esc(t.trim().replace(/^[\u201c"]|[\u201d"]\.?$/g, "").replace(/\.$/, "") + "."); };
      var d = document.createElement("div"); d.className = "cmp";
      d.innerHTML = '<div class="cmp-old"><span class="cmp-k">Instead of</span><p>' + strip(m[1]) + '</p></div>' +
        '<div class="cmp-new"><span class="cmp-k">We see</span><p>' + strip(m[2]) + "</p></div>";
      return d;
    }
    box.querySelectorAll("ul, ol").forEach(function (list) {
      var items = Array.prototype.slice.call(list.children);
      if (!items.length || !items.every(function (li) { return re.test(li.textContent.trim()); })) return;
      var wrap = document.createElement("div"); wrap.className = "cmp-list";
      items.forEach(function (li) { wrap.appendChild(card(re.exec(li.textContent.trim()))); });
      list.replaceWith(wrap);
    });
    box.querySelectorAll("p").forEach(function (para) {
      var m = re.exec(para.textContent.trim());
      if (m) { var w = document.createElement("div"); w.className = "cmp-list"; w.appendChild(card(m)); para.replaceWith(w); }
    });
  }
  function layered(box) {
    var top = box.querySelector("h3") ? "H2" : null;
    var groupTag = top || "H2", itemTag = top ? "H3" : null;
    var nodes = Array.prototype.slice.call(box.children), wrap = document.createElement("div"), group = null, item = null;
    wrap.className = "sym";
    function details(cls, title) {
      var d = document.createElement("details"), s = document.createElement("summary");
      d.className = cls; s.innerHTML = '<span class="sym-g-title">' + title + "</span>"; d.appendChild(s); return d;
    }
    function tidy(p) {
      var t = p.textContent.trim(), m;
      if ((m = /^How MTB teaches this\.\s*(.*)$/.exec(t))) { p.className = "sym-meta"; p.innerHTML = '<span class="sym-k">How MTB teaches this</span> ' + MTB.esc(m[1]); }
      else if (/^Scripture:/.test(t)) { p.className = "sym-cross"; p.innerHTML = '<span class="sym-k">Scripture</span> ' + MTB.esc(t.replace(/^Scripture:\s*/, "")); }
      return p;
    }
    nodes.forEach(function (n) {
      if (n.tagName === "H1" || n.classList.contains("mtb-print-controls") || n.tagName === "STYLE") return;
      if (n.tagName === groupTag) {
        group = details("sym-group", n.innerHTML); group.id = n.id; item = null;
        var body = document.createElement("div"); body.className = itemTag ? "sym-items" : "sym-body"; group.appendChild(body);
        wrap.appendChild(group); n.remove(); return;
      }
      if (itemTag && n.tagName === itemTag && group) {
        item = details("sym-item", n.innerHTML); item.id = n.id;
        var ib = document.createElement("div"); ib.className = "sym-body"; item.appendChild(ib);
        group.lastChild.appendChild(item); n.remove(); return;
      }
      if (!group) { if (n.tagName === "P" && !n.className) n.classList.add("sym-intro"); return; }
      n.remove();
      if (n.tagName === "P") tidy(n);
      if (item) item.lastChild.appendChild(n);
      else if (itemTag) { n.classList.add("sym-g-intro"); group.insertBefore(n, group.lastChild); }
      else group.lastChild.appendChild(n);
    });
    box.appendChild(wrap);
    box.querySelectorAll(".sym-group").forEach(function (g) {
      var c = g.querySelectorAll(".sym-item").length;
      if (c) g.querySelector("summary").insertAdjacentHTML("beforeend", '<span class="sym-count">' + c + "</span>");
    });
    if (location.hash) { var t = box.querySelector(location.hash); if (t) { t.open = true; var g = t.closest(".sym-group"); if (g) g.open = true; } }
  }
  MTB.loadDoc(path).then(function (box) {
    if (!box) { head.innerHTML = '<h1 id="ch-title">' + esc(T("Page not found")) + "</h1>"; main.innerHTML = '<p class="notice">' + esc(T("This page isn’t available.")) + "</p>"; return; }
    var title = MTB.docTitle(box) || path.replace(/^.*\//, "").replace(/\.html$/, "").replace(/-/g, " ").replace(/\b\w/g, function (c) { return c.toUpperCase(); }).replace(/\bMtb\b/, "MTB").replace(/\bOf\b/, "of");
    var isTenets = path === "about/about-tenets-of-faith.html";
    if (isTenets) title = "Tenets of Faith";
    document.title = title + " · Mastering the Bible";
    var back = /^about|^aboutthebible/.test(path) ? '<a class="wd-back" href="about.html">← ' + esc(T("About")) + "</a>" : '<a class="wd-back" href="javascript:history.back()">← ' + esc(T("Back")) + "</a>";
    head.innerHTML = back + '<h1 id="ch-title">' + esc(title) + "</h1>";
    box.className = "doc hide-h1";
    if (/^about(?:thebible)?\//.test(path)) box.classList.add("about-article");
    // Some documents repeat the title as their first heading or bold line; the page header already shows it.
    var same = function (s) { return s.toLowerCase().replace(/\bmtb\b/g, "mastering the bible").replace(/[^a-z]+/g, " ").trim(); };
    var first = box.querySelector("h1, h2, h3, p");
    if (first && first.tagName !== "H1" && same(first.textContent) === same(title)) first.remove();
    main.innerHTML = "";
    main.appendChild(box);
    if (LAYERED.indexOf(path) >= 0) { compare(box); layered(box); }
    if (isTenets && MTB.formatTenets) MTB.formatTenets(box);
    else if (box.classList.contains("about-article") && MTB.enableScripturePreviews) MTB.enableScripturePreviews(box);
  });
})();
