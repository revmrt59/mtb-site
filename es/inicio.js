// Show only published entries from the Spanish inventory.
(function () {
  "use strict";
  const books = [["Génesis","genesis",50],
    ["Éxodo","exodus",40],
    ["Levítico","leviticus",27],
    ["Números","numbers",36],
    ["Deuteronomio","deuteronomy",34],
    ["Josué","joshua",24],
    ["Jueces","judges",21],
    ["Rut","ruth",4],
    ["1 Samuel","1-samuel",31],
    ["2 Samuel","2-samuel",24],
    ["1 Reyes","1-kings",22],
    ["2 Reyes","2-kings",25],
    ["1 Crónicas","1-chronicles",29],
    ["2 Crónicas","2-chronicles",36],
    ["Esdras","ezra",10],
    ["Nehemías","nehemiah",13],
    ["Ester","esther",10],
    ["Job","job",42],
    ["Salmos","psalms",150],
    ["Proverbios","proverbs",31],
    ["Eclesiastés","ecclesiastes",12],
    ["Cantares","song-of-solomon",8],
    ["Isaías","isaiah",66],
    ["Jeremías","jeremiah",52],
    ["Lamentaciones","lamentations",5],
    ["Ezequiel","ezekiel",48],
    ["Daniel","daniel",12],
    ["Oseas","hosea",14],
    ["Joel","joel",3],
    ["Amós","amos",9],
    ["Abdías","obadiah",1],
    ["Jonás","jonah",4],
    ["Miqueas","micah",7],
    ["Nahúm","nahum",3],
    ["Habacuc","habakkuk",3],
    ["Sofonías","zephaniah",3],
    ["Hageo","haggai",2],
    ["Zacarías","zechariah",14],
    ["Malaquías","malachi",4],
    ["Mateo","matthew",28],
    ["Marcos","mark",16],
    ["Lucas","luke",24],
    ["Juan","john",21],
    ["Hechos","acts",28],
    ["Romanos","romans",16],
    ["1 Corintios","1-corinthians",16],
    ["2 Corintios","2-corinthians",13],
    ["Gálatas","galatians",6],
    ["Efesios","ephesians",6],
    ["Filipenses","philippians",4],
    ["Colosenses","colossians",4],
    ["1 Tesalonicenses","1-thessalonians",5],
    ["2 Tesalonicenses","2-thessalonians",3],
    ["Filemón","philemon",1],
    ["1 Timoteo","1-timothy",6],
    ["2 Timoteo","2-timothy",4],
    ["Tito","titus",3],
    ["Hebreos","hebrews",13],
    ["Santiago","james",5],
    ["1 Pedro","1-peter",5],
    ["2 Pedro","2-peter",3],
    ["Judas","jude",1],
    ["1 Juan","1-john",5],
    ["2 Juan","2-john",1],
    ["3 Juan","3-john",1],
    ["Apocalipsis","revelation",22]];
  const groups = [[0,"La ley"],[5,"Libros históricos"],[17,"Poesía y sabiduría"],[22,"Profetas mayores"],[27,"Profetas menores"],[39,"Evangelios"],[43,"Hechos"],[44,"Cartas de Pablo"],[54,"Cartas pastorales"],[57,"Cartas generales"],[62,"Cartas de Juan"],[65,"Apocalipsis"]];
  const $ = selector => document.querySelector(selector);
  const menu = $(".menu-btn"), mobile = $(".mobile-nav");
  function toggle(open) {
    mobile.classList.toggle("open",open);
    menu.setAttribute("aria-expanded",String(open));
  }
  menu.onclick = () => toggle(!mobile.classList.contains("open"));
  mobile.onclick = () => toggle(false);
  const picker = $(".picker"), body = $(".pk-body"), back = $(".pk-back");
  $(".pk-icon").onclick = () => picker.close();
  picker.onclick = e => { if (e.target === picker) picker.close(); };
  const state = $("#edition-state");
  const chapterUrl = (slug,n) => "/es/chapter.html?book="+slug+"&c="+n;
  function published(lib) {
    if (!Array.isArray(lib.books)) throw Error("Invalid inventory");
    const ready = books.map(([,slug,count]) => {
      const book = lib.books.find(b => b?.slug === slug);
      if (!Array.isArray(book?.ready)) return [];
      return [...new Set(book.ready.map(r => Number(r?.n))
        .filter(n => Number.isInteger(n) && n >= 1 && n <= count))].sort((a,b) => a-b);
    });
    const pages = new Set(Array.isArray(lib.pages) ? lib.pages : []);
    return {ready,pages};
  }
  function render(lib) {
    const {ready,pages} = published(lib);
    // Only exact, known Spanish routes can become clickable.
    document.querySelectorAll("[data-page]").forEach(a => {
      if (!pages.has(a.dataset.page)) return;
      a.href = a.dataset.page;
      a.hidden = false;
      const section = a.closest("section");
      if (section) section.hidden = false;
    });
    const total = ready.flat().length;
    if (total) {
      document.querySelectorAll("[data-library],[data-open-picker],#library").forEach(el => el.hidden = false);
      $("#lib-summary").textContent = total === 1 ? "1 capítulo disponible" : total+" capítulos disponibles";
      const ps = books.findIndex(b => b[1] === "psalms");
      if (ready[ps].includes(23)) {
        $("#start-link").href = chapterUrl("psalms",23);
        $(".feature").hidden = false;
        fetch("/es/assets/js/bibles-json/rvr60/psalms.json").then(r=>r.json()).then(data=>{
          const verse=data.chapters["23"]["1"];
          if (!verse) throw Error("missing");
          $("#opening-verse").textContent=verse;
        }).catch(()=>{$(".f-verse").hidden=true;});
      }
      setupPicker(ready);
    }
    menu.hidden = $(".topnav").hidden = !$(".topnav a:not([hidden])");
    $("main").hidden = !$("main section:not([hidden])");
    state.hidden = !!document.querySelector("[data-page]:not([hidden])") || total > 0;
    state.textContent = "Estamos preparando los primeros estudios en español.";
    if (total && location.hash === "#library") $("#library").scrollIntoView();
  }
  function setupPicker(ready) {
    function list(nt) {
      return groups.map(([start,title],i) => {
        if ((start >= 39) !== nt) return "";
        const rows = books.slice(start,groups[i+1]?.[0] ?? books.length).map(([name],j) => !ready[start+j].length ? "" :
          '<button type="button" class="pk-book" data-book="'+(start+j)+'">'+name+'</button>').join("");
        if (!rows) return "";
        return '<div class="pk-group"><h3>'+title+'</h3><div class="pk-books">'+rows+'</div></div>';
      }).join("");
    }
    // Home page library: one compact tile per book with published Spanish chapters, like the English home page.
    function tile(index) {
      const [name,slug,count] = books[index], n = ready[index].length, all = n === count;
      const note = all ? (count === 1 ? "1 capítulo" : "Los "+count+" capítulos") : n+" de "+count+" capítulos";
      return '<button type="button" class="book-tile'+(all ? " done" : "")+'" data-book="'+index+'" aria-label="'+name+', '+note+'">'+
        '<span class="bt-name">'+name+'</span><span class="bt-note">'+note+'</span>'+
        '<span class="bt-bar" aria-hidden="true"><span style="width:'+Math.round(100*n/count)+'%"></span></span></button>';
    }
    function tiles(nt) {
      return groups.map(([start,title],i) => {
        if ((start >= 39) !== nt) return "";
        const cards = books.slice(start,groups[i+1]?.[0] ?? books.length)
          .map((_,j) => ready[start+j].length ? tile(start+j) : "").join("");
        return cards && '<div class="lib-group"><div class="lib-group-head"><h3>'+title+'</h3></div><div class="book-grid">'+cards+'</div></div>';
      }).join("");
    }
    const tabs = [...document.querySelectorAll(".tab")].filter(tab => {
      tab.hidden = !list(tab.id === "tab-nt");
      return !tab.hidden;
    });
    function select(tab) {
      tabs.forEach(t => t.setAttribute("aria-selected",String(t === tab)));
      $("#lib-panel").setAttribute("aria-labelledby",tab.id);
      $("#lib-panel").innerHTML = tiles(tab.id === "tab-nt");
    }
    tabs.forEach(tab => {
      tab.onclick = () => select(tab);
      tab.onkeydown = e => {
        if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
          e.preventDefault();
          const other = tabs.find(t => t !== tab);
          if (!other) return;
          other.focus(); select(other);
        }
      };
    });
    select(tabs[0]);
    function showBook(index) {
      if (!ready[index]?.length) return;
      const [name,slug] = books[index];
      $("#pk-title").textContent = name;
      back.hidden = false;
      body.innerHTML = '<div class="pk-chapters">'+ready[index].map(n =>
        '<a class="chip" aria-label="'+name+' '+n+'" href="'+chapterUrl(slug,n)+'">'+n+'</a>').join("")+'</div>';
      if (!picker.open) picker.showModal();
      body.querySelector(".chip").focus({preventScroll:true});
      body.scrollTop = picker.scrollTop = 0;
    }
    function allBooks() {
      back.hidden = true;
      $("#pk-title").textContent = "Elegir un pasaje";
      body.innerHTML = '<p class="lede">Elige un libro y luego un capítulo.</p><div class="pk-cols">'+
        tabs.map((tab,i) => '<section><h3 class="pk-test">'+tab.textContent+'</h3>'+list(tab.id === "tab-nt")+'</section>').join("")+'</div>';
      if (!picker.open) picker.showModal();
      $(".pk-icon").focus();
      body.scrollTop = picker.scrollTop = 0;
    }
    back.onclick = allBooks;
    document.addEventListener("click",e => {
      const book = e.target.closest("[data-book]");
      if (book) showBook(Number(book.dataset.book));
      if (e.target.closest("[data-open-picker]")) { toggle(false); allBooks(); }
    });
  }
  fetch("/es/data/library.json",{cache:"no-cache"}).then(r => {
    if (!r.ok) throw Error("library");
    return r.json();
  }).then(render).catch(() => {
    state.hidden = false;
    state.textContent = "No se pudo cargar la biblioteca. Vuelve a intentarlo.";
  });
})();
