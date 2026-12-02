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

  var drag = null;
  strip.addEventListener("pointerdown", function (e) {
    if (e.pointerType !== "mouse" || e.button !== 0) return;
    drag = { x: e.clientX, left: strip.scrollLeft };
    strip.setPointerCapture(e.pointerId);
    strip.classList.add("dragging");
  });
  strip.addEventListener("pointermove", function (e) {
    if (drag) strip.scrollLeft = drag.left - (e.clientX - drag.x);
  });
  function end() {
    if (!drag) return;
    drag = null;
    strip.classList.remove("dragging");
  }
  strip.addEventListener("pointerup", end);
  strip.addEventListener("pointercancel", end);
  strip.addEventListener("dragstart", function (e) { e.preventDefault(); });
});
