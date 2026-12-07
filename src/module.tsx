import React, { useState } from 'react';
import { createTheme, PanelPlugin, type PanelProps } from '@grafana/data';
import { statistics } from './model';
import { readSeries } from './series';
type Options = { heading: string; color: string };
const palette = createTheme().visualization;
function StudyPanel({ width, height, data, options }: PanelProps<Options>) {
  const [selected, setSelected] = useState('');
  const [showTable, setShowTable] = useState(false);
  const series = readSeries(data.series);
  const current = series.find((item) => item.key === selected) ?? series[0];
  const points = current?.points ?? [];
  const stats = statistics(points);
  const color = palette.getColorByName(options.color || '#73BF69');
  const graphWidth = Math.max(220, width - 48);
  const min = stats?.min ?? 0;
  const span = (stats?.max ?? 1) - min || 1;
  const firstTime = points[0]?.time ?? 0;
  const duration = (points[points.length - 1]?.time ?? 1) - firstTime || 1;
  const x = (time: number) => 12 + (time - firstTime) / duration * (graphWidth - 24);
  const y = (value: number) => 128 - (value - min) / span * 112;
  return <section aria-label="Study data panel" style={{ width, height, overflow: 'auto', boxSizing: 'border-box', padding: 16 }}>
    <h3 style={{ margin: '0 0 6px', fontSize: width < 400 ? 17 : 22 }}>{options.heading || 'Study session monitor'}</h3>
    <p style={{ margin: '0 0 12px', opacity: 0.8 }}>Developed by Ahmet EZER · 2200008227</p>
    <p style={{ fontSize: 12 }}>Query data from Grafana · supplied dashboard uses simulated study samples</p>
    {data.error ? <p role="alert">Query failed: {data.error.message}</p> : !stats ? <p>{data.state === 'Loading' ? 'Loading samples…' : 'No numeric samples in this time range. Choose a data source and query.'}</p> : <>
      {series.length > 1 && <label>Series <select aria-label="Series" value={current.key} onChange={(event) => setSelected(event.target.value)}>{series.map((item) => <option key={item.key} value={item.key}>{item.name}</option>)}</select></label>}
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 20, margin: '12px 0' }}>
        {[['Latest', stats.latest], ['Average', stats.mean], ['Minimum', stats.min], ['Maximum', stats.max]].map(([label, value]) => <div key={label}><small>{label}</small><div style={{ color, fontSize: 24 }}>{Number(value).toFixed(1)}</div></div>)}
      </div>
      <svg role="img" aria-label={`${current.name}: ${stats.count} samples`} viewBox={`0 0 ${graphWidth} 140`} style={{ width: '100%', minHeight: 110, maxHeight: 180 }}>
        <line x1="12" y1="128" x2={graphWidth - 12} y2="128" stroke="currentColor" opacity="0.3" />
        <polyline fill="none" stroke={color} strokeWidth="2.5" points={points.map((p) => `${x(p.time)},${y(p.value)}`).join(' ')} />
        {points.map((p, i) => <circle key={`${p.time}-${i}`} cx={x(p.time)} cy={y(p.value)} r="3" fill={color}><title>{current.hasTime ? new Date(p.time).toLocaleTimeString() : `Sample ${i + 1}`}: {p.value.toFixed(2)}</title></circle>)}
      </svg>
      <p style={{ fontSize: 12 }}>{current.name} · {stats.count} samples · hover a point for its value</p>
      <button type="button" aria-expanded={showTable} onClick={() => setShowTable(!showTable)}>{showTable ? 'Hide samples' : 'Show samples'}</button>
      {showTable && <table style={{ width: '100%', marginTop: 12 }}><thead><tr><th>Time / sample</th><th>Value</th></tr></thead><tbody>{points.slice(-20).map((p, i) => <tr key={`${p.time}-${i}`}><td>{current.hasTime ? new Date(p.time).toLocaleTimeString() : i + 1}</td><td>{p.value.toFixed(2)}</td></tr>)}</tbody></table>}
    </>}
  </section>;
}
export const plugin = new PanelPlugin<Options>(StudyPanel).setPanelOptions((builder) => builder
  .addTextInput({ path: 'heading', name: 'Heading', defaultValue: 'Study session monitor' })
  .addColorPicker({ path: 'color', name: 'Line and value color', defaultValue: '#73BF69' }));
