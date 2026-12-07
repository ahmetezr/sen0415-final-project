import { cp, mkdir } from 'node:fs/promises';
for (const [source, id] of [['src', 'ahmetezer-welcome-panel'], ['src/forecast', 'ahmetezer-forecast-panel'], ['src/datasource', 'ahmetezer-study-datasource']]) {
  await mkdir(`dist/${id}/img`, { recursive: true });
  await cp(`${source}/plugin.json`, `dist/${id}/plugin.json`);
  await cp('src/img/logo.svg', `dist/${id}/img/logo.svg`);
}
console.log('Three plugin packages copied to dist.');
