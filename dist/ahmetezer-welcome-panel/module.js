System.register(['react', '@grafana/data'], (function (exports) {
    'use strict';
    var useState, React, createTheme, PanelPlugin;
    return {
        setters: [function (module) {
            useState = module.useState;
            React = module.default;
        }, function (module) {
            createTheme = module.createTheme;
            PanelPlugin = module.PanelPlugin;
        }],
        execute: (function () {

            function statistics(points) {
                if (!points.length)
                    return null;
                const values = points.map((p) => p.value);
                return { count: values.length, latest: values[values.length - 1], mean: values.reduce((a, b) => a + b, 0) / values.length, min: Math.min(...values), max: Math.max(...values) };
            }

            function readSeries(frames) {
                return frames.flatMap((frame, frameIndex) => {
                    const timeField = frame.fields.find((field) => field.type === 'time');
                    return frame.fields.filter((field) => field.type === 'number').map((field, fieldIndex) => {
                        const points = [];
                        for (let i = 0; i < field.values.length; i++) {
                            const value = field.values[i];
                            const time = timeField ? timeField.values[i] : i * 60000;
                            if (typeof value === 'number' && Number.isFinite(value) && typeof time === 'number' && Number.isFinite(time))
                                points.push({ time, value });
                        }
                        return { key: `${frame.refId ?? frameIndex}-${fieldIndex}`, name: frame.name || field.name, points: points.sort((a, b) => a.time - b.time), hasTime: Boolean(timeField) };
                    });
                });
            }

            const palette = createTheme().visualization;
            function StudyPanel({ width, height, data, options }) {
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
                const x = (time) => 12 + (time - firstTime) / duration * (graphWidth - 24);
                const y = (value) => 128 - (value - min) / span * 112;
                return React.createElement("section", { "aria-label": "Study data panel", style: { width, height, overflow: 'auto', boxSizing: 'border-box', padding: 16 } },
                    React.createElement("h3", { style: { margin: '0 0 6px', fontSize: width < 400 ? 17 : 22 } }, options.heading || 'Study session monitor'),
                    React.createElement("p", { style: { margin: '0 0 12px', opacity: 0.8 } }, "Developed by Ahmet EZER \u00B7 2200008227"),
                    React.createElement("p", { style: { fontSize: 12 } }, "Query data from Grafana \u00B7 supplied dashboard uses simulated study samples"),
                    data.error ? React.createElement("p", { role: "alert" },
                        "Query failed: ",
                        data.error.message) : !stats ? React.createElement("p", null, data.state === 'Loading' ? 'Loading samples…' : 'No numeric samples in this time range. Choose a data source and query.') : React.createElement(React.Fragment, null,
                        series.length > 1 && React.createElement("label", null,
                            "Series ",
                            React.createElement("select", { "aria-label": "Series", value: current.key, onChange: (event) => setSelected(event.target.value) }, series.map((item) => React.createElement("option", { key: item.key, value: item.key }, item.name)))),
                        React.createElement("div", { style: { display: 'flex', flexWrap: 'wrap', gap: 20, margin: '12px 0' } }, [['Latest', stats.latest], ['Average', stats.mean], ['Minimum', stats.min], ['Maximum', stats.max]].map(([label, value]) => React.createElement("div", { key: label },
                            React.createElement("small", null, label),
                            React.createElement("div", { style: { color, fontSize: 24 } }, Number(value).toFixed(1))))),
                        React.createElement("svg", { role: "img", "aria-label": `${current.name}: ${stats.count} samples`, viewBox: `0 0 ${graphWidth} 140`, style: { width: '100%', minHeight: 110, maxHeight: 180 } },
                            React.createElement("line", { x1: "12", y1: "128", x2: graphWidth - 12, y2: "128", stroke: "currentColor", opacity: "0.3" }),
                            React.createElement("polyline", { fill: "none", stroke: color, strokeWidth: "2.5", points: points.map((p) => `${x(p.time)},${y(p.value)}`).join(' ') }),
                            points.map((p, i) => React.createElement("circle", { key: `${p.time}-${i}`, cx: x(p.time), cy: y(p.value), r: "3", fill: color },
                                React.createElement("title", null,
                                    current.hasTime ? new Date(p.time).toLocaleTimeString() : `Sample ${i + 1}`,
                                    ": ",
                                    p.value.toFixed(2))))),
                        React.createElement("p", { style: { fontSize: 12 } },
                            current.name,
                            " \u00B7 ",
                            stats.count,
                            " samples \u00B7 hover a point for its value"),
                        React.createElement("button", { type: "button", "aria-expanded": showTable, onClick: () => setShowTable(!showTable) }, showTable ? 'Hide samples' : 'Show samples'),
                        showTable && React.createElement("table", { style: { width: '100%', marginTop: 12 } },
                            React.createElement("thead", null,
                                React.createElement("tr", null,
                                    React.createElement("th", null, "Time / sample"),
                                    React.createElement("th", null, "Value"))),
                            React.createElement("tbody", null, points.slice(-20).map((p, i) => React.createElement("tr", { key: `${p.time}-${i}` },
                                React.createElement("td", null, current.hasTime ? new Date(p.time).toLocaleTimeString() : i + 1),
                                React.createElement("td", null, p.value.toFixed(2))))))));
            }
            const plugin = exports("plugin", new PanelPlugin(StudyPanel).setPanelOptions((builder) => builder
                .addTextInput({ path: 'heading', name: 'Heading', defaultValue: 'Study session monitor' })
                .addColorPicker({ path: 'color', name: 'Line and value color', defaultValue: '#73BF69' })));

        })
    };
}));
//# sourceMappingURL=module.js.map
