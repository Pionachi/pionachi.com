(() => {
  const street = document.querySelector(".street");
  const stops = [...street.querySelectorAll("[data-stop]")];
  const landscape = street.querySelector("img");
  const driver = street.querySelector(".driver");
  const caption = document.querySelector(".travelogue p");
  const link = document.querySelector(".travelogue a");
  const save = document.querySelector(".souvenir");
  const light = document.querySelector(".street-light");
  const weather = document.querySelector(".weather");
  const effects = street.querySelector(".street-effects");
  const sceneryAlt = landscape.alt;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const places = {
    colorville: {
      name: "Colorville", position: 21, tune: [523, 659, 784],
      winter: "“I’ll take a tin of snow white. For the snowman.”",
      lines: ["“Just a touch-up, please. The shell’s a rental.”", "“I asked for racing stripes. They laughed.”", "“Is ‘lettuce’ a color?”"],
    },
    foldport: {
      name: "Foldport", position: 50, tune: [587, 784, 880],
      winter: "“I ordered a scarf. It arrived last summer.”",
      lines: ["“They’ve put me in charge of snail mail.”", "“Express delivery? See you next Thursday.”", "“I mailed myself a shortcut.”"],
    },
    cast: {
      name: "CAST", position: 82, tune: [659, 523, 988],
      winter: "“The fox is doing a one-paw show on ice.”",
      lines: ["“My shadow got the lead. I’m the understudy.”", "“Two tickets, please. One for me and one for my house.”", "“The fox does all its own shadows.”"],
    },
  };
  const visits = new Map();
  let destination;
  let winter = false;
  light.onclick = () => document.querySelector(".lamp").click();
  function lightStreet() {
    const night = document.documentElement.classList.contains("night");
    light.replaceChildren(document.querySelector(".lamp svg").cloneNode(true), night ? "Sunrise" : "Nightfall");
    landscape.src = winter
      ? (night ? "assets/studio/winter-night.webp" : "assets/studio/winter.webp")
      : (night ? "assets/studio/street-night.webp" : "assets/studio/street.webp");
    landscape.alt = sceneryAlt + (winter ? ", covered in snow" : "") + (night ? " at night" : "");
  }
  document.addEventListener("studio-light", lightStreet);
  lightStreet();

  function setWinter(enabled) {
    winter = enabled;
    street.classList.toggle("winter", winter);
    document.querySelector("#scarf").setAttribute("opacity", winter ? "1" : "0");
    weather.querySelector("span").textContent = winter ? "Thaw out" : "Let it snow";
    caption.textContent = winter ? destination.winter : destination.lines[0];
    lightStreet();
  }
  weather.onclick = () => {
    setWinter(!winter);
    document.dispatchEvent(new CustomEvent("toy-note", {detail: winter ? [988, 1175, 1568] : [784, 659, 523]}));
  };
  document.addEventListener("toy-play", event => {
    if (event.detail === "snowpark" && !winter) setWinter(true);
  });

  // Each shop greets the snail on arrival. Never leave the previous shop's
  // animation running if someone picks a new destination mid-trip.
  function welcome(slug, delay) {
    effects.replaceChildren();
    const prop = document.createElement("i");
    prop.className = "visitor " + slug;
    effects.append(prop);
    const path = {
      colorville: ["translateY(12%) rotate(-16deg)", "translateY(-150%) rotate(35deg)"],
      foldport: ["translate(0,25%) rotate(-15deg)", "translate(90%,-145%) rotate(12deg)"],
      cast: ["translateX(10%)", "translateX(-58%) rotate(-12deg)"],
    }[slug];
    const motion = prop.animate([
      {transform: path[0], opacity: 0, scale: ".35"},
      {transform: path[1], opacity: 1, scale: "1", offset: .38},
      {transform: path[1], opacity: 1, scale: "1", offset: .75},
      {transform: path[0], opacity: 0, scale: ".4"},
    ], {duration: 1420, delay, fill: "backwards", easing: "ease-in-out"});
    motion.onfinish = () => prop.remove();
  }

  function visit(button) {
    const slug = button.dataset.stop;
    const place = places[slug];
    const count = visits.get(slug) || 0;
    const previous = destination;
    destination = place;
    for (const stop of stops) stop.setAttribute("aria-pressed", String(stop === button));
    driver.style.left = place.position + "%";
    if (previous !== place) driver.style.scale = previous?.position > place.position ? "-1 1" : "1 1";
    caption.textContent = winter && previous !== place ? place.winter : place.lines[count % place.lines.length];
    visits.set(slug, count + 1);
    link.href = "/g/" + slug + "/?stay";
    link.textContent = "Explore " + place.name + " ↗";
    if (!previous) return;
    document.dispatchEvent(new CustomEvent("toy-note", {detail: place.tune}));
    if (!reduced.matches) {
      welcome(slug, previous === place ? 0 : 470);
      driver.getAnimations().filter(animation => animation.id === "hop").forEach(animation => animation.cancel());
      driver.animate([{transform: "none"}, {transform: "translateY(-16%) rotate(-7deg)"}, {transform: "none"}],
        {id: "hop", duration: 260, iterations: previous === place ? 1 : 3, easing: "ease-in-out"});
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
