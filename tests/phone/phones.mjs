// Three ways to hold a phone, all with the same handful of actions:
//   ios      Safari in the iPhone Simulator, touched through Appium; the page itself
//            answers questions through agent.mjs
//   android  Chrome in the Android emulator, touched through the system (adb)
//   desk     a phone-sized Chromium window, to try the script itself
// Taps go to the screen, not the page, so browser bars, notches and touch
// handling all count.
import { execFile, execFileSync } from 'node:child_process';
import { promisify } from 'node:util';
const run = promisify(execFile);
export const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Finds where the page sits on the screen by touching it and asking the page. */
async function calibrate(p) {
  await p.eval(`document.documentElement.innerHTML = '<body style="height:100vh;margin:0;background:#fff"></body>'; window.__hit = null; window.addEventListener('pointerdown', (e) => { window.__hit = [e.clientX, e.clientY]; }, true); 1`);
  // the browser's bar can still be settling, so measure until it holds still
  let same = 0;
  for (let i = 0; i < 20; i++) {
    await p.eval('window.__hit = null; 1'); await p.touch(180, 400); await sleep(900);
    const hit = await p.eval('window.__hit'); if (!hit) continue;
    const off = [180 - hit[0], 400 - hit[1]]; same = String(off) === String(p.off) ? same + 1 : 0; p.off = off;
    if (same === 3) { p.tall = await p.eval('innerHeight'); return; }
  }
  await p.shot(`${process.env.OUT || '.'}/stuck.png`).catch(() => {});
  throw new Error('the page never held still under a touch');
}

export async function android() {
  const { chromium } = await import('playwright');
  const adb = (...a) => run('adb', a);
  await adb('shell', "echo 'chrome --disable-fre --no-default-browser-check --no-first-run --disable-notifications' > /data/local/tmp/chrome-command-line");
  // a busy emulator says "Pixel Launcher isn't responding" over the page
  await adb('shell', 'settings', 'put', 'global', 'hide_error_dialogs', '1');
  await adb('shell', 'am', 'set-debug-app', '--persistent', 'com.android.chrome');
  await adb('shell', 'pm', 'grant', 'com.android.chrome', 'android.permission.POST_NOTIFICATIONS').catch(() => {});
  await adb('reverse', 'tcp:4173', 'tcp:4173');
  await adb('shell', 'am', 'start', '-n', 'com.android.chrome/com.google.android.apps.chrome.Main', '-d', 'http://localhost:4173/robots.txt');
  await sleep(12000);
  // Chrome's welcome screens sit on top of the page until they're answered
  for (let i = 0; i < 8; i++) {
    const { stdout: xml } = await adb('exec-out', 'uiautomator', 'dump', '/dev/tty').catch(() => ({ stdout: '' }));
    const node = [...xml.matchAll(/<node [^>]*>/g)].map((m) => m[0]).find((n) => /text="(Use without an account|Stay signed out|No thanks|No, thanks|Skip|Not now|Got it|Accept (&amp;|&) continue|Don.t allow|Wait|Dismiss|OK)"/i.test(n));
    if (!node) { if (xml.includes('localhost:4173') || i > 4) break; await sleep(2500); continue; }
    const [x1, y1, x2, y2] = node.match(/bounds="\[(\d+),(\d+)\]\[(\d+),(\d+)\]"/).slice(1).map(Number);
    console.log('closing:', node.match(/text="([^"]*)"/)[1]);
    await adb('shell', 'input', 'tap', String((x1 + x2) >> 1), String((y1 + y2) >> 1)); await sleep(3000);
  }
  await adb('forward', 'tcp:9222', 'localabstract:chrome_devtools_remote');
  const b = await chromium.connectOverCDP('http://127.0.0.1:9222');
  const page = b.contexts()[0].pages().find((q) => q.url().includes('4173')) || b.contexts()[0].pages()[0];
  const cdp = await page.context().newCDPSession(page);
  const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  const dpr = await page.evaluate(() => devicePixelRatio);
  const p = {
    name: 'android', errors, off: [0, 0],
    eval: (js) => page.evaluate(js),
    open: (u) => page.goto(u),
    touch: (x, y) => adb('shell', 'input', 'tap', String(Math.round(x * dpr)), String(Math.round(y * dpr))),
    type: (t) => adb('shell', 'input', 'text', t.replace(/ /g, '%s')),
    hideKeys: () => adb('shell', 'input', 'keyevent', '111'),
    // several fingers at once, through the browser's own touch input
    async mash(points) {
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points.map(([x, y], id) => ({ x, y, id })) });
      await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
    },
    async shot(file) { const { stdout } = await run('adb', ['exec-out', 'screencap', '-p'], { encoding: 'buffer', maxBuffer: 6e7 }); (await import('node:fs')).writeFileSync(file, stdout); },
    background: async () => { await adb('shell', 'input', 'keyevent', '3'); await sleep(6000); await adb('shell', 'am', 'start', '-n', 'com.android.chrome/com.google.android.apps.chrome.Main'); },
    about: () => execFileSync('adb', ['shell', 'getprop', 'ro.build.version.release']).toString().trim(),
    close: () => b.close()
  };
  await calibrate(p);
  return p;
}

/** Opens a page and waits until it's the one answering. */
async function visit(site, go) { const was = site.page(); await go(); for (let i = 0; i < 600; i++) { if (site.page() !== was) return; await sleep(200); } throw new Error('the page did not load'); }

export async function ios() {
  const { remote } = await import('webdriverio'); const { serve } = await import('./agent.mjs');
  const site = serve(); const udid = process.env.UDID;
  const shot = (file) => run('xcrun', ['simctl', 'io', udid, 'screenshot', file]);
  const d = await remote({ hostname: '127.0.0.1', port: 4723, logLevel: 'error', connectionRetryTimeout: 900000, connectionRetryCount: 0, capabilities: {
    platformName: 'iOS', 'appium:automationName': 'XCUITest', 'appium:udid': udid, 'appium:bundleId': 'com.apple.mobilesafari', 'appium:noReset': true, 'appium:isHeadless': true, 'appium:simulatorStartupTimeout': 600000,
    'appium:wdaLaunchTimeout': 600000, 'appium:wdaConnectionTimeout': 600000, 'appium:newCommandTimeout': 900, 'appium:waitForIdleTimeout': 0, 'appium:waitForQuiescence': false
  } });
  console.log('Safari is under control');
  const soon = (what, f) => Promise.race([f(), sleep(60000).then(() => { throw new Error(`${what} took over a minute`); })]);
  const p = {
    name: 'ios', said: site.said, errors: [], off: [0, 0], shot, eval: (js) => site.eval(js),
    open: (u) => visit(site, () => run('xcrun', ['simctl', 'openurl', udid, u])),
    touch: (x, y) => soon('a touch', () => d.execute('mobile: tap', { x, y })),
    type: (t) => soon('typing', () => d.performActions([{ type: 'key', id: 'keys', actions: [...t].flatMap((value) => [{ type: 'keyDown', value }, { type: 'keyUp', value }]) }])),
    hideKeys: async () => {},
    mash: (points) => soon('mashing', () => d.performActions(points.map(([x, y], i) => ({ type: 'pointer', id: 'f' + i, parameters: { pointerType: 'touch' }, actions: [{ type: 'pointerMove', duration: 0, x: Math.round(x + p.off[0]), y: Math.round(y + p.off[1]) }, ...Array.from({ length: 5 }, () => [{ type: 'pointerDown', button: 0 }, { type: 'pause', duration: 40 }, { type: 'pointerUp', button: 0 }, { type: 'pause', duration: 60 }]).flat()] })))),
    background: () => soon('leaving the app', () => d.execute('mobile: backgroundApp', { seconds: 6 })),
    about: () => `${process.env.DEVICE || 'iPhone'}, iOS ${process.env.IOS || '?'}`,
    close: () => d.deleteSession()
  };
  await p.open('http://localhost:4173/blank').catch(async (e) => { await shot(`${process.env.OUT}/stuck.png`); throw e; });
  await calibrate(p);
  return p;
}

export async function desk() {
  const { chromium } = await import('playwright');
  const b = await chromium.launch(process.env.HTTPS_PROXY ? { proxy: { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } } : {});
  const page = await (await b.newContext({ viewport: { width: 390, height: 664 }, hasTouch: true, isMobile: true, deviceScaleFactor: 2 })).newPage();
  const cdp = await page.context().newCDPSession(page); const errors = []; page.on('pageerror', (e) => errors.push(e.message));
  const site = process.env.AGENT ? (await import('./agent.mjs')).serve() : null;
  await page.goto(site ? 'http://localhost:4173/blank' : 'http://localhost:4173/robots.txt');
  const p = {
    name: 'desk', said: site?.said, errors, off: [0, 0], eval: (js) => (site ? site.eval(js) : page.evaluate(js)), open: (u) => (site ? visit(site, () => page.goto(u)) : page.goto(u)), touch: (x, y) => page.touchscreen.tap(x, y), type: (t) => page.keyboard.type(t), hideKeys: async () => {},
    async mash(points) { await cdp.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: points.map(([x, y], id) => ({ x, y, id })) }); await cdp.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); },
    shot: (file) => page.screenshot({ path: file }), background: async () => {}, about: () => 'desktop Chromium', close: () => b.close()
  };
  await calibrate(p);
  return p;
}
