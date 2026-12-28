// The shelf, finder, studio postcards and game pages share a single on-demand player.
const previews = (() => {
  const root = new URL("studio/", document.currentScript.src);
  const games = {
    firstflight: ["First Flight", "#8cd9ff", "An owl glides across snow before two birds fly through hoops in a park and a busy street."],
    vaultbreaker: ["Vault Breaker", "#ffc452", "Sliding blocks, steering a laser and matching a combination unlock a jade figurine."],
    cast: ["CAST: Shadow Theatre", "#c5a1fa", "Moving a paper cutout casts two shadows that let a little fox cross the stage."],
    colorville: ["Colorville", "#ff997a", "Paints mix to match a shade of green, then a little robot gets a fresh coat."],
    snowpark: ["Snow Park", "#7fd5ee", "A sled weaves past other racers and launches over a snowy jump."],
    wobbleriders: ["Wobble Riders", "#64daca", "A rider balances on a bike over the water and launches off the track."],
    foldport: ["Foldport", "#ffad82", "Folding a street map brings the delivery robot closer to the mailbox."],
    paperflock: ["Paper Flock", "#f7a9d3", "Paper birds leave the folded layers one by one to clear the board."],
    drifter: ["Drifter", "#77a1fa"],
  };
  const has = slug => !!games[slug]?.[2] && !!window.HTMLDialogElement;
  const cinema = document.createElement("dialog");
  cinema.id = "cinema";
  cinema.setAttribute("aria-labelledby", "film-title");
  cinema.innerHTML = `
    <button class="close" aria-label="Close clip">×</button>
    <video playsinline controls muted preload="none" aria-describedby="film-description"></video>
    <p id="film-description" class="sr-only"></p>
    <a id="film-title"></a>`;
  const film = cinema.querySelector("video");
  const title = cinema.querySelector("a");
  const icon = document.querySelector(".game-icon");
  document.body.append(cinema);
  cinema.querySelector(".close").onclick = () => cinema.close();
  cinema.addEventListener("close", () => {
    if (cinema.open) return;
    film.pause();
    film.removeAttribute("src");
    film.removeAttribute("poster");
    film.load();
  });
  function show(slug) {
    const [name, , description] = games[slug];
    title.textContent = icon ? name : name + " ↗";
    if (!icon) title.href = `/g/${slug}/?stay`;
    cinema.querySelector("p").textContent = description;
    film.poster = new URL(slug + "-poster.webp", root);
    film.src = new URL(slug + ".mp4", root);
    cinema.showModal();
    film.play().catch(() => { /* Native controls are available. */ });
  }

  if (icon?.src) {
    const slug = icon.src.split("/").at(-2);
    if (games[slug]) {
      const hero = document.querySelector(".game-hero");
      hero.style.setProperty("--wash", games[slug][1]);
      hero.classList.add("featured-game");
      const button = document.createElement("button");
      button.className = "game-preview";
      button.setAttribute("aria-haspopup", "dialog");
      if (has(slug)) {
        button.textContent = "▶  Watch clip";
        button.onclick = () => show(slug);
      } else {
        button.textContent = "View screenshots";
        button.onclick = () => document.querySelector(".shot-open")?.click();
      }
      if (window.HTMLDialogElement && (has(slug) || document.querySelector(".shot"))) {
        hero.querySelector(".store-buttons").append(button);
      }
    }
  }

  const canPeek = matchMedia("(hover: hover) and (prefers-reduced-motion: no-preference)");
  for (const link of document.querySelectorAll(".shelf a")) {
    const slug = link.querySelector("img").src.split("/").at(-2);
    if (!games[slug]) continue;
    const item = link.parentElement;
    if (has(slug)) {
      const button = document.createElement("button");
      button.className = "clip-button";
      button.setAttribute("aria-label", "Watch " + games[slug][0] + " clip");
      button.setAttribute("aria-haspopup", "dialog");
      button.append(document.querySelector(".watch svg").cloneNode(true));
      button.onclick = () => show(slug);
      link.after(button);
    }

    // Only fetch the small silent crop on deliberate hover. Taps keep their normal action.
    let timer, peek;
    function stop() {
      clearTimeout(timer);
      peek?.pause?.();
      peek?.remove();
      peek = null;
    }
    item.addEventListener("pointerenter", event => {
      if (event.pointerType !== "mouse" || !canPeek.matches || navigator.connection?.saveData) return;
      timer = setTimeout(() => {
        if (slug === "drifter") {
          peek = new Image();
          peek.alt = "";
          peek.src = "g/drifter/shot-2.webp";
        } else {
          peek = document.createElement("video");
          peek.muted = peek.playsInline = true;
          peek.src = new URL(slug + "-peek.mp4", root);
          const current = peek;
          const finish = () => { if (peek === current) stop(); };
          peek.onended = finish;
          peek.play().catch(finish);
        }
        peek.className = "cover-peek";
        peek.setAttribute("aria-hidden", "true");
        item.insertBefore(peek, link.nextSibling);
      }, 320);
    });
    item.addEventListener("pointerleave", stop);
    item.addEventListener("click", stop);
  }
  return { has, show };
})();
