(function () {
  const link = document.getElementById("heart-open");
  const dialog = document.getElementById("heart-dialog");
  if (!link || !dialog || !dialog.showModal) return;
  const T = window.MTB && MTB.T || (text => text);
  const copy = document.getElementById("heart-copy");
  const reading = dialog.querySelector(".heart-reading");
  link.setAttribute("aria-haspopup", "dialog");
  // Keep the whole statement above the lower edge and reserve room for Close.
  function fitStatement() {
    if (!dialog.open) return;
    const available = dialog.clientHeight - dialog.querySelector("form").offsetHeight - 18;
    const max = dialog.clientWidth < 620 ? 17 : 21;
    let low = 1, high = max;
    while (high - low > 0.25) {
      const size = (low + high) / 2;
      reading.style.fontSize = size + "px";
      if (reading.offsetHeight <= available) low = size;
      else high = size;
    }
    reading.style.fontSize = low + "px";
  }
  new ResizeObserver(fitStatement).observe(dialog);
  if (document.fonts) document.fonts.addEventListener("loadingdone", fitStatement);
  let pending;
  async function loadArticle() {
    copy.textContent = T("Loading…");
    try {
      const response = await fetch("about/about-the-heart-of-mtb.html");
      if (!response.ok) throw new Error("Article unavailable");
      const doc = new DOMParser().parseFromString(await response.text(), "text/html");
      const paragraphs = doc.querySelectorAll(".mtb-doc > p");
      if (!paragraphs.length) throw new Error("Missing article");
      copy.replaceChildren(...paragraphs);
      fitStatement();
    } catch {
      const fallback = document.createElement("a");
      fallback.href = link.href;
      fallback.textContent = T("Open the full About article");
      copy.replaceChildren(fallback);
      pending = null;
    }
  }
  link.addEventListener("click", function (event) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    dialog.showModal();
    fitStatement();
    if (!pending) pending = loadArticle();
  });
  dialog.addEventListener("click", function (event) {
    if (event.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) dialog.close();
  });
  dialog.addEventListener("close", function () { link.focus(); });
}());
