(() => {
  if (!window.HTMLDialogElement || typeof pocketGames === "undefined") return;
  const $ = (selector) => document.querySelector(selector);
  const ids = Object.keys(pocketGames);
  const home = $(".scene");
  const base = new URL("../g/", document.currentScript.src);
  const cover = (id) => new URL(id + "/icon.webp", base).href;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)");
  const key = "pionachi-stickers-v1";
  const earned = new Set();
  let local = true;
  function restore() {
    try {
      const saved = JSON.parse(localStorage.getItem(key) || "[]");
      ids.filter((id) => Array.isArray(saved) && saved.includes(id)).forEach((id) => earned.add(id));
    } catch {
      local = false;
    }
  }
  restore();
  function chime(...notes) {
    document.dispatchEvent(new CustomEvent("arcade-note", { detail: notes }));
  }
  const modal = document.createElement("dialog");
  modal.id = "arcade";
  modal.setAttribute("aria-labelledby", "arc-title");
  modal.innerHTML = `
    <div class="arc-top">
      <button class="arc-book">My stickers</button>
      <button class="arc-close" aria-label="Close arcade">×</button>
    </div>
    <h2 id="arc-title" tabindex="-1"></h2>
    <p class="arc-goal" id="arc-goal"></p>
    <div class="stickers"></div>
    <div class="arc-board">
      <svg viewBox="0 0 360 204" aria-hidden="true">
        <defs>
          <linearGradient id="sky" x2="0" y2="1"><stop stop-color="#79d4ff"/><stop offset="1" stop-color="#fff0ce"/></linearGradient>
          <linearGradient id="night" x2="0" y2="1"><stop stop-color="#222453"/><stop offset="1" stop-color="#485294"/></linearGradient>
          <radialGradient id="gloss" cx=".36" cy=".26" r=".77">
            <stop stop-color="white" stop-opacity=".48"/><stop offset=".53" stop-color="white" stop-opacity="0"/><stop offset="1" stop-color="#4a162b" stop-opacity=".3"/>
          </radialGradient>
        </defs>
        <g class="arc-art"></g>
      </svg>
    </div>
    <p class="arc-message" role="status"></p>
    <div class="arc-keys"></div>
    <div class="arc-options">
      <button class="arc-retry">↻ Restart</button>
      <button class="arc-hint">Hint</button>
      <a class="arc-more">Full game ↗</a>
    </div>`;
  modal.setAttribute("aria-describedby", "arc-goal");
  document.body.append(modal);
  const grid = $(".stickers"),
    board = $(".arc-board"),
    art = $(".arc-art");
  const title = $("#arc-title"),
    goal = $(".arc-goal"),
    message = $(".arc-message");
  const keys = $(".arc-keys"),
    options = $(".arc-options"),
    book = $(".arc-book");
  let id, current, pointer, remix;

  function button(text, action, name = "") {
    const el = document.createElement("button");
    el.textContent = text;
    el.onclick = action;
    el.className = name;
    return el;
  }
  function open() {
    pointer = null;
    if (!modal.open) modal.showModal();
    modal.scrollTop = 0;
    title.focus({ preventScroll: true });
  }
  $(".arc-close").onclick = () => modal.close();
  modal.onclose = () => {
    pointer = null;
  };
  function score() {
    const count = earned.size + "/" + ids.length;
    for (const item of document.querySelectorAll(".arc-book,.open-book")) {
      item.textContent = "My stickers · " + count;
    }
  }
  function showBook() {
    restore();
    score();
    current = null;
    book.hidden = board.hidden = options.hidden = true;
    grid.hidden = false;
    title.textContent = "My stickers · " + earned.size + "/" + ids.length;
    goal.textContent =
      earned.size === ids.length
        ? "A full book! You unlocked a crown for the snail."
        : "Pick a game. Finish its mini challenge to collect the sticker.";
    grid.replaceChildren(
      ...ids.map((slug) => {
        const label = pocketGames[slug]().title.split(":")[0];
        const card = button(label, () => play(slug), earned.has(slug) ? "stuck" : "");
        card.setAttribute(
          "aria-label",
          label + (earned.has(slug) ? ", collected, replay" : ", play challenge"),
        );
        const img = new Image();
        img.src = cover(slug);
        img.alt = "";
        card.prepend(img);
        return card;
      }),
    );
    message.textContent = local ? "Stickers stay in this browser." : "Stickers last until this page reloads.";
    keys.replaceChildren(button("Play a random one", randomGame));
    if (!home && earned.size === ids.length) {
      const link = document.createElement("a");
      link.href = "/";
      link.textContent = "Meet the snail ↗";
      keys.append(link);
    }
    open();
  }
  book.onclick = showBook;
  function randomGame() {
    const unplayed = ids.filter((slug) => !earned.has(slug));
    const pool = unplayed.length ? unplayed : ids.filter((slug) => slug !== id);
    play(pool[Math.floor(Math.random() * pool.length)]);
  }
  function play(slug, alternate = earned.has(slug)) {
    remix = alternate;
    board.querySelector(".arc-prize")?.remove();
    id = slug;
    current = pocketGames[id](remix);
    grid.hidden = true;
    book.hidden = board.hidden = options.hidden = false;
    board.dataset.game = slug;
    title.textContent = current.title;
    goal.textContent = current.goal;
    message.textContent = "";
    art.innerHTML = current.draw();
    keys.replaceChildren(...current.keys.map((key, i) => button(key, () => move(i))));
    $(".arc-hint").hidden = false;
    $(".arc-more").href = "/g/" + id + "/?stay";
    $(".arc-retry").textContent = "↻ Restart";
    open();
  }
  $(".arc-hint").onclick = () => (message.textContent = current.hint);
  $(".arc-retry").onclick = () => play(id, current.won() ? !remix : remix);

  // Keep the final scene visible while the reward lands.
  function celebrate() {
    restore();
    const fresh = !earned.has(id);
    earned.add(id);
    try {
      localStorage.setItem(key, JSON.stringify([...earned]));
    } catch {
      local = false;
    }
    score();
    message.textContent = fresh
      ? "Sticker earned! " + earned.size + " of " + ids.length
      : "You did it again!";
    if (fresh && earned.size === ids.length) {
      message.textContent = "All nine! The snail earned a crown.";
      if (home) dress(4);
    }
    chime(523, 659, 784, 1047);
    $(".arc-hint").hidden = true;
    $(".arc-retry").textContent = "↻ Replay";
    keys.replaceChildren(button("My stickers", showBook), button("Next game →", randomGame));
    keys.firstChild.focus({ preventScroll: true });
    if (reduce.matches) return;
    if (id === "wobbleriders") {
      art
        .querySelector('[data-moving="bike"]')
        .animate(
          [{ translate: "0 0" }, { translate: "30px -30px", rotate: "-5deg" }, { translate: "0 0" }],
          550,
        );
    }
    const prize = new Image();
    prize.src = cover(id);
    prize.alt = "";
    prize.className = "arc-prize";
    board.append(prize);
    prize.animate(
      [
        { opacity: 0, scale: ".5", rotate: "-35deg" },
        { opacity: 1, scale: "1.2", offset: 0.22 },
        { scale: "1", opacity: 1, rotate: "8deg", offset: 0.68 },
        { opacity: 0, scale: ".2", translate: "-100% -140%" },
      ],
      { duration: 1150, delay: 400, fill: "both", easing: "ease-in-out" },
    ).onfinish = () => prize.remove();
  }

  function move(i) {
    if (!current || current.won() || i == null || !Number.isInteger(i)) return;
    const before = current.draw();
    const feedback = current.move(i);
    const after = current.draw();
    message.textContent = feedback || "";
    if (before === after) {
      chime(220);
      if (!reduce.matches)
        board.animate([{ translate: "-4px" }, { translate: "4px" }, { translate: "0px" }], 150);
      return;
    }
    const positions = new Map();
    if (!reduce.matches) {
      for (const elem of art.querySelectorAll("[data-moving]"))
        positions.set(elem.dataset.moving, elem.getBoundingClientRect());
      if (id === "paperflock") {
        const bird = art.querySelector('[data-key="' + i + '"]');
        bird.style.pointerEvents = "none";
        board.querySelector("svg").append(bird);
        bird.animate(
          [{ translate: "0" }, { translate: "150px -155px", rotate: "-15deg", opacity: 0 }],
          450,
        ).onfinish = () => bird.remove();
      }
    }
    art.innerHTML = after;
    for (const el of art.querySelectorAll("[data-moving]")) {
      const old = positions.get(el.dataset.moving);
      if (!old) continue;
      const now = el.getBoundingClientRect();
      const ratio = 360 / board.clientWidth;
      el.animate(
        [
          { translate: (old.x - now.x) * ratio + "px " + (old.y - now.y) * ratio + "px" },
          { translate: "0 0" },
        ],
        { duration: current.won() ? 450 : 220, easing: "ease-out" },
      );
    }
    if (current.won()) celebrate();
    else chime([523, 659, 784, 880][i % 4]);
  }

  // The drawing and the keyboard-accessible buttons use the same game rules.
  function point(event) {
    const rect = board.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) * 360) / rect.width,
      y: ((event.clientY - rect.top) * 204) / rect.height,
    };
  }
  board.onpointerdown = (event) => {
    if (!event.isPrimary || event.button !== 0 || current.won()) return;
    const key = event.target.closest("[data-key]")?.dataset.key;
    pointer = { ...point(event), key: key === undefined ? null : Number(key), id: event.pointerId };
    board.setPointerCapture(event.pointerId);
  };
  board.onpointermove = (event) => {
    if (pointer?.id !== event.pointerId || current.won() || !["cast", "vaultbreaker"].includes(id)) return;
    const p = point(event);
    if (!pointer.dragging && Math.hypot(p.x - pointer.x, p.y - pointer.y) < 4) return;
    pointer.dragging = true;
    const next = current.gesture(p);
    if (next === pointer.last || (id === "vaultbreaker" && next === 2)) return;
    pointer.last = next;
    move(next);
  };
  board.onpointerup = (event) => {
    if (pointer?.id !== event.pointerId) return;
    const start = pointer;
    pointer = null;
    if (start.dragging) return;
    const p = point(event);
    move(start.key ?? current.gesture?.({ ...p, dx: p.x - start.x, dy: p.y - start.y }));
  };
  board.onpointercancel = () => (pointer = null);
  modal.onkeydown = (event) => {
    if (!current || current.won() || event.altKey || event.ctrlKey || event.metaKey) return;
    const arrows = {
      firstflight: [null, 0, null, 1],
      snowpark: [0, 1, 2],
      drifter: [0, 1, 2],
      vaultbreaker: [0, 2, 1],
      cast: [0, null, 1],
      foldport: [0, null, 1],
    };
    const i = arrows[id]?.[["ArrowLeft", "ArrowUp", "ArrowRight", "ArrowDown"].indexOf(event.key)];
    if (i != null) {
      event.preventDefault();
      move(i);
    }
  };

  const accessories = [
    "",
    '<path fill="#188666" d="M-8 8 Q-18-83 89-104Q60-76 8 9Z"/><path fill="#84ce51" d="M0-22Q-105-6-115-110Q-18-123 0-22M6-39Q31-160 133-127Q118-43 6-39"/>',
    '<path fill="#fa6d68" stroke="#c84442" stroke-width="7" d="M0-28Q-162-163-125 4Q-120 84 0 0Q138 88 132 4Q149-162 0-28"/><circle fill="#ffa190" cy="-15" r="36"/>',
    '<path fill="#8966e5" d="M-96 6L-28-176 92 6Q0 42-96 6Z"/><path d="M-68-43L38-74M-42-105L4-121" stroke="#ffc337" stroke-width="23"/><circle fill="#ff7d69" cx="-28" cy="-176" r="30"/>',
    '<path fill="#ffcb32" stroke="#dc8320" stroke-width="9" d="M-96 15L-126-110-53-67 0-150 53-67 126-110 96 15Q0 39-96 15Z"/><path fill="#e55656" d="M0-80L25-45 0-10-25-45Z"/>',
  ];
  let outfit = 0;
  function dress(n) {
    outfit = n;
    $("#outfit").innerHTML = accessories[n];
    $(".dress").setAttribute(
      "aria-label",
      "Dress up the snail. Current look • " + ["Original", "Sprout", "Bow", "Party hat", "Crown"][n],
    );
    if (!reduce.matches) $(".snail svg").animate([{ scale: ".92" }, { scale: "1.04" }, { scale: "1" }], 310);
  }
  function challengeButton(action) {
    const b = button("Mini challenge", action, "mini-launch");
    b.setAttribute("aria-haspopup", "dialog");
    b.insertAdjacentHTML(
      "afterbegin",
      '<svg width="21" height="21" viewBox="0 0 24 24" aria-hidden="true"><path d="M7 5h10c5 0 8 15 4 15l-5-4H8l-5 4C-1 20 2 5 7 5Z M5 10h5M7.5 7.5v5M15 11h.2M18 9h.2" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>',
    );
    return b;
  }

  if (home) {
    $(".dress").hidden = false;
    $(".dress").onclick = () => {
      dress((outfit + 1) % (earned.size === ids.length ? 5 : 4));
      chime(523, 659 + outfit * 55);
    };
    if (earned.size === ids.length) dress(4);
    const watch = $(".watch-preview");
    const launch = challengeButton(() => play(watch.dataset.game));
    const sync = () => (launch.hidden = !ids.includes(watch.dataset.game));
    watch.before(launch);
    sync();
    new MutationObserver(sync).observe(watch, { attributes: true, attributeFilter: ["data-game"] });
  }
  const shelf = $(".shelf");
  const catalog = $(".game-grid");
  if (shelf || catalog) {
    const banner = document.createElement("section");
    banner.className = "arc-banner";
    banner.innerHTML = `<div class="arc-fan" aria-hidden="true">
      ${["paperflock", "colorville", "drifter"].map((slug) => `<img src="${cover(slug)}" loading="lazy" alt="">`).join("")}
      </div><div><h2>Pocket arcade<span>.</span></h2><p>Nine tiny challenges. Nine stickers to collect.</p></div>`;
    const actions = document.createElement("div");
    actions.append(
      button("Play a random one", randomGame, "arc-random"),
      button("My stickers", showBook, "open-book"),
    );
    banner.append(actions);
    if (shelf) shelf.after(banner);
    else $(".game-tools").before(banner);
  }
  function attach(icon, parent) {
    const slug = icon.src.split("/").at(-2);
    if (!ids.includes(slug)) return;
    const b = challengeButton(() => play(slug));
    b.setAttribute("aria-label", "Mini challenge for " + pocketGames[slug]().title);
    parent.append(b);
  }
  if (catalog) for (const img of catalog.querySelectorAll("img")) attach(img, img.closest("li"));
  if ($(".game-icon")) attach($(".game-icon"), $(".store-buttons"));
  score();
  window.addEventListener("pageshow", () => {
    restore();
    score();
  });
})();
