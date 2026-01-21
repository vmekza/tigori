// Calculate avatar level stage
export function calculateLevel(pointsTotal: number) {
  if (pointsTotal >= 200) return 2;
  if (pointsTotal >= 30) return 1;
  return 0;
}

// Calculate egg level stage
export function calculateEggStage(pointsTotal: number) {
  if (pointsTotal >= 30) return 3;
  if (pointsTotal >= 20) return 1;
  return 0;
}
