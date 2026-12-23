const { test } = require("node:test");
const assert = require("node:assert/strict");
const games = require("../assets/minis.js");
const fs = require("node:fs");
const path = require("node:path");

const solutions = {
  firstflight: [0, 0, 1, 1, 0],
  drifter: [1, 2, 2, 2],
  foldport: [0, 1],
  cast: [1, 1, 1],
  wobbleriders: [2, 2, 1, 1, 1],
  snowpark: [0, 2, 2, 1, 0],
  vaultbreaker: [1, 1, 1, 2, 0, 0, 2, 1, 1, 1, 2],
  colorville: [0, 1, 3],
  paperflock: [2, 3, 1, 0],
};

for (const [slug, steps] of Object.entries(solutions)) {
  test(slug + " can be won and restarted", () => {
    const game = games[slug]();
    const original = game.draw();
    for (const key of steps) {
      assert.ok(!game.won());
      assert.ok(game.keys[key]);
      game.move(key);
      assert.doesNotMatch(game.draw(), /NaN|undefined/);
    }
    assert.ok(game.won());
    assert.equal(games[slug]().draw(), original);
  });
}
test("only the nine selected titles include arcade scripts", () => {
  assert.deepEqual(Object.keys(games).sort(), Object.keys(solutions).sort());
  const dir = path.join(__dirname, "../g");
  for (const slug of fs.readdirSync(dir)) {
    if (!fs.statSync(path.join(dir, slug)).isDirectory()) continue;
    const html = fs.readFileSync(path.join(dir, slug, "index.html"), "utf8");
    assert.equal(html.includes("/assets/arcade.js"), Object.hasOwn(games, slug), slug);
  }
});
test("a wrong turn, blocked bird or incorrect paint mix can be recovered", () => {
  const car = games.drifter(),
    birds = games.paperflock(),
    paint = games.colorville();
  const start = car.draw(),
    pile = birds.draw(),
    blank = paint.draw();
  car.move(0);
  birds.move(3);
  for (const i of [0, 0, 3]) paint.move(i);
  assert.equal(car.draw(), start);
  assert.equal(birds.draw(), pile);
  assert.equal(paint.draw(), blank);
});
test("spin the dial and drag the shadow using board coordinates", () => {
  const vault = games.vaultbreaker(),
    cast = games.cast();
  for (const [x, y] of [
    [228, 150],
    [228, 54],
    [180, 170],
  ]) {
    vault.move(vault.gesture({ x, y }));
    vault.move(2);
  }
  assert.ok(vault.won());
  cast.move(cast.gesture({ x: 180 }));
  assert.ok(cast.won());
});

const remixes = {
  firstflight: [0, 1, 0, 0, 1],
  drifter: [1, 1, 2, 1, 2, 1, 2, 1],
  foldport: [1, 0],
  cast: [0, 0, 0, 0],
  wobbleriders: [2, 2, 0, 0, 0],
  snowpark: [2, 0, 1, 0, 2],
  vaultbreaker: [0, 2, 1, 1, 1, 2, 1, 1, 1, 2],
  colorville: [1, 2, 3],
  paperflock: [1, 2, 0, 3],
};
for (const [slug, steps] of Object.entries(remixes)) {
  test(slug + " has a different, solvable replay", () => {
    const replay = games[slug](true);
    assert.notEqual(replay.draw(), games[slug]().draw());
    for (const i of steps) {
      assert.ok(!replay.won());
      replay.move(i);
      assert.doesNotMatch(replay.draw(), /NaN|undefined/);
    }
    assert.ok(replay.won());
  });
}
