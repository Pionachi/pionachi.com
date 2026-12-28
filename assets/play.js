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

  document.addEventListener("toy-note", event => chime(...event.detail));
  // The covers play a little tune when sound is on.
  const melody = [392, 440, 523, 659, 587, 523, 440, 392, 330, 392];
  const shelf = $(".shelf");
  function playCover(index) {
    chime(melody[index % melody.length]);
  }
  shelf.querySelectorAll("a").forEach((cover, index) => {
    cover.addEventListener("pointerenter", event => {
      if (event.pointerType === "mouse") playCover(index);
    });
    cover.addEventListener("focus", () => {
      if (cover.matches(":focus-visible")) playCover(index);
    });
  });
  shelf.addEventListener("scrollend", () => {
    const [first, second] = shelf.children;
    const step = second.offsetLeft - first.offsetLeft;
    if (step > 0 && !shelf.matches(":focus-within")) playCover(Math.round(Math.abs(shelf.scrollLeft) / step));
  });
  document.querySelectorAll("dialog").forEach(dialog => {
    dialog.querySelector(".close").onclick = () => dialog.close();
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
  const pupil = $(".pupil");
  const quip = $(".quip");
  let quiet;
  let line = 0;
  const lines = ["I’m on a roll!", "Zero to sixty in a week.", "My other ride is a leaf.", "I brake for lettuce.", "That’s my house on my back."];
  function say(words) {
    clearTimeout(quiet);
    quip.textContent = words;
    if (!reduced.matches) quip.animate([
      { opacity: 0, scale: ".75", rotate: "-6deg" },
      { opacity: 1, scale: "1.06", offset: .68 },
      { opacity: 1, scale: "1" }
    ], 260);
    quiet = setTimeout(() => quip.textContent = "", 2800);
  }
  document.addEventListener("studio-light", event => {
    if (!event.detail.source) return;
    if (event.detail.source === "header") {
      say(event.detail.night ? "Five more minutes…" : "Where’s my coffee?");
    }
    chime(...(event.detail.night ? [659, 523, 392] : [392, 523, 659]));
  });
  const accessories = [
    "",
    '<path fill="#188666" d="M-8 8 Q-18-83 89-104Q60-76 8 9Z"/><path fill="#84ce51" d="M0-22Q-105-6-115-110Q-18-123 0-22M6-39Q31-160 133-127Q118-43 6-39"/>',
    '<path fill="#fa6d68" stroke="#c84442" stroke-width="7" d="M0-28Q-162-163-125 4Q-120 84 0 0Q138 88 132 4Q149-162 0-28"/><circle fill="#ffa190" cy="-15" r="36"/>',
    '<path fill="#8966e5" d="M-96 6L-28-176 92 6Q0 42-96 6Z"/><path d="M-68-43L38-74M-42-105L4-121" stroke="#ffc337" stroke-width="23"/><circle fill="#ff7d69" cx="-28" cy="-176" r="30"/>',
    '<path fill="#ffcb32" stroke="#dc8320" stroke-width="9" d="M-96 15L-126-110-53-67 0-150 53-67 126-110 96 15Q0 39-96 15Z"/><path fill="#e55656" d="M0-80L25-45 0-10-25-45Z"/>',
  ];
  const replies = ["Back to basics.", "I’m growing on you.", "Black tie optional.", "Did someone say cake?", "Your Slowness."];
  let outfit = 0;
  function dress(n, animate = true) {
    outfit = n;
    $("#outfit").innerHTML = accessories[n];
    $(".dress").setAttribute(
      "aria-label",
      "Dress up the snail. Current look • " + ["Original", "Sprout", "Bow", "Party hat", "Crown"][n],
    );
    if (animate && !reduced.matches) $(".snail svg").animate([{ scale: ".92" }, { scale: "1.04" }, { scale: "1" }], 310);
  }
  try {
    const saved = Number(sessionStorage.getItem("snail-outfit"));
    if (accessories[saved] && Number.isInteger(saved)) dress(saved, false);
    if (sessionStorage.getItem("snail-met")) say("You’re back! I’ve moved three centimeters.");
    sessionStorage.setItem("snail-met", "yes");
  } catch { /* Keep the current look on this page. */ }
  $(".dress").hidden = false;
  $(".dress").onclick = () => {
    dress((outfit + 1) % accessories.length);
    try { sessionStorage.setItem("snail-outfit", String(outfit)); } catch { /* Page only */ }
    say(replies[outfit]);
    chime(523, 659 + outfit * 55);
  };

  const hero = $(".hero");
  const paintLines = ["Strawberry speedster!", "I’m a grape on wheels.", "Mint condition.", "Do I look like the ocean?", "Back to buttercup."];
  const toyLines = {
    firstflight: ["I’d fly too, but the parking’s great down here.", "Save me a window seat!"],
    paperflock: ["One sheet. Two wings. Show-off.", "I tried origami. I made a crumple."],
    colorville: paintLines,
  };
  const reactions = {};
  document.addEventListener("toy-play", ({detail: toy}) => {
    if (!toyLines[toy]) return;
    const index = toy === "colorville" ? Number(scene.dataset.paint) : reactions[toy] || 0;
    say(toyLines[toy][index]);
    reactions[toy] = (index + 1) % toyLines[toy].length;
    if (reduced.matches) return;
    // The snail ducks when the paper crane swoops overhead.
    if (toy === "paperflock") snail.animate([
      {transform: "none"}, {transform: "scale(1.06,.78) rotate(-6deg)"},
      {transform: "scale(.96,1.05)"}, {transform: "none"},
    ], {delay: 470, duration: 950, easing: "ease-in-out"});
    if (toy === "firstflight") {
      pupil.animate([{translate:"0 -9px"}, {translate:"-12px -6px"}, {translate:"-12px -6px"}, {}], 2360);
    }
  });

  // A plain click on the home logo while already at the top rings the snail's bell.
  const greetings = ["That’s me up there!", "Yes, I do my own stunts.", "Okay, one little wheelie."];
  let bells = 0;
  $(".brand").addEventListener("click", event => {
    if (scrollY > 0 || event.metaKey || event.ctrlKey || event.altKey || event.shiftKey) return;
    event.preventDefault();
    say(greetings[bells++ % greetings.length]);
    chime(784, 1047);
    if (bells % greetings.length || reduced.matches) return;
    snail.animate([
      {transform:"none"}, {transform:"rotate(-26deg) translateY(-10%)"},
      {transform:"rotate(-21deg) translateY(-9%)"}, {transform:"rotate(4deg)"}, {transform:"none"},
    ], {duration: 980, easing:"ease-in-out"});
    for (let i = 0; i < 10; i++) spark(12 + i * 7, 72 + 7 * Math.sin(i));
  });
  hero.addEventListener("pointermove", event => {
    if (reduced.matches || event.pointerType !== "mouse") return;
    const bounds = scene.getBoundingClientRect();
    const offset = fraction => Math.max(-1, Math.min(1, (fraction - .5) * 2)) * 5;
    const x = offset((event.clientX - bounds.left) / bounds.width);
    const y = offset((event.clientY - bounds.top) / bounds.height);
    snail.style.translate = x + "% " + y + "%";
    const dx = event.clientX - bounds.left - bounds.width * .73;
    const dy = event.clientY - bounds.top - bounds.height * .44;
    const reach = 11 / Math.max(50, Math.hypot(dx, dy));
    pupil.style.translate = dx * reach + "px " + dy * reach + "px";
    if (event.timeStamp - lastSpark > 105) {
      spark(18 + x * .76, 76 + y * .9);
      lastSpark = event.timeStamp;
    }
  });
  hero.onpointerleave = () => {
    snail.style.translate = "";
    pupil.style.translate = "";
  };
  snail.addEventListener("click", () => {
    say(document.documentElement.classList.contains("night") && line % 2 === 0
      ? "I was dreaming of salad." : lines[line % lines.length]);
    line++;
    chime(440, 660);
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
      ['fledge','Fledge','Place a gust of wind to carry Pip past the rocks and into the nest.','#ceefdc',["https://play.google.com/store/apps/details?id=com.pionachi.fledge"], 6],
      ['colorville','Colorville','Mix the perfect shade for each toy. Yes, there are that many kinds of pink.','#ffe1c9',["https://play.google.com/store/apps/details?id=com.pionachi.colorville"], 6],
      ['paperflock','Paper Flock','Find the folded bird that can fly away first. Free the others one by one.','#f6ddea',["https://play.google.com/store/apps/details?id=com.pionachi.paperflock"], 6]
    ],[
      ['foldport','Foldport','The mailbox is three streets away. Fold the city in half and it’s next door.','#ffd8be',["https://play.google.com/store/apps/details?id=com.pionachi.foldport"], 8],
      ['twistack','Twistack','Turn the rings to drop each ball into its matching jar before the tray fills up.','#e5ddff',["https://play.google.com/store/apps/details?id=com.pionachi.twistack"], 8],
      ['vaultbreaker','Vault Breaker','Turn the dial and listen for the click. Try to look innocent.','#f9dca2',["https://play.google.com/store/apps/details?id=com.pionachi.vaultbreaker", "https://apps.apple.com/app/id6836864818"], 8]
    ],[
      ['firstflight','First Flight','First day of flying school. Someone brought a slingshot. Flap and glide through the market.','#cfeaff',["https://play.google.com/store/apps/details?id=com.pionachi.firstflight", "https://apps.apple.com/app/id6834816388"], 5],
      ['snowpark','Snow Park','Carve past five sleds, nail the jump and try to keep your scarf.','#d2eef3',["https://play.google.com/store/apps/details?id=com.pionachi.snowpark"], 6],
      ['wobbleriders','Wobble Riders','One wheel wobbles. The other one’s optimistic. Patch up your bike and jump the sea.','#c2efe6',["https://play.google.com/store/apps/details?id=com.pionachi.wobbleriders"], 6]
    ]
  ];
  const paces = [...document.querySelectorAll(".paces button")];
  const choices = $(".choices");
  const shot = $("#shot");
  const viewer = $("#viewer");
  const largeShot = $("#viewer img");
  let frames;
  let pace, selected, frame;

  function showShot(index) {
    frame = (index + frames.length) % frames.length;
    const [id, name] = groups[pace][selected];
    shot.src = `g/${id}/shot-${frames[frame]}.webp`;
    shot.alt = name + " screenshot " + (frame + 1);
    $(".media .nav span").textContent = (frame + 1) + " / " + frames.length;
    if (viewer.open) syncViewer();
    if (!reduced.matches) {
      const image = viewer.open ? largeShot : shot;
      image.animate([{opacity: .6, scale: ".96"}, {opacity: 1, scale: "1"}], 220);
    }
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
    const [id, name, pitch, sky, links, total] = groups[group][index];
    frames = Array.from({length: total}, (_, i) => i + 1);
    if (!["firstflight", "vaultbreaker"].includes(id)) frames.push(frames.shift());
    const preview = $(".watch-preview");
    preview.dataset.game = id;
    preview.hidden = !previews.has(id);
    const title = document.createElement("a");
    title.href = `/g/${id}/?stay`;
    title.textContent = name;
    $(".info h3").replaceChildren(title);
    $(".info p").textContent = pitch;
    $("#finder .wrap").style.setProperty("--pace-tint", sky);
    $(".media").style.setProperty("--sky", sky);
    $(".stores").replaceChildren(...links.map(url => {
      const link = document.createElement("a");
      link.href = url;
      link.textContent = url.includes("apps.apple.com") ? "App Store" : "Google Play";
      return link;
    }));
    showShot(0);
    if (!reduced.matches) {
      $(".info [aria-live]").animate([{translate: "0 6px", opacity: .55}, {translate: "0 0", opacity: 1}], 230);
    }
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
    if (!reduced.matches) $("#surprise svg").animate([
      {rotate:"0deg"}, {rotate:"170deg",translate:"0 -11px"}, {rotate:"360deg",translate:"0 0"}
    ], 420);
    const options = groups.flatMap((games, group) => games.map((_, index) => [group, index]))
      .filter(([group, index]) => group !== pace || index !== selected);
    showGame(...options[Math.floor(Math.random() * options.length)]);
  };
  showGame(1, 0);
  $("#finder").hidden = false;
})();
