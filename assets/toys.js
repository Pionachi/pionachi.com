const studioToys = (() => {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  // Positions in the shared toy sheet, descriptive button labels and optional sound cues.
  const toys = {
    firstflight: ["0 0", "First Flight • Call the flock", [784, 1047, 988, 1319]],
    colorville: ["50% 0", "Colorville • Change the paint color", [523, 784]],
    paperflock: ["100% 0", "Paper Flock • Send the crane soaring", [659, 880, 1175]],
    drifter: ["0 50%", "Drifter • Take the car for a spin", [196, 262, 330]],
    snowpark: ["50% 50%", "Snow Park • Send the sled down the hill", [1047, 880, 659, 523]],
    wobbleriders: ["100% 50%", "Wobble Riders • Jump the bike", [262, 392, 523]],
    cast: ["0 100%", "CAST • Make a fox shadow", [392, 494, 587]],
    vaultbreaker: ["50% 100%", "Vault Breaker • Spin the dial", [659, 784, 988, 1319]],
    foldport: ["100% 100%", "Foldport • Send the letter flying", [587, 740, 880]],
  };
  const icon = document.querySelector("img.game-icon");
  if (icon) {
    const slug = icon.src.split("/").at(-2);
    if (!Object.hasOwn(toys, slug)) return;
    const holder = document.createElement("div");
    holder.className = "game-emblem";
    const button = document.createElement("button");
    button.dataset.toy = slug;
    icon.replaceWith(holder);
    holder.append(icon, button);
  }
  const road = document.querySelector(".joyride");
  if (road) road.hidden = false;

  // A visitor above a cover is a separate button. The cover itself always opens the game.
  const shelf = document.querySelector(".shelf");
  if (shelf) {
    for (const link of shelf.querySelectorAll("a")) {
      const slug = link.querySelector("img").src.split("/").at(-2);
      if (!Object.hasOwn(toys, slug)) continue;
      const guest = document.createElement("button");
      guest.dataset.toy = slug;
      link.before(guest);
    }
  }

  // Each visitor takes one look over the cover as it enters the shelf.
  if (shelf && "IntersectionObserver" in window) {
    let turn = 0;
    const arrivals = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting || entry.intersectionRatio < .75) continue;
        const visitor = entry.target;
        arrivals.unobserve(visitor);
        if (reduced.matches) continue;
        visitor.style.setProperty("--pause", (turn++ % 4) * 340 + "ms");
        visitor.classList.add("peeking");
        visitor.addEventListener("animationend", () => visitor.classList.remove("peeking"), {once: true});
      }
    }, {threshold: .75});
    shelf.querySelectorAll("[data-toy]").forEach(button => arrivals.observe(button));
  }

  const paint = ["#f47d6a", "#9981de", "#2ab59d", "#55a3ea", "#ffb837"];
  let color = 0;
  function repaint(index = color % paint.length) {
    color = index + 1;
    const shade = paint[index];
    const stroke = document.querySelector("#welcome path");
    if (stroke) {
      const body = document.querySelector("#snail-body");
      if (index === paint.length - 1) body.removeAttribute("filter");
      else {
        const channels = shade.match(/[a-f0-9]{2}/gi).map((hex) => parseInt(hex, 16) / 255);
        const rows = channels.map((c) => [c, 0, 1 - c, 0, 0].join(" "));
        document.querySelector("#pigment").setAttribute("values", rows.join(" ") + " 0 0 0 1 0");
        body.setAttribute("filter", "url(#repaint)");
      }
      stroke.style.fill = shade;
      document.querySelector(".scene").dataset.paint = index;
      document.documentElement.style.setProperty("--shell", shade);
      try { sessionStorage.setItem("snail-color", String(index)); } catch { /* Page only */ }
      document.querySelectorAll(".trail circle").forEach((dot) => (dot.style.fill = shade));
      document.dispatchEvent(new CustomEvent("shell-painted", {detail: index}));
    } else {
      icon.style.boxShadow = "0 0 0 6px " + shade + ", 0 12px 28px " + shade + "55";
      document.querySelector(".game-hero h1").style.textDecoration = "underline 5px " + shade;
    }
  }
  if (!icon) {
    try {
      const saved = sessionStorage.getItem("snail-color");
      if (saved !== null && paint[Number(saved)]) repaint(Number(saved));
    } catch { /* Use the original gold. */ }
  }

  function react(button) {
    const name = button.dataset.toy;
    const art = button.firstElementChild;
    const fromShelf = shelf?.contains(button);
    document.dispatchEvent(new CustomEvent("toy-note", { detail: toys[name][2] }));
    if (name === "colorville") repaint();
    button.dispatchEvent(new CustomEvent("toy-play", {bubbles: true, detail: name}));
    if (reduced.matches) {
      button.classList.toggle("touched");
      return;
    }
    // Use document coordinates so effects stay attached to the artwork during scrolling.
    const bounds = art.getBoundingClientRect();
    const x = bounds.left + bounds.width / 2;
    const y = bounds.top + scrollY + bounds.height / 2;
    const size = button.offsetWidth;
    const width = document.documentElement.clientWidth;
    const layer = document.createElement("div");
    layer.className = "toy-fx";
    layer.setAttribute("aria-hidden", "true");
    layer.style.height = document.documentElement.scrollHeight + "px";
    document.body.append(layer);
    const running = [];
    let endTime = 0;
    function animate(target, frames, duration, delay = 0, easing = "ease-in-out") {
      const motion = target.animate(frames, {
        duration,
        delay,
        easing,
        fill: target === art ? "backwards" : "both",
      });
      endTime = Math.max(endTime, duration + delay);
      running.push(motion);
    }
    function particle(type, diameter, px = x, py = y) {
      const piece = document.createElement("span");
      piece.className = type;
      piece.style.cssText = "width:" + diameter + "px;left:" + px + "px;top:" + py + "px";
      layer.append(piece);
      return piece;
    }
    // Moving toys leave the real button in the tab order and never intercept a link on their path.
    function travel(frames, duration) {
      const copy = particle("toy-art", size);
      copy.style.setProperty("--cell", toys[name][0]);
      art.style.visibility = "hidden";
      animate(copy, frames, duration);
    }
    const pose = (dx, dy, angle = 0, scale = 1, alpha = 1) => ({
      transform: "translate(" + dx + "px," + dy + "px) rotate(" + angle + "deg) scale(" + scale + ")",
      opacity: alpha,
    });
    function burst(type, count, distance, px = x, py = y) {
      for (let i = 0; i < count; i++) {
        const a = Math.PI * (1.05 + (0.9 * i) / (count - 1));
        const dx = Math.cos(a) * distance;
        const dy = (Math.sin(a) - 0.2) * distance;
        const p = particle(type, type === "coin" ? 19 : 7 + Math.random() * 13, px, py);
        if (type === "paint") {
          p.style.background = paint[i % paint.length];
          p.style.borderRadius = "56% 44% 34% 66%";
        }
        if (type === "heart") p.textContent = "♥";
        animate(
          p,
          type === "coin" ? [
            pose(0, 0, 0, .25, 0), pose(dx * .65, dy, 90), pose(dx, 50, 180),
            pose(dx * 1.12, 5, 250), pose(dx * 1.25, 50, 300), pose(dx * 1.4, 32, 360, .7, 0),
          ] : [pose(0, 0, 0, 0.35, 0), pose(dx * 0.7, dy, 90), pose(dx, dy + distance * 0.64, 200, 0.55, 0)],
          type === "coin" ? 1450 : 730,
          i * 24,
        );
      }
    }
    const pop = () =>
      animate(art, [pose(0, 0), pose(0, 4, -10, 0.8), pose(0, -8, 12, 1.14), pose(0, 0)], 450);
    const reach = Math.min(width * 0.65, 580);
    switch (name) {
      case "firstflight": {
        pop();
        const perch = document.querySelector(".site-header .brand")?.getBoundingClientRect();
        const direction = x > width / 2 ? -1 : 1;
        for (let i = 0; i < 6; i++) {
          const bird = particle("flock-bird", size * (0.6 + (i % 3) * 0.15));
          bird.style.backgroundPosition = (i % 3) * 50 + "% " + Math.floor(i / 3) * 100 + "%";
          const dx = direction * reach,
            dy = ((i % 3) - 1) * size;
          if (i === 0 && perch) {
            const px = perch.right - size * .22 - x;
            const py = Math.max(size * .28, perch.top) + scrollY - y;
            animate(bird, [
              pose(0, 0, 0, .2, 0), pose(px * .5, py + size * .28, -15),
              pose(px, py), pose(px, py, 12), pose(px, py),
              pose(width * .69 - x, py + size * .38, 8, .7),
              pose(width + size - x, py - size, -12, .55, 0),
            ], 2560);
            continue;
          }
          animate(
            bird,
            [
              pose(0, 0, 0, 0.2, 0),
              pose(dx * 0.25, dy - 45, -12),
              pose(dx * 0.63, dy + 35, 9),
              pose(dx, dy - 95, -12, 0.74, 0),
            ],
            1680,
            140 * i,
          );
        }
        break;
      }
      case "colorville": {
        pop();
        burst("paint", 12, size * 1.25);
        const line = document.querySelector("#welcome svg");
        const target = document.querySelector(fromShelf ? "#our-games" : "#welcome span, .game-hero h1");
        if (target) {
          const box = target.getBoundingClientRect();
          const spotX = box.left + box.width * .9;
          const spotY = box.bottom + scrollY + 8;
          const blob = particle("paint-drop", 22);
          blob.style.background = paint[color - 1];
          const dx = spotX - x, dy = spotY - y;
          animate(blob, [pose(0,0), pose(dx * .46, Math.min(dy,0) - 66), pose(dx,dy), pose(dx,dy,0,.4,0)], 640);
          for (let i = 0; i < 9; i++) {
            const splash = particle("paint-drop", i ? 6 + Math.random() * 9 : 22, spotX, spotY);
            splash.style.background = paint[color - 1];
            const mark = pose(i ? Math.cos(i * 2.4) * (13 + 5 * i) : 0, i ? Math.sin(i * 2.4) * 18 : 0, i * 20);
            animate(splash, [pose(0,0,0,0,0), {...mark,offset:.16}, {...mark,offset:.73}, {...mark,opacity:0}], 1550, 430);
          }
        }
        if (line) animate(line, [{ clipPath: "inset(0 100% 0 0)" }, { clipPath: "inset(0)" }], 460);
        break;
      }
      case "paperflock": {
        const dx = x > width / 2 ? -reach * 0.62 : reach * 0.62;
        const landing = document.querySelector(fromShelf ? "#pace-title" : "#our-games, .shots");
        const box = landing?.getBoundingClientRect();
        for (let i = 0; i < 3; i++) {
          const friend = particle("toy-art", size * (.42 + i * .09));
          friend.style.setProperty("--cell", toys[name][0]);
          friend.style.filter = "hue-rotate(" + (i + 1) * 75 + "deg)";
          if (box) {
            const tx = box.left + box.width * (.35 + i * .24) - x;
            const ty = box.top + scrollY - y - 20;
            animate(friend, [
              pose(0,0,0,.3,0), pose(dx * .58,-size * .8,18),
              pose(tx * .8,ty * .42,-22), pose(tx,ty,10), pose(tx,ty,-7),
              pose(tx + 110,ty - 90,5,.6,0),
            ], 2140, i * 165);
            continue;
          }
          animate(friend, [
            pose(0, 0, 0, .2, 0), pose(dx * .7, -size * (1 + i * .5), -6),
            pose(dx * 1.4, -size * (.4 + i * .6), 10), pose(dx * 2, -size * 2.5, -16, .5, 0),
          ], 1840, i * 185);
        }
        travel(
          [
            pose(0, 0),
            pose(dx * 0.34, -size, 12),
            pose(dx, -size * 1.6, -14),
            pose(dx * 1.04, -size * 0.35, -32, 0.8),
            pose(dx * 0.53, size * 0.25, -12, 0.9),
            pose(0, 0),
          ],
          1720,
        );
        burst("spark", 7, size * 0.8);
        break;
      }
      case "drifter":
      case "wobbleriders": {
        const bike = name === "wobbleriders";
        if (road && !fromShelf) {
          // The bike jumps over the snail. The snail has to jump over the car.
          const visitor = road.querySelector(".spectator");
          animate(visitor, [
            {opacity: 0, transform: "translate(-65%,30%) scale(.6)"},
            {opacity: 1, transform: "translate(-24%,0)", offset: .18},
            {opacity: 1, transform: bike ? "rotate(-12deg)" : "translateY(-127%) rotate(-24deg)", offset: .43},
            {opacity: 1, transform: "translate(16%,0)", offset: .67},
            {opacity: 0, transform: "translate(60%,20%) scale(.65)"},
          ], bike ? 1920 : 1460);
        }
        const frames = [];
        const track = !fromShelf && road ? road.querySelector("path") : null;
        const pathLength = track?.getTotalLength();
        const box = track?.ownerSVGElement.getBoundingClientRect();
        // Start at the parked position, roll off one edge, and return from the other.
        const start = track ? (x - box.left) / box.width : x / width;
        for (let i = 0; i <= 100; i++) {
          const t = i / 100;
          const u = start + (bike ? -1 : 1) * t;
          const pct = (u + 1) % 1;
          const point = track?.getPointAtLength(pathLength * pct);
          const dx = track ? box.left + (point.x * box.width) / 1000 - x : (pct - start) * width;
          const dy = track ? box.top + scrollY + (point.y * box.height) / 75 - y
            : Math.sin(t * Math.PI * 2) * size * .55;
          const jump = bike ? Math.max(0, Math.sin((t - 0.11) * Math.PI * 1.8)) : 0;
          const tilt = bike ? jump * 27 - 360 * Math.min(1, Math.max(0, (t - .19) / .39)) : Math.sin(t * 4 * Math.PI) * 12;
          const alpha = Math.min(1, Math.min(pct, 1 - pct) * 16);
          const frame = pose(dx, dy - jump * size * 0.92, tilt, 1, alpha);
          if (bike) frame.transform += " scaleX(-1)";
          frame.offset = t;
          frames.push(frame);
          if (!bike && i % 3 === 0 && pct > .1 && pct < .92) {
            const tracks = particle("skid", size * .38, x + dx, y + dy + size * .22);
            tracks.style.rotate = tilt + "deg";
            animate(tracks, [{opacity: 0}, {opacity: .52, offset: .08}, {opacity: .38}, {opacity: 0}], 1450,
              // Invert the car's acceleration so the tracks appear behind it.
              (t < .5 ? Math.sqrt(t / 2) : 1 - Math.sqrt((1 - t) / 2)) * 1460);
          }
        }
        // Fade the wrap between road edges to avoid a streak across the page.
        const seam = frames.findIndex((_, i) => (bike ? start - i / 100 < 0 : start + i / 100 >= 1));
        if (seam > 0) frames[seam - 1].opacity = frames[seam].opacity = 0;
        travel(frames, bike ? 1920 : 1460);
        burst("puff", 6, 46, x + (bike ? 1 : -1) * size * 0.42, y + size * 0.25);
        break;
      }
      case "snowpark": {
        const heading = document.querySelector(fromShelf ? "#our-games" : "#pace-title, .game-hero h1");
        // The heading element spans its column. Only snow on the lettering.
        if (heading) {
          const range = document.createRange();
          range.selectNodeContents(heading.firstChild);
          const title = range.getBoundingClientRect();
          const edge = title.top + scrollY + title.height * .14;
          const cap = particle("snowcap", Math.min(title.width, 310), title.left + title.width / 2, edge + 6);
          cap.innerHTML = `<svg viewBox="0 0 300 30" preserveAspectRatio="none">
            <path fill="#e1f8ff" stroke="#b8e0f2" stroke-width="2" d="M2 20Q0 12 19 12Q34 -1 56 8Q76 4 85 10Q99 6 118 11Q136 1 154 9Q177 -3 198 9Q213 3 227 9Q248 0 263 10Q285 5 298 18Q290 23 267 19Q262 32 254 20Q209 18 192 22Q190 32 181 21Q158 18 135 21Q108 17 79 20Q74 35 67 19Q37 17 2 20Z"/>
            <path fill="#fff" d="M6 18Q23 10 34 12Q47 4 60 12Q80 8 101 14Q139 16 154 11Q176 0 197 12Q212 6 229 12Q241 4 260 12Q280 8 296 17Q180 13 6 18"/>
          </svg>`;
          animate(cap, [{scale:"1 0",opacity:0}, {scale:"1 1",opacity:1,offset:.22},
            {scale:"1 1",opacity:1,offset:.78}, {scale:"1 0",opacity:0}], 3270, 480);
          for (let i = 0; i < 18; i++) {
            const flake = particle("snow", 6 + Math.random() * 7, title.left + Math.random() * title.width, edge);
            animate(flake, [
              pose(-22, -140, 0, .5, 0), pose(15, -84), pose(0, 5), pose(0, 5), pose(22, 94, 0, .8, 0),
            ], 1900, Math.random() * 570);
          }
        }
        const dx = x > width / 2 ? -reach * 0.9 : reach * 0.9;
        const glide = [
          pose(0, 0),
          pose(-dx * 0.07, -15, -18),
          pose(dx * 0.32, 40, 18),
          pose(dx * 0.74, 85, -20),
          pose(dx, 146, 9, 0.5, 0),
          pose(0, -30, 0, 0.6, 0),
          pose(0, 0),
        ];
        if (dx < 0) for (const frame of glide) frame.transform += " scaleX(-1)";
        travel(glide, 1850);
        for (let i = 0; i < 38; i++) {
          const snow = particle("snow", 5 + Math.random() * 10, x + Math.random() * dx, y - 45);
          animate(
            snow,
            [pose(0, 0, 0, 1, 0), pose(15, 55), pose(-25, 160), pose(20, 290, 0, 1, 0)],
            1200 + i * 22,
            Math.random() * 480,
          );
        }
        break;
      }
      case "vaultbreaker":
        animate(art, [pose(0, 0), pose(0, 0, 185), pose(0, 0, 80), pose(0, 0, 360)], 930);
        burst("coin", 10, size * 1.7);
        break;
      case "cast": {
        const shadow = particle("toy-art shadow-fox", size);
        shadow.style.setProperty("--cell", toys.cast[0]);
        const follow = event => {
          const offset = Math.max(-1, Math.min(1, (event.clientX - x) / size));
          shadow.style.translate = `calc(-50% + ${offset * size * .8}px) -50%`;
          shadow.style.rotate = offset * 25 + "deg";
        };
        window.addEventListener("pointermove", follow, {passive: true});
        animate(
          shadow,
          [
            pose(0, 0, 0, 0.7, 0),
            pose(size * 0.46, 0, 16, 1.65, 0.23),
            pose(size * 0.76, 0, 21, 1.25, 0.22),
            pose(0, 0, 0, 1, 0),
          ],
          2360,
        );
        running.at(-1).finished.finally(() => window.removeEventListener("pointermove", follow)).catch(() => {});
        animate(art, [pose(0, 0), pose(0, -15, -12), pose(0, 0, 9), pose(0, -4, -5), pose(0, 0)], 1160);
        break;
      }
      case "foldport": {
        const inbox = document.querySelector(fromShelf ? "#our-games" : "#contact .button")?.getBoundingClientRect();
        const dx = inbox ? inbox.left + inbox.width / 2 - x : (x > width / 2 ? -reach : reach);
        const dy = inbox ? inbox.top + scrollY - y : -55;
        travel(
          [
            pose(0, 0),
            pose(dx * 0.2, -60, -20),
            pose(dx * .8, -62, -8, 0.7),
            pose(dx, dy, -36, 0.2, 0),
            pose(16, 30, 24, 0.4, 0),
            pose(0, 0),
          ],
          1530,
        );
        burst("heart", 7, size * 1.15);
        break;
      }
    }
    // A hidden tab can suspend Web Animations indefinitely while the real toy is hidden.
    return new Promise(resolve => {
      const deadline = setTimeout(finish, endTime + 120);
      function finish() {
        if (!layer.isConnected) return;
        clearTimeout(deadline);
        document.removeEventListener("visibilitychange", finish);
        window.removeEventListener("pagehide", finish);
        for (const animation of running) animation.cancel();
        layer.remove();
        art.style.visibility = "";
        resolve();
      }
      document.addEventListener("visibilitychange", finish);
      window.addEventListener("pagehide", finish);
      Promise.allSettled(running.map(animation => animation.finished)).then(finish);
    });
  }

  for (const button of document.querySelectorAll("[data-toy]")) {
    const [cell, label] = toys[button.dataset.toy];
    button.type = "button";
    button.setAttribute("aria-label", label);
    button.title = label;
    const art = document.createElement("span");
    art.className = "toy-art";
    art.style.setProperty("--cell", cell);
    button.append(art);
    button.hidden = false;
    let active = false;
    button.onclick = async () => {
      if (active) return;
      if (shelf) button.classList.remove("peeking");
      active = true;
      try {
        await react(button);
      } finally {
        active = false;
      }
    };
  }
  return {paint, repaint};
})();
