// Run with node --test _dev/test_trail.js
const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const vm = require("node:vm");
const script = fs.readFileSync(__dirname + "/../assets/trail.js", "utf8");
const trail = vm.runInNewContext(script + "\nSnailTrail;");

for (let level = 0; level < trail.count; level++) {
  test(`Level ${level + 1} starts unsolved and rotations are reversible`, () => {
    const game = trail.create(level);
    assert.equal(game.trace().solved, false);
    game.tiles.forEach((tile, i) => {
      game.rotate(i);
      if (tile.length === 1) assert.deepEqual(game.tiles[i], tile);
      else assert.notDeepEqual(game.tiles[i], tile);
      for (let turn = 0; turn < 3; turn++) game.rotate(i);
      assert.deepEqual(game.tiles[i], tile);
    });
  });

  test(`Hints finish level ${level + 1} after arbitrary moves`, () => {
    for (let offset = 0; offset < 16; offset++) {
      const game = trail.create(level);
      for (let i = 0; i < game.tiles.length; i++) {
        const turns = (offset * (i + 3) + i * i) % 4;
        for (let j = 0; j < turns; j++) game.rotate(i);
      }
      for (let i = 0; i < game.tiles.length && !game.trace().solved; i++) {
        assert.ok(Number.isInteger(game.hint()));
      }
      const {path, solved} = game.trace();
      assert.ok(solved);
      assert.equal(path[0], game.start);
      assert.equal(path.at(-1), game.goal);
      assert.equal(new Set(path).size, path.length);
      for (let i = 1; i < path.length; i++) {
        const [a, b] = [path[i - 1], path[i]];
        const dx = b % game.size - a % game.size;
        const dy = Math.floor(b / game.size) - Math.floor(a / game.size);
        assert.equal(Math.abs(dx) + Math.abs(dy), 1);
        const d = dx ? (dx > 0 ? 1 : 3) : (dy > 0 ? 2 : 0);
        assert.ok(game.tiles[a].includes(d));
        assert.ok(game.tiles[b].includes((d + 2) % 4));
      }
    }
  });
}
