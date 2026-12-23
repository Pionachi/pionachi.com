// Small, turn-based takes on each game. The same rules run in the browser and in tests.
const pocketGames = (() => {
  const ink = "#184f55",
    gold = "#ffc044",
    mint = "#43c7a6",
    red = "#ff785f",
    blue = "#55acfa",
    violet = "#a28af3";
  const colors = [red, blue, gold, mint, violet];
  const row = (n, draw) => Array.from({ length: n }, (_, i) => draw(i)).join("");
  const rect = (x, y, w, h, c, r = 8) =>
    `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${c}"/>`;
  const dot = (x, y, r, c) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c}"/>`;
  const path = (d, c, stroke = "none", w = 3) =>
    `<path d="${d}" fill="${c}" stroke="${stroke}" stroke-width="${w}" stroke-linecap="round" stroke-linejoin="round"/>`;
  const line = (d, c = ink, w = 4) => path(d, "none", c, w);
  const label = (x, y, s, c = ink, size = 17) =>
    `<text x="${x}" y="${y}" fill="${c}" font-size="${size}" text-anchor="middle" dominant-baseline="central">${s}</text>`;
  const at = (x, y, shape, a = 0, k = 1) =>
    `<g transform="translate(${x} ${y}) rotate(${a}) scale(${k})">${shape}</g>`;
  const moving = (id, shape) => `<g data-moving="${id}">${shape}</g>`;
  const hit = (i, shape) => `<g data-key="${i}">${shape}</g>`;
  const bead = (x, y, c, r = 19) =>
    dot(x, y + 2, r, "#113c502e") +
    dot(x, y, r, c) +
    dot(x, y, r, "url(#gloss)") +
    dot(x - r * 0.32, y - r * 0.39, r * 0.21, "#fff9");
  const star = (x, y, k = 1, c = gold) =>
    at(x, y, path("M0-16 5-6 17-4 8 4 10 16 0 10-10 16-8 4-17-4-5-6Z", c, "#fff", 2), 0, k);
  const cloud = (x, y) =>
    at(x, y, rect(-36, -4, 72, 18, "white", 10) + dot(-13, -5, 13, "white") + dot(6, -10, 17, "white"));
  const sky = () =>
    rect(0, 0, 360, 204, "url(#sky)") +
    dot(304, 41, 25, "#ffdc70") +
    cloud(39, 47) +
    cloud(240, 70) +
    path("M0 169Q60 114 164 172T360 140V204H0Z", "#8adbc1") +
    path("M0 189Q69 145 133 186Q260 117 360 167V204H0Z", "#54bd9f");
  const night = () =>
    rect(0, 0, 360, 204, "url(#night)") +
    row(22, (i) => dot((i * 79) % 360, (i * 53) % 204, 1 + (i % 2), "#fff7"));
  const bird = (x, y, a = 0) =>
    at(
      x,
      y,
      path("M-11 6-31-6-28 6Z", "#af5039") +
        bead(0, 0, "#fa943f", 19) +
        dot(4, 5, 13, "#fff8dd") +
        dot(10, -4, 4, ink) +
        dot(11, -5, 1.5, "white") +
        path("M16-2 28 2 16 6Z", gold) +
        path("M-6 4Q-10-8-28-12Q-24 10-6 4", "#cf6133"),
      a,
    );
  const car = (x, y, a = 0, c = red) =>
    at(
      x,
      y,
      rect(-22, -12, 44, 24, c, 10) +
        rect(-12, -10, 22, 20, ink, 6) +
        rect(-9, -10, 13, 20, c, 3) +
        rect(15, -8, 4, 6, "white") +
        rect(15, 2, 4, 6, "white"),
      a,
    );
  const polar = (r, i, n) => [
    180 + Math.sin((i * 2 * Math.PI) / n) * r,
    102 - Math.cos((i * 2 * Math.PI) / n) * r,
  ];
  const wheel = (r, n, fn) => row(n, (i) => fn(...polar(r, i, n), i));
  const wrap = (i, n) => ((i % n) + n) % n;
  const turn = ["↶ Left", "Right ↷"];
  function game(title, goal, keys, draw, move, won, hint, gesture) {
    return { title, goal, keys, draw, move, won, hint, gesture };
  }

  return {
    firstflight(remix = false) {
      let step = 0,
        height = 1;
      const route = remix ? [2, 1, 2, 3, 2] : [2, 3, 2, 1, 2];
      return game(
        "First Flight",
        "Tap above or below the bird to flap or glide through all five stars.",
        ["Flap ↑", "Glide ↓"],
        () =>
          sky() +
          row(5, (i) => star(94 + 54 * i, 176 - route[i] * 44, 0.9, i < step ? mint : gold)) +
          moving("pip", bird(40 + 54 * step, 176 - height * 44, height > 1 ? -12 : 10)),
        (i) => {
          if (height + (i ? -1 : 1) !== route[step])
            return i ? "Flap up to the next star." : "Glide down to the next star.";
          height = route[step++];
          return step + " of 5 stars";
        },
        () => step === 5,
        remix ? "Flap, glide, flap twice, then glide." : "Follow the curve up twice, down twice, then up.",
        ({ y }) => (y < 176 - height * 44 ? 0 : 1),
      );
    },
    drifter(remix = false) {
      let x = 0,
        y = 0,
        angle = 0,
        trail = [[0, 0]];
      const target = remix ? 1.5 : 0.5;
      const road = (x, y) => [100 + 80 * x, 22 + 80 * y];
      return game(
        "Drifter",
        "Tap adjacent streets to loop around the star and return to the start.",
        ["Left ↰", "Ahead", "Right ↱"],
        () =>
          night() +
          row(
            3,
            (i) =>
              line("M100 " + (22 + 80 * i) + "h160", "#53628c", 29) +
              line("M" + (100 + i * 80) + " 22v160", "#53628c", 29),
          ) +
          dot(100, 22, 13, gold) +
          path(
            "M" + trail.map((p) => road(...p).join(" ")).join("L"),
            trail.length > 1 && !x && !y ? "#42dca684" : "none",
            mint,
            7,
          ) +
          star(...road(target, target), 0.86) +
          moving("car", car(...road(x, y), angle * 90)),
        (i) => {
          const a = wrap(angle + i - 1, 4),
            u = x + [1, 0, -1, 0][a],
            v = y + [0, 1, 0, -1][a];
          if (u < 0 || v < 0 || u > 2 || v > 2) return "Stay on the road.";
          if (trail.some(([p, q]) => p === u && q === v) && !(u === 0 && v === 0 && trail.length >= 4))
            return "Don’t cross the trail. Head back to the start.";
          // A loop contains the star when a horizontal ray crosses an odd number of edges.
          if (u === 0 && v === 0) {
            let crossings = 0;
            for (let j = 0; j < trail.length; j++) {
              const [p, q] = trail[j],
                next = trail[(j + 1) % trail.length];
              if (p > target && q > target !== next[1] > target) crossings++;
            }
            if (crossings % 2 === 0) return "The star is outside this loop. Try a wider route.";
          }
          angle = a;
          x = u;
          y = v;
          trail.push([x, y]);
          return "Heading " + ["east", "south", "west", "north"][a];
        },
        () => trail.length > 1 && !x && !y,
        remix
          ? "Drive around the outside of the whole grid."
          : "From the start, go ahead and make three right turns.",
        (point) => {
          const [cx, cy] = road(x, y);
          const direction = Math.round((Math.atan2(point.y - cy, point.x - cx) * 2) / Math.PI);
          const key = wrap(direction - angle + 1, 4);
          return key === 3 ? null : key;
        },
      );
    },
    foldport(remix = false) {
      let pos = remix ? 6 : 0;
      const target = remix ? 4 : 2;
      return game(
        "Foldport",
        "Deliver to house " + target + ". Each fold flips the letter the same distance past the crease.",
        ["Fold at 2", "Fold at 3"],
        () =>
          sky() +
          row(
            7,
            (i) =>
              rect(13 + i * 48, 77, 46, 53, i === target ? gold : "#fff3cd", 3) + label(36 + i * 48, 150, i),
          ) +
          moving(
            "letter",
            at(36 + 48 * pos, 90, rect(-19, 0, 38, 26, "white", 3) + line("M-19 2l19 14 19-14", red, 3)),
          ) +
          path("M" + (13 + target * 48) + " 73l23-23 23 23Z", red) +
          row(2, (i) =>
            hit(
              i,
              at(
                132 + 48 * i,
                0,
                rect(-22, 37, 44, 130, "transparent") +
                  line("M0 65V129", ink, 2) +
                  dot(0, 146, 17, ink) +
                  label(0, 146, i + 2, "white"),
              ),
            ),
          ),
        (i) => {
          const next = 2 * (i + 2) - pos;
          if (next < 0 || next > 6) return "That fold goes off the strip.";
          pos = next;
          return "House " + pos;
        },
        () => pos === target,
        remix ? "Fold at 3, then at 2." : "Fold at 2 to reach 4, then fold at 3.",
      );
    },
    cast(remix = false) {
      let offset = remix ? 4 : -3;
      return game(
        "CAST: Shadow Theatre",
        "Drag the yellow cutout until both shadows bridge the gaps under the fox.",
        ["← Slide", "Slide →"],
        () =>
          night() +
          [111, 249]
            .map((x) => path("M" + x + " 21l-68 120h136Z", "#ffcc6426") + dot(x, 21, 10, gold))
            .join("") +
          [0, 138, 276].map((x) => rect(x, 144, 84, 60, "#bb7c51", 3)).join("") +
          [83, 221].map((x) => moving("bridge" + x, rect(x + offset * 19, 144, 56, 12, violet))).join("") +
          moving("paper", rect(148 + offset * 14, 69, 64, 24, gold) + label(180 + offset * 14, 80, "↔")) +
          moving(
            "fox",
            at(
              offset === 0 ? 317 : 42,
              119,
              path("M-21-18-6-9H6L21-18 16 9 0 24-16 9Z", red) +
                path("M-16 6 0 13 16 6 0 24Z", "white") +
                dot(-8, 1, 3, ink) +
                dot(8, 1, 3, ink),
            ),
          ),
        (i) => {
          offset = Math.max(-5, Math.min(5, i > 1 ? i - 7 : offset + (i ? 1 : -1)));
          return offset < 0 ? "More to the right." : "More to the left.";
        },
        () => !offset,
        "The yellow cutout belongs halfway between the lights.",
        ({ x }) => 7 + Math.max(-5, Math.min(5, Math.round((x - 180) / 14))),
      );
    },
    wobbleriders(remix = false) {
      let left = remix ? 5 : 1,
        right = remix ? 1 : 5;
      const tire = (x, n) =>
        hit(
          x === 103 ? 1 : 0,
          dot(x, 130, 25 + 3 * n, ink) +
            dot(x, 130, 19 + n, "white") +
            bead(x, 130, mint, 9) +
            label(x, 184, n + " bar"),
        );
      return game(
        "Wobble Riders",
        "Tap a tire to pump it up. Reach 3 bar on both wheels.",
        ["Pump front", "Pump rear", "Bleed both"],
        () =>
          sky() +
          moving(
            "bike",
            at(
              0,
              0,
              tire(103, left) +
                tire(257, right) +
                line("M103 130L148 65 182 130H103M148 65H225L182 130M257 130L215 41H238", red, 9) +
                line("M129 60H161", ink, 10) +
                bead(182, 130, gold, 14),
              0,
            ) +
              hit(1, rect(78, 96, 55, 63, "transparent")) +
              hit(0, rect(229, 96, 55, 63, "transparent")),
          ),
        (i) => {
          if (i === 2) {
            left = Math.max(0, left - 1);
            right = Math.max(0, right - 1);
          } else if (i) left = Math.min(6, left + 1);
          else right = Math.min(6, right + 1);
          return "Rear " + left + " bar • Front " + right + " bar";
        },
        () => left === 3 && right === 3,
        remix
          ? "Bleed both twice, then pump the front tire to 3."
          : "Bleed both twice, then pump the rear tire to 3.",
      );
    },
    snowpark(remix = false) {
      let lane = 1,
        step = 0;
      const gates = remix ? [2, 1, 1, 0, 1] : [0, 1, 2, 2, 1];
      return game(
        "Snow Park",
        "Swipe left, right or up to carve through five gates. Start at the bottom.",
        ["↖ Carve", "Straight", "Carve ↗"],
        () =>
          rect(0, 0, 360, 204, "#dcf5ff") +
          row(6, (i) => line("M" + (i * 80 - 100) + " 204l130-204", "white", 16)) +
          row(6, (i) =>
            at(
              i < 3 ? 32 : 328,
              36 + 63 * (i % 3),
              path("M-19 10 0-30 19 10Z", "#57bfae") +
                path("M-14-5 0-36 14-5Z", "#278e87") +
                path("M-10-14 0-36 10-14Z", "white"),
            ),
          ) +
          row(5, (i) =>
            at(
              100 + gates[i] * 80,
              148 - i * 29,
              line("M-29 0v-20M29 0v-20", i < step ? mint : red, 5) +
                line("M-29-17H29", i < step ? mint : red, 4),
            ),
          ) +
          moving(
            "sled",
            at(
              100 + lane * 80,
              179 - step * 29,
              rect(-14, -19, 28, 38, ink, 12) + bead(0, 0, gold, 12) + rect(-12, -11, 24, 7, blue),
              0,
            ),
          ),
        (i) => {
          if (lane + i - 1 !== gates[step]) return "Aim for the next red gate.";
          lane = gates[step++];
          return step + " gates cleared";
        },
        () => step === 5,
        remix
          ? "Carve right, left, straight, left, then right."
          : "Carve left, right, right, straight, then left.",
        ({ dx, dy, x }) =>
          Math.abs(dx) > 20
            ? dx > 0
              ? 2
              : 0
            : dy < -15
              ? 1
              : Math.max(0, Math.min(2, Math.round((x - 100) / 80))),
      );
    },
    vaultbreaker(remix = false) {
      let dial = 0,
        step = 0;
      const code = remix ? [7, 2, 5] : [3, 1, 4];
      return game(
        "Vault Breaker",
        "Spin or tap the dial to find " + code.join(", ") + ". Press Set after each number.",
        [...turn, "Set"],
        () =>
          night() +
          dot(180, 102, 96, "#647693") +
          dot(180, 102, 89, ink) +
          (step === 3
            ? row(12, (i) => bead(118 + (i % 4) * 41, 64 + Math.floor(i / 4) * 40, gold, 19)) +
              star(180, 102, 2)
            : wheel(68, 8, (x, y, i) =>
                hit(
                  i + 3,
                  dot(x, y, 19, i === dial ? gold : "#ffffff24") + label(x, y, i, i === dial ? ink : "white"),
                ),
              ) +
              dot(180, 102, 41, "#102e46") +
              at(180, 102, path("M-6-33 0-45 6-33Z", gold), dial * 45) +
              row(3, (i) =>
                label(158 + i * 22, 104, i < step ? "✓" : code[i], i < step ? mint : "white", 19),
              )),
        (i) => {
          if (i > 2) dial = i - 3;
          else if (i !== 2) dial = wrap(dial + (i ? 1 : -1), 8);
          else if (dial === code[step]) step++;
          else return "Turn to " + code[step] + " before setting.";
          return "Dial " + dial + " • " + step + " locked";
        },
        () => step === 3,
        remix
          ? "Tap 7, 2 and 5. Press Set after each one."
          : "Turn right three clicks, set, left twice, set, then right three and set.",
        ({ x, y }) =>
          Math.hypot(x - 180, y - 102) < 42
            ? 2
            : 3 + wrap(Math.round((Math.atan2(x - 180, 102 - y) * 4) / Math.PI), 8),
      );
    },
    colorville(remix = false) {
      let paint = [],
        painted = false;
      const shades = { red, blue, gold, purple: "#9a74dd", orange: "#ff9852", green: "#55bb72" };
      const sample = remix ? "green" : "purple";
      const mix = () => {
        if (!paint.length) return "white";
        if (paint.length === 1 || paint[0] === paint[1]) return ["red", "blue", "gold"][paint[0]];
        if (!paint.includes(0)) return "green";
        if (!paint.includes(1)) return "orange";
        return "purple";
      };
      return game(
        "Colorville",
        "Tap two paint pots to match the " + sample + " sample. Tap the bear to paint it.",
        ["Red +", "Blue +", "Gold +", "Paint"],
        () =>
          rect(0, 0, 360, 204, "#ffe3c6") +
          rect(0, 150, 360, 54, "#dfab76") +
          label(84, 33, "Sample") +
          rect(53, 54, 62, 62, "#fff") +
          rect(59, 60, 50, 50, shades[sample]) +
          hit(0, bead(28, 152, red, 20) + label(28, 152, "R")) +
          hit(1, bead(71, 152, blue, 20) + label(71, 152, "B")) +
          hit(2, bead(114, 152, gold, 20) + label(114, 152, "G")) +
          rect(139, 105, 82, 62, "#fff", 16) +
          rect(145, 153 - paint.length * 19, 70, 8 + paint.length * 19, shades[mix()] || "white") +
          label(180, 87, paint.length + " / 2") +
          hit(
            3,
            at(
              277,
              110,
              dot(-25, -29, 17, "#fff") +
                dot(25, -29, 17, "#fff") +
                bead(0, 0, painted ? shades[sample] : "#fff", 42) +
                dot(-14, 0, 5, ink) +
                dot(14, 0, 5, ink) +
                dot(0, 12, 6, ink),
            ),
          ),
        (i) => {
          if (i === 3) {
            if (mix() === sample) painted = true;
            else {
              paint = [];
              return "Rinsed the brush. Try a different mix.";
            }
          } else if (paint.length < 2) {
            paint.push(i);
            if (paint.length === 1) return "One drop of " + mix() + ".";
            return mix() === sample
              ? "A match! Paint the bear."
              : "That made " + mix() + ". Tap Paint to rinse.";
          } else return "Paint the toy to empty the cup.";
        },
        () => painted,
        remix ? "Mix blue and gold, then paint." : "One red, one blue, then paint.",
      );
    },
    paperflock(remix = false) {
      let left = [true, true, true, true];
      const points = [
        [85, 119],
        [140, 88],
        [203, 119],
        [260, 85],
      ];
      const order = remix ? [0, 3, 2, 1] : [0, 3, 1, 2];
      return game(
        "Paper Flock",
        "Tap the paper birds to free them. Start with a bird on top of the pile.",
        ["1", "2", "3", "4"],
        () =>
          rect(0, 0, 360, 204, "#dcf2e7") +
          order
            .map((i) =>
              left[i]
                ? hit(
                    i,
                    at(
                      ...points[i],
                      path("M-66 4-33 10-21-52 27-6 51-22 65-7 44-9 19 40-25 34Z", colors[i], "white", 3) +
                        path("M-21-52-4 13 27-6Z", "#fff6") +
                        path("M-33 10-4 13 19 40Z", "#0002") +
                        dot(49, -13, 3, ink) +
                        label(6, 11, i + 1),
                    ),
                  )
                : "",
            )
            .join(""),
        (i) => {
          if (!left[i]) return "That bird has flown.";
          if (order.slice(order.indexOf(i) + 1).some((j) => left[j] && Math.abs(j - i) === 1))
            return "Another wing is on top.";
          left[i] = false;
          const count = left.filter(Boolean).length;
          return count === 1 ? "One bird left" : count + " birds left";
        },
        () => !left.some(Boolean),
        remix ? "Lift 2, 3, 1, then 4." : "Lift 3, 2, 4, then 1.",
      );
    },
  };
})();
if (typeof module === "object") module.exports = pocketGames;
