// Screenshot strip on game pages: arrow buttons and mouse drag. Touch and trackpad swipes are native scrolling.
document.querySelectorAll(".shots").forEach(function (box) {
  var strip = box.querySelector(".shot-strip");
  var prev = box.querySelector(".shot-prev");
  var next = box.querySelector(".shot-next");
  if (!strip || !prev || !next) return;
  var calm = window.matchMedia("(prefers-reduced-motion: reduce)");

  function update() {
    var max = strip.scrollWidth - strip.clientWidth;
    prev.hidden = next.hidden = max <= 2;
    prev.disabled = strip.scrollLeft <= 2;
    next.disabled = strip.scrollLeft >= max - 2;
  }
  function step(dir) {
    strip.scrollBy({ left: dir * strip.clientWidth * 0.8, behavior: calm.matches ? "auto" : "smooth" });
  }
  prev.addEventListener("click", function () { step(-1); });
  next.addEventListener("click", function () { step(1); });
  strip.addEventListener("scroll", update, { passive: true });
  window.addEventListener("resize", update);
  strip.querySelectorAll("img").forEach(function (img) { img.addEventListener("load", update); });
  update();

  var dragged = false;
  var drag = null;
  strip.addEventListener("pointerdown", function (e) {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    drag = { x: e.clientX, left: strip.scrollLeft };
    // Capture only once a drag starts, so a click still reaches the photo.
    dragged = false;
  });
  strip.addEventListener("pointermove", function (e) {
    if (!drag) return;
    if (!dragged && Math.abs(e.clientX - drag.x) > 5) {
      dragged = true;
      strip.setPointerCapture(e.pointerId);
      strip.classList.add("dragging");
    }
    if (dragged) strip.scrollLeft = drag.left - (e.clientX - drag.x);
  });
  function end() {
    if (!drag) return;
    drag = null;
    strip.classList.remove("dragging");
  }
  window.addEventListener("pointerup", end);
  strip.addEventListener("pointercancel", end);
  strip.addEventListener("dragstart", function (e) { e.preventDefault(); });

  if (!window.HTMLDialogElement) return;
  const photos = [...strip.querySelectorAll(".shot")];
  const viewer = document.createElement("dialog");
  viewer.className = "gallery";
  viewer.setAttribute("aria-label", "Game screenshots");
  viewer.innerHTML = `
    <button aria-label="Close screenshots">×</button>
    <img alt="">
    <div>
      <button aria-label="Previous screenshot">←</button>
      <span aria-live="polite"></span>
      <button aria-label="Next screenshot">→</button>
    </div>`;
  box.append(viewer);
  const [close, back, forward] = viewer.querySelectorAll("button");
  const enlarged = viewer.querySelector("img");
  let current = 0;

  function show(index) {
    current = (index + photos.length) % photos.length;
    enlarged.src = photos[current].src;
    enlarged.alt = photos[current].alt;
    viewer.querySelector("span").textContent = (current + 1) + " / " + photos.length;
    if (!calm.matches) enlarged.animate([{opacity: .5}, {opacity: 1}], 180);
  }

  photos.forEach((photo, index) => {
    const open = document.createElement("button");
    open.className = "shot-open";
    open.setAttribute("aria-label", "Enlarge " + photo.alt);
    open.setAttribute("aria-haspopup", "dialog");
    photo.replaceWith(open);
    open.append(photo);
    open.onclick = e => {
      if (dragged && e.detail && e.pointerType !== "touch") return;
      show(index);
      viewer.showModal();
    };
  });
  close.onclick = () => viewer.close();
  back.onclick = () => show(current - 1);
  forward.onclick = () => show(current + 1);
  back.hidden = forward.hidden = photos.length === 1;
  viewer.onkeydown = event => {
    if (event.key === "ArrowLeft") back.click();
    if (event.key === "ArrowRight") forward.click();
  };
  let start;
  enlarged.onpointerdown = e => {
    start = e.clientX;
    enlarged.setPointerCapture(e.pointerId);
  };
  enlarged.onpointerup = e => {
    if (Math.abs(e.clientX - start) > 36) show(current + (e.clientX < start ? 1 : -1));
    start = undefined;
  };
  update();
});
