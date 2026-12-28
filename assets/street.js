(() => {
  const street = document.querySelector(".street");
  const stops = [...street.querySelectorAll("[data-stop]")];
  const landscape = street.querySelector("img");
  const driver = street.querySelector(".driver");
  const caption = document.querySelector(".travelogue p");
  const link = document.querySelector(".travelogue a");
  const save = document.querySelector(".souvenir");
  const light = document.querySelector(".street-light");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const places = {
    colorville: {
      name: "Colorville", position: 21, tune: [523, 659, 784],
      lines: ["“Just a touch-up, please. The shell’s a rental.”", "“I asked for racing stripes. They laughed.”", "“Is ‘lettuce’ a color?”"],
    },
    foldport: {
      name: "Foldport", position: 50, tune: [587, 784, 880],
      lines: ["“They’ve put me in charge of snail mail.”", "“Express delivery? See you next Thursday.”", "“I mailed myself a shortcut.”"],
    },
    cast: {
      name: "CAST", position: 82, tune: [659, 523, 988],
      lines: ["“My shadow got the lead. I’m the understudy.”", "“Two tickets, please. One for me and one for my house.”", "“The fox does all its own shadows.”"],
    },
  };
  const visits = new Map();
  let destination;
  light.onclick = () => document.querySelector(".lamp").click();
  function lightStreet() {
    const night = document.documentElement.classList.contains("night");
    light.replaceChildren(document.querySelector(".lamp svg").cloneNode(true), night ? "Sunrise" : "Nightfall");
    landscape.src = night ? "assets/studio/street-night.webp" : "assets/studio/street.webp";
  }
  document.addEventListener("studio-light", lightStreet);
  lightStreet();

  function visit(button) {
    const slug = button.dataset.stop;
    const place = places[slug];
    const count = visits.get(slug) || 0;
    const previous = destination;
    destination = place;
    for (const stop of stops) stop.setAttribute("aria-pressed", String(stop === button));
    driver.style.left = place.position + "%";
    if (previous !== place) driver.style.scale = previous?.position > place.position ? "-1 1" : "1 1";
    caption.textContent = place.lines[count % place.lines.length];
    visits.set(slug, count + 1);
    link.href = "/g/" + slug + "/?stay";
    link.textContent = "Explore " + place.name + " ↗";
    if (!previous) return;
    document.dispatchEvent(new CustomEvent("toy-note", {detail: place.tune}));
    if (!reduced.matches) {
      driver.animate([{transform: "none"}, {transform: "translateY(-16%) rotate(-7deg)"}, {transform: "none"}],
        {duration: 260, iterations: previous === place ? 1 : 3, easing: "ease-in-out"});
    }
  }
  for (const button of stops) button.onclick = () => visit(button);
  visit(stops[1]);
  document.querySelector("#village").hidden = false;

  // Flatten the current SVG (including its paint filter and hat) into a souvenir.
  // The embedded image must be self-contained when loaded as an SVG image.
  async function portrait() {
    const svg = document.querySelector(".snail svg").cloneNode(true);
    svg.setAttribute("viewBox", "0 -115 1000 1066");
    svg.setAttribute("width", "500");
    svg.setAttribute("height", "533");
    svg.removeAttribute("style");
    svg.querySelectorAll(".eyelid").forEach(eye => eye.remove());
    const body = svg.querySelector("image");
    const base = new Image();
    base.src = body.getAttribute("href");
    await base.decode();
    const temp = document.createElement("canvas");
    temp.width = base.naturalWidth;
    temp.height = base.naturalHeight;
    temp.getContext("2d").drawImage(base, 0, 0);
    body.setAttribute("href", temp.toDataURL());
    const snail = new Image();
    snail.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(svg));
    await snail.decode();
    return snail;
  }
  // Local file previews cannot export canvases containing other local files.
  save.hidden = location.protocol === "file:";
  save.onclick = async () => {
    const status = document.querySelector(".save-note");
    status.textContent = "";
    save.disabled = true;
    try {
      const {name, position} = destination;
      const scenery = new Image();
      scenery.src = landscape.src;
      const [snail] = await Promise.all([portrait(), scenery.decode(), document.fonts.ready]);
      const canvas = document.createElement("canvas");
      canvas.width = 1800;
      canvas.height = 816;
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#fff7e6";
      ctx.fillRect(0, 0, 1800, 816);
      ctx.drawImage(scenery, 36, 36, 1728, 576);
      ctx.shadowColor = "#542a1c77";
      ctx.shadowBlur = 10;
      ctx.shadowOffsetY = 12;
      ctx.drawImage(snail, 36 + 17.28 * position - 116, 334, 232, 247);
      ctx.shadowColor = "transparent";
      ctx.fillStyle = "#164f50";
      ctx.font = "600 79px Fredoka, sans-serif";
      ctx.fillText("Greetings from " + name + "!", 56, 737);
      ctx.textAlign = "right";
      ctx.font = "500 46px Fredoka, sans-serif";
      ctx.fillText("pionachi.com", 1740, 737);
      const download = document.createElement("a");
      download.download = "Pionachi-" + name + ".png";
      download.href = canvas.toDataURL();
      download.click();
    } catch {
      status.textContent = "The postcard couldn’t be saved. Please try again.";
    } finally {
      save.disabled = false;
    }
  };
})();
