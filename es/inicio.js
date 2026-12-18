// Spanish reviewer homepage. Only link translated chapters after publication.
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
  const notice = $("#notice"), picker = $(".picker"), body = $(".pk-body"), back = $(".pk-back");
  function original(title,href) {
    $("#resource-title").textContent = title;
    $("#original").href = href;
    notice.showModal();
  }
  $("#notice button").onclick = () => notice.close();
  document.querySelectorAll("[data-original]").forEach(a => {
    a.onclick = e => {
      e.preventDefault();
      original(a.closest(".feature") ? "Salmo 23" : a.textContent.replace(" →",""),a.href);
    };
  });
  for (const dialog of [notice,picker]) {
    dialog.onclick = e => { if (e.target === dialog) dialog.close(); };
  }
  $(".pk-icon").onclick = () => picker.close();
  function list(nt) {
    return groups.map(([start,title],i) => {
      if ((start >= 39) !== nt) return "";
      const rows = books.slice(start,groups[i+1]?.[0] ?? books.length).map(([name],j) =>
        '<button type="button" class="pk-book" data-book="'+(start+j)+'">'+name+'</button>').join("");
      return '<div class="pk-group"><h3>'+title+'</h3><div class="pk-books">'+rows+'</div></div>';
    }).join("");
  }
  const tabs = [...document.querySelectorAll(".tab")];
  function select(tab) {
    tabs.forEach(t => t.setAttribute("aria-selected",String(t === tab)));
    $("#lib-panel").setAttribute("aria-labelledby",tab.id);
    $("#lib-panel").innerHTML = list(tab.id === "tab-nt");
  }
  tabs.forEach(tab => {
    tab.onclick = () => select(tab);
    tab.onkeydown = e => {
      if (e.key === "ArrowLeft" || e.key === "ArrowRight") {
        e.preventDefault();
        const other = tabs.find(t => t !== tab);
        other.focus(); select(other);
      }
    };
  });
  select(tabs[0]);
  let inventory;
  async function showBook(index) {
    const [name,slug,count] = books[index];
    $("#pk-title").textContent = name;
    back.hidden = false;
    body.textContent = "Consultando la biblioteca…";
    if (!picker.open) picker.showModal();
    body.scrollTop = picker.scrollTop = 0;
    try {
      inventory ||= fetch("/data/library.json",{cache:"no-cache"}).then(r => {
        if (!r.ok) throw Error("library");
        return r.json();
      }).then(lib => lib.testaments.flatMap(t => t.groups.flatMap(g => g.books)));
      const book = (await inventory).find(b => b.slug === slug);
      if (!picker.open || back.hidden || $("#pk-title").textContent !== name) return;
      const ready = book.ready.map(r => Number(r.n)).filter(n => Number.isInteger(n) && n >= 1 && n <= count);
      body.innerHTML = ready.length ? '<p class="lede">Estos capítulos están disponibles por ahora solo en inglés.</p><div class="pk-chapters">'+
        ready.map(n => '<a class="chip" hreflang="en" aria-label="'+name+' '+n+' en inglés" href="/chapter.html?book='+slug+'&amp;c='+n+'">'+n+'</a>').join("")+'</div>'
        : '<p class="lede">Los estudios de este libro aún no están disponibles.</p>';
      (body.querySelector(".chip") || back).focus({preventScroll:true});
    } catch {
      inventory = null;
      if (!back.hidden) body.textContent = "No se pudo cargar la biblioteca. Vuelve a intentarlo.";
    }
  }
  function allBooks() {
    back.hidden = true;
    $("#pk-title").textContent = "Elegir un pasaje";
    body.innerHTML = '<p class="lede">Elige un libro y luego un capítulo.</p><div class="pk-cols">'+
      tabs.map((tab,i) => '<section><h3 class="pk-test">'+tab.textContent+'</h3>'+list(i===1)+'</section>').join("")+'</div>';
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
})();