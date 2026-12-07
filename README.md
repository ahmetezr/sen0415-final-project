# SEN0415 Final Project — Study Monitor

**Ahmet EZER — 2200008227**  
İstanbul Kültür University, Fall 2026

This project contains two Grafana panels and one data source plugin. The main
panel shows study scores from queries, and the second panel tries a simple
next-value estimate. The data is simulated: it is not a record of my actual
study sessions or a measure of learning ability.

## Run

Install Docker Desktop and start its Linux engine. Extract the project, open a
terminal in this folder, then run:

```sh
docker compose up -d --build
```

Open **http://localhost:3101/d/ahmet-final-project**. Sign in with `admin` and
`local-demo-only`. The dashboard and both data sources are provisioned on startup.
The first start needs internet to download the Grafana and Node images. Later
starts reuse them. The prebuilt plugins in `dist/` are included.

The API uses http://localhost:3102. Both ports are bound to this computer only.
The password is a public local demo password, not an online account credential.
Use `docker compose down` to stop; this keeps the Grafana volume. API data resets
when its container restarts. There is no database or external AI account.

## Build and test

Use Node.js 24 (tested) and npm:

```sh
npm ci
npm ci --prefix api
npm run build
npm test
```

The build type-checks the TypeScript, creates three SystemJS modules with Rollup,
and copies each plugin's metadata and icon. React, RxJS and Grafana's API are
provided by Grafana at runtime. The API uses Node's HTTP server and the `ws`
package. Tests use Node's built-in runner, so no separate test framework is needed.
After rebuilding, reload Grafana; restart its container if plugin metadata changed.

## How to try the features

1. In **Study scores — REST query**, select SEN0415 or COM0402. The chart and
   latest/average/minimum/maximum values follow the selected query result.
2. Click **Show samples** to see the last 20 returned samples, or hover a chart
   point to read its timestamp and value.
3. Edit that panel. Under **Ahmet Study Monitor**, change **Heading** or **Line
   and value color**. In its query editor, change **Course** and **Samples**.
4. The **Live study score — WebSocket** panel updates every two seconds without
   pressing Refresh. This is an actual WebSocket connection carrying simulated
   values, not HTTP polling. Live mode uses a rolling window; the REST mode
   respects Grafana's selected time range.
5. **Experimental forecast** fits a line to the first time series received from
   Grafana. It compares prediction error with simply repeating the last value.
6. The fourth panel uses Grafana's existing TestData source. This demonstrates
   that the monitor also accepts query data from a source other than my own.

For an error demonstration, run `docker compose stop api`, then refresh. An error
is shown instead of silently pretending that old data is current. Run
`docker compose start api` and refresh to recover. Live streams close when the
panel is removed or its query changes; a disconnected stream requires Refresh.

## Bonuses implemented

| Category | Implementation and evidence |
| --- | --- |
| Existing datasource usage | Grafana TestData query in the fourth panel |
| Datasource operations | Course/sample count/time filtering, response validation and time-series conversion |
| New datasource plugin | `ahmetezer-study-datasource`: REST and WebSocket, query/config editors, connection test |
| Panel operations | Query chart, four statistics, series selection, hover values and sample table |
| Panel options and layout | Editable heading/color, wrapping summary blocks, scalable SVG and scrollable content |
| Additional panel | Separate `ahmetezer-forecast-panel` plugin, not just another instance of the main panel |
| Client-side AI/ML experiment | Least-squares regression and chronological baseline comparison, explained below |
| WebSocket | Node service pushes new samples every two seconds; Grafana receives an Observable stream |
| Tests | 18 passing tests covering calculations, malformed input, REST and real WebSocket messages |
| Documentation/code quality | Typed plugin code, separate data helpers, reproducible local setup and evidence folder |

These are bonus claims for the instructor to evaluate, not guaranteed point
values. Superset is the alternative project track and is not included. The
qualitative VBB category is not claimed as an automatic award.

## The small prediction model

The question is whether a recent trend predicts the next simulated focus score
better than just copying the last score. `fitLine` in `src/model.ts` learns the
slope and intercept of a straight line using least squares. Time is converted to
minutes from the first observation to avoid calculations on large epoch values.
The next timestamp uses the median positive gap between samples.

For a check, the last five values are predicted one at a time. Each prediction
uses only the earlier values, so it cannot see its answer during training. The
panel shows mean absolute error (MAE) for the line and for a last-value baseline.
Lower error is better. The message says when the baseline does just as well or
better. Then the final line is fitted to all available observations for the next
estimate. At least eight valid observations and distinct timestamps are required.

This is a small classical machine-learning/statistical model, not an LLM. It runs
entirely in the browser on Grafana query data. It is deliberately limited: scores
can oscillate, the five-point check is small, and the line can extrapolate outside
the normal range. It cannot assess real learning or recommend how long to study.
The synthetic demo shows how the method behaves; it does not establish accuracy
on real students. The tests include a perfect linear trend and constant values.

## Files and data flow

`api/server.mjs` → REST/WebSocket → `src/datasource/module.tsx` → Grafana data frames
→ `src/series.ts` → monitor or forecast panel.

- `src/module.tsx`: main panel and its two options.
- `src/model.ts`: validation, statistics and regression.
- `src/forecast/`: second panel and plugin metadata.
- `src/datasource/`: datasource implementation and plugin metadata.
- `api/`: local synthetic data service, package lock and Dockerfile.
- `tests/`: model/data-frame and HTTP/WebSocket tests.
- `dist/`: three built plugin folders.
- `dashboards/` and `provisioning/`: reproducible dashboard and sources.
- `evidence/`: build/test output, screenshots and demo.

## Troubleshooting

- Start Docker Desktop before running Compose.
- Open `localhost:3101` rather than `127.0.0.1:3101`: the API's browser origin
  allowlist is configured for localhost. Changing ports also requires updating
  the API origin and provisioned API URL.
- Use `docker compose logs api grafana` if a service does not start.
- Empty REST data can mean the selected time range has no samples. Use Last 6 hours.
- If plugins are missing, build again and run `docker compose restart grafana`.
- These are unsigned local student plugins, allowlisted by exact ID in Compose.
- This browser-only data source is for the local demo, not server-side alerting.

## References

- [Grafana panel tutorial](https://grafana.com/developers/plugin-tools/tutorials/build-a-panel-plugin)
- [Grafana datasource tutorial](https://grafana.com/developers/plugin-tools/tutorials/build-a-data-source-plugin)
- [Grafana streaming tutorial](https://grafana.com/developers/plugin-tools/tutorials/build-a-streaming-data-source-plugin)
- Course assignment: Final Project Assignment - Grafana/Superset Plugin.

A small Rollup setup is used instead of the generated starter so it can build
directly on Windows. AI coding assistance was used for implementation and checking;
the feature choices and limitations are documented here.

## Verification evidence

- `npm run build`: all three plugins passed strict TypeScript checking and bundling.
- `npm test`: 18 tests passed, 0 failed (`evidence/tests.txt`).
- In Grafana: both custom panels rendered, the datasource returned queries,
  the course selector and sample table worked, and query limit 10 changed the
  returned sample count. Heading and color options changed the preview.
- A live panel's displayed timestamps and values changed without Refresh.
- Stopping the API produced an explicit query error; the service was restarted.
- The layout was checked at a 600-pixel browser width (`narrow-layout.jpg`).
- `evidence/demo.mp4`: 66-second silent, captioned demonstration edited from
  captured browser frames. The final segment shows the options test screenshot.

## GitHub bonus

Public repository: https://github.com/ahmetezr/sen0415-final-project

The submitted ZIP was also extracted into a separate folder and checked with a
fresh `npm ci` followed by `npm run build`. All three plugins built successfully
without relying on the development folder's installed packages (7 December 2026).

## YouTube bonus

Public demo: https://youtu.be/L37fJMF8Poo

Published on 7 December 2026. The same 66-second video is included in
`evidence/demo.mp4`, so the demonstration is also available offline.
