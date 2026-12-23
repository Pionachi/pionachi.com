// The illustrated postcards, game shelf and finder share one on-demand video player.
(() => {
  const deck = document.querySelector(".deck");
  const cards = [...deck.querySelectorAll(".postcard")];
  const dots = document.querySelector(".album-dots");
  const note = document.querySelector(".studio-notes .note");
  const watch = deck.querySelector(".watch");
  const cinema = document.querySelector("#cinema");
  const film = cinema.querySelector("video");
  const title = cinema.querySelector("a");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  let current = 0;

  function playClip(slug) {
    const card = cards.find(item => item.dataset.game === slug);
    title.textContent = card.querySelector("figcaption").textContent + " ↗";
    title.href = `/g/${slug}/?stay`;
    cinema.querySelector("p").textContent = card.dataset.film;
    film.src = `assets/studio/${slug}.mp4`;
    cinema.showModal();
    film.play().catch(() => { /* The native Play button remains available. */ });
  }
  cinema.addEventListener("close", () => {
    film.pause();
    film.removeAttribute("src");
    film.load();
  });
  document.querySelector(".watch-preview").onclick = event => playClip(event.currentTarget.dataset.game);
  watch.onclick = () => playClip(cards[current].dataset.game);

  cards.forEach((card, index) => {
    const {game} = card.dataset;
    const name = card.querySelector("figcaption").textContent;
    const dot = document.createElement("button");
    dot.setAttribute("aria-label", "Show " + name);
    dot.onclick = () => show(index);
    dots.append(dot);
    const shelfItem = document.querySelector(`.shelf a[href="/g/${game}/?stay"]`);
    if (shelfItem) {
      const button = document.createElement("button");
      button.className = "clip-button";
      button.setAttribute("aria-label", "Watch " + name + " clip");
      button.append(watch.querySelector("svg").cloneNode(true));
      button.onclick = () => playClip(game);
      shelfItem.after(button);
    }
    card.hidden = false;
  });

  function show(index) {
    const previous = current;
    current = (index + cards.length) % cards.length;
    cards.forEach((card, i) => {
      const depth = (i + cards.length - current) % cards.length;
      card.dataset.depth = depth;
      card.setAttribute("aria-hidden", depth !== 0);
      dots.children[i].setAttribute("aria-pressed", depth === 0);
    });
    const active = cards[current];
    const link = document.createElement("a");
    link.href = `/g/${active.dataset.game}/?stay`;
    link.textContent = active.querySelector("figcaption").textContent + " ↗";
    const copy = document.createElement("p");
    copy.textContent = active.dataset.note;
    note.replaceChildren(link, copy);
    if (previous !== current && !reduced.matches) {
      const from = index > previous ? "15%" : "-15%";
      active.animate([
        {translate: from + " 8%", rotate: index > previous ? "7deg" : "-7deg", opacity: .35},
        {translate: "0 -2%", rotate: "0deg", opacity: 1, offset: .72},
        {translate: "0 0"}
      ], {duration: 430, easing: "ease-out"});
      note.animate([{opacity: 0, translate: "0 8px"}, {opacity: 1, translate: "0 0"}], 270);
    }
  }
  document.querySelector(".album-nav").hidden = watch.hidden = false;
  document.querySelector(".older").onclick = () => show(current - 1);
  document.querySelector(".newer").onclick = () => show(current + 1);
  show(0);

  // A horizontal gesture turns the page. Vertical gestures scroll the site.
  let drag;
  deck.onpointerdown = event => {
    if (!event.isPrimary || event.button !== 0 || event.target.closest("button")) return;
    drag = {x: event.clientX, y: event.clientY};
    deck.setPointerCapture(event.pointerId);
  };
  deck.onpointermove = event => {
    if (!drag || reduced.matches) return;
    const dx = Math.max(-65, Math.min(65, event.clientX - drag.x));
    cards[current].style.translate = dx + "px 0";
  };
  deck.onpointerup = event => {
    if (!drag) return;
    const dx = event.clientX - drag.x;
    const dy = event.clientY - drag.y;
    cards[current].style.translate = "";
    drag = null;
    if (Math.abs(dx) > Math.max(35, Math.abs(dy))) show(current + (dx > 0 ? -1 : 1));
    else if (Math.hypot(dx, dy) < 7) show(current + 1);
  };
  deck.onpointercancel = () => {
    cards[current].style.translate = "";
    drag = null;
  };
  deck.ondragstart = event => event.preventDefault();
})();
