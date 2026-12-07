import type { DataFrame } from '@grafana/data';
import type { Point } from './model';
export function readSeries(frames: DataFrame[]) {
  return frames.flatMap((frame, frameIndex) => {
    const timeField = frame.fields.find((field) => field.type === 'time');
    return frame.fields.filter((field) => field.type === 'number').map((field, fieldIndex) => {
      const points: Point[] = [];
      for (let i = 0; i < field.values.length; i++) {
        const value: unknown = field.values[i];
        const time: unknown = timeField ? timeField.values[i] : i * 60000;
        if (typeof value === 'number' && Number.isFinite(value) && typeof time === 'number' && Number.isFinite(time)) points.push({ time, value });
      }
      return { key: `${frame.refId ?? frameIndex}-${fieldIndex}`, name: frame.name || field.name, points: points.sort((a, b) => a.time - b.time), hasTime: Boolean(timeField) };
    });
  });
}
