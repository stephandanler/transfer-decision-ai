// Runs every test_*.js in this folder; exits with 1 if any suite fails.
const { spawnSync } = require('child_process');
const fs = require('fs'), path = require('path');
let failed = 0, total = 0;
for (const f of fs.readdirSync(__dirname).filter((n) => /^test_.*\.js$/.test(n)).sort()) {
  const n = (fs.readFileSync(path.join(__dirname, f), 'utf8').match(/\bt2?\('/g) || []).length;
  const r = spawnSync(process.execPath, [f], { cwd: __dirname, encoding: 'utf8' });
  if (r.status === 0) { total += n; console.log(`ok    ${f.padEnd(20)} ${n} tests`); } else { failed++; console.log(`FAIL  ${f}\n${r.stdout}${r.stderr}`); }
}
console.log(failed ? `${failed} suite(s) failed` : `all ${total} tests passed`);
process.exit(failed ? 1 : 0);
