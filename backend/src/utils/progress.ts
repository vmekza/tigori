// calculate player level based on pointsTotal
export function calculateLevel(pointsTotal: number) {
  if (pointsTotal >= 500) return 3;
  if (pointsTotal >= 200) return 2;
  if (pointsTotal >= 30) return 1;
  return 0;
}

// egg stage by SPENT points (taps), not earned points
export function calculateEggStage(eggSpent: number) {
  if (eggSpent >= 30) return 2; // hatched image
  if (eggSpent >= 20) return 1; // cracks image
  return 0; // whole egg
}
