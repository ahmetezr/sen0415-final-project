import React from 'react';
import { PanelPlugin, type PanelProps } from '@grafana/data';
import { forecast } from '../model';
import { readSeries } from '../series';
function ForecastPanel({ width, height, data }: PanelProps) {
  const series = readSeries(data.series)[0];
  const result = series?.hasTime ? forecast(series.points) : null;
  return <section style={{ width, height, overflow: 'auto', padding: 16, boxSizing: 'border-box' }}>
    <h3>Next sample estimate</h3>
    <p>Developed by Ahmet EZER · 2200008227</p>
    <p>Small client-side learning model: linear regression fitted to the query's numeric samples.</p>
    {data.error ? <p role="alert">Query failed: {data.error.message}</p> : !result ? <p>Choose a time series with at least eight valid samples and different timestamps.</p> : <>
      <strong style={{ fontSize: width < 400 ? 26 : 36, color: '#8AB8FF' }}>{result.value.toFixed(2)}</strong>
      <p>Estimate for {new Date(result.time).toLocaleTimeString()} · {series?.name}</p>
      <p>Trend: {result.slope.toFixed(3)} units per minute</p><hr />
      <p>Walk-forward check on the last {result.evaluated} samples:</p>
      <p>Model MAE: <strong>{result.mae.toFixed(2)}</strong> · Last-value baseline MAE: <strong>{result.baselineMae.toFixed(2)}</strong></p>
      <p>{result.mae < result.baselineMae ? 'The fitted trend did better on this small check.' : 'The last-value baseline did at least as well. The trend estimate may not help here.'}</p>
    </>}
    <small>Experimental estimate, not a guarantee or a study recommendation. Demo data is simulated. No external AI service or API key is used.</small>
  </section>;
}
export const plugin = new PanelPlugin(ForecastPanel);
