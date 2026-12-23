const calm = matchMedia("(prefers-reduced-motion: reduce)");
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
