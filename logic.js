export function calculateLevel(score) {
  return Math.floor(score / 200) + 1;
}

export function createCoinLayout(count) {
  const coins = [];

  for (let index = 0; index < count; index += 1) {
    const lane = index % 6;
    const x = 80 + index * 42;
    const y = lane === 0
      ? 392
      : lane === 1
        ? 352
        : lane === 2
          ? 316
          : lane === 3
            ? 282
            : lane === 4
              ? 248
              : 214;

    coins.push({
      x,
      y,
      collected: false,
      radius: 10,
    });
  }

  return coins;
}

export function createObstacleLayout() {
  const obstacles = [
    { x: 180, y: 400, width: 24, height: 38, floating: false, rollUnder: false },
    { x: 340, y: 398, width: 30, height: 42, floating: false, rollUnder: false },
    { x: 520, y: 396, width: 34, height: 46, floating: false, rollUnder: false },
    { x: 700, y: 400, width: 28, height: 40, floating: false, rollUnder: false },
    { x: 320, y: 330, width: 40, height: 12, floating: true, rollUnder: false },
    { x: 760, y: 312, width: 44, height: 12, floating: true, rollUnder: true },
  ];

  return obstacles.map((obstacle, index) => ({
    ...obstacle,
    x: obstacle.x + index * 120,
  }));
}
