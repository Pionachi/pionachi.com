// Studio mail and the illustrated postcard album.
(() => {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  // These three pose sheets are only visible in the studio and the footer.
  const portraits = () => document.body.classList.add("portraits-ready");
  if ("IntersectionObserver" in window) {
    const near = new IntersectionObserver(entries => {
      if (!entries.some(entry => entry.isIntersecting)) return;
      portraits();
      near.disconnect();
    }, {rootMargin: "600px 0px"});
    near.observe(document.querySelector("#studio"));
    near.observe(document.querySelector("#contact"));
  } else portraits();

  const mail = document.querySelector(".mail-note");
  const notes = [
    "The snail’s out delivering mail. It left yesterday. It’s at the gate.",
    "The fox folded your letter into a hat. We’re unfolding it now.",
    "Please send the bird a new space bar. Thisoneisbroken.",
  ];
  let nextLetter = 0;
  let delivery, reset;
  const original = mail.textContent;
  function leaveNote(message, delay) {
    clearTimeout(delivery);
    clearTimeout(reset);
    delivery = setTimeout(() => {
      mail.textContent = message;
      if (!reduced.matches) mail.animate([{opacity: 0, translate: "0 8px"}, {opacity: 1, translate: "0 0"}], 260);
      reset = setTimeout(() => mail.textContent = original, 5800);
    }, reduced.matches ? 0 : delay);
  }
  document.querySelector('[data-toy="foldport"]').addEventListener("click", () => {
    leaveNote(notes[nextLetter++ % notes.length], 520);
  });

  const replies = [
    ["“One second! I’m coming down the stairs.”", "“Still on the same step. Lovely view.”"],
    ["“Come in! Mind the checkered floor.”", "“I’d invite you upstairs, but I can only move forward.”"],
    ["“Who’s there? Sorry, I thought we were doing a joke.”", "“The spare key’s under the eggshell.”"],
  ];
  document.querySelectorAll(".neighbors button").forEach((house, index) => {
    let visit = 0;
    let bedtime;
    house.disabled = false;
    house.onclick = () => {
      const doorbell = [392, 523, 659][index];
      document.dispatchEvent(new CustomEvent("toy-note", {detail: [doorbell, doorbell * 1.5]}));
      leaveNote(replies[index][visit++ % replies[index].length], 130);
      clearTimeout(bedtime);
      house.classList.add("awake");
      bedtime = setTimeout(() => house.classList.remove("awake"), 5000);
      if (!reduced.matches) house.querySelector("svg").animate([
        {rotate: "0deg"}, {rotate: "-7deg"}, {rotate: "6deg"}, {rotate: "0deg"},
      ], {duration: 340, easing: "ease-out"});
    };
  });

  const deck = document.querySelector(".deck");
  const cards = [...deck.querySelectorAll(".postcard")];
  const dots = document.querySelector(".album-dots");
  const note = document.querySelector(".studio-notes .note");
  const watch = deck.querySelector(".watch");
  let current = 0;
  const workshop = deck.querySelector(".workshop");
  const lights = deck.querySelector(".lights");
  const desk = workshop.querySelector("img");
  const dayAlt = desk.alt;

  function lightWorkshop() {
    const night = document.documentElement.classList.contains("night");
    const scene = night ? "assets/studio/night.webp" : "assets/studio/workshop.webp";
    if (desk.getAttribute("src") !== scene) desk.src = scene;
    desk.alt = night ? "The whole crew is asleep on the keyboard. The sparrow has made a nest on the snail’s shell." : dayAlt;
    workshop.querySelector("figcaption").textContent = night ? "The night shift" : "Meanwhile, at Pionachi…";
    if (cards[current] !== workshop) return;
    const heading = document.createElement("strong");
    const story = document.createElement("p");
    heading.textContent = night ? "A very productive nap" : "Who took the space bar?";
    story.textContent = night ? "The bird found a warm perch. The fox found a pillow. The snail has been holding down Z for an hour."
      : "We asked the bird to help us make a little more space on the keyboard. We should’ve been more specific.";
    note.replaceChildren(heading, story);
  }
  document.addEventListener("studio-light", lightWorkshop);

  document.querySelector(".watch-preview").onclick = event => previews.show(event.currentTarget.dataset.game);
  watch.onclick = () => previews.show(cards[current].dataset.game);

  cards.forEach((card, index) => {
    const name = card.querySelector("figcaption").textContent;
    const dot = document.createElement("button");
    dot.setAttribute("aria-label", card === workshop ? "Show the studio" : "Show " + name);
    dot.onclick = () => show(index);
    dots.append(dot);
    card.hidden = false;
  });

  function show(index) {
    const previous = current;
    current = (index + cards.length) % cards.length;
    cards.forEach((card, i) => {
      const depth = (i + cards.length - current) % cards.length;
      card.dataset.depth = depth;
      card.hidden = depth > 2;
      card.setAttribute("aria-hidden", depth !== 0);
      dots.children[i].setAttribute("aria-pressed", depth === 0);
    });
    const active = cards[current];
    watch.hidden = active === workshop;
    lights.hidden = active !== workshop;
    if (active === workshop) lightWorkshop();
    else {
      const link = document.createElement("a");
      link.href = `/g/${active.dataset.game}/?stay`;
      link.textContent = active.querySelector("figcaption").textContent + " ↗";
      const copy = document.createElement("p");
      copy.textContent = active.dataset.note;
      note.replaceChildren(link, copy);
    }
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
  document.querySelector(".album-nav").hidden = false;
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

// These are the studio's original three mascot pose sheets. Each sheet is a 3 × 2 grid.
(() => {
  const dialog = document.querySelector("#auditions");
  if (!dialog.showModal) return;
  const takes = {
    snail: [
      ["Grinning", "My own transport? Yes. And my own home."],
      ["Speeding", "That’s me at full lettuce."],
      ["Hiding in the shell", "Can we do the interview through the letterbox?"],
      ["Celebrating", "I got the part! Do the wheels come with it?"],
      ["Wide-eyed", "They said this was a running role."],
      ["Puzzled", "It was the last piece. I was sitting on it."],
    ],
    pawn: [
      ["Winking", "I can play any part. Except the horse."],
      ["Crossing the finish line", "Two squares on my first move. A personal best."],
      ["Wearing a crown", "I’ve had a promotion."],
      ["Almost tipping over", "Somebody bumped the table."],
      ["Sleeping", "Wake me when it’s my turn."],
      ["Under confetti", "I made it to the other side!"],
    ],
    chick: [
      ["Hatching", "Sorry I’m late. The door was stuck."],
      ["Jumping", "That was a flight. A short one."],
      ["Waving", "I brought my own hat."],
      ["Losing the hat", "Has anybody seen my hat?"],
      ["Singing", "I can do the soundtrack too."],
      ["Dancing", "Left foot, right foot, tiny little spin."],
    ],
  };
  const open = document.querySelector(".meet-cast");
  const candidates = [...dialog.querySelectorAll("[data-actor]")];
  const sheet = dialog.querySelector(".pose-sheet");
  const line = dialog.querySelector(".audition-line");
  const notes = [392, 494, 587, 659, 784, 988];
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  function audition(actor) {
    for (const candidate of candidates) candidate.setAttribute("aria-pressed", candidate === actor);
    sheet.dataset.actor = actor.dataset.actor;
    sheet.replaceChildren(...takes[actor.dataset.actor].map(([pose, words], index) => {
      const button = document.createElement("button");
      button.setAttribute("aria-label", actor.textContent + " • " + pose);
      button.onclick = () => {
        for (const picture of sheet.children) picture.setAttribute("aria-pressed", picture === button);
        line.textContent = "“" + words + "”";
        document.dispatchEvent(new CustomEvent("toy-note", {detail: [notes[index], notes[(index + 2) % 6]]}));
        if (!reduced.matches) line.animate([{opacity: 0, translate: "0 -7px"}, {opacity: 1, translate: "0 0"}], 180);
      };
      return button;
    }));
    sheet.firstChild.click();
  }
  for (const button of candidates) button.onclick = () => audition(button);
  open.hidden = false;
  open.onclick = () => {
    dialog.showModal();
    if (!sheet.children.length) audition(candidates[0]);
  };
  dialog.addEventListener("keydown", event => {
    if (!["ArrowRight", "ArrowLeft"].includes(event.key)) return;
    event.preventDefault();
    const buttons = [...sheet.children];
    const index = buttons.findIndex(button => button.getAttribute("aria-pressed") === "true");
    const next = buttons[(index + (event.key === "ArrowRight" ? 1 : -1) + buttons.length) % buttons.length];
    next.focus();
    next.click();
  });
})();
