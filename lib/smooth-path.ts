// A smooth SVG path through every point that never rises or dips past one (monotone cubic,
// Fritsch–Carlson), for the plain SVG charts. Points run left to right.
export function smoothPath(points: [number, number][]): string {
  const at = (n: number) => Number(n.toFixed(2));
  if (points.length === 0) return "";
  const [first, ...rest] = points;
  if (rest.length === 0) return `M${at(first![0])},${at(first![1])}`;
  const slopes = rest.map(([x, y], i) => (y - points[i]![1]) / (x - points[i]![0] || 1));
  const tangents = points.map((_, i) => {
    const before = slopes[i - 1];
    const after = slopes[i];
    if (before === undefined) return after!;
    if (after === undefined) return before;
    // a peak, a trough or a flat stretch is level there
    return before * after <= 0 ? 0 : (2 * before * after) / (before + after);
  });
  const curves = rest.map(([x, y], i) => {
    const [px, py] = points[i]!;
    const third = (x - px) / 3;
    return `C${at(px + third)},${at(py + tangents[i]! * third)} ${at(x - third)},${at(y - tangents[i + 1]! * third)} ${at(x)},${at(y)}`;
  });
  return `M${at(first![0])},${at(first![1])}${curves.join("")}`;
}
