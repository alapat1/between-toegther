// Puts a run's screenshots side by side and prints them into the log as text, so
// they can be looked at without downloading anything: node sheet.mjs OUT_DIR
import { readdirSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { chromium } from 'playwright';
const dir = process.argv[2];
const files = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.png')).sort() : [];
const b = await chromium.launch(); const p = await b.newPage({ viewport: { width: 2000, height: 700 } });
for (let i = 0, n = 1; i < files.length; i += 7, n++) {
  const cells = files.slice(i, i + 7).map((f) => `<figure><img src="data:image/png;base64,${readFileSync(`${dir}/${f}`).toString('base64')}"><figcaption>${f}</figcaption></figure>`).join('');
  await p.setContent(`<style>body{margin:6px;display:flex;gap:8px;font:15px sans-serif;width:max-content}figure{margin:0}img{height:640px;display:block}</style>${cells}`);
  const buf = await p.locator('body').screenshot({ type: 'jpeg', quality: 62 });
  writeFileSync(`${dir}/sheet-${n}.jpg`, buf);
  const text = buf.toString('base64');
  for (let k = 0; k < text.length; k += 6000) console.log(`SHEET${n}:${text.slice(k, k + 6000)}`);
}
await b.close();
