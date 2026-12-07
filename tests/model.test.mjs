import test from 'node:test';
import assert from 'node:assert/strict';
import { statistics, fitLine, forecast, validateRows } from '../src/model.ts';
import { readSeries } from '../src/series.ts';
const line = Array.from({ length: 12 }, (_, i) => ({ time: 1700000000000 + i * 60000, value: 10 + i * 2 }));
test('empty statistics and insufficient training data', () => { assert.equal(statistics([]), null); assert.equal(forecast(line.slice(0, 7)), null); });
test('summary handles negative and zero values', () => { assert.deepEqual(statistics([{time:0,value:-5},{time:1,value:0},{time:2,value:2}]), {count:3,latest:2,mean:-1,min:-5,max:2}); });
test('least squares learns slope and intercept', () => { const model = fitLine(line); assert.equal(model.slope, 2); assert.equal(model.predict(line[0].time + 12 * 60000), 34); });
test('walk-forward linear forecast beats last-value baseline', () => { const result = forecast(line); assert.equal(result.value, 34); assert.equal(result.mae, 0); assert.equal(result.baselineMae, 2); assert.equal(result.evaluated, 5); });
test('constant data ties baseline without NaN', () => { const result = forecast(line.map((p) => ({...p,value:7}))); assert.equal(result.value, 7); assert.equal(result.mae, 0); assert.equal(result.baselineMae, 0); });
test('identical timestamps cannot train a trend', () => { assert.equal(forecast(line.map((p) => ({...p,time:0}))), null); });
test('model does not modify input', () => { const before = structuredClone(line); forecast(line); assert.deepEqual(line,before); });
test('validation sorts new rows without changing input', () => { const rows = [{time:2,value:4},{time:1,value:3}]; assert.deepEqual(validateRows(rows),[rows[1],rows[0]]); assert.equal(rows[0].time,2); });
test('invalid API payloads fail explicitly', () => { for (const input of [{},null,[{time:0,value:'2'}],[{time:0,value:NaN}],[{time:Infinity,value:1}]]) assert.throws(() => validateRows(input)); });
test('Grafana adapter ignores nulls, strings and non-finite numbers', () => {
 const frames = [{name:'demo',refId:'A',fields:[{name:'Time',type:'time',values:[1,2,3,4,5,6]},{name:'Score',type:'number',values:[2,null,NaN,Infinity,'7',8]}]}];
 assert.deepEqual(readSeries(frames)[0].points,[{time:1,value:2},{time:6,value:8}]);
});
test('Grafana adapter supports multiple fields and frames', () => { const frames = [{fields:[{name:'A',type:'number',values:[1,2]},{name:'B',type:'number',values:[3,4]}]},{fields:[{name:'C',type:'number',values:[5]}]}]; assert.equal(readSeries(frames).length,3); assert.equal(readSeries(frames)[0].hasTime,false); });
