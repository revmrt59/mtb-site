(function () {
  const link = document.getElementById("heart-open");
  const dialog = document.getElementById("heart-dialog");
  if (!link || !dialog || !dialog.showModal) return;
  const copy = document.getElementById("heart-copy");
  const reading = dialog.querySelector(".heart-reading");
  link.setAttribute("aria-haspopup", "dialog");
  let pending;
  async function loadArticle() {
    copy.textContent = "Loading…";
    try {
      const response = await fetch("about/about-the-heart-of-mtb.html");
      if (!response.ok) throw new Error("Article unavailable");
      const doc = new DOMParser().parseFromString(await response.text(), "text/html");
      const paragraphs = doc.querySelectorAll(".mtb-doc > p");
      if (!paragraphs.length) throw new Error("Missing article");
      copy.replaceChildren(...paragraphs);
    } catch {
      const fallback = document.createElement("a");
      fallback.href = link.href;
      fallback.textContent = "Open the full About article";
      copy.replaceChildren(fallback);
      pending = null;
    }
  }
  link.addEventListener("click", function (event) {
    if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    dialog.showModal();
    reading.scrollTop = 0;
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
