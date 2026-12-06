/* Format the Word-generated Tenets of Faith and preview Scripture in About articles. */
(function () {
  "use strict";
  var MTB = window.MTB;
  var aliases = { act: "Acts", gen: "Genesis", mat: "Matthew", psalm: "Psalms",
    rev: "Revelation", ti: "Timothy", tim: "Timothy", tit: "Titus", cor: "Corinthians",
    pe: "Peter", gal: "Galatians", heb: "Hebrews" };
  var texts = new Map();

  function references(line) {
    var book, chapter;
    return line.split(/\s*[;,]\s*|\s+(?=[1-3]\s*[A-Z][a-z])/).map(function (part) {
      var match = /^(?:((?:[1-3]\s*|I{1,3}\s+)?[A-Za-z]+)\s+)?(\d+)(?::(\d+)(?:[-–](\d+))?)?$/.exec(part.trim());
      if (!match) return null;
      if (match[1]) {
        var name = match[1].replace(/^I{1,3}(?=\s)/, function (roman) { return roman.length; });
        var prefix = /^([1-3])\s*/.exec(name);
        name = name.slice(prefix ? prefix[0].length : 0);
        book = (prefix ? prefix[1] + " " : "") + (aliases[name.toLowerCase()] || name);
      }
      if (match[1] || match[3]) chapter = Number(match[2]);
      if (!book || !chapter) return null;
      var first = Number(match[3] || (match[1] ? 0 : match[2]));
      var last = Number(match[4] || first);
      var label = (book === "Psalms" ? "Psalm" : book) + " " + chapter;
      if (first) label += ":" + first + (last === first ? "" : "–" + last);
      return { slug: book.toLowerCase().replace(/ /g, "-"), chapter: chapter,
        first: first, last: last, label: label };
    });
  }

  function loadBook(slug) {
    if (!texts.has(slug)) {
      var request = fetch(MTB.root + "assets/js/bibles-json/nkjv/" + slug + ".json").then(function (response) {
        if (!response.ok) throw new Error("Scripture unavailable");
        return response.json();
      }).catch(function (error) {
        texts.delete(slug);
        throw error;
      });
      texts.set(slug, request);
    }
    return texts.get(slug);
  }

  MTB.formatTenets = function (box) {
    var headings = box.querySelectorAll('[data-custom-style="Faith Heading"]');
    if (!headings.length) return;
    box.classList.add("faith-doc");

    var intro = headings[0].previousElementSibling;
    if (intro && /^tenets of faith and doctrine$/i.test(intro.textContent.trim())) intro.remove();
    box.querySelectorAll('[data-custom-style="Faith Title"]').forEach(function (node) { node.remove(); });
    headings.forEach(function (node) {
      var heading = document.createElement("h2");
      heading.textContent = node.textContent.trim();
      node.replaceWith(heading);
    });
    box.querySelectorAll("blockquote").forEach(function (node) {
      var topics = document.createElement("div");
      topics.className = "faith-topics";
      while (node.firstChild) topics.appendChild(node.firstChild);
      topics.querySelectorAll("p > strong:only-child").forEach(function (label) {
        var heading = document.createElement("h3");
        heading.textContent = label.textContent;
        label.parentElement.replaceWith(heading);
      });
      node.replaceWith(topics);
    });

    var open = createPreview(box);
    box.querySelectorAll("p").forEach(function (paragraph) {
      var line = /^Scripture:\s*(.+)$/i.exec(paragraph.textContent.trim());
      if (!line) return;
      var refs = references(line[1]);
      if (refs.some(function (ref) { return !ref; })) return;
      paragraph.className = "faith-references";
      var caption = document.createElement("span");
      caption.textContent = "Scripture";
      paragraph.replaceChildren(caption);
      refs.forEach(function (ref) {
        var button = document.createElement("button");
        button.type = "button";
        button.textContent = ref.label;
        button.setAttribute("aria-haspopup", "dialog");
        button.addEventListener("click", function () { open(ref); });
        paragraph.appendChild(button);
      });
    });
  };

  function createPreview(box) {
    var dialog = document.createElement("dialog");
    dialog.className = "faith-preview";
    dialog.setAttribute("aria-labelledby", "faith-preview-title");
    dialog.innerHTML = '<div class="faith-preview-head"><h2 id="faith-preview-title"></h2>' +
      '<form method="dialog"><button type="submit" class="btn btn-outline">Close</button></form></div>' +
      '<div class="faith-preview-text" aria-live="polite"></div>' +
      '<p class="faith-preview-credit">Scripture taken from the New King James Version®. Copyright © 1982 by Thomas Nelson. Used by permission. All rights reserved.</p>';
    box.appendChild(dialog);
    var preview = dialog.querySelector(".faith-preview-text"), title = dialog.querySelector("h2");
    var latest;
    return function (ref) {
      latest = ref;
      title.textContent = ref.label + " (NKJV)";
      preview.textContent = "Loading Scripture…";
      dialog.scrollTop = 0;
      preview.scrollTop = 0;
      dialog.showModal();
      loadBook(ref.slug).then(function (book) {
        if (latest !== ref || !dialog.open) return;
        var verses = book.chapters[ref.chapter] || {};
        var numbers = Object.keys(verses).map(Number).filter(function (n) {
          return Number.isInteger(n) && n > 0 && (!ref.first || (n >= ref.first && n <= ref.last));
        }).sort(function (a, b) { return a - b; });
        if (!numbers.length || (ref.first && numbers.length !== ref.last - ref.first + 1)) {
          throw new Error("Passage unavailable");
        }
        preview.replaceChildren();
        numbers.forEach(function (n) {
          var verse = document.createElement("p"), number = document.createElement("sup");
          number.textContent = n;
          verse.append(number, " " + verses[n]);
          preview.appendChild(verse);
        });
      }).catch(function () {
        if (latest === ref && dialog.open) preview.textContent = "This passage could not be loaded. Close the preview and try again.";
      });
    };
  }

  MTB.enableScripturePreviews = function (box) {
    var passages = Array.from(box.querySelectorAll("[data-scripture-ref], a[href^='chapter.html?book=']")).flatMap(function (link) {
      // A Word-to-HTML round trip retains the link and its text.
      var parsed = references(link.dataset.scriptureRef || link.textContent.trim());
      return parsed.length === 1 && parsed[0] ? [{ link: link, ref: parsed[0] }] : [];
    });
    if (!passages.length) return;
    var open = createPreview(box);
    passages.forEach(function (passage) {
      var link = passage.link;
      link.setAttribute("aria-haspopup", "dialog");
      link.addEventListener("click", function (event) {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        open(passage.ref);
      });
    });
  };
})();
