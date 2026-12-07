import typescript from '@rollup/plugin-typescript';
export default [
  ['src/module.tsx', 'ahmetezer-welcome-panel'],
  ['src/forecast/module.tsx', 'ahmetezer-forecast-panel'],
  ['src/datasource/module.tsx', 'ahmetezer-study-datasource'],
].map(([input, id]) => ({ input, output: { file: `dist/${id}/module.js`, format: 'system', sourcemap: true }, external: ['react', '@grafana/data', 'rxjs'], plugins: [typescript()] }));
