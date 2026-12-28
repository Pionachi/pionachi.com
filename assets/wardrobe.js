const wardrobe = (() => {
  const accessories = [
    "",
    '<path fill="#188666" d="M-8 8 Q-18-83 89-104Q60-76 8 9Z"/><path fill="#84ce51" d="M0-22Q-105-6-115-110Q-18-123 0-22M6-39Q31-160 133-127Q118-43 6-39"/>',
    '<path fill="#fa6d68" stroke="#c84442" stroke-width="7" d="M0-28Q-162-163-125 4Q-120 84 0 0Q138 88 132 4Q149-162 0-28"/><circle fill="#ffa190" cy="-15" r="36"/>',
    '<path fill="#8966e5" d="M-96 6L-28-176 92 6Q0 42-96 6Z"/><path d="M-68-43L38-74M-42-105L4-121" stroke="#ffc337" stroke-width="23"/><circle fill="#ff7d69" cx="-28" cy="-176" r="30"/>',
    '<path fill="#ffcb32" stroke="#dc8320" stroke-width="9" d="M-96 15L-126-110-53-67 0-150 53-67 126-110 96 15Q0 39-96 15Z"/><path fill="#e55656" d="M0-80L25-45 0-10-25-45Z"/>',
  ];
  // Reuse the original WebP on each export instead of encoding the full
  // 1536px body as a PNG every time someone taps the palette.
  let embeddedBody;
  async function embed(src) {
    if (src.startsWith("data:")) return src;
    const response = await fetch(src);
    if (!response.ok) throw new Error("Missing snail image");
    const blob = await response.blob();
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result);
      reader.onerror = () => reject(reader.error);
      reader.readAsDataURL(blob);
    });
  }

  // Flatten the current SVG (including its paint filter and hat) into a souvenir.
  // The embedded image must be self-contained when loaded as an SVG image.
  async function portrait(width = 500) {
    const svg = document.querySelector(".snail svg").cloneNode(true);
    svg.setAttribute("viewBox", "0 -115 1000 1066");
    svg.setAttribute("width", width);
    svg.setAttribute("height", Math.round(width * 1.066));
    svg.removeAttribute("style");
    svg.querySelectorAll(".eyelid").forEach(eye => eye.remove());
    svg.querySelector(".pupil").removeAttribute("style");
    const body = svg.querySelector("image");
    embeddedBody ??= embed(body.getAttribute("href")).catch(error => {
      embeddedBody = null;
      throw error;
    });
    body.setAttribute("href", await embeddedBody);
    const snail = new Image();
    snail.src = "data:image/svg+xml;charset=utf-8," + encodeURIComponent(new XMLSerializer().serializeToString(svg));
    await snail.decode();
    return snail;
  }
  const dialog = document.querySelector("#wardrobe");
  const name = dialog.querySelector("input");
  const save = dialog.querySelector(".sticker");
  const status = dialog.querySelector(".sticker-note");
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const preview = dialog.querySelector(".model");
  const dress = document.querySelector(".dress");
  const frames = (color, lens, radius) => `
    <g stroke="${color}" stroke-width="13" fill="${lens}">
      <rect x="-66" y="-57" width="128" height="116" rx="${radius}"/>
      <rect x="91" y="-49" width="103" height="98" rx="${radius}"/>
      <path d="M62-10q15-13 29 0M-65-21l-38-17" stroke-linecap="round" fill="none"/>
    </g>
    <path d="M-40-20l15-14M117-16l12-11" stroke="#fff" opacity=".75" stroke-width="10" stroke-linecap="round"/>`;
  const neckwear = [
    "",
    '<path d="M-12-14Q-113-100-94 10Q-87 78-5 12Q92 69 92 2Q95-84 9-14Z" stroke="#9c3454" stroke-width="8" fill="#fc607d"/><circle r="24" fill="#ffb639"/>',
    '<path d="M-90-35Q-30 13 88-43" fill="none" stroke="#663c99" stroke-width="16"/><path d="M7-22 22 10 59 13 32 39 41 73 7 56-24 73-18 38-43 13-8 10Z" stroke="#c97020" stroke-width="7" fill="#ffcd40" stroke-linejoin="round"/>',
    document.querySelector("#scarf").innerHTML,
  ];
  const options = {
    outfit: ["No hat", "Sprout", "Bow", "Party hat", "Crown"],
    glasses: ["No glasses", "Round glasses", "Sunglasses", "Cherry frames"],
    neckwear: ["Seasonal", "Bow tie", "Lucky star", "Scarf"],
    paint: ["Strawberry", "Grape", "Mint", "Ocean", "Buttercup"],
  };
  const artwork = {
    outfit: accessories,
    glasses: ["", frames("#3e2966", "#c9faff33", 70), frames("#ffb837", "#15263deb", 30), frames("#ee4352", "#ffeac722", 34)],
    neckwear,
  };
  const crop = {outfit: "-168 -227 336 334", glasses: "-117 -128 327 252", neckwear: "-110 -85 220 170"};
  const original = {outfit: 0, glasses: 0, neckwear: 0, paint: studioToys.paint.length - 1};
  const current = {...original};
  let snowy = false;
  function scarf() {
    document.querySelector("#scarf").setAttribute("opacity", current.neckwear === 3 || (snowy && !current.neckwear) ? "1" : "0");
  }
  function mark(key, index) {
    current[key] = index;
    dialog.querySelectorAll(`[data-look="${key}"] button`).forEach((button, i) => {
      button.setAttribute("aria-pressed", i === index);
    });
  }
  function choose(key, index) {
    if (key === "paint") return studioToys.repaint(index);
    mark(key, index);
    const useScarf = key === "neckwear" && index === 3;
    document.getElementById(key).innerHTML = useScarf ? "" : artwork[key][index];
    scarf();
  }
  for (const rail of dialog.querySelectorAll("[data-look]")) {
    const key = rail.dataset.look;
    const label = document.createElement("strong");
    label.textContent = rail.getAttribute("aria-label");
    rail.append(label);
    options[key].forEach((title, index) => {
      const button = document.createElement("button");
      button.title = title;
      button.setAttribute("aria-label", title);
      if (key === "paint") {
        button.style.setProperty("--swatch", studioToys.paint[index]);
      } else if (!index) {
        button.innerHTML = '<svg viewBox="0 0 40 40" fill="none" stroke="#718a88" stroke-width="3" aria-hidden="true"><circle cx="20" cy="20" r="13"/><path d="M11 29l18-18"/></svg>';
      } else {
        const box = key === "neckwear" && index === 3 ? "422 441 412 353" : crop[key];
        button.innerHTML = `<svg aria-hidden="true" viewBox="${box}">${artwork[key][index]}</svg>`;
      }
      button.onclick = () => {
        choose(key, index);
        document.dispatchEvent(new CustomEvent("toy-note", {detail:[523, 659 + index * 55]}));
        if (!reduced.matches) preview.animate([{scale:".94"}, {scale:"1.045", rotate:"4deg"}, {}], 290);
      };
      rail.append(button);
    });
  }

  // Only a small rendered thumbnail travels to the game pages.
  let revision = 0;
  async function remember() {
    const ticket = ++revision;
    try {
      sessionStorage.removeItem("snail-avatar");
      if (!name.value && Object.keys(original).every(key => current[key] === original[key])) return;
      const image = await portrait(144);
      if (ticket !== revision) return;
      const canvas = document.createElement("canvas");
      canvas.width = 144;
      canvas.height = 154;
      canvas.getContext("2d").drawImage(image, 0, 0);
      sessionStorage.setItem("snail-avatar", canvas.toDataURL());
    } catch { /* Personalization still works on the current page. */ }
  }
  document.addEventListener("shell-painted", event => {
    mark("paint", event.detail);
    if (!dialog.open) remember();
  });
  mark("paint", Number(document.querySelector(".scene").dataset.paint ?? original.paint));
  for (const key of Object.keys(artwork)) {
    let value;
    try { value = Number(sessionStorage.getItem("snail-" + key)); } catch { /* Default */ }
    choose(key, Number.isInteger(value) && options[key][value] ? value : 0);
  }
  try { name.value = (sessionStorage.getItem("snail-name") || "").slice(0,18); } catch { /* Default */ }
  function identify() {
    const friend = name.value || "the Pionachi snail";
    document.querySelector(".snail").setAttribute("aria-label", "Say hi to " + friend);
    dress.setAttribute("aria-label", "Dress up " + friend);
  }
  identify();
  dress.hidden = false;
  dress.onclick = () => {
    status.textContent = "";
    dialog.showModal();
    dialog.scrollTop = 0;
  };
  dialog.querySelector(".reset-look").onclick = () => {
    name.value = "";
    for (const [key, index] of Object.entries(original)) choose(key, index);
    status.textContent = "";
  };
  dialog.querySelector(".done").onclick = () => dialog.close();
  name.onkeydown = event => {
    if (event.key === "Enter" && !event.isComposing) name.blur();
  };
  dialog.addEventListener("close", () => {
    name.value = name.value.trim();
    identify();
    try {
      for (const key of Object.keys(artwork)) sessionStorage.setItem("snail-" + key, current[key]);
      sessionStorage.setItem("snail-name", name.value);
    } catch { /* Page only */ }
    remember();
    const lines = ["Ready to roll.", "I’m growing on you.", "Black tie optional.", "Did someone say cake?", "Your Slowness."];
    document.dispatchEvent(new CustomEvent("dressed", {detail: name.value ? name.value + ", at your service!" : lines[current.outfit]}));
  });
  save.hidden = location.protocol === "file:";
  save.onclick = async () => {
    status.textContent = "";
    save.disabled = true;
    try {
      const image = await portrait(1000);
      const canvas = document.createElement("canvas");
      canvas.width = canvas.height = 1120;
      const ctx = canvas.getContext("2d");
      // Trace the silhouette with a white die-cut border.
      for (let i = 0; i < 48; i++) {
        const angle = i * Math.PI / 24;
        ctx.drawImage(image, 60 + 18 * Math.cos(angle), 27 + 18 * Math.sin(angle));
      }
      ctx.globalCompositeOperation = "source-in";
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.globalCompositeOperation = "source-over";
      ctx.drawImage(image, 60, 27);
      const download = document.createElement("a");
      download.download = "Pionachi-" + (name.value.trim() || "Snail") + ".png";
      download.href = canvas.toDataURL();
      download.click();
    } catch {
      status.textContent = "The sticker couldn’t be saved. Please try again.";
    } finally {
      save.disabled = false;
    }
  };
  return {portrait, winter(enabled) { snowy = enabled; scarf(); }};
})();
