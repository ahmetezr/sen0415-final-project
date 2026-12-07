export type Point = { time: number; value: number };
export function statistics(points: Point[]) {
  if (!points.length) return null;
  const values = points.map((p) => p.value);
  return { count: values.length, latest: values[values.length - 1], mean: values.reduce((a, b) => a + b, 0) / values.length, min: Math.min(...values), max: Math.max(...values) };
}
// Least-squares line: x is elapsed minutes, y is the observed query value.
export function fitLine(points: Point[]) {
  if (points.length < 3) return null;
  const origin = points[0].time;
  const xs = points.map((p) => (p.time - origin) / 60000);
  const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
  const my = points.reduce((a, p) => a + p.value, 0) / points.length;
  const denominator = xs.reduce((sum, x) => sum + (x - mx) ** 2, 0);
  if (!denominator) return null;
  const slope = xs.reduce((sum, x, i) => sum + (x - mx) * (points[i].value - my), 0) / denominator;
  return { slope, predict: (time: number) => my + slope * ((time - origin) / 60000 - mx) };
}
export function forecast(points: Point[]) {
  if (points.length < 8) return null;
  const model = fitLine(points);
  if (!model) return null;
  const gaps = points.slice(1).map((p, i) => p.time - points[i].time).filter((gap) => gap > 0).sort((a, b) => a - b);
  if (!gaps.length) return null;
  let modelError = 0, baselineError = 0;
  const start = Math.max(3, points.length - 5);
  // Walk-forward evaluation: a held-out sample never appears in its own training set.
  for (let i = start; i < points.length; i++) {
    const training = fitLine(points.slice(0, i));
    if (!training) return null;
    modelError += Math.abs(training.predict(points[i].time) - points[i].value);
    baselineError += Math.abs(points[i - 1].value - points[i].value);
  }
  const time = points[points.length - 1].time + gaps[Math.floor(gaps.length / 2)];
  const evaluated = points.length - start;
  return { time, value: model.predict(time), slope: model.slope, mae: modelError / evaluated, baselineMae: baselineError / evaluated, evaluated };
}
export function validateRows(input: unknown): Point[] {
  if (!Array.isArray(input)) throw new Error('API response must be an array.');
  return input.map((row: unknown) => {
    if (typeof row !== 'object' || row === null || !('time' in row) || !('value' in row) || typeof row.time !== 'number' || typeof row.value !== 'number' || !Number.isFinite(row.time) || !Number.isFinite(row.value)) throw new Error('API returned an invalid sample.');
    return { time: row.time, value: row.value };
  }).sort((a, b) => a.time - b.time);
}
