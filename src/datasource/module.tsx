import React from 'react';
import { DataSourceApi, DataSourcePlugin, FieldType, LoadingState, toDataFrame, type DataQuery, type DataQueryRequest, type DataQueryResponse, type DataSourceJsonData, type DataSourceInstanceSettings, type QueryEditorProps, type DataSourcePluginOptionsEditorProps } from '@grafana/data';
import { Observable } from 'rxjs';
import { validateRows, type Point } from '../model';
interface Query extends DataQuery { course?: string; limit?: number; live?: boolean }
interface Settings extends DataSourceJsonData { apiUrl?: string }
class StudySource extends DataSourceApi<Query, Settings> {
  private base: string;
  constructor(settings: DataSourceInstanceSettings<Settings>) {
    super(settings);
    this.base = (settings.jsonData.apiUrl || 'http://localhost:3102').replace(/\/$/, '');
  }
  query(request: DataQueryRequest<Query>) {
    return new Observable<DataQueryResponse>((subscriber) => {
      const controller = new AbortController();
      const sockets: WebSocket[] = [];
      const timers: ReturnType<typeof setTimeout>[] = [];
      const results = new Map<string, ReturnType<typeof toDataFrame>>();
      const targets = request.targets.filter((target) => !target.hide);
      const hasLive = targets.some((target) => target.live);
      const emit = () => subscriber.next({ data: [...results.values()], state: hasLive ? LoadingState.Streaming : LoadingState.Done });
      const fail = (message: string) => { if (!subscriber.closed) subscriber.error(new Error(message)); };
      const save = (target: Query, rows: Point[]) => {
        results.set(target.refId, toDataFrame({ refId: target.refId, name: `${target.course || 'SEN0415'}${target.live ? ' · live demo' : ' · REST demo'}`, fields: [
          { name: 'Time', type: FieldType.time, values: rows.map((row) => row.time) },
          { name: 'Focus score', type: FieldType.number, values: rows.map((row) => row.value) },
        ] }));
      };
      if (!targets.length) { emit(); subscriber.complete(); return; }
      const timeout = setTimeout(() => { controller.abort(); fail('Study API timed out. Check docker compose logs api.'); }, 8000);
      timers.push(timeout);
      Promise.all(targets.map(async (target) => {
        const params = new URLSearchParams({ course: target.course || 'SEN0415', limit: String(target.limit || 30), from: String(request.range.from.valueOf()), to: String(request.range.to.valueOf()) });
        const response = await fetch(`${this.base}/samples?${params}`, { signal: controller.signal });
        if (!response.ok) throw new Error(`Study API returned HTTP ${response.status}.`);
        save(target, validateRows(await response.json()));
      })).then(() => {
        clearTimeout(timeout);
        if (subscriber.closed) return;
        emit();
        if (!hasLive) { subscriber.complete(); return; }
        for (const target of targets.filter((item) => item.live)) {
          const url = new URL('/live', this.base);
          url.protocol = url.protocol === 'https:' ? 'wss:' : 'ws:';
          url.searchParams.set('course', target.course || 'SEN0415');
          url.searchParams.set('limit', String(target.limit || 30));
          const socket = new WebSocket(url);
          sockets.push(socket);
          const connectionTimeout = setTimeout(() => fail('WebSocket connection timed out.'), 8000);
          timers.push(connectionTimeout);
          socket.onopen = () => clearTimeout(connectionTimeout);
          socket.onmessage = (event) => {
            try { save(target, validateRows(JSON.parse(String(event.data)))); emit(); }
            catch { fail('The live stream returned invalid samples.'); }
          };
          socket.onerror = () => fail('Live connection failed. Start the API service, then refresh the dashboard.');
          socket.onclose = () => { if (!subscriber.closed) fail('Live stream closed. Refresh to reconnect.'); };
        }
      }).catch((error: unknown) => { if (!subscriber.closed) fail(error instanceof Error ? error.message : 'Study API request failed.'); });
      // Grafana unsubscribes when the query changes or the panel is removed.
      return () => { controller.abort(); timers.forEach(clearTimeout); sockets.forEach((socket) => socket.close()); };
    });
  }
  async testDatasource() {
    try {
      const response = await fetch(`${this.base}/health`, { signal: AbortSignal.timeout(8000) });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      const body: unknown = await response.json();
      if (!body || typeof body !== 'object' || !('status' in body) || body.status !== 'ok') throw new Error('Invalid health response');
      return { status: 'success', message: 'Study API is available. Developed by Ahmet EZER.' };
    } catch { return { status: 'error', message: 'Cannot reach Study API. Check its URL and run docker compose up -d.' }; }
  }
}
function QueryEditor({ query, onChange, onRunQuery }: QueryEditorProps<StudySource, Query, Settings>) {
  const update = (change: Partial<Query>) => { onChange({ ...query, ...change }); onRunQuery(); };
  return <div style={{ display: 'flex', gap: 16, flexWrap: 'wrap', padding: 10 }}>
    <label>Course <select aria-label="Course" value={query.course || 'SEN0415'} onChange={(e) => update({ course: e.target.value })}><option>SEN0415</option><option>COM0402</option></select></label>
    <label>Samples <select aria-label="Samples" value={query.limit || 30} onChange={(e) => update({ limit: Number(e.target.value) })}>{[10, 30, 60].map((value) => <option key={value}>{value}</option>)}</select></label>
    <label><input aria-label="Live WebSocket" type="checkbox" checked={Boolean(query.live)} onChange={(e) => update({ live: e.target.checked })} /> Live WebSocket (rolling window)</label>
    <small>Simulated study data · Developed by Ahmet EZER</small>
  </div>;
}
function ConfigEditor({ options, onOptionsChange }: DataSourcePluginOptionsEditorProps<Settings>) {
  return <div><p>Developed by Ahmet EZER · 2200008227</p><label>Study API URL <input aria-label="Study API URL" value={options.jsonData.apiUrl || 'http://localhost:3102'} onChange={(e) => onOptionsChange({ ...options, jsonData: { ...options.jsonData, apiUrl: e.target.value } })} /></label><p>Local demo only. The browser must be able to reach this address.</p></div>;
}
export const plugin = new DataSourcePlugin(StudySource).setQueryEditor(QueryEditor).setConfigEditor(ConfigEditor);
