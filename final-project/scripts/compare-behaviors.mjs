import { readFile, writeFile } from 'node:fs/promises';

const left = process.argv[2] ?? 'baseline/behaviors/original1.json';
const right = process.argv[3] ?? 'baseline/behaviors/current.json';
const reportFile = process.argv[4] ?? 'baseline/diff-behaviors.json';
const a = JSON.parse(await readFile(left, 'utf8'));
const b = JSON.parse(await readFile(right, 'utf8'));
const steps = [];
const walk = (x, y, path = '') => {
  if (typeof x !== typeof y) { steps.push({ path, left: x, right: y }); return; }
  if (x && typeof x === 'object') {
    for (const key of new Set([...Object.keys(x), ...Object.keys(y)])) walk(x[key], y[key], path ? `${path}.${key}` : key);
  } else if (x !== y) steps.push({ path, left: x, right: y });
};
walk(a, b);
await writeFile(reportFile, JSON.stringify({ left, right, differing: steps.length, firstDiffs: steps.slice(0, 40) }, null, 2));
console.log(JSON.stringify({ differing: steps.length, firstDiffs: steps.slice(0, 8) }));
if (steps.length) process.exitCode = 1;
