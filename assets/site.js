const calm = matchMedia("(prefers-reduced-motion: reduce)");
// The workshop and the header operate the same lights for this tab.
function setupLights() {
  const contact = document.querySelector(".site-header .nav-contact");
  if (!contact) return;
  let buttons = document.querySelector(".extras");
  if (!buttons) {
    buttons = document.createElement("div");
    buttons.className = "header-actions";
    contact.replaceWith(buttons);
    buttons.append(contact);
  }
  const lamp = document.createElement("button");
  lamp.className = "lamp";
  lamp.setAttribute("aria-label", "Night mode");
  lamp.innerHTML = `<svg aria-hidden="true" width="24" height="24" viewBox="0 0 24 24">
    <g class="moon">
      <path d="M10 3a9.5 9.5 0 1 0 11 12A8 8 0 0 1 10 3Z" fill="#ffcb57" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/>
      <path d="M17 1q.4 4 4 4-3.6.2-4 4-.4-3.8-4-4 3.6 0 4-4M22 7l.7 2 1.3.5-1.3.5-.7 2-.6-2-1.4-.5 1.4-.5Z" fill="currentColor"/>
    </g>
    <g class="sun" fill="#ffce66" stroke="#ffce66" stroke-width="2" stroke-linecap="round">
      <circle cx="12" cy="12" r="4.5"/><path d="M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M20 4l-1.5 1.5m-13 13L4 20"/>
    </g></svg>`;
  buttons.prepend(lamp);
  const workshop = document.querySelector(".lights");
  const theme = document.querySelector("meta[name=theme-color]");
  const daylight = theme?.content;
  const root = document.documentElement;
  function set(night, source) {
    root.classList.toggle("night", night);
    lamp.setAttribute("aria-pressed", String(night));
    lamp.title = night ? "Bring back the sunshine" : "Turn out the lights";
    if (theme) theme.content = night ? "#11233b" : daylight;
    if (workshop) {
      workshop.replaceChildren(lamp.firstChild.cloneNode(true), night ? "Wake the crew" : "Lights out");
    }
    if (source) {
      try { sessionStorage.setItem("pionachi-night", String(night)); } catch { /* Page only */ }
    }
    document.dispatchEvent(new CustomEvent("studio-light", {detail:{night,source}}));
  }
  function restore() {
    try { set(sessionStorage.getItem("pionachi-night") === "true"); }
    catch { set(false); }
  }
  restore();
  window.addEventListener("pageshow", event => { if (event.persisted) restore(); });
  lamp.onclick = () => set(!root.classList.contains("night"), "header");
  if (workshop) workshop.onclick = () => set(!root.classList.contains("night"), "workshop");
}
setupLights();

const menu = document.querySelector(".menu-toggle");
if (menu) {
  menu.hidden = false;
  const setMenu = open => menu.setAttribute("aria-expanded", String(open));
  menu.addEventListener("click", () => setMenu(menu.getAttribute("aria-expanded") !== "true"));
  document.addEventListener("click", event => {
    if (!menu.contains(event.target)) setMenu(false);
  });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && menu.getAttribute("aria-expanded") === "true") {
      setMenu(false);
      menu.focus();
    }
  });
  document.addEventListener("focusin", event => {
    if (!event.target.closest(".site-header")) setMenu(false);
  });
}

const snail = document.querySelector(".snail");
if (snail) {
  snail.addEventListener("click", () => {
    if (calm.matches) {
      snail.animate([{opacity: .65}, {opacity: 1}], 220);
      return;
    }
    snail.animate([
      { transform: "none" },
      { transform: "scale(1.06,.91)", offset: .15 },
      { transform: "translateY(-17%) rotate(8deg)", offset: .47 },
      { transform: "scale(1.04,.95)", offset: .85 },
      { transform: "none" }
    ], { duration: 650, easing: "ease-in-out" });
  });
}

const shelf = document.querySelector(".shelf");
if (shelf) {
  const controls = document.querySelector(".controls");
  controls.hidden = false;
  function move(direction) {
    const [first, second] = shelf.children;
    const step = second.offsetLeft - first.offsetLeft;
    const end = shelf.scrollWidth - shelf.clientWidth;
    let left = shelf.scrollLeft + direction * step;
    if (direction === 1 && shelf.scrollLeft >= end - 2) left = 0;
    if (direction === -1 && shelf.scrollLeft <= 2) left = end;
    shelf.scrollTo({left, behavior: calm.matches ? "instant" : "smooth"});
  }
  controls.firstElementChild.addEventListener("click", () => move(-1));
  controls.lastElementChild.addEventListener("click", () => move(1));
}

const tools = document.querySelector(".game-tools");
if (tools) {
  const search = tools.querySelector("input");
  const platform = tools.querySelector("select");
  const surprise = tools.querySelector(".surprise");
  const status = tools.nextElementSibling;
  const games = [...document.querySelectorAll(".game-grid li")];
  // Preview the game first on mobile. Direct campaign links still open the store.
  for (const game of games) game.querySelector("a").search = "?stay";
  function filterGames() {
    const query = search.value.trim().toLowerCase();
    let count = 0;
    for (const game of games) {
      game.hidden = !game.textContent.toLowerCase().includes(query) ||
        (platform.value !== "" && !game.dataset.platforms.split(" ").includes(platform.value));
      if (!game.hidden) count++;
    }
    surprise.disabled = count === 0;
    status.textContent = count ? count + (count === 1 ? " game" : " games")
      : "No games found. Try another search or platform.";
  }
  search.addEventListener("input", filterGames);
  platform.addEventListener("change", filterGames);
  window.addEventListener("pageshow", filterGames);
  surprise.addEventListener("click", () => {
    const choices = games.filter(game => !game.hidden);
    choices[Math.floor(Math.random() * choices.length)].querySelector("a").click();
  });
  tools.hidden = false;
  filterGames();
}

// Match only the chosen cover across documents. Links and browser history stay native.
if ("onpageswap" in window && "onpagereveal" in window) {
  function matchCover(transition, otherURL) {
    if (!transition || !otherURL || calm.matches) return;
    const slug = new URL(otherURL).pathname.match(/^\/g\/([a-z0-9-]+)\/?$/)?.[1];
    const cover = slug && document.querySelector(
      `.shelf img[src$="/${slug}/icon.webp"], .game-card-icon[src$="/${slug}/icon.webp"], .next-stops img[src$="/${slug}/icon.webp"]`
    );
    // A related game may be linked back at the bottom of the arriving page.
    // Only the on-screen cover should take part in the transition.
    const image = [cover, document.querySelector("img.game-icon")].find(candidate => {
      const box = candidate?.getBoundingClientRect();
      return box && box.bottom > 0 && box.top < innerHeight && box.left < innerWidth && box.right > 0;
    });
    if (!image) return;
    image.style.viewTransitionName = "game-cover";
    transition.finished.finally(() => image.style.removeProperty("view-transition-name"));
  }
  window.addEventListener("pageswap", event => matchCover(event.viewTransition, event.activation?.entry?.url));
  window.addEventListener("pagereveal", event => matchCover(event.viewTransition, window.navigation?.activation?.from?.url));
}

// Bring a dressed-up snail along to the catalog and game pages.
if (document.querySelector(".game-grid, .game-hero")) {
  const footer = document.querySelector(".site-footer .wrap");
  function bringSnail() {
    try {
      footer.querySelector(".homeward")?.remove();
      const avatar = sessionStorage.getItem("snail-avatar");
      if (!avatar?.startsWith("data:image/png;base64,")) return;
      const home = document.createElement("a");
      home.className = "homeward";
      home.href = "/";
      const image = new Image(64, 68);
      image.src = avatar;
      image.alt = "";
      home.append(image, "Take " + (sessionStorage.getItem("snail-name") || "me") + " home");
      footer.prepend(home);
    } catch { /* A regular footer works without session storage. */ }
  }
  window.addEventListener("pageshow", bringSnail);
}
