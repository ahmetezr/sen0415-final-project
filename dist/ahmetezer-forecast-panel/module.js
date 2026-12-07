System.register(['react', '@grafana/data'], (function (exports) {
    'use strict';
    var React, PanelPlugin;
    return {
        setters: [function (module) {
            React = module.default;
        }, function (module) {
            PanelPlugin = module.PanelPlugin;
        }],
        execute: (function () {

            // Least-squares line: x is elapsed minutes, y is the observed query value.
            function fitLine(points) {
                if (points.length < 3)
                    return null;
                const origin = points[0].time;
                const xs = points.map((p) => (p.time - origin) / 60000);
                const mx = xs.reduce((a, b) => a + b, 0) / xs.length;
                const my = points.reduce((a, p) => a + p.value, 0) / points.length;
                const denominator = xs.reduce((sum, x) => sum + (x - mx) ** 2, 0);
                if (!denominator)
                    return null;
                const slope = xs.reduce((sum, x, i) => sum + (x - mx) * (points[i].value - my), 0) / denominator;
                return { slope, predict: (time) => my + slope * ((time - origin) / 60000 - mx) };
            }
            function forecast(points) {
                if (points.length < 8)
                    return null;
                const model = fitLine(points);
                if (!model)
                    return null;
                const gaps = points.slice(1).map((p, i) => p.time - points[i].time).filter((gap) => gap > 0).sort((a, b) => a - b);
                if (!gaps.length)
                    return null;
                let modelError = 0, baselineError = 0;
                const start = Math.max(3, points.length - 5);
                // Walk-forward evaluation: a held-out sample never appears in its own training set.
                for (let i = start; i < points.length; i++) {
                    const training = fitLine(points.slice(0, i));
                    if (!training)
                        return null;
                    modelError += Math.abs(training.predict(points[i].time) - points[i].value);
                    baselineError += Math.abs(points[i - 1].value - points[i].value);
                }
                const time = points[points.length - 1].time + gaps[Math.floor(gaps.length / 2)];
                const evaluated = points.length - start;
                return { time, value: model.predict(time), slope: model.slope, mae: modelError / evaluated, baselineMae: baselineError / evaluated, evaluated };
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

            function ForecastPanel({ width, height, data }) {
                const series = readSeries(data.series)[0];
                const result = series?.hasTime ? forecast(series.points) : null;
                return React.createElement("section", { style: { width, height, overflow: 'auto', padding: 16, boxSizing: 'border-box' } },
                    React.createElement("h3", null, "Next sample estimate"),
                    React.createElement("p", null, "Developed by Ahmet EZER \u00B7 2200008227"),
                    React.createElement("p", null, "Small client-side learning model: linear regression fitted to the query's numeric samples."),
                    data.error ? React.createElement("p", { role: "alert" },
                        "Query failed: ",
                        data.error.message) : !result ? React.createElement("p", null, "Choose a time series with at least eight valid samples and different timestamps.") : React.createElement(React.Fragment, null,
                        React.createElement("strong", { style: { fontSize: width < 400 ? 26 : 36, color: '#8AB8FF' } }, result.value.toFixed(2)),
                        React.createElement("p", null,
                            "Estimate for ",
                            new Date(result.time).toLocaleTimeString(),
                            " \u00B7 ",
                            series?.name),
                        React.createElement("p", null,
                            "Trend: ",
                            result.slope.toFixed(3),
                            " units per minute"),
                        React.createElement("hr", null),
                        React.createElement("p", null,
                            "Walk-forward check on the last ",
                            result.evaluated,
                            " samples:"),
                        React.createElement("p", null,
                            "Model MAE: ",
                            React.createElement("strong", null, result.mae.toFixed(2)),
                            " \u00B7 Last-value baseline MAE: ",
                            React.createElement("strong", null, result.baselineMae.toFixed(2))),
                        React.createElement("p", null, result.mae < result.baselineMae ? 'The fitted trend did better on this small check.' : 'The last-value baseline did at least as well. The trend estimate may not help here.')),
                    React.createElement("small", null, "Experimental estimate, not a guarantee or a study recommendation. Demo data is simulated. No external AI service or API key is used."));
            }
            const plugin = exports("plugin", new PanelPlugin(ForecastPanel));

        })
    };
}));
//# sourceMappingURL=module.js.map
