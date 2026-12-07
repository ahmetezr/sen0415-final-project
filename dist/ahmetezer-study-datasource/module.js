System.register(['react', '@grafana/data', 'rxjs'], (function (exports) {
    'use strict';
    var React, DataSourcePlugin, DataSourceApi, LoadingState, toDataFrame, FieldType, Observable;
    return {
        setters: [function (module) {
            React = module.default;
        }, function (module) {
            DataSourcePlugin = module.DataSourcePlugin;
            DataSourceApi = module.DataSourceApi;
            LoadingState = module.LoadingState;
            toDataFrame = module.toDataFrame;
            FieldType = module.FieldType;
        }, function (module) {
            Observable = module.Observable;
        }],
        execute: (function () {

            function validateRows(input) {
                if (!Array.isArray(input))
                    throw new Error('API response must be an array.');
                return input.map((row) => {
                    if (typeof row !== 'object' || row === null || !('time' in row) || !('value' in row) || typeof row.time !== 'number' || typeof row.value !== 'number' || !Number.isFinite(row.time) || !Number.isFinite(row.value))
                        throw new Error('API returned an invalid sample.');
                    return { time: row.time, value: row.value };
                }).sort((a, b) => a.time - b.time);
            }

            class StudySource extends DataSourceApi {
                constructor(settings) {
                    super(settings);
                    this.base = (settings.jsonData.apiUrl || 'http://localhost:3102').replace(/\/$/, '');
                }
                query(request) {
                    return new Observable((subscriber) => {
                        const controller = new AbortController();
                        const sockets = [];
                        const timers = [];
                        const results = new Map();
                        const targets = request.targets.filter((target) => !target.hide);
                        const hasLive = targets.some((target) => target.live);
                        const emit = () => subscriber.next({ data: [...results.values()], state: hasLive ? LoadingState.Streaming : LoadingState.Done });
                        const fail = (message) => { if (!subscriber.closed)
                            subscriber.error(new Error(message)); };
                        const save = (target, rows) => {
                            results.set(target.refId, toDataFrame({ refId: target.refId, name: `${target.course || 'SEN0415'}${target.live ? ' · live demo' : ' · REST demo'}`, fields: [
                                    { name: 'Time', type: FieldType.time, values: rows.map((row) => row.time) },
                                    { name: 'Focus score', type: FieldType.number, values: rows.map((row) => row.value) },
                                ] }));
                        };
                        if (!targets.length) {
                            emit();
                            subscriber.complete();
                            return;
                        }
                        const timeout = setTimeout(() => { controller.abort(); fail('Study API timed out. Check docker compose logs api.'); }, 8000);
                        timers.push(timeout);
                        Promise.all(targets.map(async (target) => {
                            const params = new URLSearchParams({ course: target.course || 'SEN0415', limit: String(target.limit || 30), from: String(request.range.from.valueOf()), to: String(request.range.to.valueOf()) });
                            const response = await fetch(`${this.base}/samples?${params}`, { signal: controller.signal });
                            if (!response.ok)
                                throw new Error(`Study API returned HTTP ${response.status}.`);
                            save(target, validateRows(await response.json()));
                        })).then(() => {
                            clearTimeout(timeout);
                            if (subscriber.closed)
                                return;
                            emit();
                            if (!hasLive) {
                                subscriber.complete();
                                return;
                            }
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
                                    try {
                                        save(target, validateRows(JSON.parse(String(event.data))));
                                        emit();
                                    }
                                    catch {
                                        fail('The live stream returned invalid samples.');
                                    }
                                };
                                socket.onerror = () => fail('Live connection failed. Start the API service, then refresh the dashboard.');
                                socket.onclose = () => { if (!subscriber.closed)
                                    fail('Live stream closed. Refresh to reconnect.'); };
                            }
                        }).catch((error) => { if (!subscriber.closed)
                            fail(error instanceof Error ? error.message : 'Study API request failed.'); });
                        // Grafana unsubscribes when the query changes or the panel is removed.
                        return () => { controller.abort(); timers.forEach(clearTimeout); sockets.forEach((socket) => socket.close()); };
                    });
                }
                async testDatasource() {
                    try {
                        const response = await fetch(`${this.base}/health`, { signal: AbortSignal.timeout(8000) });
                        if (!response.ok)
                            throw new Error(`HTTP ${response.status}`);
                        const body = await response.json();
                        if (!body || typeof body !== 'object' || !('status' in body) || body.status !== 'ok')
                            throw new Error('Invalid health response');
                        return { status: 'success', message: 'Study API is available. Developed by Ahmet EZER.' };
                    }
                    catch {
                        return { status: 'error', message: 'Cannot reach Study API. Check its URL and run docker compose up -d.' };
                    }
                }
            }
            function QueryEditor({ query, onChange, onRunQuery }) {
                const update = (change) => { onChange({ ...query, ...change }); onRunQuery(); };
                return React.createElement("div", { style: { display: 'flex', gap: 16, flexWrap: 'wrap', padding: 10 } },
                    React.createElement("label", null,
                        "Course ",
                        React.createElement("select", { "aria-label": "Course", value: query.course || 'SEN0415', onChange: (e) => update({ course: e.target.value }) },
                            React.createElement("option", null, "SEN0415"),
                            React.createElement("option", null, "COM0402"))),
                    React.createElement("label", null,
                        "Samples ",
                        React.createElement("select", { "aria-label": "Samples", value: query.limit || 30, onChange: (e) => update({ limit: Number(e.target.value) }) }, [10, 30, 60].map((value) => React.createElement("option", { key: value }, value)))),
                    React.createElement("label", null,
                        React.createElement("input", { "aria-label": "Live WebSocket", type: "checkbox", checked: Boolean(query.live), onChange: (e) => update({ live: e.target.checked }) }),
                        " Live WebSocket (rolling window)"),
                    React.createElement("small", null, "Simulated study data \u00B7 Developed by Ahmet EZER"));
            }
            function ConfigEditor({ options, onOptionsChange }) {
                return React.createElement("div", null,
                    React.createElement("p", null, "Developed by Ahmet EZER \u00B7 2200008227"),
                    React.createElement("label", null,
                        "Study API URL ",
                        React.createElement("input", { "aria-label": "Study API URL", value: options.jsonData.apiUrl || 'http://localhost:3102', onChange: (e) => onOptionsChange({ ...options, jsonData: { ...options.jsonData, apiUrl: e.target.value } }) })),
                    React.createElement("p", null, "Local demo only. The browser must be able to reach this address."));
            }
            const plugin = exports("plugin", new DataSourcePlugin(StudySource).setQueryEditor(QueryEditor).setConfigEditor(ConfigEditor));

        })
    };
}));
//# sourceMappingURL=module.js.map
