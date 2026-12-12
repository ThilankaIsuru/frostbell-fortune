/* Streams every book of one mode as JSON lines. Usage: node generate.cjs <mode> [attemptsFile] */
const cfg = require('./config.json'), generate = require('./model.js')(cfg);
const { once } = require('node:events'), fs = require('node:fs');
(async () => {
  const mode = process.argv[2], n = generate.size(mode); let attempts = 0, conditional = 0;
  for (let i = 1; i <= n; i++) {
    const b = generate(mode, i);
    if (b.attempts) { attempts += b.attempts; conditional++; delete b.attempts; }
    if (!process.stdout.write(JSON.stringify(b) + '\n')) await once(process.stdout, 'drain');
  }
  if (process.argv[3]) fs.writeFileSync(process.argv[3], JSON.stringify({ mode, conditional, attempts }));
})();
