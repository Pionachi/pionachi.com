// Tiles have one or two exits, numbered clockwise from north. Each route
// supplies a guaranteed solution, but any connected path to the star wins.
const SnailTrail = (() => {
  const levels = [
    {size: 3, route: [6, 7, 4, 1, 2], turns: [0, 1, 1, 3, 0]},
    {size: 4, route: [12, 8, 9, 10, 6, 5, 1, 2, 3], turns: [0, 3, 1, 2, 1, 0, 2, 1, 0]},
    {size: 5, route: [20, 21, 16, 15, 10, 5, 6, 7, 12, 17, 18, 13, 14, 9, 4],
      turns: [0, 1, 2, 3, 1, 1, 0, 2, 1, 3, 0, 2, 1, 1, 0]}
  ];

  function create(index) {
    const {size, route, turns} = levels[index];
    const steps = [-size, 1, size, -1];
    const tiles = Array.from({length: size * size}, (_, pos) => {
      const i = route.indexOf(pos);
      if (i < 0) {
        const direction = (pos * 3 + index) % 4;
        return [direction, (direction + 1 + pos % 2) % 4];
      }
      const neighbors = [route[i - 1], route[i + 1]].filter(n => n !== undefined);
      return neighbors.map(n => (steps.indexOf(n - pos) + turns[i]) % 4);
    });

    function rotate(pos) {
      if (tiles[pos].length === 2) tiles[pos] = tiles[pos].map(d => (d + 1) % 4);
    }

    function trace() {
      const path = [route[0]];
      let exit = tiles[route[0]][0];
      while (exit !== undefined) {
        const pos = path.at(-1);
        if ((exit === 1 && pos % size === size - 1) || (exit === 3 && pos % size === 0)) break;
        const next = pos + steps[exit];
        const entry = (exit + 2) % 4;
        if (!tiles[next]?.includes(entry) || path.includes(next)) break;
        path.push(next);
        exit = tiles[next].find(d => d !== entry);
      }
      return {path, solved: path.at(-1) === route.at(-1)};
    }

    function hint() {
      for (let i = 1; i < route.length - 1; i++) {
        const pos = route[i];
        const correct = () => [route[i - 1], route[i + 1]].every(n =>
          tiles[pos].includes(steps.indexOf(n - pos)));
        if (!correct()) {
          while (!correct()) rotate(pos);
          return pos;
        }
      }
    }
    return {size, tiles, start: route[0], goal: route.at(-1), rotate, trace, hint};
  }

  return {create, count: levels.length};
})();
