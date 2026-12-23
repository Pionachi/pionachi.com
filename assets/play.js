(() => {
  const $ = selector => document.querySelector(selector);
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const sound = $("#sound");
  const AudioEngine = window.AudioContext || window.webkitAudioContext;
  let audio;
  sound.hidden = !AudioEngine;
  sound.onclick = async () => {
    if (sound.getAttribute("aria-pressed") === "true") {
      sound.setAttribute("aria-pressed", "false");
      return;
    }
    try {
      audio ??= new AudioEngine();
      await audio.resume();
      sound.setAttribute("aria-pressed", "true");
      chime(523, 784);
    } catch {
      sound.hidden = true;
    }
  };

  function chime(...notes) {
    if (sound.getAttribute("aria-pressed") !== "true") return;
    notes.forEach((hz, i) => {
      const t = audio.currentTime + i * .09;
      const tone = audio.createOscillator();
      const gain = audio.createGain();
      tone.frequency.value = hz;
      gain.gain.setValueAtTime(0, t);
      gain.gain.linearRampToValueAtTime(.074, t + .012);
      gain.gain.exponentialRampToValueAtTime(.0001, t + .23);
      tone.connect(gain).connect(audio.destination);
      tone.start(t);
      tone.stop(t + .24);
    });
  }

  const hunt = $("#hunt");
  const puzzle = $("#puzzle");
  const collection = $("#collection");
  const prizes = [...hunt.querySelectorAll("li")];
  const found = new Set();
  let noticeTimer;
  function updateCollection() {
    const score = found.size + "/" + prizes.length;
    $("#collection span").textContent = score;
    collection.setAttribute("aria-label", "Golden shell hunt, " + score + " found");
    $(".progress").textContent = found.size === prizes.length
      ? "You found every golden shell!" : score + " found. Follow the clues to find the rest.";
    for (const li of prizes) {
      li.classList.toggle("found", found.has(li.dataset.prize));
      li.querySelector("small").textContent = li.classList.contains("found") ? "Found" : "";
    }
  }
  function collect(key) {
    if (found.has(key)) return;
    found.add(key);
    updateCollection();
    chime(523, 659, 784, 1047);
    if (puzzle.open) {
      $("#notice").textContent = "";
      return;
    }
    $("#notice").textContent = found.size === prizes.length
      ? "All golden shells collected!" : "Golden shell found!  " + $("#collection span").textContent;
    clearTimeout(noticeTimer);
    noticeTimer = setTimeout(() => $("#notice").textContent = "", 2400);
  }
  prizes.forEach(li => li.append(document.createElement("small")));
  updateCollection();
  collection.hidden = false;
  collection.onclick = () => hunt.showModal();
  hunt.querySelectorAll("a").forEach(link => link.onclick = () => hunt.close());
  document.querySelectorAll("dialog").forEach(dialog => {
    dialog.querySelector(".close").onclick = () => dialog.close();
  });
  document.querySelectorAll("[data-shell]").forEach(button => {
    button.hidden = false;
    button.onclick = () => {
      collect(button.dataset.shell);
      button.hidden = true;
    };
  });

  const snail = $(".snail");
  const scene = $(".scene");
  const glints = $(".glints");
  let lastSpark = 0;
  function spark(x, y) {
    const star = document.createElement("i");
    star.style.left = x + "%";
    star.style.top = y + "%";
    glints.append(star);
    star.animate([{opacity: 1}, {opacity: 0, transform: "translate(-24px,12px) scale(.2) rotate(60deg)"}],
      {duration: 640, easing: "ease-out"}).onfinish = () => star.remove();
  }
  const hero = $(".hero");
  hero.addEventListener("pointermove", event => {
    if (reduced.matches || event.pointerType !== "mouse") return;
    const bounds = scene.getBoundingClientRect();
    const offset = fraction => Math.max(-1, Math.min(1, (fraction - .5) * 2)) * 5;
    const x = offset((event.clientX - bounds.left) / bounds.width);
    const y = offset((event.clientY - bounds.top) / bounds.height);
    snail.style.translate = x + "% " + y + "%";
    if (event.timeStamp - lastSpark > 105) {
      spark(18 + x * .76, 76 + y * .9);
      lastSpark = event.timeStamp;
    }
  });
  hero.onpointerleave = () => snail.style.translate = "";
  snail.addEventListener("click", () => {
    if (found.has("snail")) chime(440, 660);
    collect("snail");
    if (!reduced.matches) {
      for (let i = 0; i < 6; i++) spark(14 + i * 4, 74 - Math.sin(i * .65) * 19);
    }
  });
  if ("IntersectionObserver" in window && !reduced.matches) {
    const reveal = new IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue;
        reveal.unobserve(entry.target);
        if (!reduced.matches) entry.target.animate([
          {opacity: .6, translate: "0 20px"}, {opacity: 1, translate: "0 0"}
        ], {duration: 420, easing: "ease-out"});
      }
    });
    document.querySelectorAll("#finder .wrap, #studio > *, #contact .wrap").forEach(el => reveal.observe(el));
  }

  const groups = [
    [
      ['fledge','Fledge','Place a gust of wind to carry Pip past the rocks and into the nest.','#ceefdc',["https://play.google.com/store/apps/details?id=com.pionachi.fledge"]],
      ['colorville','Colorville','Mix a shade of paint to match a customer’s order, then brush it onto their toy.','#ffe1c9',["https://play.google.com/store/apps/details?id=com.pionachi.colorville"]],
      ['paperflock','Paper Flock','Find the folded bird that can fly away first. Free the others one by one.','#f6ddea',["https://play.google.com/store/apps/details?id=com.pionachi.paperflock"]]
    ],[
      ['foldport','Foldport','Fold the streets of a cardboard city to bring the post robot to the right mailbox.','#ffd8be',["https://play.google.com/store/apps/details?id=com.pionachi.foldport"]],
      ['twistack','Twistack','Turn the rings to drop each ball into its matching jar before the tray fills up.','#e5ddff',["https://play.google.com/store/apps/details?id=com.pionachi.twistack"]],
      ['vaultbreaker','Vault Breaker','Listen for the click as you turn the dial. Can you find the combination?','#f9dca2',["https://play.google.com/store/apps/details?id=com.pionachi.vaultbreaker", "https://apps.apple.com/app/id6836864818"]]
    ],[
      ['firstflight','First Flight','Flap over rooftops and dive under balloons on a baby bird’s first flight.','#cfeaff',["https://play.google.com/store/apps/details?id=com.pionachi.firstflight", "https://apps.apple.com/app/id6834816388"]],
      ['snowpark','Snow Park','Carve around the other sleds and time your jumps to take the lead.','#d2eef3',["https://play.google.com/store/apps/details?id=com.pionachi.snowpark"]],
      ['wobbleriders','Wobble Riders','Keep a patched-up bike on the track long enough to launch it over the sea.','#c2efe6',["https://play.google.com/store/apps/details?id=com.pionachi.wobbleriders"]]
    ]
  ];
  const paces = [...document.querySelectorAll(".paces button")];
  const choices = $(".choices");
  const shot = $("#shot");
  const viewer = $("#viewer");
  const largeShot = $("#viewer img");
  const frames = [2, 3, 1];
  let pace, selected, frame;

  function showShot(index) {
    frame = (index + frames.length) % frames.length;
    const [id, name] = groups[pace][selected];
    shot.src = `g/${id}/shot-${frames[frame]}.webp`;
    shot.alt = name + " screenshot " + (frame + 1);
    $(".media .nav span").textContent = (frame + 1) + " / " + frames.length;
    if (viewer.open) syncViewer();
  }

  function syncViewer() {
    largeShot.src = shot.src;
    largeShot.alt = shot.alt;
    $("#viewer .nav span").textContent = $(".media .nav span").textContent;
  }

  function showGame(group, index) {
    if (pace !== group) {
      pace = group;
      paces.forEach((button, i) => button.setAttribute("aria-pressed", i === pace));
      choices.replaceChildren(...groups[pace].map(([id, name], i) => {
        const button = document.createElement("button");
        const img = new Image();
        img.src = `g/${id}/icon.webp`;
        img.alt = name;
        button.append(img);
        button.onclick = () => showGame(group, i);
        return button;
      }));
    }
    selected = index;
    [...choices.children].forEach((b, i) => b.setAttribute("aria-pressed", i === index));
    const [id, name, pitch, sky, links] = groups[group][index];
    const title = document.createElement("a");
    title.href = `/g/${id}/?stay`;
    title.textContent = name;
    $(".info h3").replaceChildren(title);
    $(".info p").textContent = pitch;
    $(".media").style.setProperty("--sky", sky);
    $(".stores").replaceChildren(...links.map(url => {
      const link = document.createElement("a");
      link.href = url;
      link.textContent = url.includes("apps.apple.com") ? "App Store" : "Google Play";
      return link;
    }));
    showShot(0);
    chime(440 + 55 * index);
  }

  paces.forEach((button, i) => button.onclick = () => showGame(i, 0));
  viewer.append($(".media .nav").cloneNode(true));
  $(".zoom").onclick = () => {
    syncViewer();
    viewer.showModal();
  };
  viewer.onkeydown = event => {
    if (event.key === "ArrowLeft") showShot(frame - 1);
    if (event.key === "ArrowRight") showShot(frame + 1);
  };
  for (const panel of [$(".media"), viewer]) {
    panel.querySelector(".nav button:first-child").onclick = () => showShot(frame - 1);
    panel.querySelector(".nav button:last-child").onclick = () => showShot(frame + 1);
    const img = panel.querySelector("img");
    let start;
    img.addEventListener("touchstart", e => start = e.touches[0], {passive: true});
    img.addEventListener("touchend", e => {
      if (!start) return;
      const dx = e.changedTouches[0].clientX - start.clientX;
      if (Math.abs(dx) > Math.max(35, Math.abs(e.changedTouches[0].clientY - start.clientY))) {
        showShot(frame + (dx > 0 ? -1 : 1));
      }
      start = null;
    });
  }
  $("#surprise").onclick = () => {
    const options = groups.flatMap((games, group) => games.map((_, index) => [group, index]))
      .filter(([group, index]) => group !== pace || index !== selected);
    showGame(...options[Math.floor(Math.random() * options.length)]);
  };
  showGame(1, 0);
  $("#finder").hidden = false;

  const board = $(".board");
  const advance = $(".advance");
  const hint = $(".hint");
  const outcome = $(".outcome");
  const sides = ["up", "right", "down", "left"];
  let level = 0;
  let game;
  function drawTile(pos) {
    const tile = board.children[pos];
    const exits = game.tiles[pos];
    const fixed = exits.length === 1;
    const label = !fixed ? "Track" : pos === game.start ? "Snail" : "Star";
    const location = "Row " + (Math.floor(pos / game.size) + 1) + ", column " + (pos % game.size + 1);
    tile.setAttribute("aria-label", location + ". " + label + ", " + exits.map(d => sides[d]).join(" and "));
    // A quarter-circle links adjacent edges. Straight rails span opposite edges.
    const straight = Math.abs(exits[0] - exits[1]) === 2;
    const angle = fixed || straight || (exits[0] + 1) % 4 === exits[1] ? exits[0] : exits[1];
    const d = fixed ? "M50 0V50" : straight ? "M50 0V100" : "M50 0A50 50 0 0 0 100 50";
    tile.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true">
      <g transform="rotate(${angle * 90} 50 50)" fill="none">
        <path d="${d}" stroke="currentColor" stroke-width="29"/>
        <path d="${d}" stroke="#fff" stroke-width="4" stroke-dasharray="8 7"/>
      </g>
    </svg>`;
    if (pos === game.start) tile.innerHTML += '<img src="assets/logo.svg" alt="">';
    if (pos === game.goal) tile.innerHTML += '<span aria-hidden="true">★</span>';
  }

  function rollToStar(path) {
    const icon = board.querySelector("img");
    const start = board.children[game.start].getBoundingClientRect();
    const centers = path.map(pos => {
      const tile = board.children[pos].getBoundingClientRect();
      return [tile.x - start.x, tile.y - start.y];
    });
    const track = document.createElementNS("http://www.w3.org/2000/svg", "path");
    // Join the midpoints between tiles with a straight or a rounded turn.
    let d = "M0 0";
    for (let i = 1; i < centers.length; i++) {
      const [x, y] = centers[i - 1];
      const [nx, ny] = centers[i];
      d += ` Q${x} ${y} ${(x + nx) / 2} ${(y + ny) / 2}`;
    }
    track.setAttribute("d", d + " L" + centers.at(-1).join(" "));
    const length = track.getTotalLength();
    const frames = Array.from({length: path.length * 8 + 1}, (_, i) => {
      const point = track.getPointAtLength(i * length / (path.length * 8));
      return {transform: `translate(${point.x}px, ${point.y}px)`};
    });
    icon.animate(frames, {duration: path.length * 125, easing: "ease-in-out", delay: 160});
  }

  function updateBoard() {
    const {path, solved} = game.trace();
    [...board.children].forEach((tile, i) => {
      tile.classList.toggle("joined", path.includes(i));
      if (solved && tile.tagName === "BUTTON") tile.disabled = true;
    });
    advance.hidden = !solved;
    hint.hidden = solved;
    if (!solved) return;
    if (!reduced.matches) rollToStar(path);
    const final = level === SnailTrail.count - 1;
    outcome.textContent = final ? "All three solved! Golden shell earned." : "You reached the star!";
    advance.textContent = final ? "Play again" : "Next puzzle";
    if (final && !found.has("trail")) {
      collect("trail");
      if (found.size === prizes.length) outcome.textContent = "You solved all three and found all four shells!";
    } else {
      chime(523, 659, 784);
    }
    advance.focus({preventScroll: true});
  }

  function loadLevel(index) {
    level = index;
    game = SnailTrail.create(level);
    $(".level").textContent = `Puzzle ${level + 1} of ${SnailTrail.count}`;
    board.style.setProperty("--size", game.size);
    board.replaceChildren();
    outcome.textContent = "";
    game.tiles.forEach((exits, pos) => {
      const fixed = exits.length === 1;
      const tile = document.createElement(fixed ? "div" : "button");
      if (fixed) {
        tile.setAttribute("role", "img");
      } else {
        tile.onclick = () => {
          game.rotate(pos);
          drawTile(pos);
          if (!reduced.matches) tile.firstElementChild.animate(
            [{rotate: "-90deg"}, {rotate: "0deg"}], {duration: 155, easing: "ease-out"});
          outcome.textContent = "";
          chime(330 + 22 * (pos % 5));
          updateBoard();
        };
      }
      board.append(tile);
      drawTile(pos);
    });
    updateBoard();
  }
  hint.onclick = () => {
    const pos = game.hint();
    drawTile(pos);
    outcome.textContent = "Turned one tile along the route.";
    if (!reduced.matches) board.children[pos].animate([{background: "#ffe181"}, {background: "#fff"}], 650);
    updateBoard();
  };
  $(".restart").onclick = () => loadLevel(level);
  advance.onclick = () => {
    loadLevel((level + 1) % SnailTrail.count);
    board.querySelector("button").focus({preventScroll: true});
  };
  function play() {
    $("#notice").textContent = "";
    hunt.close();
    if (!game) loadLevel(0);
    puzzle.showModal();
    chime(392, 523);
  }
  $(".play-now").hidden = false;
  $(".play-now").onclick = play;
  $('[data-prize="trail"] button').onclick = play;
})();
