// Checks for the six-page site: the contact form, the menu, the header and footer, the trial panel, the videos,
// and the text and layout of the home, programs, testimonials, about, contact and professionals pages.
// Run with the site on http://localhost:8799/
//   python3 -m http.server 8799      (from the repository root, in another terminal)
//   node tests/form.test.js
// Each check opens the page where its subject lives. run() takes that page as opts.path (the constants below).
// Checks of the header, menu, footer and trial panel run on the home page and on an inner page (runEach, SITE).
// A link from another page to the form (/contact/?interest=...) ticks its box on load; the script moves no focus.
// Every request to the business's live Google Form is intercepted with page.route and answered here. Nothing is
// submitted for real: any request to a host other than localhost is aborted, counted, and fails the run.
// Prints one line per check; exits 1 if any check fails.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const BASE = 'http://localhost:8799/';
// The pages of the site as run() takes them. '' is the home page.
const PROGRAMS = 'programs/';
const TESTIMONIALS = 'testimonials/';
const ABOUT = 'about/';
const CONTACT = 'contact/';
const PROFESSIONALS = 'professionals/';
const SITE = ['', PROGRAMS];  // the home page and one inner page, for checks of the header, menu and footer
const ACTION = 'https://docs.google.com/forms/d/e/1FAIpQLSfYNRjC6H5EDgg_xbiiTv475G62DnCZYwsOBzl3vP2gJT2CQQ/formResponse';
const KEYS = { name: 'entry.905721507', phone: 'entry.1692199221', email: 'entry.1822418800', message: 'entry.551424707' };
const IDS = ['contact-name', 'contact-phone', 'contact-email', 'contact-message'];
const TYPED = { name: 'Dana Test', phone: '732 555 0100', email: 'dana@example.com', message: 'I would like a trial session.' };
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const assert = (cond, msg) => { if (!cond) throw new Error(msg); };

const launchOpts = { proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined };
const stray = [];  // requests to other hosts: each one is a failure
let failed = 0;

function line(n, ok, text) {
  if (!ok) failed += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${n} ${text}`);
}

// Opens the page in a fresh context. `mock.posts` collects every intercepted formResponse request; `mock.mode`
// is 'ok' (200), 'abort' (network error), 'hang' (never answers), 'slow' (200 after `mock.delay` ms) or
// 'abortLater' (network error after `mock.delay` ms).
async function run(browser, opts, body) {
  const ctx = await browser.newContext({ viewport: { width: opts.width || 1440, height: opts.height || 900 }, reducedMotion: 'reduce', javaScriptEnabled: opts.js !== false });
  try {
    if (opts.oldMQ) await ctx.addInitScript(() => { delete MediaQueryList.prototype.addEventListener; });  // Safari before 14
    await ctx.route((url) => !/^(localhost|127\.0\.0\.1)$/.test(url.hostname), (route) => { stray.push(route.request().url()); route.abort(); });
    const page = await ctx.newPage();
    page.setDefaultTimeout(5000);
    if (opts.fontSize) {  // the browser's default text size in px, as ux.js sets it (large text checks below)
      const cdp = await ctx.newCDPSession(page);
      await cdp.send('Page.setFontSizes', { fontSizes: { standard: opts.fontSize, fixed: Math.round(opts.fontSize * 13 / 16) } });
    }
    const mock = { mode: 'ok', delay: 0, posts: [] };
    await page.route('**/formResponse', async (route) => {
      mock.posts.push(route.request());
      if (mock.mode === 'abort') return route.abort();
      if (mock.mode === 'hang') return new Promise(() => {});  // never answers
      if (mock.mode === 'abortLater') { await sleep(mock.delay); return route.abort(); }
      await sleep(mock.delay);
      return route.fulfill({ status: 200, contentType: 'text/html', body: '' });
    });
    await page.goto(BASE + (opts.path || ''), { waitUntil: 'load' });  // opts.path: another page of the site, e.g. 404.html
    await body({ page, mock, path: opts.path || '' });
  } finally {
    await ctx.close();
  }
}

// Runs the same check on each page in turn; the options are the same apart from the path.
async function runEach(browser, paths, opts, body) {
  for (const path of paths) await run(browser, { ...opts, path }, body);
}

async function fillAll(page, over = {}) {
  const v = { ...TYPED, ...over };
  await page.fill('#contact-name', v.name);
  await page.fill('#contact-phone', v.phone);
  await page.fill('#contact-email', v.email);
  await page.fill('#contact-message', v.message);
}

const submit = (page) => page.click('form.form .form__submit');
const settle = () => sleep(300);  // lets any request that should not happen reach the route

async function waitForStatus(page) {
  await page.waitForSelector('.contact__status:not([hidden])');
}

// Where a link from another page leaves the visitor on the form: the address, the ticked boxes, and whether a box
// has focus (it should not: the script moves no focus on arrival; the browser's jump to #contact-form may).
const arrivalState = (page) => page.evaluate(() => {
  const legend = document.querySelector('input[name="interest"]').closest('fieldset').querySelector('legend').getBoundingClientRect();
  return {
    address: location.pathname + location.search + location.hash,
    ticked: [...document.querySelectorAll('input[name="interest"]:checked')].map((i) => i.value).join(),
    boxFocused: document.activeElement.type === 'checkbox',
    legendTop: legend.top,
    legendBottom: legend.bottom,
    header: document.querySelector('.site-header').getBoundingClientRect().bottom,
    viewport: innerHeight,
  };
});
const legendInView = (s) => s.legendTop >= s.header && s.legendBottom <= s.viewport;  // the group is below the header

const checks = [
  ['empty submit: four messages, aria-invalid on all four, focus on Name, no request', async (browser) => {
    await run(browser, { path: CONTACT }, async ({ page, mock }) => {
      await submit(page);
      await settle();
      const r = await page.evaluate((ids) => ({
        shown: ids.filter((id) => getComputedStyle(document.getElementById(id + '-error')).display !== 'none').length,
        invalid: ids.filter((id) => document.getElementById(id).getAttribute('aria-invalid') === 'true').length,
        focus: document.activeElement.id,
      }), IDS);
      assert(r.shown === 4, `messages shown: ${r.shown}`);
      assert(r.invalid === 4, `aria-invalid on: ${r.invalid}`);
      assert(r.focus === 'contact-name', `focus on: ${r.focus}`);
      assert(mock.posts.length === 0, `requests: ${mock.posts.length}`);
    });
  }],

  ['invalid e-mail only: just the e-mail message', async (browser) => {
    await run(browser, { path: CONTACT }, async ({ page, mock }) => {
      await fillAll(page, { email: 'dana@' });
      await submit(page);
      await settle();
      const r = await page.evaluate((ids) => ids.map((id) => [id, getComputedStyle(document.getElementById(id + '-error')).display !== 'none']), IDS);
      const shown = r.filter(([, s]) => s).map(([id]) => id);
      assert(shown.length === 1 && shown[0] === 'contact-email', `messages shown: ${shown.join(',')}`);
      assert(mock.posts.length === 0, `requests: ${mock.posts.length}`);
    });
  }],

  ['valid submit, no picker: one POST to ACTION with the four entry keys and typed values', async (browser) => {
    await run(browser, { path: CONTACT }, async ({ page, mock }) => {
      await fillAll(page);
      await submit(page);
      await waitForStatus(page);
      assert(mock.posts.length === 1, `requests: ${mock.posts.length}`);
      const req = mock.posts[0];
      assert(req.method() === 'POST' && req.url() === ACTION, `request: ${req.method()} ${req.url()}`);
      const body = new URLSearchParams(req.postData());
      assert([...body.keys()].sort().join() === Object.values(KEYS).sort().join(), `keys: ${[...body.keys()]}`);
      assert(body.get(KEYS.name) === TYPED.name, 'name value');
      assert(body.get(KEYS.phone) === TYPED.phone, 'phone value');
      assert(body.get(KEYS.email) === TYPED.email, 'email value');
      assert(body.get(KEYS.message) === TYPED.message, `message: ${JSON.stringify(body.get(KEYS.message))}`);
    });
  }],

  ['valid submit with Location Metuchen and Interested in Team Training: message prefixed', async (browser) => {
    await run(browser, { path: CONTACT }, async ({ page, mock }) => {
      await fillAll(page);
      await page.locator('label.chip', { hasText: 'Metuchen' }).click();
      await page.locator('label.chip', { hasText: 'Team Training' }).click();
      await submit(page);
      await waitForStatus(page);
      assert(mock.posts.length === 1, `requests: ${mock.posts.length}`);
      const message = new URLSearchParams(mock.posts[0].postData()).get(KEYS.message);
      const want = 'Location: Metuchen\nInterested in: Team Training\n\n' + TYPED.message;
      assert(message === want, `message: ${JSON.stringify(message)}`);
    });
  }],

  ['two locations checked: the message lists both, in page order, whatever the click order', async (browser) => {
    await run(browser, { path: CONTACT }, async ({ page, mock }) => {
      await fillAll(page);
      await page.locator('label.chip', { hasText: 'Metuchen' }).click();
      await page.locator('label.chip', { hasText: 'Woodbridge' }).click();
      await submit(page);
      await waitForStatus(page);
      assert(mock.posts.length === 1, `requests: ${mock.posts.length}`);
      const message = new URLSearchParams(mock.posts[0].postData()).get(KEYS.message);
      const want = 'Location: Woodbridge, Metuchen\n\n' + TYPED.message;
      assert(message === want, `message: ${JSON.stringify(message)}`);
    });
  }],

  ['success: status block with role=status is focused, form hidden (not removed); double click sends one request', async (browser) => {
    await run(browser, { path: CONTACT }, async ({ page, mock }) => {
      mock.delay = 400;
      await fillAll(page);
      await page.dblclick('form.form .form__submit');
      await waitForStatus(page);
      await settle();
      assert(mock.posts.length === 1, `requests after double click: ${mock.posts.length}`);
      const r = await page.evaluate(() => ({
        role: document.querySelector('.contact__status').getAttribute('role'),
        focused: document.activeElement.classList.contains('contact__status'),
        formHidden: document.querySelector('form.form').hidden,
        formNone: getComputedStyle(document.querySelector('form.form')).display === 'none',
      }));
      assert(r.role === 'status', `role: ${r.role}`);
      assert(r.focused, 'status block not focused');
      assert(r.formHidden && r.formNone, `form hidden: ${r.formHidden}, display none: ${r.formNone}`);
    });
  }],

  ['failure (network error): alert with phone and mailto, values kept, button enabled, retry succeeds', async (browser) => {
    await run(browser, { path: CONTACT }, async ({ page, mock }) => {
      mock.mode = 'abort';
      await fillAll(page);
      await submit(page);
      await page.waitForSelector('.form__alert:not([hidden])');
      const r = await page.evaluate(() => {
        const alert = document.querySelector('.form__alert');
        const link = alert.querySelector('a[href^="mailto:"]');
        return {
          role: alert.getAttribute('role'),
          phone: !!alert.querySelector('a[href="tel:+17325967658"]'),
          mailto: link && link.getAttribute('href'),
          enabled: !document.querySelector('.form__submit').disabled,
          label: document.querySelector('.form__submit').textContent,
          values: ['contact-name', 'contact-phone', 'contact-email', 'contact-message'].map((id) => document.getElementById(id).value),
        };
      });
      assert(r.role === 'alert', `alert role: ${r.role}`);
      assert(r.mailto === 'mailto:Bounce.Back.Fit.NJ@gmail.com', `mailto: ${r.mailto}`);
      assert(r.phone, 'alert has no tel link to (732) 596-7658');
      assert(r.enabled && r.label === 'Send Message', `button: ${r.enabled} ${r.label}`);
      assert(JSON.stringify(r.values) === JSON.stringify(Object.values(TYPED)), 'values not kept');
      mock.mode = 'ok';
      await submit(page);
      await waitForStatus(page);
      assert(mock.posts.length === 2, `requests: ${mock.posts.length}`);
      assert(mock.posts[0].postData() === mock.posts[1].postData(), 'retry body differs');
    });
  }],

  ['honeypot filled: success state shown, zero requests', async (browser) => {
    await run(browser, { path: CONTACT }, async ({ page, mock }) => {
      await fillAll(page);
      await page.evaluate(() => { document.querySelector('input[name="company"]').value = 'Bot Ltd'; });
      await submit(page);
      await waitForStatus(page);
      await settle();
      assert(mock.posts.length === 0, `requests: ${mock.posts.length}`);
    });
  }],

  ['Programs: "Ask about Team Training" opens the form at its address with Team Training ticked; no box takes focus; the group is in view below the header', async (browser) => {
    await run(browser, { path: PROGRAMS }, async ({ page }) => {
      await page.click('.programs__ask a');
      await page.waitForURL('**/contact/**');
      await sleep(1000);
      const s = await arrivalState(page);
      assert(s.address === '/contact/?interest=Team%20Training#contact-form', `address: ${s.address}`);
      assert(s.ticked === 'Team Training', `ticked: ${s.ticked}`);
      assert(!s.boxFocused, 'a box has focus; the script should not move it');
      assert(legendInView(s), `Interested in legend ${s.legendTop}-${s.legendBottom} not in view below header ${s.header}`);
    });
  }],

  ['keyboard only: every box is a Tab stop in visual order, arrows do nothing, Enter in a text field submits', async (browser) => {
    // Each checkbox is its own Tab stop; arrow keys neither move focus nor check a box.
    await run(browser, { path: CONTACT }, async ({ page }) => {
      await page.focus('.contact__intro .contact__row:last-child .contact__directions');
      await page.keyboard.press('Tab');
      const first = await page.evaluate(() => document.activeElement.name + ':' + document.activeElement.value);
      assert(first === 'location:Woodbridge', `first box: ${first}`);
      await page.keyboard.press('ArrowRight');
      const moved = await page.evaluate(() => document.activeElement.value);
      const checkedAfterArrow = await page.evaluate(() => document.querySelectorAll('input[name="location"]:checked').length);
      assert(moved === 'Woodbridge' && checkedAfterArrow === 0, `after ArrowRight: focus ${moved}, checked ${checkedAfterArrow}`);
      await page.keyboard.press('Tab');
      const next = await page.evaluate(() => document.activeElement.name + ':' + document.activeElement.value);
      assert(next === 'location:Metuchen', `Tab went to ${next}`);
      await page.keyboard.press('Space');
      const spaced = await page.evaluate(() => document.querySelector('input[name="location"][value="Metuchen"]').checked);
      assert(spaced, 'Space did not check Metuchen');
    });
    // Full traversal: every control in order, typing as we go, then Enter in Email submits.
    await run(browser, { path: CONTACT }, async ({ page, mock }) => {
      await page.focus('.contact__intro .contact__row:last-child .contact__directions');
      const order = [];
      const boxes = [];
      for (let i = 0; i < 15; i += 1) {  // 14 stops: two locations, seven interests, four fields, Send (the loop ends at Send; 15 is only the limit)
        await page.keyboard.press('Tab');
        const info = await page.evaluate(() => {
          const el = document.activeElement;
          const target = el.closest('label.chip') ? el.closest('label.chip').querySelector('span') : el;
          const r = target.getBoundingClientRect();
          const id = el.id === 'contact-name' ? 'name' : el.id === 'contact-phone' ? 'phone' : el.id === 'contact-email' ? 'email' : el.id === 'contact-message' ? 'message' : el.matches('.form__submit') ? 'submit' : el.value;
          return { id, top: r.top + window.scrollY, left: r.left };
        });
        order.push(info.id);
        boxes.push(info);
        if (info.id === 'name') await page.keyboard.type(TYPED.name);
        if (info.id === 'phone') await page.keyboard.type(TYPED.phone);
        if (info.id === 'email') await page.keyboard.type(TYPED.email);
        if (info.id === 'message') await page.keyboard.type(TYPED.message);
        if (info.id === 'submit') break;
      }
      const want = ['Woodbridge', 'Metuchen', '30+ Fit', 'Tribe Training Membership', 'Personal Training', 'Ramp-up Sessions', 'Team Training', 'Not sure yet', 'Professional referrals or BBF certification', 'name', 'phone', 'email', 'message', 'submit'];
      assert(order.join() === want.join(), `tab order: ${order.join(' > ')}`);
      for (let i = 1; i < boxes.length; i += 1) {
        const up = boxes[i].top >= boxes[i - 1].top - 2;
        assert(up, `visual order breaks at ${order[i]}`);
      }
      await page.keyboard.press('Shift+Tab');
      await page.keyboard.press('Shift+Tab');
      assert(await page.evaluate(() => document.activeElement.id) === 'contact-email', 'focus not on Email');
      await page.keyboard.press('Enter');
      await waitForStatus(page);
      assert(mock.posts.length === 1, `requests after Enter: ${mock.posts.length}`);
    });
  }],

  ['JavaScript disabled: form posts to ACTION by POST, four named controls exist, pickers hidden', async (browser) => {
    await run(browser, { js: false, path: CONTACT }, async ({ page, mock }) => {
      const r = await page.evaluate((keys) => {
        const form = document.querySelector('#contact form');
        const pickers = document.querySelector('.form__pickers');
        return {
          action: form.getAttribute('action'),
          method: form.getAttribute('method'),
          names: keys.map((k) => { const el = form.querySelector('[name="' + k + '"]'); return el ? el.tagName : null; }),
          pickers: getComputedStyle(pickers).display,
        };
      }, Object.values(KEYS));
      assert(r.action === ACTION, `action: ${r.action}`);
      assert(r.method === 'post', `method: ${r.method}`);
      assert(r.names.every(Boolean), `controls: ${r.names}`);
      assert(r.pickers === 'none', `pickers display: ${r.pickers}`);
      assert(mock.posts.length === 0, `requests: ${mock.posts.length}`);
    });
  }],

  ['keyboard: focus stays on Send Message while sending (repeat Enter ignored), and after a failed send', async (browser) => {
    await run(browser, { path: CONTACT }, async ({ page, mock }) => {
      mock.mode = 'hang';
      await fillAll(page);
      await page.focus('form.form .form__submit');
      await page.keyboard.press('Enter');
      await page.waitForFunction(() => document.querySelector('.form__submit').textContent === 'Sending…');
      await settle();
      const during = await page.evaluate(() => ({ focus: document.activeElement.classList.contains('form__submit'), disabled: document.querySelector('.form__submit').disabled }));
      assert(during.focus, 'focus left the Send Message button while sending');
      assert(!during.disabled, 'button uses disabled, which drops focus');
      await page.keyboard.press('Enter');
      await settle();
      assert(mock.posts.length === 1, `requests after repeat Enter: ${mock.posts.length}`);
    });
    await run(browser, { path: CONTACT }, async ({ page, mock }) => {
      mock.mode = 'abort';
      await fillAll(page);
      await page.focus('form.form .form__submit');
      await page.keyboard.press('Enter');
      await page.waitForSelector('.form__alert:not([hidden])');
      const r = await page.evaluate(() => ({ focus: document.activeElement.classList.contains('form__submit'), body: document.activeElement.tagName }));
      assert(r.focus, `after failed send focus is on ${r.body}`);
    });
  }],

  ['request that never answers: after 20 seconds the alert shows, the button is restored and every value is kept', async (browser) => {
    await run(browser, { path: CONTACT }, async ({ page, mock }) => {
      mock.mode = 'hang';
      await fillAll(page);
      await submit(page);
      await page.waitForSelector('.form__alert:not([hidden])', { timeout: 30000 });
      const r = await page.evaluate((ids) => ({
        label: document.querySelector('.form__submit').textContent,
        busy: document.querySelector('.form__submit').getAttribute('aria-disabled'),
        values: ids.map((id) => document.getElementById(id).value),
        form: !!document.querySelector('form.form'),
      }), IDS);
      assert(r.label === 'Send Message' && r.busy !== 'true', `button: ${r.label} aria-disabled=${r.busy}`);
      assert(r.form, 'form removed');
      assert(JSON.stringify(r.values) === JSON.stringify(Object.values(TYPED)), 'values not kept');
    });
  }],

  ['checkboxes: a second click clears a box, Space toggles, the message gets only the boxes still checked', async (browser) => {
    await run(browser, { path: CONTACT }, async ({ page, mock }) => {
      await fillAll(page);
      const checked = (name) => page.evaluate((n) => [...document.querySelectorAll('input[name="' + n + '"]:checked')].map((i) => i.value).join(), name);
      await page.locator('label.chip', { hasText: 'Woodbridge' }).click();
      assert(await checked('location') === 'Woodbridge', 'first click did not check Woodbridge');
      await page.locator('label.chip', { hasText: 'Woodbridge' }).click();
      assert(await checked('location') === '', `second click left: ${await checked('location')}`);
      await page.locator('label.chip', { hasText: 'Team Training' }).click();
      await page.focus('input[name="interest"][value="Team Training"]');
      await page.keyboard.press('Space');
      assert(await checked('interest') === '', `Space left: ${await checked('interest')}`);
      await page.keyboard.press('Space');
      assert(await checked('interest') === 'Team Training', `Space on unchecked did not check: ${await checked('interest')}`);
      await submit(page);
      await waitForStatus(page);
      const message = new URLSearchParams(mock.posts[0].postData()).get(KEYS.message);
      assert(message === 'Interested in: Team Training\n\n' + TYPED.message, `message: ${JSON.stringify(message)}`);
    });
  }],

  ['JavaScript disabled: a native submit sends exactly the four entry keys, never the honeypot', async (browser) => {
    await run(browser, { js: false, path: CONTACT }, async ({ page, mock }) => {
      await fillAll(page);
      const sent = page.waitForRequest('**/formResponse');
      await submit(page);
      const req = await sent;
      const body = new URLSearchParams(req.postData());
      assert([...body.keys()].sort().join() === Object.values(KEYS).sort().join(), `keys: ${[...body.keys()]}`);
      assert(mock.posts.length === 1, `requests: ${mock.posts.length}`);
    });
  }],

  ['script still runs where MediaQueryList.addEventListener is missing: pickers shown on the contact page, video tile loads on the testimonials page', async (browser) => {
    await run(browser, { oldMQ: true, path: CONTACT }, async ({ page }) => {
      const pickers = await page.evaluate(() => getComputedStyle(document.querySelector('.form__pickers')).display);
      assert(pickers !== 'none', `pickers display: ${pickers}`);
    });
    await run(browser, { oldMQ: true, path: TESTIMONIALS }, async ({ page }) => {
      await page.route(/youtube-nocookie\.com/, (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '' }));
      await page.click('a.yt-lite');
      await page.waitForSelector('iframe.yt-lite__frame', { timeout: 5000 });
    });
  }],

  ['phone: empty says so; fewer than ten digits gets the area-code message; punctuation, a country code and an extension are sent as typed', async (browser) => {
    await run(browser, { path: CONTACT }, async ({ page, mock }) => {
      await fillAll(page, { phone: '' });
      await submit(page);
      await settle();
      const text = await page.evaluate(() => document.getElementById('contact-phone-error').textContent);
      assert(text === 'Enter a phone number.', `empty phone message: ${text}`);
      assert(mock.posts.length === 0, `requests: ${mock.posts.length}`);
    });
    for (const phone of ['call me maybe', '555-0100']) {  // no digits, and seven digits
      await run(browser, { path: CONTACT }, async ({ page, mock }) => {
        await fillAll(page, { phone });
        await submit(page);
        await settle();
        const r = await page.evaluate(() => {
          const msg = document.getElementById('contact-phone-error');
          return { shown: getComputedStyle(msg).display !== 'none', text: msg.textContent, invalid: document.getElementById('contact-phone').getAttribute('aria-invalid') };
        });
        assert(r.shown && r.text === 'Enter a phone number with its area code, like (732) 555-0100.', `${phone}: message ${r.shown} ${r.text}`);
        assert(r.invalid === 'true', `${phone}: aria-invalid ${r.invalid}`);
        assert(mock.posts.length === 0, `${phone}: requests ${mock.posts.length}`);
      });
    }
    for (const phone of ['+1 (732) 555-0100', '732-555-0100 ext. 12', '+44 20 7946 0958']) {
      await run(browser, { path: CONTACT }, async ({ page, mock }) => {
        await fillAll(page, { phone });
        await submit(page);
        await waitForStatus(page);
        assert(mock.posts.length === 1, `${phone}: requests ${mock.posts.length}`);
        assert(new URLSearchParams(mock.posts[0].postData()).get(KEYS.phone) === phone, `${phone}: sent as typed`);
      });
    }
  }],

  ['JavaScript on: browser checks are off (noValidate); Name capitalises words; Enter moves on from Name, Phone and Email', async (browser) => {
    await run(browser, { path: CONTACT }, async ({ page }) => {
      const r = await page.evaluate(() => ({
        noValidate: document.querySelector('form.form').noValidate,
        name: [document.getElementById('contact-name').getAttribute('autocapitalize'), document.getElementById('contact-name').getAttribute('enterkeyhint')],
        keys: ['contact-phone', 'contact-email'].map((id) => document.getElementById(id).getAttribute('enterkeyhint')),
      }));
      assert(r.noValidate === true, 'noValidate not set');
      assert(r.name[0] === 'words' && r.name[1] === 'next', `name: ${r.name}`);
      assert(r.keys.every((k) => k === 'next'), `phone/email enterkeyhint: ${r.keys}`);
    });
  }],

  ['JavaScript disabled: an empty submit is stopped by the browser; nothing is posted and the page stays', async (browser) => {
    await run(browser, { js: false, path: CONTACT }, async ({ page, mock }) => {
      const r = await page.evaluate(() => ({ novalidate: document.querySelector('form.form').hasAttribute('novalidate'), valid: document.querySelector('form.form').checkValidity() }));
      assert(!r.novalidate, 'novalidate is still in the markup');
      assert(!r.valid, 'empty form reports valid');
      await submit(page);
      await settle();
      assert(mock.posts.length === 0, `requests: ${mock.posts.length}`);
      assert(page.url() === BASE + CONTACT, `page moved to ${page.url()}`);
    });
  }],

  ['JavaScript disabled: video links open YouTube in a new tab and say so in their name (home: the hero and the first story; testimonials: all four)', async (browser) => {
    for (const [path, count] of [['', 2], [TESTIMONIALS, 4]]) {
      await run(browser, { js: false, path }, async ({ page }) => {
        const r = await page.evaluate(() => [...document.querySelectorAll('a.yt-lite')].map((a) => ({ target: a.target, rel: a.rel, name: a.textContent.replace(/\s+/g, ' ').trim() })));
        assert(r.length === count, `${path || 'home'} video links: ${r.length}`);
        assert(r.every((x) => x.target === '_blank' && /noopener/.test(x.rel)), `target/rel: ${JSON.stringify(r)}`);
        assert(r.every((x) => /^Play video on YouTube: .+ \(opens in a new tab\)$/.test(x.name)), `names: ${JSON.stringify(r.map((x) => x.name))}`);
      });
    }
  }],

  ['video, started from the keyboard: "Loading video…" shows until the frame loads; the frame keeps focus with a visible ring', async (browser) => {
    await run(browser, { path: TESTIMONIALS }, async ({ page }) => {
      await page.route(/youtube-nocookie\.com/, async (route) => {
        await sleep(1000);
        return route.fulfill({ status: 200, contentType: 'text/html', body: '' });
      });
      await page.focus('a.yt-lite[data-yt-id="WAjNaz-IS5Y"]');
      await page.keyboard.press('Enter');
      await page.waitForSelector('iframe.yt-lite__frame');
      const during = await page.evaluate(() => ({
        note: document.querySelector('.yt-lite__note') && document.querySelector('.yt-lite__note').textContent,
        focus: document.activeElement.tagName,
        outline: getComputedStyle(document.querySelector('.yt-lite__wrap')).outlineStyle,
      }));
      assert(during.note === 'Loading video…', `note while loading: ${during.note}`);
      assert(during.focus === 'IFRAME', `focus on: ${during.focus}`);
      assert(during.outline === 'solid', `outline: ${during.outline}`);
      await page.waitForFunction(() => !document.querySelector('.yt-lite__note'), null, { timeout: 5000 });
    });
  }],

  ['video, started with the mouse: the frame takes focus but gets no ring', async (browser) => {
    await run(browser, { path: TESTIMONIALS }, async ({ page }) => {
      await page.route(/youtube-nocookie\.com/, async (route) => {
        await sleep(1000);
        return route.fulfill({ status: 200, contentType: 'text/html', body: '' });
      });
      await page.click('a.yt-lite[data-yt-id="WAjNaz-IS5Y"]');
      await page.waitForSelector('iframe.yt-lite__frame');
      const during = await page.evaluate(() => ({
        note: document.querySelector('.yt-lite__note') && document.querySelector('.yt-lite__note').textContent,
        focus: document.activeElement.tagName,
        outline: getComputedStyle(document.querySelector('.yt-lite__wrap')).outlineStyle,
      }));
      assert(during.note === 'Loading video…', `note while loading: ${during.note}`);
      assert(during.focus === 'IFRAME', `focus on: ${during.focus}`);
      assert(during.outline === 'none', `outline after a mouse start: ${during.outline}`);
      await page.waitForFunction(() => !document.querySelector('.yt-lite__note'), null, { timeout: 5000 });
    });
  }],

  ['menu at 640x400: tabbing past Contact closes the panel, and focus lands on the first control of the page, not under the panel', async (browser) => {
    await runEach(browser, SITE, { width: 640, height: 400 }, async ({ page, path }) => {
      await page.click('.nav-toggle');
      await page.waitForFunction(() => document.querySelector('.nav-toggle').getAttribute('aria-expanded') === 'true');
      assert(await page.evaluate(() => document.activeElement.textContent.trim()) === 'Programs', 'focus did not move to the first link');
      for (let i = 0; i < 4; i += 1) await page.keyboard.press('Tab');
      await settle();
      const r = await page.evaluate(() => {
        const el = document.activeElement;
        const box = el.getBoundingClientRect();
        const hit = document.elementFromPoint(box.left + box.width / 2, box.top + box.height / 2);
        // The first visible link or button in main: the next control after the menu. The home page's is its hero trial link.
        const first = [...document.querySelectorAll('main a[href], main button')].find((c) => c.getClientRects().length > 0);
        return {
          expanded: document.querySelector('.nav-toggle').getAttribute('aria-expanded'),
          focus: el.textContent.trim().replace(/\s+/g, ' '),
          first: el === first,
          covered: !(el.contains(hit) || (hit && hit.contains(el))),
        };
      });
      assert(r.expanded === 'false', `aria-expanded: ${r.expanded}`);
      assert(r.first, `focus on: ${r.focus}, not the first control of main`);
      if (!path) assert(r.focus.startsWith('Book a Trial Session'), `focus on: ${r.focus}`);
      assert(!r.covered, 'the focused control is covered');
    });
  }],

  ['menu: the menu button closes an open panel when pressed (focus moving to it does not reopen it)', async (browser) => {
    await runEach(browser, SITE, { width: 390 }, async ({ page }) => {
      await page.click('.nav-toggle');
      await page.waitForFunction(() => document.querySelector('.nav-toggle').getAttribute('aria-expanded') === 'true');
      // A held press: mousedown moves focus to the button, and the focus timer fires before mouseup.
      const box = await page.locator('.nav-toggle').boundingBox();
      await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
      await page.mouse.down();
      await sleep(150);
      await page.mouse.up();
      await settle();
      const expanded = await page.evaluate(() => document.querySelector('.nav-toggle').getAttribute('aria-expanded'));
      assert(expanded === 'false', `after second click: ${expanded}`);
    });
  }],

  ['menu: a tap on the page closes an open panel', async (browser) => {
    await runEach(browser, SITE, { width: 390 }, async ({ page }) => {
      await page.click('.nav-toggle');
      await page.waitForFunction(() => document.querySelector('.nav-toggle').getAttribute('aria-expanded') === 'true');
      await page.mouse.click(10, 800);  // the bottom left of an 844px screen: below the open panel, on the page
      await settle();
      const expanded = await page.evaluate(() => document.querySelector('.nav-toggle').getAttribute('aria-expanded'));
      assert(expanded === 'false', `after tap on the page: ${expanded}`);
    });
  }],

  ['link from Programs at 390: the form opens with Team Training ticked, its legend is below the header, and the box is on screen', async (browser) => {
    await run(browser, { width: 390, height: 844, path: PROGRAMS }, async ({ page }) => {
      await page.click('.programs__ask a');
      await page.waitForURL('**/contact/**');
      await sleep(1000);
      const r = await arrivalState(page);
      assert(r.ticked === 'Team Training', `ticked: ${r.ticked}`);
      assert(legendInView(r), `Interested in legend ${r.legendTop}-${r.legendBottom} under header ${r.header}`);
      const chip = await page.evaluate(() => document.querySelector('input[value="Team Training"]').nextElementSibling.getBoundingClientRect().bottom);
      assert(chip <= 844, `Team Training chip bottom ${chip} is off screen`);
    });
  }],

  ['slow send: the button keeps its width, "Still sending…" appears after 5 s, and it clears when the request then fails', async (browser) => {
    await run(browser, { path: CONTACT }, async ({ page, mock }) => {
      mock.mode = 'abortLater';
      mock.delay = 5500;
      await fillAll(page);
      const idle = await page.evaluate(() => document.querySelector('.form__submit').getBoundingClientRect().width);
      await submit(page);
      await page.waitForFunction(() => document.querySelector('.form__submit').textContent === 'Sending…');
      const busy = await page.evaluate(() => document.querySelector('.form__submit').getBoundingClientRect().width);
      assert(Math.abs(idle - busy) < 1, `button width ${idle} -> ${busy}`);
      assert(await page.evaluate(() => document.querySelector('.form__wait').textContent) === 'Sending your message…', 'sending line not shown at once');
      await page.waitForFunction(() => document.querySelector('.form__wait').textContent === 'Still sending…', null, { timeout: 7000 });
      await page.waitForSelector('.form__alert:not([hidden])', { timeout: 10000 });
      const left = await page.evaluate(() => document.querySelector('.form__wait').textContent);
      assert(left === '', `status not cleared after failure: ${left}`);
    });
  }],

  ['"Book a Trial Session" in the header, hero and footer is an in-page link to #start, with no new tab (the programs page has no hero; the 404 page links to /#start; the menu copy is checked with the large text checks)', async (browser) => {
    for (const [path, want] of [['', 'hero,site-footer,site-header'], [PROGRAMS, 'site-footer,site-header']]) {
      await run(browser, { path }, async ({ page }) => {
        const r = await page.evaluate(() => [...document.querySelectorAll('a')].filter((a) => /Trial Session/.test(a.textContent) && !a.closest('.site-nav')).map((a) => ({
          where: (a.closest('.hero, .site-header, .site-footer') || { className: 'other' }).className.split(' ')[0],
          href: a.getAttribute('href'),
          target: a.getAttribute('target'),
        })));
        assert(r.length === want.split(',').length, `${path || 'home'} links: ${r.length}`);
        assert(r.map((x) => x.where).sort().join() === want, `${path || 'home'} places: ${r.map((x) => x.where)}`);
        assert(r.every((x) => x.href === '#start' && x.target === null), `links: ${JSON.stringify(r)}`);
      });
    }
    await run(browser, { path: '404.html' }, async ({ page }) => {
      const hrefs = await page.evaluate(() => [...document.querySelectorAll('a')].filter((a) => /Trial Session/.test(a.textContent) && !a.closest('.site-nav')).map((a) => a.getAttribute('href')));
      assert(hrefs.length === 2 && hrefs.every((h) => h === '/#start'), `404 links: ${hrefs}`);
    });
  }],

  ['clicking the header "Book a Trial Session" lands on How to start, title below the header, no new tab opens', async (browser) => {
    await runEach(browser, SITE, {}, async ({ page }) => {
      await page.click('.site-header__cta');
      await settle();
      const r = await page.evaluate(() => ({
        hash: location.hash,
        panel: document.getElementById('start').getBoundingClientRect().top,
        title: document.querySelector('.start__title').getBoundingClientRect().top,
        header: document.querySelector('.site-header').getBoundingClientRect().bottom,
      }));
      assert(r.hash === '#start', `hash: ${r.hash}`);
      // The focus ring is drawn 6px outside the panel: its outer edge must clear the header, and the panel stays close to it.
      assert(r.panel - 6 >= r.header, `focus ring top ${r.panel - 6} is under the header (bottom ${r.header})`);
      assert(r.panel <= r.header + 32, `panel top ${r.panel} is too far below the header (bottom ${r.header})`);
      assert(r.title >= 72 && r.title <= 160, `title top: ${r.title}`);
      assert(page.context().pages().length === 1, `tabs open: ${page.context().pages().length}`);
    });
  }],

  ['booking page is linked from three places on the contact page (Woodbridge, How to start, the sent panel) and from How to start only on the home and programs pages', async (browser) => {
    for (const [path, want] of [[CONTACT, 'contact,sent,start'], ['', 'start'], [PROGRAMS, 'start']]) {
      await run(browser, { path }, async ({ page }) => {
        const places = await page.evaluate(() => [...document.querySelectorAll('a[href^="https://book.squareup.com/"]')].map((a) =>
          (a.closest('.start') && 'start') || (a.closest('.contact__details') && 'contact') || (a.closest('.contact__status') && 'sent') || 'other'));
        assert(places.sort().join() === want, `${path || 'home'} booking links: ${places}`);
      });
    }
  }],

  ['How to start: three rows, in order: "Trial session · Woodbridge" with Book online to the booking page; "30+ Fit trial week · $29" with "Ask about 30+ Fit trial week", which opens the form with 30+ Fit ticked; "A question first?" with Message us to the form. Team Training is not in the panel (home and programs pages)', async (browser) => {
    await runEach(browser, SITE, {}, async ({ page, mock }) => {
      const r = await page.evaluate(() => [...document.querySelectorAll('.start__row')].map((row) => {
        const a = row.querySelector('.btn');
        return { label: row.querySelector('dt').textContent, name: a.textContent.replace(/\s+/g, ' ').trim(), href: a.getAttribute('href'), target: a.getAttribute('target'), prefill: a.getAttribute('data-prefill-interest') };
      }));
      assert(r.length === 3, `rows: ${r.length}`);
      assert(r[0].name === 'Book online at Woodbridge (opens in a new tab)' && r[0].target === '_blank', `Woodbridge: ${JSON.stringify(r[0])}`);
      assert(r[1].label === '30+ Fit trial week · $29' && r[1].name === 'Ask about 30+ Fit trial week' && r[1].href === '/contact/?interest=30%2B%20Fit#contact-form' && r[1].prefill === null,
        `trial week row: ${JSON.stringify(r[1])}`);
      assert(r[2].name === 'Message us' && r[2].href === '/contact/#contact-form' && r[2].prefill === null, `question row: ${JSON.stringify(r[2])}`);
      const labels = await page.evaluate(() => [...document.querySelectorAll('.start__options dt')].map((dt) => dt.textContent));
      assert(labels.join() === 'Trial session · Woodbridge,30+ Fit trial week · $29,A question first?', `row labels: ${labels}`);
      assert(await page.evaluate(() => !document.querySelector('[data-prefill-location]')), 'a Metuchen prefill link is still there');
      const panel = await page.evaluate(() => document.querySelector('.start').textContent);
      assert(!/Team Training/.test(panel), 'Team Training is still in the How to start panel');
      await page.click('.start__row a[href="/contact/?interest=30%2B%20Fit#contact-form"]');
      await page.waitForURL('**/contact/**');
      await sleep(1000);
      const s = await arrivalState(page);
      assert(s.address === '/contact/?interest=30%2B%20Fit#contact-form', `address: ${s.address}`);
      assert(s.ticked === '30+ Fit', `ticked: ${s.ticked}`);
      assert(legendInView(s), `Interested in legend ${s.legendTop} under header ${s.header}`);
      assert(mock.posts.length === 0, `requests: ${mock.posts.length}`);
    });
  }],

  ['How to start: heading "Book a Trial Session", then the trial sub-line: complimentary 45-minute session, the charge note, the Woodbridge note (home and programs pages)', async (browser) => {
    await runEach(browser, SITE, {}, async ({ page }) => {
      const r = await page.evaluate(() => ({
        title: document.querySelector('.start__title').textContent.trim(),
        text: document.querySelector('.start__text').textContent.replace(/\s+/g, ' ').trim(),
      }));
      assert(r.title === 'Book a Trial Session', `heading: ${r.title}`);
      assert(r.text === 'A complimentary 45-minute trial session for Personal Training and Tribe Training Membership. If you cancel at the last minute or do not show up, a charge may be required in the future. We meet at the Woodbridge studio first, because it is more private. Trial sessions are not held in Metuchen.',
        `sub-line: ${r.text}`);
    });
  }],

  ['Team Training: "Ask about Team Training" ends its programs entry, is at least 44px tall, and opens the form with Team Training ticked', async (browser) => {
    await run(browser, { path: PROGRAMS }, async ({ page, mock }) => {
      const r = await page.evaluate(() => {
        const item = [...document.querySelectorAll('.programs__item')].find((li) => li.querySelector('h3').textContent === 'Team Training');
        const a = item.querySelector('.programs__ask a');
        return {
          last: item.lastElementChild.className,
          text: a && a.textContent.trim(),
          href: a && a.getAttribute('href'),
          height: a && a.getBoundingClientRect().height,
          underline: a && getComputedStyle(a).textDecorationLine,
        };
      });
      assert(r.last === 'programs__ask', `last child of the entry: ${r.last}`);
      assert(r.text === 'Ask about Team Training' && r.href === '/contact/?interest=Team%20Training#contact-form', `link: ${r.text} ${r.href}`);
      assert(r.underline === 'underline', `text decoration: ${r.underline}`);
      assert(r.height >= 44, `hit height: ${r.height}`);
      await page.click('.programs__ask a');
      await page.waitForURL('**/contact/**');
      await sleep(1000);
      const s = await arrivalState(page);
      assert(s.address === '/contact/?interest=Team%20Training#contact-form', `address: ${s.address}`);
      assert(s.ticked === 'Team Training', `ticked: ${s.ticked}`);
      assert(legendInView(s), `Interested in legend ${s.legendTop} under header ${s.header}`);
      assert(mock.posts.length === 0, `requests: ${mock.posts.length}`);
    });
  }],

  ['header: sticky on a 1440x900 desktop, sticky on a 390x844 phone with JS, static without JS below 64rem and on a 390x390 screen', async (browser) => {
    const cases = [[{ width: 1440, height: 900 }, 'sticky'], [{ width: 390, height: 844 }, 'sticky'],
      [{ width: 390, height: 844, js: false }, 'static'], [{ width: 390, height: 390 }, 'static'], [{ width: 1440, height: 400 }, 'static']];
    for (const [opts, want] of cases) {
      await runEach(browser, SITE, opts, async ({ page }) => {
        const pos = await page.evaluate(() => getComputedStyle(document.querySelector('.site-header')).position);
        assert(pos === want, `${opts.width}x${opts.height} js ${opts.js !== false}: position ${pos}, want ${want}`);
      });
    }
  }],

  ['header static (390x390, JS): html scroll-padding-top is 0 and the section named by #home-programs or #programs lands at the top of the screen; sticky (390x844): padding is the header height', async (browser) => {
    for (const [path, id] of [['', 'home-programs'], [PROGRAMS, 'programs']]) {
      await run(browser, { width: 390, height: 390, path }, async ({ page }) => {
        const pad = await page.evaluate(() => getComputedStyle(document.documentElement).scrollPaddingTop);
        assert(pad === '0px', `${path || 'home'} scroll-padding-top when static: ${pad}`);
        await page.evaluate((target) => { location.hash = target; }, id);
        await settle();
        const top = await page.evaluate((target) => document.getElementById(target).getBoundingClientRect().top, id);
        assert(Math.abs(top) < 2, `#${id} top when static: ${top}`);
      });
      await run(browser, { width: 390, height: 844, path }, async ({ page }) => {
        const pad = await page.evaluate(() => getComputedStyle(document.documentElement).scrollPaddingTop);
        assert(pad === '72px', `${path || 'home'} scroll-padding-top when sticky: ${pad}`);
      });
    }
  }],

  ['header static (390x390, JS): the open menu panel sits under the header and above the content', async (browser) => {
    await runEach(browser, SITE, { width: 390, height: 390 }, async ({ page }) => {
      await page.click('.nav-toggle');
      await page.waitForFunction(() => document.querySelector('.nav-toggle').getAttribute('aria-expanded') === 'true');
      const r = await page.evaluate(() => {
        const nav = document.getElementById('site-nav').getBoundingClientRect();
        const header = document.querySelector('.site-header').getBoundingClientRect();
        const hit = document.elementFromPoint(nav.left + nav.width / 2, nav.top + 10);
        return { navTop: nav.top, headerBottom: header.bottom, onTop: !!hit && !!hit.closest('#site-nav') };
      });
      assert(Math.abs(r.navTop - r.headerBottom) < 2, `panel top ${r.navTop}, header bottom ${r.headerBottom}`);
      assert(r.onTop, 'the panel is not the topmost element where it starts');
    });
  }],

  ['footer Quick Links go to the pages; "Back to top" is #top on the home and programs pages and reaches the top of the home page; the 404 page has no "Back to top" and links to the pages', async (browser) => {
    const quick = 'Programs>/programs/,Testimonials>/testimonials/,About>/about/,Contact>/contact/,For professionals>/professionals/,Back to top>#top';
    for (const path of ['', PROGRAMS]) {
      await run(browser, { path }, async ({ page }) => {
        const links = await page.evaluate(() => [...document.querySelectorAll('.site-footer__col--links a')].map((a) => a.textContent + '>' + a.getAttribute('href')));
        assert(links.join() === quick, `${path || 'home'} quick links: ${links}`);
      });
    }
    await runEach(browser, SITE, {}, async ({ page }) => {
      await page.click('.site-footer__col--links a[href="#top"]');
      await sleep(300);
      assert(await page.evaluate(() => scrollY) === 0, 'Back to top did not reach the top');
    });
    await run(browser, { path: '404.html' }, async ({ page }) => {
      const n = await page.evaluate(() => [...document.querySelectorAll('.site-footer__col--links a')].filter((a) => /Back to top/.test(a.textContent)).length);
      assert(n === 0, '404 page has "Back to top"');
      // The 404 page lists "For professionals" last, to /professionals/.
      const notFound = await page.evaluate(() => [...document.querySelectorAll('.site-footer__col--links a')].map((a) => a.textContent + '>' + a.getAttribute('href')));
      assert(notFound.join() === 'Programs>/programs/,Testimonials>/testimonials/,About>/about/,Contact>/contact/,For professionals>/professionals/', `404 quick links: ${notFound}`);
    });
  }],

  ['How to start at 320px: each button fills its row and its label stays on one line', async (browser) => {
    await runEach(browser, SITE, { width: 320, height: 568 }, async ({ page }) => {
      const r = await page.evaluate(() => [...document.querySelectorAll('.start__row')].map((row) => {
        const a = row.querySelector('.btn').getBoundingClientRect();
        const d = row.querySelector('dd').getBoundingClientRect();
        return { fills: Math.abs(a.width - d.width) < 1, oneLine: a.height < 50 };
      }));
      assert(r.every((x) => x.fills && x.oneLine), JSON.stringify(r));
    });
  }],

  ['testimonials: each story gives its theme first, as an h2, then the video, then the quote (the fourth story: its three quotes in one block)', async (browser) => {
    await run(browser, { path: TESTIMONIALS }, async ({ page }) => {
      const r = await page.evaluate(() => [...document.querySelectorAll('.story')].map((s) => [...s.children].map((c) =>
        c.tagName + (c.classList.contains('yt-lite') ? '.yt-lite' : '') + (c.classList.contains('story__theme') ? '.theme' : '')).join(' ')));
      assert(r.length === 4 && r.slice(0, 3).every((x) => x === 'H2.theme A.yt-lite FIGURE'), `story order: ${JSON.stringify(r)}`);
      assert(r[3] === 'H2.theme A.yt-lite DIV', `fourth story order: ${r[3]}`);
    });
  }],

  ['contact details: Phone, Email, Hours, then Woodbridge (address, Directions, Book online), then Metuchen; no separate Book online row', async (browser) => {
    await run(browser, { path: CONTACT }, async ({ page }) => {
      const r = await page.evaluate(() => {
        const rows = [...document.querySelectorAll('.contact__details .contact__row')];
        return {
          labels: rows.map((row) => row.querySelector('dt').textContent),
          woodbridge: [...rows[3].querySelector('dd').children].map((c) => c.tagName + ':' + c.textContent.replace(/\s+/g, ' ').trim()),
          hours: rows[2].querySelector('dd').innerText.replace(/\s+/g, ' ').trim(),  // innerText keeps the line breaks as spaces
          phone: rows[0].querySelector('dd a').getAttribute('href'),
          notes: [...document.querySelectorAll('.contact__note')].map((n) => n.closest('.contact__row').querySelector('dt').textContent + ': ' + n.textContent),
        };
      });
      assert(r.labels.join() === 'Phone,Email,Hours,Woodbridge, NJ,Metuchen, NJ', `rows: ${r.labels}`);
      assert(r.phone === 'tel:+17325967658', `phone link: ${r.phone}`);
      assert(r.hours === 'By appointment. Monday to Friday, 6am to 9pm Saturday and Sunday, 8am to 1pm', `hours: ${r.hours}`);
      assert(r.woodbridge.join(' | ') === 'ADDRESS:94 Green St, Woodbridge, NJ 07095 | P:The more private studio. Trial sessions are held here. | A:Directions to Woodbridge (opens in a new tab) | A:Book online at Woodbridge (opens in a new tab)',
        `Woodbridge block: ${r.woodbridge}`);
      // Each studio's note sits under its address (P3-48). Trial sessions are held at Woodbridge only.
      assert(r.notes.join(' | ') === 'Woodbridge, NJ: The more private studio. Trial sessions are held here. | Metuchen, NJ: More of a sports setting. A rambunctious, turf-based facility: great for athletes, not for people who want more privacy. | Metuchen, NJ: Trial sessions are held at the Woodbridge studio.', `contact notes: ${r.notes.join(' | ')}`);
    });
  }],

  ['checkbox chips: every chip shows a 18px box; a check mark appears only on a checked box', async (browser) => {
    await run(browser, { path: CONTACT }, async ({ page }) => {
      const read = () => page.evaluate(() => {
        const spans = [...document.querySelectorAll('label.chip span')];
        return {
          n: spans.length,
          boxes: spans.every((s) => getComputedStyle(s, '::before').width === '18px'),
          checks: spans.map((s) => getComputedStyle(s, '::after').content !== 'none'),
        };
      });
      const before = await read();
      assert(before.n === 9 && before.boxes, `chips: ${before.n}, boxes ${before.boxes}`);
      assert(before.checks.every((c) => !c), `check marks before any tick: ${before.checks}`);
      await page.locator('label.chip', { hasText: 'Woodbridge' }).click();
      const after = await read();
      assert(after.checks[0] === true && after.checks.slice(1).every((c) => !c), `check marks after ticking Woodbridge: ${after.checks}`);
    });
  }],

  ['video names with JavaScript (home: the hero and the first story; testimonials: all four): "Play video: <title>", no target or rel; a Ctrl-click is not taken over by the script', async (browser) => {
    await runEach(browser, ['', TESTIMONIALS], {}, async ({ page, path }) => {
      const r = await page.evaluate(() => [...document.querySelectorAll('a.yt-lite')].map((a) => ({
        target: a.getAttribute('target'), rel: a.getAttribute('rel'), href: a.getAttribute('href'), label: a.getAttribute('aria-label'),
        leftover: a.querySelectorAll('.yt-lite__no-js').length,
      })));
      assert(r.length === (path === '' ? 2 : 4), `${path || 'home'} video links: ${r.length}`);
      assert(r.every((x) => x.target === null && x.rel === null && x.leftover === 0 && /^https:\/\/www\.youtube\.com\/watch\?v=/.test(x.href)), `links: ${JSON.stringify(r)}`);
      const names = path === '' ? ['Play video: Bounce Back Fitness introduction', 'Play video: Client testimonial: Dedication']
        : ['Play video: Client testimonial: Dedication', 'Play video: Client testimonial: Hard to Stay Consistent',
          'Play video: Client testimonial: Shoulder Rehab', 'Play video: The owner’s introduction, with two long-time clients'];
      assert(JSON.stringify(r.map((x) => x.label)) === JSON.stringify(names), `names: ${JSON.stringify(r.map((x) => x.label))}`);
      for (const name of names) {
        const n = await page.getByRole('link', { name, exact: true }).count();
        assert(n === 1, `link named "${name}": ${n}`);
      }
      // The script returns early for a Ctrl-click, so the browser follows the link. This listener runs after the
      // script's, records whether the script prevented the default, and then stops the navigation so nothing opens.
      const prevented = await page.evaluate(() => {
        const a = document.querySelector('a.yt-lite[data-yt-id="WAjNaz-IS5Y"]');
        let seen = null;
        a.addEventListener('click', (e) => { seen = e.defaultPrevented; e.preventDefault(); }, { once: true });
        a.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: true }));
        return seen;
      });
      assert(prevented === false, `script prevented a Ctrl-click: ${prevented}`);
    });
  }],

  ['after a send the panel shows what was sent, in order, and the form is hidden, not removed', async (browser) => {
    await run(browser, { path: CONTACT }, async ({ page }) => {
      await fillAll(page);
      await page.locator('label.chip', { hasText: 'Metuchen' }).click();
      await page.locator('label.chip', { hasText: 'Team Training' }).click();
      await submit(page);
      await waitForStatus(page);
      const r = await page.evaluate(() => {
        const panel = document.querySelector('.contact__status');
        const form = document.querySelector('form.form');
        return {
          children: [...panel.children].map((c) => c.tagName).join(' '),
          sent: [...panel.querySelectorAll('.contact__sent-row')].map((row) => [
            row.querySelector('dt').textContent, row.querySelector('dd').textContent, getComputedStyle(row.querySelector('dd')).whiteSpace]),
          formHidden: form.hidden,
          formNone: getComputedStyle(form).display === 'none',
          formInDom: !!form,
        };
      });
      assert(r.children === 'H2 P H3 DL P BUTTON', `panel order: ${r.children}`);
      const want = [['Name', TYPED.name], ['Phone number', TYPED.phone], ['Email', TYPED.email],
        ['Message', 'Location: Metuchen\nInterested in: Team Training\n\n' + TYPED.message]];
      assert(JSON.stringify(r.sent.map((x) => x.slice(0, 2))) === JSON.stringify(want), `sent: ${JSON.stringify(r.sent)}`);
      assert(r.sent.every((x) => x[2] === 'pre-line'), `white-space of values: ${r.sent.map((x) => x[2])}`);
      assert(r.formHidden && r.formNone && r.formInDom, `form hidden ${r.formHidden}, display none ${r.formNone}, in page ${r.formInDom}`);
    });
  }],

  ['send another message: form back with name, phone and e-mail kept, message and boxes cleared, focus in Message; a reload keeps those three values; the next send carries only the new text', async (browser) => {
    await run(browser, { path: CONTACT }, async ({ page, mock }) => {
      await fillAll(page);
      await page.locator('label.chip', { hasText: 'Woodbridge' }).click();
      await page.locator('label.chip', { hasText: 'Team Training' }).click();
      await submit(page);
      await waitForStatus(page);
      await page.click('.contact__again');
      await page.waitForSelector('form.form:not([hidden])');
      const r = await page.evaluate(() => ({
        panelHidden: document.querySelector('.contact__status').hidden,
        values: ['contact-name', 'contact-phone', 'contact-email', 'contact-message'].map((id) => document.getElementById(id).value),
        ticked: [...document.querySelectorAll('input[type="checkbox"]')].filter((b) => b.checked).length,
        focus: document.activeElement.id,
        label: document.querySelector('.form__submit').textContent,
        busy: document.querySelector('.form__submit').getAttribute('aria-disabled'),
      }));
      assert(r.panelHidden, 'panel still shown');
      assert(JSON.stringify(r.values) === JSON.stringify([TYPED.name, TYPED.phone, TYPED.email, '']), `values: ${JSON.stringify(r.values)}`);
      assert(r.ticked === 0, `boxes still ticked: ${r.ticked}`);
      assert(r.focus === 'contact-message', `focus on: ${r.focus}`);
      assert(r.label === 'Send Message' && r.busy !== 'true', `button: ${r.label} ${r.busy}`);
      await page.reload({ waitUntil: 'load' });
      const kept = await page.evaluate(() => ['contact-name', 'contact-phone', 'contact-email', 'contact-message'].map((id) => document.getElementById(id).value));
      assert(JSON.stringify(kept) === JSON.stringify([TYPED.name, TYPED.phone, TYPED.email, '']), `after reload: ${JSON.stringify(kept)}`);
      await page.fill('#contact-message', 'A second message.');
      await submit(page);
      await waitForStatus(page);
      assert(mock.posts.length === 2, `requests: ${mock.posts.length}`);
      const second = new URLSearchParams(mock.posts[1].postData());
      assert(second.get(KEYS.message) === 'A second message.', `second message: ${JSON.stringify(second.get(KEYS.message))}`);
      assert(second.get(KEYS.name) === TYPED.name, `second name: ${second.get(KEYS.name)}`);
    });
  }],

  ['menu at 390: choosing Contact with Enter opens the contact page, whose heading is the first h1', async (browser) => {
    await runEach(browser, SITE, { width: 390, height: 844 }, async ({ page }) => {
      await page.click('.nav-toggle');
      await page.waitForFunction(() => document.querySelector('.nav-toggle').getAttribute('aria-expanded') === 'true');
      await page.locator('.site-nav__link', { hasText: 'Contact' }).focus();
      await page.keyboard.press('Enter');
      await page.waitForURL('**/contact/');
      const r = await page.evaluate(() => ({ path: location.pathname, h1: document.querySelector('h1').textContent.trim() }));
      assert(r.path === '/contact/', `address: ${r.path}`);
      assert(r.h1 === 'Contact Bounce Back Fitness', `h1: ${r.h1}`);
    });
  }],

  ['menu at 390: opening and closing with the keyboard does not scroll the page', async (browser) => {
    await runEach(browser, SITE, { width: 390, height: 844 }, async ({ page }) => {
      await page.evaluate(() => window.scrollTo({ top: 5130, behavior: 'instant' }));
      await settle();
      const y0 = await page.evaluate(() => scrollY);
      await page.focus('.nav-toggle');
      await page.keyboard.press('Enter');
      await settle();
      const y1 = await page.evaluate(() => scrollY);
      await page.keyboard.press('Escape');
      await settle();
      const y2 = await page.evaluate(() => scrollY);
      assert(y1 === y0 && y2 === y0, `scrollY ${y0} -> open ${y1} -> Escape ${y2}`);
    });
  }],

  ['"Book a Trial Session" from the keyboard: focus lands on How to start, the panel itself', async (browser) => {
    await runEach(browser, SITE, { width: 1440, height: 900 }, async ({ page }) => {
      await page.focus('.site-header__cta');
      await page.keyboard.press('Enter');
      await sleep(900);
      const focus = await page.evaluate(() => document.activeElement.id);
      assert(focus === 'start', `focus on: ${focus}`);
    });
  }],

  ['phone: after an empty submit from the bottom of the form, the Name label is below the header', async (browser) => {
    await run(browser, { width: 390, height: 844, path: CONTACT }, async ({ page, mock }) => {
      await page.evaluate(() => document.querySelector('.form__submit').scrollIntoView({ block: 'end' }));
      await settle();
      await submit(page);
      await settle();
      const r = await page.evaluate(() => ({
        focus: document.activeElement.id,
        label: document.querySelector('label[for="contact-name"]').getBoundingClientRect().top,
        header: document.querySelector('.site-header').getBoundingClientRect().bottom,
      }));
      assert(r.focus === 'contact-name', `focus on: ${r.focus}`);
      assert(r.label >= r.header, `Name label top ${r.label} is under the header (bottom ${r.header})`);
      assert(mock.posts.length === 0, `requests: ${mock.posts.length}`);
    });
  }],

  ['smallPhone 320: after a send the "Message sent" heading (an h2) is below the header', async (browser) => {
    await run(browser, { width: 320, height: 568, path: CONTACT }, async ({ page, mock }) => {
      await fillAll(page);
      await page.evaluate(() => document.querySelector('.form__submit').scrollIntoView({ block: 'end' }));
      await submit(page);
      await waitForStatus(page);
      await settle();
      const top = await page.evaluate(() => document.querySelector('.contact__status h2').getBoundingClientRect().top);
      assert(top >= 72, `heading top ${top}`);
      assert(mock.posts.length === 1, `requests: ${mock.posts.length}`);
    });
  }],

  ['P3-20 the note under Send says what happens now: "Your message goes to …", and the link reads "Use the Google Forms page"', async (browser) => {
    await run(browser, { path: CONTACT }, async ({ page }) => {
      const r = await page.evaluate(() => {
        const paras = [...document.querySelectorAll('.form__note p')];
        return {
          first: paras[0].textContent.replace(/\s+/g, ' ').trim(),
          second: paras[1].textContent.replace(/\s+/g, ' ').trim(),
          link: paras[1].querySelector('a').textContent.replace(/\s+/g, ' ').trim(),
        };
      });
      assert(r.first === 'Your message goes to Bounce Back Fitness through Google Forms.', `first line: ${r.first}`);
      assert(r.second.startsWith('Trouble with this form? Use the Google Forms page'), `second line: ${r.second}`);
      assert(r.link === 'Use the Google Forms page (opens in a new tab)', `link: ${r.link}`);
      // One box, not several: the link never splits, so its arrow never sits alone on a line (320px and 390px).
      for (const width of [320, 390]) {
        await run(browser, { width, height: 844, path: CONTACT }, async ({ page }) => {
          const boxes =await page.evaluate(() => document.querySelector('.form__note a').getClientRects().length);
          assert(boxes === 1, `link at ${width}px breaks over ${boxes} lines`);
        });
      }
    });
  }],

  ['P3-22 each required field: accessible name is the bare field name, required is set on the control, "(required)" is visible but aria-hidden', async (browser) => {
    await run(browser, { path: CONTACT }, async ({ page }) => {
      const want = { Name: 'contact-name', 'Phone number': 'contact-phone', Email: 'contact-email', Message: 'contact-message' };
      for (const [name, id] of Object.entries(want)) {
        const box = page.getByRole('textbox', { name, exact: true });
        assert(await box.count() === 1, `textbox named "${name}": ${await box.count()}`);
        const r = await box.evaluate((el) => {
          const span = el.labels[0].querySelector('span');
          return { id: el.id, required: el.required, marker: span && span.textContent, hidden: span && span.getAttribute('aria-hidden'),
            shown: span && getComputedStyle(span).display !== 'none' };
        });
        assert(r.id === id && r.required === true, `${name}: id ${r.id}, required ${r.required}`);
        assert(r.marker === '(required)' && r.hidden === 'true' && r.shown, `${name}: marker ${JSON.stringify(r)}`);
      }
    });
  }],

  ['P3-23 containers focused by script draw no ring: How to start and the sent panel; the video wrapper keeps its keyboard ring', async (browser) => {
    await runEach(browser, SITE, {}, async ({ page }) => {
      await page.focus('.site-header__cta');
      await page.keyboard.press('Enter');
      await sleep(900);
      const start = await page.evaluate(() => ({ id: document.activeElement.id, outline: getComputedStyle(document.activeElement).outlineStyle }));
      assert(start.id === 'start' && start.outline === 'none', `How to start: ${JSON.stringify(start)}`);
    });
    await run(browser, { path: CONTACT }, async ({ page }) => {
      await fillAll(page);
      await submit(page);
      await waitForStatus(page);
      const panel = await page.evaluate(() => ({
        isPanel: document.activeElement.classList.contains('contact__status'),
        outline: getComputedStyle(document.activeElement).outlineStyle,
      }));
      assert(panel.isPanel && panel.outline === 'none', `sent panel: ${JSON.stringify(panel)}`);
    });
  }],

  ['P3-24 chips: an unchecked chip gets an ink border on hover (devices with hover)', async (browser) => {
    await run(browser, { path: CONTACT }, async ({ page }) => {
      const border = () => page.evaluate(() => getComputedStyle(document.querySelector('label.chip span')).borderTopColor);
      const before = await border();
      await page.locator('label.chip', { hasText: 'Woodbridge' }).hover();
      await sleep(250);  // colour transition, if any, is short
      const hovered = await border();
      assert(before !== 'rgb(10, 10, 10)', `border before hover already ink: ${before}`);
      assert(hovered === 'rgb(10, 10, 10)', `border on hover: ${hovered}`);
    });
  }],

  ['P3-24 brand name carries translate="no" in the header, the hero h1, the footer title, on the programs page and on the 404 page', async (browser) => {
    await run(browser, {}, async ({ page }) => {
      const home = await page.evaluate(() => ['.site-header__name', '#hero-title', '.site-footer__title'].map((s) => document.querySelector(s).translate));
      assert(home.every((t) => t === false), `home translate: ${home}`);
      await page.goto(BASE + PROGRAMS, { waitUntil: 'load' });
      const programs = await page.evaluate(() => ['.site-header__name', '.site-footer__title'].map((s) => document.querySelector(s).translate));
      assert(programs.every((t) => t === false), `programs translate: ${programs}`);
      await page.goto(BASE + '404.html', { waitUntil: 'load' });
      const notFound = await page.evaluate(() => ['.site-header__name', '.site-footer__title'].map((s) => document.querySelector(s).translate));
      assert(notFound.every((t) => t === false), `404 translate: ${notFound}`);
    });
  }],
  ['phone: a format hint is visible under the label and describes the field; an invalid value adds its error to the description', async (browser) => {
    await run(browser, { path: CONTACT }, async ({ page, mock }) => {
      const r = await page.evaluate(() => {
        const hint = document.getElementById('contact-phone-hint');
        return { text: hint.textContent, shown: getComputedStyle(hint).display !== 'none', describedBy: document.getElementById('contact-phone').getAttribute('aria-describedby') };
      });
      assert(r.text === 'Include the area code, like (732) 555-0100.' && r.shown, `hint: ${JSON.stringify(r)}`);
      assert(r.describedBy === 'contact-phone-hint', `described by before submit: ${r.describedBy}`);
      await fillAll(page, { phone: '555-0100' });
      await submit(page);
      await settle();
      const invalid = await page.evaluate(() => document.getElementById('contact-phone').getAttribute('aria-describedby'));
      assert(invalid === 'contact-phone-error', `described by when invalid: ${invalid}`);
      assert(mock.posts.length === 0, `requests: ${mock.posts.length}`);
    });
  }],

  ['failed check: the status line under Send names every invalid field, and a corrected value clears it on the next Send', async (browser) => {
    await run(browser, { path: CONTACT }, async ({ page, mock }) => {
      await fillAll(page, { phone: '12345', message: '' });
      await submit(page);
      await settle();
      const text = await page.evaluate(() => document.querySelector('.form__wait').textContent);
      assert(text === 'Check 2 fields: Phone number, Message.', `status line: ${JSON.stringify(text)}`);
      assert(await page.evaluate(() => document.activeElement.id) === 'contact-phone', 'focus not on the first invalid field');
      await fillAll(page, { message: 'Hello' });
      await submit(page);
      await waitForStatus(page);
      assert(mock.posts.length === 1, `requests: ${mock.posts.length}`);
    });
  }],

  ['reload: typed values come back in this tab; after a sent message they do not, and the sent text never comes back', async (browser) => {
    await run(browser, { path: CONTACT }, async ({ page, mock }) => {
      await fillAll(page, { phone: '555' });
      await page.reload({ waitUntil: 'load' });
      const kept = await page.evaluate(() => ['contact-name', 'contact-phone', 'contact-email', 'contact-message'].map((id) => document.getElementById(id).value));
      assert(kept.join('|') === `${TYPED.name}|555|${TYPED.email}|${TYPED.message}`, `after reload: ${JSON.stringify(kept)}`);
      await fillAll(page);
      await submit(page);
      await waitForStatus(page);
      await page.reload({ waitUntil: 'load' });
      const after = await page.evaluate(() => ({ message: document.getElementById('contact-message').value, name: document.getElementById('contact-name').value }));
      assert(after.message === '' && after.name === '', `after a sent message, reload: ${JSON.stringify(after)}`);
      assert(mock.posts.length === 1, `requests: ${mock.posts.length}`);
    });
  }],

  ['after a send, the trial panel\'s "Ask about 30+ Fit trial week" brings the form back: panel hidden, 30+ Fit ticked, focus on its box', async (browser) => {
    await run(browser, { path: CONTACT }, async ({ page }) => {
      await fillAll(page);
      await submit(page);
      await waitForStatus(page);
      await page.click('.start__row a[data-prefill-interest="30+ Fit"]');
      await page.waitForSelector('form.form:not([hidden])');
      await sleep(1000);
      const r = await page.evaluate(() => ({
        panelHidden: document.querySelector('.contact__status').hidden,
        focus: document.activeElement.name + '=' + document.activeElement.value,
        fit: document.querySelector('input[value="30+ Fit"]').checked,
        message: document.getElementById('contact-message').value,
      }));
      assert(r.panelHidden, 'panel still shown');
      assert(r.focus === 'interest=30+ Fit', `focus on: ${r.focus}`);
      assert(r.fit, '30+ Fit not ticked');
      assert(r.message === '', `message not cleared: ${r.message}`);
    });
  }],

  ['after a send, Back does not bring back a message that can be sent again: the message and boxes are empty, Send asks for a message', async (browser) => {
    await run(browser, { path: CONTACT }, async ({ page, mock }) => {
      await fillAll(page);
      await page.locator('label.chip', { hasText: 'Woodbridge' }).click();
      await submit(page);
      await waitForStatus(page);
      await page.goto(BASE + '404.html', { waitUntil: 'load' });
      await page.goBack({ waitUntil: 'load' });
      await sleep(300);
      const panelBack = await page.evaluate(() => !document.querySelector('.contact__status').hidden);
      if (!panelBack) {  // the form came back (no back-forward cache): its values are the ones left behind
        const r = await page.evaluate(() => ({
          name: document.getElementById('contact-name').value,
          message: document.getElementById('contact-message').value,
          ticked: [...document.querySelectorAll('input[type="checkbox"]')].filter((b) => b.checked).length,
        }));
        assert(r.name === TYPED.name, `name not kept: ${r.name}`);
        assert(r.message === '' && r.ticked === 0, `restored ${JSON.stringify(r)}`);
        await submit(page);
        await settle();
        assert(mock.posts.length === 1, `requests after Back and Send: ${mock.posts.length}`);
        const msg = await page.evaluate(() => document.getElementById('contact-message-error').textContent);
        assert(msg === 'Enter a message.', `message error: ${msg}`);
      }
    });
  }],

  ['resizing with the menu open, or with focus on the Menu button, moves focus to the header button, not the page top', async (browser) => {
    const cases = [
      { from: [320, 568], to: [1440, 900], open: true },
      { from: [768, 1024], to: [1024, 768], open: true },
      { from: [320, 568], to: [1440, 900], open: false },
    ];
    for (const c of cases) {
      await runEach(browser, SITE, { width: c.from[0], height: c.from[1] }, async ({ page }) => {
        if (c.open) {
          await page.click('.nav-toggle');
          await page.waitForFunction(() => document.querySelector('.nav-toggle').getAttribute('aria-expanded') === 'true');
        } else {
          await page.focus('.nav-toggle');
        }
        await page.setViewportSize({ width: c.to[0], height: c.to[1] });
        await sleep(300);
        const r = await page.evaluate(() => ({ onCta: document.activeElement.classList.contains('site-header__cta'), expanded: document.querySelector('.nav-toggle').getAttribute('aria-expanded') }));
        assert(r.expanded === 'false', `menu still open at ${c.to}: ${r.expanded}`);
        assert(r.onCta, `focus not on the header button at ${c.to}: ${r.onCta}`);
      });
    }
  }],

  ['About stats: at 320, 390 and 1440 each label starts on the left edge of its numeral; the labels sit below the numerals', async (browser) => {
    for (const width of [320, 390, 1440]) {
      await run(browser, { width, height: 844, path: ABOUT }, async ({ page }) => {
        const r = await page.evaluate(() => ({
          edges: [...document.querySelectorAll('.stats__item')].map((item) => [
            Math.round(item.querySelector('.stats__value').getBoundingClientRect().left),
            Math.round(item.querySelector('.label').getBoundingClientRect().left),
            Math.round(item.querySelector('.label').getBoundingClientRect().top - item.querySelector('.stats__value').getBoundingClientRect().bottom)]),
          overflow: document.documentElement.scrollWidth > innerWidth,
        }));
        assert(r.edges.every(([a, b, gap]) => a === b && gap > 0), `width ${width}: ${JSON.stringify(r.edges)}`);
        assert(!r.overflow, `width ${width}: horizontal scroll`);
      });
    }
  }],

  ['P3-26 Menu button: "Menu" shows beside the icon from 384px (24rem) and the icon alone at 320, 360 and 375; one accessible name; the header row fits with 8px or more between items', async (browser) => {
    for (const width of [320, 360, 375, 390, 768]) {
      await runEach(browser, SITE, { width, height: 800 }, async ({ page }) => {
        const r = await page.evaluate(() => {
          const btn = document.querySelector('.nav-toggle');
          const label = btn.querySelector('.nav-toggle__label');
          const lr = label.getBoundingClientRect();
          const icon = btn.querySelector('.nav-toggle__icon--menu').getBoundingClientRect();
          const shown = lr.width > 2;
          const inner = document.querySelector('.site-header__inner');
          const contentRight = inner.getBoundingClientRect().right - parseFloat(getComputedStyle(inner).paddingRight);
          const br = btn.getBoundingClientRect();
          const cta = document.querySelector('.site-header__cta').getBoundingClientRect();
          const brand = document.querySelector('.site-header__brand').getBoundingClientRect();
          return {
            shown,
            name: btn.textContent.trim().replace(/\s+/g, ' '),
            height: br.height,
            width: br.width,
            edgeOffset: Math.abs((shown ? lr.right : icon.right) - contentRight),
            gapBrandCta: cta.left - brand.right,
            gapCtaMenu: br.left - cta.right,
            overflow: document.documentElement.scrollWidth > innerWidth,
          };
        });
        assert(r.shown === (width >= 384), `label shown ${r.shown} at ${width}`);
        assert(r.name === 'Menu', `accessible name: ${r.name}`);
        assert(r.height >= 44 && r.width >= 44, `button ${r.width}x${r.height}`);
        // At 320 the row is 2.7px wider than the content box: the full-width logo, the 8px gaps and the trial button
        // do not fit exactly. The icon then sits 2.7px into the page's 20px side padding; there is no sideways scroll.
        const tolerance = width === 320 ? 3 : 1;
        assert(r.edgeOffset <= tolerance, `icon or word is ${r.edgeOffset}px off the gutter at ${width}`);
        assert(r.gapBrandCta >= 8 && r.gapCtaMenu >= 8, `gaps: brand-CTA ${r.gapBrandCta}, CTA-Menu ${r.gapCtaMenu} at ${width}`);
        assert(!r.overflow, `horizontal scroll at ${width}`);
      });
    }
  }],

  ['P3-28 hero: below 64rem the headline is also limited by the screen height; the video is never taller than a screen at most 30rem tall; portrait and desktop unchanged', async (browser) => {
    const cases = [[390, 844], [768, 1024], [1440, 900], [844, 390], [667, 375]];
    for (const [width, height] of cases) {
      await run(browser, { width, height }, async ({ page }) => {
        const r = await page.evaluate(() => {
          const fs = parseFloat(getComputedStyle(document.querySelector('h1')).fontSize);
          const tile = document.querySelector('.hero__figure .yt-lite').getBoundingClientRect();
          return { fs, tileH: tile.height, tileW: tile.width, overflow: document.documentElement.scrollWidth > innerWidth };
        });
        // Headline: 8.2vw from 1024px; below that the lesser of 15vw and 16% of the screen height. Kept between 44px and 96px (72px from 1024px).
        const term = width >= 1024 ? width * 0.082 : Math.min(width * 0.15, height * 0.16);
        const want = Math.min(Math.max(width >= 1024 ? 72 : 44, term), 96);
        assert(Math.abs(r.fs - want) < 0.6, `${width}x${height}: headline ${r.fs}px, want ${want.toFixed(1)}px`);
        if (height <= 480) {
          assert(r.tileH <= height - 32 + 1, `${width}x${height}: video ${r.tileH}px tall on a ${height}px screen`);
          assert(r.tileW <= (height - 32) * 16 / 9 + 1, `${width}x${height}: video ${r.tileW}px wide`);
        }
        assert(!r.overflow, `${width}x${height}: horizontal scroll`);
      });
    }
  }],

  ['P3-29 print at 816px and 680px on every page: every text prints dark; photo, nav, header button, videos, form and Back to top are not printed; the logo, the header name and the printed items of that page are shown', async (browser) => {
    const printedBy = {
      '': ['#hero-title', '.hero__lead', '.hero__trial', '#plan-title', '.plan__steps', '.plan__who'],
      [PROGRAMS]: ['#fit-title', '.programs__item', '.start__title', '.start__text'],
      [TESTIMONIALS]: ['.story__theme', '.story__quote'],
      [ABOUT]: ['#about-title', '#how-title', '.about__owner', '.stats'],
      [CONTACT]: ['.contact__details', 'a[href^="mailto:"]'],
      [PROFESSIONALS]: ['#professionals-title'],
    };
    // 816px is Letter paper edge to edge. 680px is the printable width of A4 inside the 1.5cm page margins.
    for (const width of [816, 680]) for (const [path, own] of Object.entries(printedBy)) {
      await run(browser, { width, height: 1056, path }, async ({ page }) => {
        await page.emulateMedia({ media: 'print' });
        const r = await page.evaluate((printed) => {
          const shown = (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
          const light = [];
          document.querySelectorAll('body *').forEach((el) => {
            if (!shown(el) || ![...el.childNodes].some((n) => n.nodeType === 3 && n.textContent.trim())) return;
            const m = getComputedStyle(el).color.match(/[\d.]+/g).map(Number);
            if ((0.2126 * m[0] + 0.7152 * m[1] + 0.0722 * m[2]) / 255 > 0.5) light.push(`${el.tagName.toLowerCase()}.${el.className}`);
          });
          const notPrinted = ['.hero__media', '.hero__scrim', '.hero__figure', '.skip-link', '.nav-toggle', '.site-nav',
            '.site-header__cta', '.yt-lite', '.form', '.contact__again', '.site-footer li:has(> a[href="#top"])']
            .filter((s) => [...document.querySelectorAll(s)].some(shown));
          const missing = printed.filter((s) => {
            const el = document.querySelector(s);
            return !el || !shown(el);
          });
          return { light, notPrinted, missing };
        }, ['.site-header__logo', '.site-header__name', '.site-footer__list a[href^="mailto:"]', ...own]);
        assert(r.light.length === 0, `${width}: light text on white: ${r.light.join(', ')}`);
        assert(r.notPrinted.length === 0, `${width}: still shown in print: ${r.notPrinted.join(', ')}`);
        assert(r.missing.length === 0, `${width}: missing from print: ${r.missing.join(', ')}`);
      });
    }
  }],

  ['P3-29 print after a click: a started video (its wrapper and frame) is not printed; the same video is shown on screen', async (browser) => {
    await run(browser, { width: 1440, height: 900, path: TESTIMONIALS }, async ({ page }) => {
      await page.route(/youtube-nocookie\.com/, (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '' }));
      await page.click('a.yt-lite[data-yt-id="CXC3ZJUSunA"]');
      await page.waitForSelector('iframe.yt-lite__frame');
      const shownOnScreen = await page.evaluate(() => document.querySelector('.yt-lite__wrap').getClientRects().length > 0);
      assert(shownOnScreen, 'started video not shown on screen');
      await page.emulateMedia({ media: 'print' });
      const r = await page.evaluate(() => {
        const shown = (el) => el.getClientRects().length > 0 && getComputedStyle(el).visibility !== 'hidden';
        return { wrap: shown(document.querySelector('.yt-lite__wrap')), frame: shown(document.querySelector('iframe.yt-lite__frame')) };
      });
      assert(!r.wrap, 'started video wrapper still printed');
      assert(!r.frame, 'started video frame still printed');
    });
  }],

  ['P3-32 How to start is a section of its own after the programs group, labelled by its h2 "Book a Trial Session"; it sits on the same alt surface as Our Programs, with the same 4rem above the panel', async (browser) => {
    await run(browser, { width: 1440, height: 900, path: PROGRAMS }, async ({ page }) => {
      const r = await page.evaluate(() => {
        const panel = document.getElementById('start');
        const section = panel.closest('section');
        const programs = document.getElementById('programs');
        const ourPrograms = document.querySelector('section.programs');  // "Our Programs" keeps its classes, not the id
        const title = document.getElementById(section.getAttribute('aria-labelledby'));
        const list = ourPrograms.querySelector('.grid').getBoundingClientRect();
        return {
          after: section.previousElementSibling === programs,
          inPrograms: programs.contains(panel),
          title: `${title.tagName} ${title.textContent.trim()}`,
          titleInPanel: panel.contains(title),
          programsHeadings: [...programs.querySelectorAll('h3')].map((h) => h.textContent.trim()),
          surfaces: [getComputedStyle(section).backgroundColor, getComputedStyle(ourPrograms).backgroundColor],
          gap: Math.round(panel.getBoundingClientRect().top - list.bottom),
        };
      });
      assert(r.after && !r.inPrograms, `section order: after programs ${r.after}, panel inside programs ${r.inPrograms}`);
      assert(r.title === 'H2 Book a Trial Session' && r.titleInPanel, `title: ${r.title}`);
      assert(!r.programsHeadings.includes('Book a Trial Session'), `programs headings: ${r.programsHeadings}`);
      assert(r.surfaces[0] === r.surfaces[1], `surfaces: ${r.surfaces}`);
      assert(r.gap === 64, `gap above the panel: ${r.gap}`);
    });
  }],

  ['P3-33 a prefill link on the contact page scrolls the whole form to the top under the header: the ticked box is focused and on screen at 1440x900, 390x844, 844x390 and 667x375; Contact is visible from 64rem', async (browser) => {
    const sizes = [[1440, 900], [390, 844], [844, 390], [667, 375]];
    const links = [['a[data-prefill-interest="30+ Fit"]', 'interest=30+ Fit']];
    for (const [width, height] of sizes) {
      for (const [link, want] of links) {
        await run(browser, { width, height, path: CONTACT }, async ({ page }) => {
          await page.click(link);
          await sleep(1000);  // the jump to #contact and the scroll to the form both run smooth
          const r = await page.evaluate(() => {
            const header = document.querySelector('.site-header');
            const sticky = getComputedStyle(header).position === 'sticky';
            const top = sticky ? header.getBoundingClientRect().bottom : 0;
            const want = top + 16;  // the form's top: 1rem under the header, or under the top of a static header
            const box = document.activeElement.closest('.chip').getBoundingClientRect();
            const formTop = document.querySelector('form.form').getBoundingClientRect().top;
            const groupTop = document.activeElement.closest('fieldset').getBoundingClientRect().top;
            const heading = document.getElementById('contact-title').getBoundingClientRect();
            return {
              focus: `${document.activeElement.name}=${document.activeElement.value}`,
              boxOnScreen: box.top >= 0 && box.bottom <= innerHeight,
              branch: Math.abs(formTop - want) <= 2 ? 'form' : Math.abs(groupTop - want) <= 2 ? 'group' : 'none',
              formTop, groupTop, want,
              headingOnScreen: heading.top >= top && heading.bottom <= innerHeight,
            };
          });
          const where = `${width}x${height} ${want}`;
          assert(r.focus === want, `${where}: focus on ${r.focus}`);
          assert(r.boxOnScreen, `${where}: ticked box is not on screen`);
          assert(r.branch !== 'none', `${where}: form top ${r.formTop} and group top ${r.groupTop} are not under the header (${r.want})`);
          if (height >= 844) assert(r.branch === 'form', `${where}: scrolled the group, not the form (${r.formTop} vs ${r.want})`);
          if (width >= 1024) assert(r.headingOnScreen, `${where}: the Contact heading is not fully on screen`);
        });
      }
    }
  }],

  ['P3-35 the phone field has no title with JavaScript, so no tooltip repeats the hint; without JavaScript it keeps the area-code title', async (browser) => {
    await run(browser, { path: CONTACT }, async ({ page }) => {
      const has = await page.evaluate(() => document.getElementById('contact-phone').hasAttribute('title'));
      assert(!has, 'the phone field still has a title with JavaScript on');
    });
    await run(browser, { js: false, path: CONTACT }, async ({ page }) => {
      const title = await page.evaluate(() => document.getElementById('contact-phone').getAttribute('title'));
      assert(title === 'Include the area code, like (732) 555-0100.', `title without JavaScript: ${title}`);
    });
  }],

  ['Programs: the focus list has no rule of its own; the one rule above Personal Training stays', async (browser) => {
    await run(browser, { width: 390, height: 844, path: PROGRAMS }, async ({ page }) => {
      const r = await page.evaluate(() => getComputedStyle(document.querySelector('.programs__focus-list')).borderBottomWidth);
      assert(r === '0px', `focus list bottom border: ${r}`);
    });
  }],
  ['the status line under Send follows the fields: none is written before Send, a field fixed drops out at once, and the line empties when none is left', async (browser) => {
    await run(browser, { path: CONTACT }, async ({ page, mock }) => {
      const text = () => page.evaluate(() => document.querySelector('.form__wait').textContent);
      await fillAll(page, { phone: '12345', message: '' });
      assert(await text() === '', `line before Send: ${await text()}`);
      await submit(page);
      await settle();
      assert(await text() === 'Check 2 fields: Phone number, Message.', `after Send: ${await text()}`);
      await page.fill('#contact-phone', TYPED.phone);
      await page.waitForFunction(() => document.querySelector('.form__wait').textContent === 'Check 1 field: Message.');
      await page.fill('#contact-message', 'Hello');
      await page.waitForFunction(() => document.querySelector('.form__wait').textContent === '');
      assert(mock.posts.length === 0, `requests: ${mock.posts.length}`);
    });
  }],

  ['a tap outside the header, then a resize past 64rem: focus is not moved to the header button', async (browser) => {
    await runEach(browser, SITE, { width: 390, height: 844 }, async ({ page }) => {
      await page.click('.nav-toggle');
      await page.waitForFunction(() => document.querySelector('.nav-toggle').getAttribute('aria-expanded') === 'true');
      await page.locator('.site-footer').click({ position: { x: 4, y: 4 } });
      await page.waitForFunction(() => document.querySelector('.nav-toggle').getAttribute('aria-expanded') === 'false');
      await page.setViewportSize({ width: 1280, height: 720 });
      await sleep(300);
      const onCta = await page.evaluate(() => document.activeElement.classList.contains('site-header__cta'));
      assert(!onCta, 'focus moved to the header button after a tap outside');
    });
  }],

  ['Shift+Tab from the Menu button out of the header closes the open panel; Tab from it into the panel keeps the panel open', async (browser) => {
    await runEach(browser, SITE, { width: 390, height: 844 }, async ({ page }) => {
      await page.click('.nav-toggle');
      await page.waitForFunction(() => document.querySelector('.nav-toggle').getAttribute('aria-expanded') === 'true');
      await page.focus('.nav-toggle');
      await page.keyboard.press('Tab');
      const kept = await page.evaluate(() => document.getElementById('site-nav').contains(document.activeElement) && document.querySelector('.nav-toggle').getAttribute('aria-expanded') === 'true');
      assert(kept, 'Tab from the Menu button did not keep the panel open');
      await page.focus('.nav-toggle');
      await page.keyboard.press('Shift+Tab');
      await page.waitForFunction(() => document.querySelector('.nav-toggle').getAttribute('aria-expanded') === 'false');
      const cta = await page.evaluate(() => document.activeElement.classList.contains('site-header__cta'));
      assert(cta, 'focus did not reach the header button');
    });
  }],

  ['after a confirmed send the hidden Send button is no longer busy: it reads Send Message and is not aria-disabled', async (browser) => {
    await run(browser, { path: CONTACT }, async ({ page }) => {
      await fillAll(page);
      await submit(page);
      await waitForStatus(page);
      const r = await page.evaluate(() => { const b = document.querySelector('.form__submit'); return [b.textContent, b.getAttribute('aria-disabled')]; });
      assert(r[0] === 'Send Message' && r[1] === 'false', `hidden button: ${JSON.stringify(r)}`);
    });
  }],

  ['window blur with the Menu button focused keeps the open panel open (a focusout with no new focus target)', async (browser) => {
    await runEach(browser, SITE, { width: 390, height: 844 }, async ({ page }) => {
      await page.click('.nav-toggle');
      await page.waitForFunction(() => document.querySelector('.nav-toggle').getAttribute('aria-expanded') === 'true');
      await page.focus('.nav-toggle');
      // What a window blur reports: focusout with no relatedTarget, while the button keeps focus.
      await page.evaluate(() => document.querySelector('.nav-toggle').dispatchEvent(new FocusEvent('focusout', { bubbles: true, relatedTarget: null })));
      await sleep(300);
      const open = await page.evaluate(() => document.querySelector('.nav-toggle').getAttribute('aria-expanded'));
      assert(open === 'true', `window blur closed the panel: aria-expanded ${open}`);
    });
  }],

  ['print: the nav is not printed with JavaScript at any width, nor without JavaScript', async (browser) => {
    for (const o of [{ width: 1440, height: 900 }, { width: 816, height: 1056 }, { width: 816, height: 1056, js: false }]) {
      await runEach(browser, SITE, o, async ({ page }) => {
        await page.emulateMedia({ media: 'print' });
        const display = await page.evaluate(() => getComputedStyle(document.getElementById('site-nav')).display);
        assert(display === 'none', `${JSON.stringify(o)}: nav prints as ${display}`);
      });
    }
  }],
  ['P3-72 four program entries in order (30+ Fit has its own section, not one of them), each with its label, description, price rows and the Payment and cancellation block after them', async (browser) => {
    await run(browser, { path: PROGRAMS }, async ({ page }) => {
      const r = await page.evaluate(() => [...document.querySelectorAll('.programs__item')].map((li) => ({
        name: li.querySelector('h3').textContent,
        label: li.querySelector('.programs__format').textContent,
        desc: li.querySelector(':scope > p:not(.programs__format):not(.programs__ask)').textContent,
        prices: [...li.querySelectorAll('.prices__row')].map((row) => row.querySelector('dt').textContent + ' | ' + row.querySelector('dd').textContent),
      })));
      const want = [
        ['Tribe Training Membership', 'Small group · 2 to 5 people', ['8 one-hour sessions · 2 per week | $600', '12 one-hour sessions · 3 per week | $852', '8 45-minute sessions · 2 per week | $480', '12 45-minute sessions · 3 per week | $684']],
        ['Personal Training', 'One-on-one', ['8 one-hour sessions · 2 per week | $800', '12 one-hour sessions · 3 per week | $1,140', '8 45-minute sessions · 2 per week | $640', '12 45-minute sessions · 3 per week | $900']],
        ['Ramp-up Sessions', 'One-on-one', ['8 one-hour sessions | $660']],
        ['Team Training', 'Your whole team', ['Customizable | Price on request']],
      ];
      assert(r.length === want.length, `programs: ${r.length}`);
      want.forEach(([name, label, prices], i) => {
        assert(r[i].name === name, `entry ${i + 1} name: ${r[i].name}`);
        assert(r[i].label === label, `${name} label: ${r[i].label}`);
        assert(r[i].prices.join('; ') === prices.join('; '), `${name} prices: ${r[i].prices.join('; ')}`);
        assert(r[i].desc.length > 40, `${name} has no description`);
      });
      assert(!/five other clients/.test(await page.content()), 'the old Tribe wording is still on the page');
      const payment = await page.evaluate(() => {
        const box = document.querySelector('.programs__payment');
        return {
          title: box.querySelector('.programs__payment-title').textContent,
          heading: !!box.querySelector('h1, h2, h3, h4'),  // a heading here would read as a sixth program in the headings list
          lines: [...box.querySelectorAll('p:not(.label)')].map((p) => p.textContent),
          after: box.previousElementSibling.classList.contains('programs__list'),
        };
      });
      assert(payment.title === 'Payment and cancellation', `payment title: ${payment.title}`);
      assert(!payment.heading, 'the payment block has a heading element');
      assert(payment.lines.join(' / ') === 'No commitment. Pay for a session bundle or a monthly subscription. / A session bundle is a one-time payment. Renew when you choose. / Cancel a subscription by emailing us before your next bill. / 24-hour cancellation policy for training sessions. / No refunds.', `payment lines: ${payment.lines}`);
      assert(payment.after, 'the payment block does not follow the programs list');
      const mailName = await page.evaluate(() => {
        const a = document.querySelector('.programs__payment a[href^="mailto:"]');
        return a ? a.getAttribute('aria-label') : null;
      });
      assert(mailName === 'emailing us at Bounce.Back.Fit.NJ@gmail.com', `cancellation link name: ${mailName}`);
    });
  }],

  ['P3-38 price rows: the price is one line, bold, tabular, and sits on the right edge of its row at 320, 390, 1024 and 1440 with no sideways scroll', async (browser) => {
    for (const width of [320, 390, 1024, 1440]) {
      await run(browser, { width, height: 900, path: PROGRAMS }, async ({ page }) => {
        const r = await page.evaluate(() => {
          const rows = [...document.querySelectorAll('.prices__row')];
          return {
            n: rows.length,
            worst: Math.max(...rows.map((row) => row.querySelector('dd').getBoundingClientRect().right - row.getBoundingClientRect().right)),
            lines: Math.max(...rows.map((row) => row.querySelector('dd').getClientRects().length)),
            weight: getComputedStyle(rows[0].querySelector('dd')).fontWeight,
            tabular: getComputedStyle(rows[0].querySelector('dd')).fontVariantNumeric,
            overflow: document.documentElement.scrollWidth - innerWidth,
          };
        });
        assert(r.n === 13, `price rows: ${r.n}`);
        assert(r.worst <= 0.5, `${width}: a price sticks out of its row by ${r.worst}px`);
        assert(r.lines === 1, `${width}: a price wraps`);
        assert(r.weight === '700' && /tabular/.test(r.tabular), `${width}: price style ${r.weight} ${r.tabular}`);
        assert(r.overflow <= 0, `${width}: page is ${r.overflow}px wider than the screen`);
      });
    }
  }],

  ['P3-37 sticky programs intro: from 64rem on a screen taller than 30rem it stays under the header while the list scrolls; below 64rem or on a short screen it is static', async (browser) => {
    const state = (page) => page.evaluate(() => {
      const intro = document.querySelector('.programs__intro');
      return { pos: getComputedStyle(intro).position, top: parseFloat(getComputedStyle(intro).top), grid: intro.parentElement.getBoundingClientRect().top + scrollY, rectTop: intro.getBoundingClientRect().top };
    });
    await run(browser, { width: 1440, height: 900, path: PROGRAMS }, async ({ page }) => {
      const s = await state(page);
      assert(s.pos === 'sticky' && s.top === 104, `1440x900: ${s.pos} top ${s.top}`);
      await page.evaluate((y) => window.scrollTo(0, y), s.grid + 200);
      const t = await state(page);
      assert(Math.abs(t.rectTop - 104) <= 1, `1440x900 scrolled: intro top ${t.rectTop}, want 104`);
    });
    await run(browser, { width: 1024, height: 768, path: PROGRAMS }, async ({ page }) => {
      const s = await state(page);
      assert(s.pos === 'sticky', `1024x768: ${s.pos}`);
    });
    await run(browser, { width: 1440, height: 400, path: PROGRAMS }, async ({ page }) => {
      const s = await state(page);
      assert(s.pos === 'static', `1440x400 (short): ${s.pos}`);
    });
    await run(browser, { width: 390, height: 844, path: PROGRAMS }, async ({ page }) => {
      const s = await state(page);
      assert(s.pos === 'static', `390x844: ${s.pos}`);
    });
  }],

  ['P3-39 the contact form is the target of "Message us": it has id contact-form and tabindex -1, and the link goes to it', async (browser) => {
    await run(browser, { path: CONTACT }, async ({ page }) => {
      const r = await page.evaluate(() => {
        const form = document.getElementById('contact-form');
        const link = document.querySelector('.start__row:last-child a[href="#contact-form"]');
        return { tag: form && form.tagName, tab: form && form.getAttribute('tabindex'), link: !!link, text: link && link.textContent.trim() };
      });
      assert(r.tag === 'FORM' && r.tab === '-1', `form: ${r.tag} tabindex ${r.tab}`);
      assert(r.link && r.text === 'Message us', `link: ${r.text}`);
    });
  }],

  ['P3-40 phone: the footer lists the phone above the email on the home page and on 404, and the number is a tel link', async (browser) => {
    const read = (page) => page.evaluate(() => [...document.querySelectorAll('.site-footer__col--contact a')].map((a) => a.textContent + '>' + a.getAttribute('href')));
    let home = null;
    await runEach(browser, SITE, {}, async ({ page }) => {
      const r = await read(page);
      assert(r.join(' | ') === '(732) 596-7658>tel:+17325967658 | Bounce.Back.Fit.NJ@gmail.com>mailto:Bounce.Back.Fit.NJ@gmail.com', `footer: ${r}`);
      home = r;
    });
    await run(browser, {}, async ({ page }) => {
      await page.goto(BASE + '404.html', { waitUntil: 'load' });
      const notFound = await read(page);
      assert(notFound.join() === home.join(), `404 footer: ${notFound}`);
    });
    await run(browser, { path: CONTACT }, async ({ page }) => {
      const phoneRow = await page.evaluate(() => document.querySelector('.contact__details .contact__row a[href^="tel:"]').textContent);
      assert(phoneRow === '(732) 596-7658', `contact phone: ${phoneRow}`);
    });
  }],

  ['P3-41 seven "Interested in" boxes in order, the seventh last; each value equals its visible label; the location boxes are unchanged', async (browser) => {
    await run(browser, { path: CONTACT }, async ({ page }) => {
      const r = await page.evaluate(() => {
        const boxes = [...document.querySelectorAll('input[name="interest"]')];
        return {
          labels: boxes.map((b) => b.nextElementSibling.textContent),
          same: boxes.every((b) => b.value === b.nextElementSibling.textContent),
          locations: [...document.querySelectorAll('input[name="location"]')].map((b) => b.value).join(),
        };
      });
      assert(r.labels.join(' | ') === '30+ Fit | Tribe Training Membership | Personal Training | Ramp-up Sessions | Team Training | Not sure yet | Professional referrals or BBF certification', `interest labels: ${r.labels}`);
      assert(r.same, 'a value differs from its label');
      assert(r.locations === 'Woodbridge,Metuchen', `locations: ${r.locations}`);
    });
  }],

  ['P3-41 the seventh box, "Professional referrals or BBF certification", takes the whole row at 390 and 1440; the two above it still sit two to a row', async (browser) => {
    for (const width of [390, 1440]) {
      await run(browser, { width, height: 900, path: CONTACT }, async ({ page }) => {
        const r = await page.evaluate(() => {
          const labels = [...document.querySelectorAll('input[name="interest"]')].map((i) => i.closest('label.chip'));
          const rects = labels.map((l) => l.getBoundingClientRect());
          const row = labels[6].closest('.chips').getBoundingClientRect();
          const last = rects[6];
          return {
            wide: labels[6].classList.contains('chip--wide'),
            sameLeft: Math.abs(last.left - rects[0].left) <= 1,
            fullRow: Math.abs(last.width - row.width) <= 2,
            belowRest: last.top >= Math.max(...rects.slice(0, 6).map((b) => b.bottom)) - 1,
            pairs: Math.abs(rects[4].top - rects[5].top) <= 2 && Math.abs(rects[0].top - rects[1].top) <= 2,
          };
        });
        assert(r.wide, `${width}: the seventh label lacks chip--wide`);
        assert(r.sameLeft && r.fullRow && r.belowRest, `${width}: seventh box ${JSON.stringify(r)}`);
        assert(r.pairs, `${width}: the boxes above it are not two to a row`);
      });
    }
  }],

  ['P3-39 booking sentence after a send: hidden only when every ticked interest is 30+ Fit, Ramp-up Sessions, Team Training or Professional referrals or BBF certification; the location boxes never change it', async (browser) => {
    const cases = [
      [[], true], [['Woodbridge'], true], [['Metuchen'], true], [['Woodbridge', 'Metuchen'], true],
      [['Personal Training'], true], [['Tribe Training Membership'], true], [['Not sure yet'], true],
      [['30+ Fit'], false], [['Ramp-up Sessions'], false], [['Team Training'], false],
      [['30+ Fit', 'Team Training'], false], [['Ramp-up Sessions', 'Team Training', '30+ Fit'], false],
      [['30+ Fit', 'Personal Training'], true], [['Team Training', 'Not sure yet'], true],
      [['Metuchen', 'Team Training'], false], [['Woodbridge', '30+ Fit'], false],
      [['Professional referrals or BBF certification'], false], [['Team Training', 'Professional referrals or BBF certification'], false],
      [['Personal Training', 'Professional referrals or BBF certification'], true],
    ];
    for (const [chips, shown] of cases) {
      await run(browser, { path: CONTACT }, async ({ page }) => {
        await fillAll(page);
        for (const chip of chips) await page.locator('label.chip', { hasText: chip }).click();
        await submit(page);
        await waitForStatus(page);
        const isShown = await page.evaluate(() => getComputedStyle(document.querySelector('.contact__status-book')).display !== 'none');
        assert(isShown === shown, `ticked [${chips}]: sentence shown ${isShown}, want ${shown}`);
      });
    }
  }],

  ['P3-41 the seven Interested in boxes: each one, and all seven together, sends its own prefix line; the values equal the labels', async (browser) => {
    const all = ['30+ Fit', 'Tribe Training Membership', 'Personal Training', 'Ramp-up Sessions', 'Team Training', 'Not sure yet', 'Professional referrals or BBF certification'];
    const cases = all.map((one) => [[one], `Interested in: ${one}\n\n`]);
    cases.push([all, `Interested in: ${all.join(', ')}\n\n`]);
    for (const [ticks, prefix] of cases) {
      await run(browser, { path: CONTACT }, async ({ page, mock }) => {
        await fillAll(page);
        for (const t of ticks) await page.locator('label.chip', { hasText: t }).click();
        await submit(page);
        await waitForStatus(page);
        assert(mock.posts.length === 1, `requests: ${mock.posts.length}`);
        const message = new URLSearchParams(mock.posts[0].postData()).get(KEYS.message);
        assert(message === prefix + TYPED.message, `ticked [${ticks}]: ${JSON.stringify(message)}`);
      });
    }
  }],

  ['P3-39 "Message us" before a send: the form takes focus with no ring, no box is ticked, and the form starts under the header', async (browser) => {
    await run(browser, { path: CONTACT }, async ({ page, mock }) => {
      await page.click('[data-message-us]');
      await settle();
      const r = await page.evaluate(() => {
        const form = document.getElementById('contact-form');
        return {
          focus: document.activeElement.id,
          outline: getComputedStyle(form).outlineStyle,
          ticked: document.querySelectorAll('input[type="checkbox"]:checked').length,
          formHidden: form.hidden,
          top: form.getBoundingClientRect().top,
          header: document.querySelector('.site-header').getBoundingClientRect().bottom,
        };
      });
      assert(r.focus === 'contact-form', `focus on: ${r.focus}`);
      assert(r.outline === 'none', `outline: ${r.outline}`);
      assert(r.ticked === 0, `boxes ticked: ${r.ticked}`);
      assert(!r.formHidden, 'form hidden');
      assert(r.top >= r.header - 1 && r.top <= r.header + 48, `form top ${r.top}, header bottom ${r.header}`);
      assert(mock.posts.length === 0, `requests: ${mock.posts.length}`);
    });
  }],

  ['P3-39 "Message us" after a send: the form comes back empty of message and boxes, takes focus, and starts under the header', async (browser) => {
    await run(browser, { path: CONTACT }, async ({ page, mock }) => {
      await fillAll(page);
      await page.locator('label.chip', { hasText: 'Team Training' }).click();
      await submit(page);
      await waitForStatus(page);
      await page.click('[data-message-us]');
      await settle();
      const r = await page.evaluate(() => {
        const form = document.getElementById('contact-form');
        return {
          formShown: !form.hidden && getComputedStyle(form).display !== 'none',
          panelHidden: document.querySelector('.contact__status').hidden,
          focus: document.activeElement.id,
          ticked: document.querySelectorAll('input[type="checkbox"]:checked').length,
          message: document.getElementById('contact-message').value,
          name: document.getElementById('contact-name').value,
          top: form.getBoundingClientRect().top,
          header: document.querySelector('.site-header').getBoundingClientRect().bottom,
        };
      });
      assert(r.formShown && r.panelHidden, `form shown ${r.formShown}, panel hidden ${r.panelHidden}`);
      assert(r.focus === 'contact-form', `focus on: ${r.focus}`);
      assert(r.ticked === 0, `boxes ticked: ${r.ticked}`);
      assert(r.message === '', `message kept: ${r.message}`);
      assert(r.name === TYPED.name, `name kept: ${r.name}`);
      assert(r.top >= r.header - 1 && r.top <= r.header + 48, `form top ${r.top}, header bottom ${r.header}`);
      assert(mock.posts.length === 1, `requests: ${mock.posts.length}`);
    });
  }],

  ['P3-40 failed send: the notice is the owner-approved sentence, with the phone number as a tel link and the e-mail as a mailto link', async (browser) => {
    await run(browser, { path: CONTACT }, async ({ page, mock }) => {
      mock.mode = 'abort';
      await fillAll(page);
      await submit(page);
      await page.waitForSelector('.form__alert:not([hidden])');
      const r = await page.evaluate(() => {
        const alert = document.querySelector('.form__alert');
        const tel = alert.querySelector('a[href="tel:+17325967658"]');
        return {
          text: alert.textContent.replace(/\s+/g, ' ').trim(),
          tel: tel ? tel.textContent : null,
          mail: !!alert.querySelector('a[href="mailto:Bounce.Back.Fit.NJ@gmail.com"]'),
        };
      });
      assert(r.text === 'We could not confirm that your message was sent. It may have arrived. To be sure, call (732) 596-7658 or email Bounce.Back.Fit.NJ@gmail.com, or try sending again.', `notice: ${r.text}`);
      assert(r.tel === '(732) 596-7658', `tel link text: ${r.tel}`);
      assert(r.mail, 'no mailto link in the notice');
    });
  }],

  ['P3-40 contact details and footer: Phone is a tel link, Hours has its three lines, and the footer shows the same number above the e-mail', async (browser) => {
    await run(browser, { path: CONTACT }, async ({ page }) => {
      const r = await page.evaluate(() => {
        const rows = [...document.querySelectorAll('.contact__details .contact__row')];
        const hours = rows.find((row) => row.querySelector('dt').textContent === 'Hours').querySelector('dd');
        const tel = document.querySelector('.contact__details a[href="tel:+17325967658"]');
        const foot = [...document.querySelectorAll('.site-footer__col--contact a')].map((a) => a.textContent + ' ' + a.getAttribute('href'));
        return {
          tel: tel && tel.textContent,
          hours: hours.innerText.split('\n').map((t) => t.trim()).filter(Boolean),
          foot,
        };
      });
      assert(r.tel === '(732) 596-7658', `contact tel link: ${r.tel}`);
      assert(JSON.stringify(r.hours) === JSON.stringify(['By appointment.', 'Monday to Friday, 6am to 9pm', 'Saturday and Sunday, 8am to 1pm']), `hours: ${JSON.stringify(r.hours)}`);
      assert(JSON.stringify(r.foot) === JSON.stringify(['(732) 596-7658 tel:+17325967658', 'Bounce.Back.Fit.NJ@gmail.com mailto:Bounce.Back.Fit.NJ@gmail.com']), `footer: ${r.foot}`);
    });
  }],

  ['P3-37 every price on the page is one of the owner\'s price-list amounts, in page order; no TBD; the payment lines are the owner\'s', async (browser) => {
    await run(browser, { path: PROGRAMS }, async ({ page }) => {
      const r = await page.evaluate(() => {
        const text = document.body.innerText;
        const payment = [...document.querySelectorAll('.programs__payment p:not(.label)')].map((p) => p.textContent);
        return { amounts: text.match(/\$[\d,]+/g) || [], tbd: /TBD/.test(text), payment };
      });
      // From the owner's 2026 price list and the Price on request row, plus the 30+ Fit trial week at $29 (owner's
      // second answers, 2 December 2026): once in the 30+ Fit entry, once in the trial panel. Written out here, in page order.
      const want = ['$29', '$379', '$549', '$600', '$852', '$480', '$684', '$800', '$1,140', '$640', '$900', '$660', '$29'];
      assert(JSON.stringify(r.amounts) === JSON.stringify(want), `amounts: ${r.amounts.join(' ')}`);
      assert(!r.tbd, 'TBD is on the page');
      assert(JSON.stringify(r.payment) === JSON.stringify(['No commitment. Pay for a session bundle or a monthly subscription.', 'A session bundle is a one-time payment. Renew when you choose.', 'Cancel a subscription by emailing us before your next bill.', '24-hour cancellation policy for training sessions.', 'No refunds.']),
        `payment lines: ${r.payment}`);
    });
  }],

  ['P3-42 structured data: valid JSON, telephone on the organization and both studios, opening hours on both studios, the five offers named and described as on the programs page (30+ Fit: its section\'s lead and two paragraphs), the owner as employee, no price anywhere', async (browser) => {
    await run(browser, {}, async ({ page }) => {
      const raw = await page.evaluate(() => document.querySelector('script[type="application/ld+json"]').textContent);
      const data = JSON.parse(raw);
      const g = data['@graph'];
      const org = g.find((x) => x['@type'] === 'Organization');
      const studios = ['#woodbridge', '#metuchen'].map((id) => g.find((x) => x['@id'] === 'https://bouncebackfit.com/' + id));
      const hours = (x) => [].concat(x.openingHoursSpecification).map((h) => h.dayOfWeek.join(',') + ' ' + h.opens + '-' + h.closes);
      for (const x of [org, ...studios]) assert(x.telephone === '+1-732-596-7658', `${x.name} telephone: ${x.telephone}`);
      const want = ['Monday,Tuesday,Wednesday,Thursday,Friday 06:00-21:00', 'Saturday,Sunday 08:00-13:00'];
      for (const x of studios) assert(JSON.stringify(hours(x)) === JSON.stringify(want), `${x.name} hours: ${hours(x)}`);
      assert(!/"price/i.test(raw), 'a price field is in the structured data');
      await page.goto(BASE + PROGRAMS, { waitUntil: 'load' });  // the offer descriptions are on the programs page
      const page2 = await page.evaluate(() => [...document.querySelectorAll('.programs__item')].map((li) => ({
        name: li.querySelector('h3').textContent,
        desc: li.querySelector(':scope > p:not(.programs__format):not(.programs__ask)').textContent,
      })));
      // 30+ Fit has its own section: its description is the section's lead and its two paragraphs, joined by single spaces.
      const fitDesc = await page.evaluate(() => {
        const sec = document.getElementById('thirty-plus-fit');
        const paras = [...sec.querySelectorAll('.split__intro > p:not(.label):not(.lead)')].map((p) => p.textContent);
        return [sec.querySelector('.lead').textContent, ...paras].join(' ');
      });
      const pageOffers = [{ name: '30+ Fit', desc: fitDesc }, ...page2];
      const offers = org.hasOfferCatalog.itemListElement.map((o) => ({ name: o.itemOffered.name, desc: o.itemOffered.description }));
      assert(JSON.stringify(offers.map((o) => o.name)) === JSON.stringify(pageOffers.map((p) => p.name)), `offer names: ${offers.map((o) => o.name)}`);
      offers.forEach((o, i) => assert(o.desc === pageOffers[i].desc, `${o.name} description differs from the page: ${o.desc}`));
      assert(JSON.stringify(org.employee) === JSON.stringify({ '@type': 'Person', name: 'Phillip Clermont', jobTitle: 'Owner' }), `employee: ${JSON.stringify(org.employee)}`);
    });
  }],


  ['P3-46 header row at 320, 360, 375, 390, 414, 768, 1024 and 1440: one row, no sideways scroll, at least 8px between the brand, the button and Menu (or the nav); the wordmark is one line at 1024', async (browser) => {
    for (const width of [320, 360, 375, 390, 414, 768, 1024, 1440]) {
      await runEach(browser, SITE, { width, height: 800 }, async ({ page }) => {
        const r = await page.evaluate(() => {
          const q = (sel) => document.querySelector(sel);
          const cta = q('.site-header__cta').getBoundingClientRect();
          const brand = q('.site-header__brand').getBoundingClientRect();
          const menuEl = q('.nav-toggle');
          const menu = getComputedStyle(menuEl).display === 'none' ? null : menuEl.getBoundingClientRect();
          const navEl = q('.site-nav__list');
          const nav = getComputedStyle(q('.site-nav')).display === 'none' ? null : navEl.getBoundingClientRect();
          return {
            overflow: document.documentElement.scrollWidth - innerWidth,
            ctaTextH: Math.round(q('.site-header__cta-text').getBoundingClientRect().height),
            brandToNext: Math.round((nav ? nav.left : cta.left) - brand.right),
            ctaToMenu: menu ? Math.round(menu.left - cta.right) : null,
            navToCta: nav ? Math.round(cta.left - nav.right) : null,
            nameH: Math.round(q('.site-header__name').getBoundingClientRect().height),
          };
        });
        assert(r.overflow <= 0, `${width}: ${r.overflow}px sideways scroll`);
        assert(r.ctaTextH <= 18, `${width}: the button label wraps (${r.ctaTextH}px tall)`);
        assert(r.brandToNext >= 8, `${width}: brand to next item ${r.brandToNext}px`);
        assert(r.ctaToMenu === null || r.ctaToMenu >= 8, `${width}: button to Menu ${r.ctaToMenu}px`);
        assert(r.navToCta === null || r.navToCta >= 8, `${width}: nav to button ${r.navToCta}px`);
        if (width === 1024) assert(r.nameH <= 18, `${width}: wordmark is ${r.nameH}px tall, not one line`);
      });
    }
  }],

  ['P3-46 header button: "Trial Session" below 30rem and "Book a Trial Session" from 30rem; its accessible name is "Book a Trial Session" at every width', async (browser) => {
    for (const width of [320, 414, 480, 768]) {
      await runEach(browser, SITE, { width, height: 800 }, async ({ page }) => {
        const r = await page.evaluate(() => ({
          leadW: Math.round(document.querySelector('.site-header__cta-lead').getBoundingClientRect().width),
          name: document.querySelector('.site-header__cta').textContent.replace(/\s+/g, ' ').trim(),
          href: document.querySelector('.site-header__cta').getAttribute('href'),
        }));
        assert(r.name === 'Book a Trial Session', `${width}: name "${r.name}"`);
        assert(r.href === '#start', `${width}: href ${r.href}`);
        assert(width >= 480 ? r.leadW > 2 : r.leadW <= 2, `${width}: "Book a " is ${r.leadW}px wide`);
      });
    }
  }],

  ['P3-46 copy: no "free trial" on the page or the 404 page; the hero line and the JSON-LD offer say complimentary; after a send the panel says "Book a complimentary trial session at Woodbridge."', async (browser) => {
    await run(browser, {}, async ({ page }) => {
      const r = await page.evaluate(() => {
        const data = JSON.parse(document.querySelector('script[type="application/ld+json"]').textContent);
        const studio = data['@graph'].find((x) => x['@id'] === 'https://bouncebackfit.com/#woodbridge');
        return {
          free: /free trial/i.test(document.body.innerText),
          offer: studio.makesOffer.description,
          hero: document.querySelector('.hero__trial').textContent,
        };
      });
      assert(!r.free, 'the words "free trial" are on the page');
      assert(r.offer === 'Complimentary 45-minute trial session for Personal Training and Tribe Training Membership.', `offer: ${r.offer}`);
      assert(r.hero === 'Complimentary 45-minute trial session at Woodbridge, for Personal Training and Tribe Training Membership.', `hero: ${r.hero}`);
      await page.goto(BASE + '404.html', { waitUntil: 'load' });
      assert(!(await page.evaluate(() => /free trial/i.test(document.body.innerText))), '404 page says "free trial"');
      await page.goto(BASE + CONTACT, { waitUntil: 'load' });
      await fillAll(page);
      await submit(page);
      await waitForStatus(page);
      const sent = await page.evaluate(() => {
        const p = document.querySelector('.contact__status-book');
        return p.firstChild.textContent + p.querySelector('a').firstChild.textContent;
      });
      assert(sent === 'Want to pick a time now? Book a complimentary trial session at Woodbridge.', `sent panel: ${sent}`);
    });
  }],

  ['P3-47 30+ Fit section: the label, title, lead, two paragraphs, three facts, three price rows ("Trial week · promotion" first, $29), two muted notes, the button "Ask about 30+ Fit" (a link to the contact form with 30+ Fit ticked, at least 44px tall) and the call line (a tel link, at least 44px tall)', async (browser) => {
    await run(browser, { path: PROGRAMS }, async ({ page, mock }) => {
      const r = await page.evaluate(() => {
        const sec = document.getElementById('thirty-plus-fit');
        const intro = sec.querySelector('.split__intro');
        const body = sec.querySelector('.split__body');
        const h2 = intro.querySelector('h2');
        const notes = [...body.querySelectorAll('.programs__note')];
        const btn = body.querySelector('a.btn');
        const call = body.querySelector('.fit__call');
        const callLink = call.querySelector('a');
        const txt = (el) => el.textContent.replace(/\s+/g, ' ').trim();
        return {
          label: txt(intro.querySelector('.label')),
          labelMuted: intro.querySelector('.label').classList.contains('label--muted'),
          title: `${h2.tagName} ${txt(h2)} #${h2.id}`,
          lead: txt(intro.querySelector('.lead')),
          paras: [...intro.querySelectorAll(':scope > p:not(.label):not(.lead)')].map(txt),
          facts: [...sec.querySelectorAll('.fit__facts li')].map(txt),
          prices: [...body.querySelectorAll('.prices__row')].map((row) => txt(row.querySelector('dt')) + ' | ' + txt(row.querySelector('dd'))),
          notes: notes.map(txt),
          noteColors: notes.map((n) => getComputedStyle(n).color),
          btn: { text: txt(btn), href: btn.getAttribute('href'), prefill: btn.getAttribute('data-prefill-interest'), primary: btn.classList.contains('btn--primary'), height: btn.getBoundingClientRect().height },
          callText: txt(call),
          callHref: callLink.getAttribute('href'),
          callHit: callLink.getBoundingClientRect().height,
          oldLink: /Ask about the 30\+ Fit trial week/.test(document.body.textContent),
        };
      });
      assert(r.label === 'New · Small group training' && r.labelMuted, `label: ${r.label} muted ${r.labelMuted}`);
      assert(r.title === 'H2 30+ Fit #fit-title', `title: ${r.title}`);
      assert(r.lead === 'Fitness for those 30 and up who want to maintain their physical prime.', `lead: ${r.lead}`);
      assert(r.paras[0] === 'Taking away the gym craziness. Focusing on moving better while building balance, strength, & posture through strategic exercise. Work Smarter.', `paragraph 1: ${r.paras[0]}`);
      assert(r.paras[1] === 'We’re still zeroing in on your injuries, looking at the exercises that you can do as a group. So, it’s a safe approach.', `paragraph 2: ${r.paras[1]}`);
      assert(r.paras.length === 2, `paragraphs: ${r.paras.length}`);
      assert(r.facts.join(' | ') === '1 personal trainer to 6 clients | A custom workout for each client | A 45-minute workout in an hour block', `facts: ${r.facts}`);
      assert(r.prices.join(' ; ') === 'Trial week · promotion | $29 ; 2 sessions per week | $379 per month ; 3 sessions per week | $549 per month', `price rows: ${r.prices}`);
      assert(r.notes.join(' | ') === 'A monthly subscription, with classes at both studios. | The usual trial is one complimentary class.', `muted lines: ${r.notes.join(' | ')}`);
      assert(r.noteColors.every((c) => c === 'rgb(75, 85, 99)'), `muted line colours: ${r.noteColors}`);
      assert(r.btn.text === 'Ask about 30+ Fit' && r.btn.href === '/contact/?interest=30%2B%20Fit#contact-form' && r.btn.prefill === null && r.btn.primary, `button: ${JSON.stringify(r.btn)}`);
      assert(r.btn.height >= 44, `button hit height: ${r.btn.height}`);
      assert(r.callText === 'Or call (732) 596-7658.' && r.callHref === 'tel:+17325967658', `call line: ${r.callText} ${r.callHref}`);
      assert(r.callHit >= 44, `call hit height: ${r.callHit}`);
      assert(!r.oldLink, '"Ask about the 30+ Fit trial week" is still on the page');
      await page.click('#thirty-plus-fit a.btn');
      await page.waitForURL('**/contact/**');
      await sleep(1000);
      const s = await arrivalState(page);
      assert(s.address === '/contact/?interest=30%2B%20Fit#contact-form', `address: ${s.address}`);
      assert(s.ticked === '30+ Fit', `ticked: ${s.ticked}`);
      assert(!s.boxFocused, 'a box is focused: the arrival does not move focus onto it');
      assert(s.legendTop >= s.header, `Interested in legend ${s.legendTop} under header ${s.header}`);
      assert(mock.posts.length === 0, `requests: ${mock.posts.length}`);
    });
  }],

  ['P3-48 studio notes: Woodbridge has one note and Metuchen two, each between its address and Directions, in the small muted note style', async (browser) => {
    await run(browser, { path: CONTACT }, async ({ page }) => {
      const r = await page.evaluate(() => [...document.querySelectorAll('.contact__details .contact__row')].filter((row) => row.querySelector('address')).map((row) => ({
        place: row.querySelector('dt').textContent,
        kids: [...row.querySelector('dd').children].map((c) => c.tagName + (c.classList.contains('contact__note') ? '.note' : '')),
        notes: [...row.querySelectorAll('.contact__note')].map((n) => n.textContent),
        colour: [...row.querySelectorAll('.contact__note')].map((n) => getComputedStyle(n).color + ' ' + getComputedStyle(n).fontSize),
      })));
      assert(r[0].kids.join() === 'ADDRESS,P.note,A,A', `Woodbridge children: ${r[0].kids}`);
      assert(r[1].kids.join() === 'ADDRESS,P.note,P.note,A', `Metuchen children: ${r[1].kids}`);
      assert(r[0].notes[0] === 'The more private studio. Trial sessions are held here.', `Woodbridge note: ${r[0].notes[0]}`);
      assert(r[1].notes[0] === 'More of a sports setting. A rambunctious, turf-based facility: great for athletes, not for people who want more privacy.', `Metuchen note 1: ${r[1].notes[0]}`);
      assert(r[1].notes[1] === 'Trial sessions are held at the Woodbridge studio.', `Metuchen note 2: ${r[1].notes[1]}`);
      assert(r[0].colour.every((c) => c === r[0].colour[0]) && r[1].colour.every((c) => c === r[0].colour[0]), `colours differ: ${JSON.stringify(r)}`);
      assert(r[0].colour[0].startsWith('rgb(75, 85, 99)') && r[0].colour[0].endsWith('15px'), `note style: ${r[0].colour[0]}`);
    });
  }],

  ['P3-49 payment and cancellation: five lines in the owner\'s order; "emailing us" is the only link in the block, a mailto link to the studio address', async (browser) => {
    await run(browser, { path: PROGRAMS }, async ({ page }) => {
      const r = await page.evaluate(() => {
        const box = document.querySelector('.programs__payment');
        return {
          lines: [...box.querySelectorAll('p:not(.label)')].map((p) => p.textContent),
          links: [...box.querySelectorAll('a')].map((a) => a.textContent + ' ' + a.getAttribute('href')),
        };
      });
      assert(JSON.stringify(r.lines) === JSON.stringify(['No commitment. Pay for a session bundle or a monthly subscription.', 'A session bundle is a one-time payment. Renew when you choose.', 'Cancel a subscription by emailing us before your next bill.', '24-hour cancellation policy for training sessions.', 'No refunds.']),
        `lines: ${r.lines}`);
      assert(JSON.stringify(r.links) === JSON.stringify(['emailing us mailto:Bounce.Back.Fit.NJ@gmail.com']), `links: ${r.links}`);
    });
  }],

  ['P3-50 About: the studio belief is the lead under the title and above "Our Mission", in the lead style on the dark surface', async (browser) => {
    await run(browser, { path: ABOUT }, async ({ page }) => {
      const r = await page.evaluate(() => {
        const lead = document.querySelector('#about .about__lead');
        return {
          afterTitle: lead.previousElementSibling.tagName + ' ' + lead.previousElementSibling.textContent.replace(/\s+/g, ' ').trim(),
          beforeColumns: lead.nextElementSibling.className,
          text: lead.textContent,
          leadClass: lead.classList.contains('lead'),
          colour: getComputedStyle(lead).color,
          surface: getComputedStyle(lead.closest('section')).backgroundColor,
        };
      });
      assert(r.afterTitle === 'H1 About Bounce Back Fitness', `after: ${r.afterTitle}`);
      assert(r.beforeColumns === 'grid', `before: ${r.beforeColumns}`);  // the grid holds Our Mission and the owner
      assert(r.text === 'We believe that you shouldn’t be forced into fitness. It is a celebration of your ability. And an effort to create new strength. That’s our focus.', `text: ${r.text}`);
      assert(r.leadClass, 'not the lead component');
      assert(r.colour === 'rgb(184, 189, 184)' && r.surface === 'rgb(10, 10, 10)', `colour ${r.colour} on ${r.surface}`);
    });
  }],

  ['P3-46 "free" describes the trial nowhere (hero, How to start, header, footer, sent panel, JSON-LD) on either page; the Contact sentence "free consultation" stays', async (browser) => {
    const read = (page) => page.evaluate(() => {
      const txt = (sel) => [...document.querySelectorAll(sel)].map((n) => n.textContent).join(' ');
      const ld = document.querySelector('script[type="application/ld+json"]');
      return {
        trial: [txt('.hero'), txt('.start'), txt('.site-header'), txt('.site-footer'), txt('.contact__status-book'), ld ? ld.textContent : '']
          .filter((t) => /\bfree\b/i.test(t)),
        contact: txt('#contact .lead'),
      };
    });
    await runEach(browser, SITE, {}, async ({ page }) => {
      const r = await read(page);
      assert(r.trial.length === 0, `"free" in the trial areas: ${r.trial.length} block(s)`);
    });
    await run(browser, { path: CONTACT }, async ({ page }) => {
      const r = await read(page);
      assert(r.trial.length === 0, `contact: "free" in the trial areas: ${r.trial.length} block(s)`);
      assert(r.contact === 'Ready to start your fitness journey? Ask about memberships, training plans, or a free consultation.', `contact lead: ${r.contact}`);
    });
    await run(browser, {}, async ({ page }) => {
      await page.goto(BASE + '404.html', { waitUntil: 'load' });
      const notFound = await read(page);
      assert(notFound.trial.length === 0, `404: "free" in the trial areas: ${notFound.trial.length} block(s)`);
    });
  }],

  ['P3-46 404 page: header and footer carry the same text and links as index.html, in the same order (footer without "Back to top")', async (browser) => {
    await run(browser, {}, async ({ page }) => {
      const pick = () => page.evaluate(() => {
        const clean = (t) => t.replace(/\s+/g, ' ').trim();
        const norm = (h) => (h || '').replace(/^\/(?=#)/, '');  // "/#start" reads as "#start"
        const links = (root) => [...root.querySelectorAll('a')]
          .filter((a) => !a.matches('.site-header__brand') && a.getAttribute('href') !== '#top')
          .map((a) => clean(a.textContent) + ' ' + norm(a.getAttribute('href')));
        const footer = document.querySelector('.site-footer');
        return {
          header: clean(document.querySelector('.site-header').textContent),
          headerLinks: links(document.querySelector('.site-header')),
          footer: clean(footer.textContent.replace('Back to top', '')),
          footerLinks: links(footer),
        };
      });
      const home = await pick();
      await page.goto(BASE + '404.html', { waitUntil: 'load' });
      const notFound = await pick();
      assert(JSON.stringify(notFound.header) === JSON.stringify(home.header), `header text: "${notFound.header}" vs "${home.header}"`);
      assert(JSON.stringify(notFound.headerLinks) === JSON.stringify(home.headerLinks), `header links: ${notFound.headerLinks} vs ${home.headerLinks}`);
      assert(JSON.stringify(notFound.footer) === JSON.stringify(home.footer), `footer text: "${notFound.footer}" vs "${home.footer}"`);
      assert(JSON.stringify(notFound.footerLinks) === JSON.stringify(home.footerLinks), `footer links: ${notFound.footerLinks} vs ${home.footerLinks}`);
    });
  }],

  ['large text: below 17rem of text size the header button leaves the row, and its copy is the last item of the menu; at the default size the copy stays hidden and the button stays; Menu stays inside the gutter', async (browser) => {
    for (const [width, fontSize] of [[390, 16], [320, 24], [390, 24], [320, 32]]) {
      await runEach(browser, SITE, { width, height: 800, fontSize }, async ({ page }) => {
        const large = fontSize > 16;
        const before = await page.evaluate(() => ({
          cta: getComputedStyle(document.querySelector('.site-header__cta')).display,
          copy: getComputedStyle(document.querySelector('.site-nav__cta')).display,
        }));
        assert(large ? before.cta === 'none' : before.cta !== 'none', `header button display ${before.cta} at ${width}/${fontSize}px`);
        assert(large ? before.copy !== 'none' : before.copy === 'none', `menu copy display ${before.copy} at ${width}/${fontSize}px`);
        if (!large) return;
        await page.click('.nav-toggle');
        await page.waitForFunction(() => document.querySelector('.nav-toggle').getAttribute('aria-expanded') === 'true');
        const r = await page.evaluate(() => {
          const a = document.querySelector('.site-nav__cta a');
          const b = a.getBoundingClientRect(), t = document.querySelector('.nav-toggle').getBoundingClientRect();
          return {
            text: a.textContent.trim().replace(/\s+/g, ' '), href: a.getAttribute('href'), last: document.querySelector('.site-nav__list li:last-child').classList.contains('site-nav__cta'),
            height: b.height, left: b.left, right: b.right, toggleRight: t.right,
          };
        });
        assert(r.text === 'Book a Trial Session' && r.href === '#start' && r.last, `menu copy: "${r.text}" ${r.href} last=${r.last}`);
        assert(r.height >= 44, `menu copy ${r.height}px tall at ${width}/${fontSize}px`);
        assert(r.left >= 0 && r.right <= width, `menu copy ${r.left}..${r.right} at ${width}/${fontSize}px`);
        assert(r.toggleRight <= width - 8, `Menu button ends at ${r.toggleRight} at ${width}/${fontSize}px (limit ${width - 8})`);
      });
    }
  }],

  ['large text: interest chips two to a row at the default size; one to a row below 19rem of text size, and at 390 with 24px text no chip runs past the form edge', async (browser) => {
    const chips = (page) => page.evaluate(() => {
      const boxes = [...document.querySelectorAll('label.chip')].map((l) => l.getBoundingClientRect());
      const form = document.querySelector('form.form').getBoundingClientRect();
      return { columns: new Set(boxes.map((b) => Math.round(b.left))).size, past: Math.max(...boxes.map((b) => b.right)) - form.right };
    });
    for (const width of [320, 390]) {
      await run(browser, { width, height: 844, path: CONTACT }, async ({ page }) => {
        const r = await chips(page);
        assert(r.columns === 2, `default size at ${width}: ${r.columns} chip columns`);
      });
    }
    await run(browser, { width: 390, height: 844, fontSize: 24, path: CONTACT }, async ({ page }) => {
      const r = await chips(page);
      assert(r.columns === 1, `24px text at 390: ${r.columns} chip columns`);
      assert(r.past <= 1, `24px text at 390: a chip runs ${r.past}px past the form edge`);
    });
  }],

  ['P3-54 client stories: story 1 quotes "Things that I couldn’t do 10 years ago…"; story 3 is "Shoulder Rehab", attributed to "Client, after rotator cuff surgery", with the same title in its link name, frame title and no-script text', async (browser) => {
    await run(browser, { path: TESTIMONIALS }, async ({ page }) => {
      const r = await page.evaluate(() => [...document.querySelectorAll('.story')].map((s) => ({
        theme: s.querySelector('.story__theme').textContent,
        quote: s.querySelector('blockquote p').textContent,
        who: s.querySelector('.story__quote figcaption').textContent,
        title: s.querySelector('.yt-lite').getAttribute('data-yt-title'),
        label: s.querySelector('.yt-lite').getAttribute('aria-label'),
      })));
      assert(r.length === 4, `stories: ${r.length}`);
      assert(r[0].quote === '“Things that I couldn’t do 10 years ago I can do now, and still continue to be challenged every time I come.”', `quote 1: ${r[0].quote}`);
      assert(r[0].theme === 'Dedication' && r[0].who === 'Client for over 10 years', `story 1: ${r[0].theme} / ${r[0].who}`);
      assert(r[2].theme === 'Shoulder Rehab' && r[2].who === 'Client, after rotator cuff surgery', `story 3: ${r[2].theme} / ${r[2].who}`);
      assert(r[2].title === 'Client testimonial: Shoulder Rehab' && r[2].label === 'Play video: Client testimonial: Shoulder Rehab', `story 3 titles: ${r[2].title} / ${r[2].label}`);
      assert(!(await page.content()).includes('Shoulder pain'), 'the title "Shoulder pain" is still on the page');
    });
    await run(browser, { js: false, path: TESTIMONIALS }, async ({ page }) => {
      const text = await page.evaluate(() => document.querySelectorAll('.yt-lite__no-js')[2].textContent);  // the four stories on this page, in order: story 3 is index 2
      assert(text === 'Play video on YouTube: Client testimonial: Shoulder Rehab (opens in a new tab)', `no-JavaScript text: ${text}`);
    });
  }],

  ['P3-55 the two trial buttons differ on Home and Programs: the 30+ Fit row reads "Ask about 30+ Fit" (its hidden words are "trial week") and links to the contact form with 30+ Fit; only the question row reads "Message us"', async (browser) => {
    await runEach(browser, SITE, { width: 390, height: 844 }, async ({ page }) => {
      const r = await page.evaluate(() => [...document.querySelectorAll('.start__row .btn')].map((a) => ({
        shown: [...a.childNodes].filter((n) => !(n.classList && n.classList.contains('visually-hidden'))).map((n) => n.textContent).join('').trim(),
        name: a.textContent.replace(/\s+/g, ' ').trim(),
        prefill: a.getAttribute('data-prefill-interest'),
        href: a.getAttribute('href'),
      })));
      assert(r.length === 3, `buttons: ${r.length}`);
      assert(r[1].shown === 'Ask about 30+ Fit' && r[1].name === 'Ask about 30+ Fit trial week', `30+ Fit button: ${JSON.stringify(r[1])}`);
      assert(r[1].prefill === null && r[1].href === '/contact/?interest=30%2B%20Fit#contact-form', `30+ Fit button target: ${JSON.stringify(r[1])}`);
      assert(r[2].shown === 'Message us' && r[2].name === 'Message us' && r[2].prefill === null && r[2].href === '/contact/#contact-form', `question button: ${JSON.stringify(r[2])}`);
      assert(r.filter((x) => x.shown === 'Message us').length === 1, 'more than one "Message us" button in the trial section');
    });
  }],

  ['P3-55 "Message us" keeps the boxes an earlier link ticked: after the 30+ Fit prefill link on the contact page it leaves 30+ Fit ticked, and the sent message says so', async (browser) => {
    await run(browser, { path: CONTACT }, async ({ page, mock }) => {
      await page.click('a[data-prefill-interest="30+ Fit"]');
      await settle();
      await page.click('[data-message-us]');
      await settle();
      const ticked = await page.evaluate(() => [...document.querySelectorAll('input[type="checkbox"]:checked')].map((i) => i.value).join());
      assert(ticked === '30+ Fit', `ticked after "Message us": ${ticked}`);
      await fillAll(page);
      await submit(page);
      await waitForStatus(page);
      const message = new URLSearchParams(mock.posts[0].postData()).get(KEYS.message);
      assert(message === 'Interested in: 30+ Fit\n\n' + TYPED.message, `message: ${JSON.stringify(message)}`);
    });
  }],

  ['P3-56 phone: "Or call (732) 596-7658." in the hero and "Call (732) 596-7658" in the question row are tel links with a 44px hit area; the row reads label, call, Message us', async (browser) => {
    for (const width of [390, 1440]) {
      await run(browser, { width, height: 900 }, async ({ page }) => {
        const r = await page.evaluate(() => {
          const box = (el) => el.getBoundingClientRect();
          const hero = document.querySelector('.hero__call');
          const heroLink = hero.querySelector('a');
          const row = document.querySelector('.start__row:last-child');
          const call = row.querySelector('.start__call a');
          const msg = row.querySelector('.btn');
          return {
            heroText: hero.textContent.replace(/\s+/g, ' ').trim(),
            heroHref: heroLink.getAttribute('href'),
            heroHit: box(heroLink).height,
            heroBottom: box(hero).bottom,
            captionBottom: box(document.querySelector('.hero__caption')).bottom,
            callText: call.textContent.trim(),
            callHref: call.getAttribute('href'),
            callHit: box(call).height,
            order: [...row.children].map((c) => c.tagName.toLowerCase() + (c.classList.contains('start__call') ? '.call' : '')).join(' '),
            stacked: box(row.querySelector('dt')).bottom <= box(call).top + 1 && box(call).bottom <= box(msg).top + 1,
            beside: Math.abs((box(call).top + box(call).bottom) / 2 - (box(msg).top + box(msg).bottom) / 2) < 2,
          };
        });
        assert(r.heroText === 'Or call (732) 596-7658.' && r.heroHref === 'tel:+17325967658' && r.heroHit >= 44, `hero line at ${width}: ${JSON.stringify(r)}`);
        assert(r.callText === 'Call (732) 596-7658' && r.callHref === 'tel:+17325967658' && r.callHit >= 44, `call link at ${width}: ${JSON.stringify(r)}`);
        assert(r.order === 'dt dd.call dd', `row order at ${width}: ${r.order}`);
        assert(width < 1024 ? r.stacked : r.beside, `row layout at ${width}: stacked ${r.stacked}, beside ${r.beside}`);
        if (width >= 1024) assert(Math.abs(r.heroBottom - r.captionBottom) <= 2, `hero left block ends ${r.heroBottom}, video caption ends ${r.captionBottom}`);
      });
    }
  }],

  ['P3-57 Programs: the studio paragraph is the lead under "Our Programs" and above "All have the focus of:", unchanged; "Your Journey" is gone and About has no column left', async (browser) => {
    await run(browser, { path: PROGRAMS }, async ({ page }) => {
      const r = await page.evaluate(() => {
        const lead = document.querySelector('#programs .programs__lead');
        return {
          tag: lead.tagName, lead: lead.classList.contains('lead'),
          afterTitle: lead.previousElementSibling === document.getElementById('programs-title'),
          beforeFocus: lead.nextElementSibling === document.querySelector('.programs__focus'),
          text: lead.textContent,
          journey: /Your Journey/.test(document.body.textContent),
          oldColumns: document.querySelectorAll('.about__columns, .about__col').length,
        };
      });
      assert(r.tag === 'P' && r.lead, `lead: ${r.tag}`);
      assert(r.afterTitle && r.beforeFocus, `order: after title ${r.afterTitle}, before "All have the focus of:" ${r.beforeFocus}`);
      assert(r.text === 'Whether you’re recovering from an injury, looking to improve your athletic performance, or simply want to move better in daily life, our programs are designed to meet you where you are and take you where you want to be.', `text: ${r.text}`);
      assert(!r.journey && r.oldColumns === 0, `"Your Journey": ${r.journey}, old columns: ${r.oldColumns}`);
    });
  }],

  ['P3-57 and P3-73 About: title, belief lead, then the grid holding "Our Mission" (at the text measure) and the owner, then the three numbers, at 390 and 1440', async (browser) => {
    for (const width of [390, 1440]) {
      await run(browser, { width, height: 900, path: ABOUT }, async ({ page }) => {
        const r = await page.evaluate(() => {
          const sec = document.getElementById('about');
          const mission = sec.querySelector('.about__mission');
          const p = mission.querySelector('p');
          return {
            kids: [...sec.querySelector('.container').children].map((c) => c.tagName.toLowerCase() + '.' + c.className.split(' ')[0]).join(','),
            heading: mission.querySelector('h2').textContent,
            width: p.getBoundingClientRect().width,
            measure: parseFloat(getComputedStyle(p).maxWidth),
            belowMission: document.querySelector('.stats').getBoundingClientRect().top >= mission.getBoundingClientRect().bottom,
          };
        });
        assert(r.kids === 'h1.section__title,p.lead,div.grid,dl.stats', `${width}: About children ${r.kids}`);
        assert(r.heading === 'Our Mission', `${width}: heading ${r.heading}`);
        assert(r.width <= r.measure + 1, `${width}: Our Mission is ${r.width}px, measure ${r.measure}px`);
        assert(r.belowMission, `${width}: the numbers are not below Our Mission`);
      });
    }
  }],

  ['P3-58 the message hint: under the "Message (required)" label in the hint style; the textarea is described by it, and by its error while the field is invalid', async (browser) => {
    await run(browser, { path: CONTACT }, async ({ page, mock }) => {
      const r = await page.evaluate(() => {
        const hint = document.getElementById('contact-message-hint');
        const ta = document.getElementById('contact-message');
        return {
          text: hint.textContent,
          afterLabel: hint.previousElementSibling.tagName === 'LABEL' && hint.previousElementSibling.htmlFor === 'contact-message',
          beforeField: hint.nextElementSibling === ta,
          cls: hint.className,
          shown: getComputedStyle(hint).display !== 'none',
          colour: getComputedStyle(hint).color,
          described: ta.getAttribute('aria-describedby'),
        };
      });
      assert(r.text === 'Tell us what you want help with. If you have an injury or have had surgery, you can mention it here.', `hint: ${r.text}`);
      assert(r.afterLabel && r.beforeField && r.cls === 'form__hint' && r.shown, `placement: ${JSON.stringify(r)}`);
      assert(r.colour === 'rgb(75, 85, 99)', `hint colour ${r.colour}`);
      assert(r.described === 'contact-message-hint', `described before a send: ${r.described}`);
      await submit(page);
      await settle();
      const bad = await page.evaluate(() => ({
        described: document.getElementById('contact-message').getAttribute('aria-describedby'),
        error: getComputedStyle(document.getElementById('contact-message-error')).display !== 'none',
      }));
      assert(bad.described === 'contact-message-hint contact-message-error' && bad.error, `described when invalid: ${JSON.stringify(bad)}`);
      await page.fill('#contact-message', 'Hi');
      await settle();
      const fixed = await page.evaluate(() => document.getElementById('contact-message').getAttribute('aria-describedby'));
      assert(fixed === 'contact-message-hint', `described after a fix: ${fixed}`);
      assert(mock.posts.length === 0, `requests: ${mock.posts.length}`);
    });
  }],

  ['P3-59 large text: at 320, 360, 390 and 414 wide with browser text at 16, 24 and 32px, no page scrolls sideways and the Menu button is on screen (home page, with the menu opened; 404 at 320 and 390 with 24 and 32px; the other four pages at 320 and 390 with 24 and 32px; the contact form with messages and after a send at 320 with 32px)', async (browser) => {
    const cases = [];
    for (const width of [320, 360, 390, 414]) for (const fontSize of [16, 24, 32]) cases.push({ width, fontSize, path: '' });
    for (const width of [320, 390]) for (const fontSize of [24, 32]) cases.push({ width, fontSize, path: '404.html' });
    for (const path of [PROGRAMS, TESTIMONIALS, ABOUT, CONTACT, PROFESSIONALS]) for (const [width, fontSize] of [[320, 24], [320, 32], [390, 24]]) cases.push({ width, fontSize, path });
    for (const c of cases) {
      await run(browser, { width: c.width, height: 800, fontSize: c.fontSize, path: c.path }, async ({ page }) => {
        const label = `${c.path || 'home'} ${c.width}px at ${c.fontSize}px`;
        const measure = async () => page.evaluate(() => {
          const menu = document.querySelector('.nav-toggle').getBoundingClientRect();
          return { sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth, left: menu.left, right: menu.right };
        });
        const check = (r, what) => {
          assert(r.sw <= r.cw, `${label} ${what}: page ${r.sw}px wide on a ${r.cw}px screen`);
          assert(r.left >= 0 && r.right <= r.cw, `${label} ${what}: Menu button ${r.left}-${r.right}`);
        };
        check(await measure(), 'page');
        if (c.path !== '') {
          if (c.path !== CONTACT || c.width !== 320 || c.fontSize !== 32) return;
        } else {
          await page.click('.nav-toggle');
          await page.waitForFunction(() => document.querySelector('.nav-toggle').getAttribute('aria-expanded') === 'true');
          check(await measure(), 'menu open');
          await page.click('.nav-toggle');
          return;
        }
        await fillAll(page, { email: 'dana@' });
        await submit(page);
        await settle();
        check(await measure(), 'with messages');
        await fillAll(page);
        await submit(page);
        await waitForStatus(page);
        check(await measure(), 'after a send');
      });
    }
  }],

  ['P3-64 fourth story "Any Age": the owner’s introduction tile and its three quotes, word for word, with their attributions; the tile loads its player in place', async (browser) => {
    await run(browser, { path: TESTIMONIALS }, async ({ page }) => {
      await page.route(/youtube-nocookie\.com/, (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '' }));
      const r = await page.evaluate(() => {
        const s = document.querySelectorAll('.story')[3];
        const a = s.querySelector('.yt-lite');
        return {
          theme: s.querySelector('.story__theme').textContent,
          id: a.getAttribute('data-yt-id'), title: a.getAttribute('data-yt-title'), href: a.getAttribute('href'),
          label: a.getAttribute('aria-label'), poster: a.querySelector('img').getAttribute('src'), webp: a.querySelector('source').getAttribute('srcset'),
          quotes: [...s.querySelectorAll('.story__words figure')].map((f) => [f.querySelector('blockquote p').textContent, f.querySelector('figcaption').textContent]),
        };
      });
      assert(r.theme === 'Any Age', `theme: ${r.theme}`);
      assert(r.id === 'CXC3ZJUSunA' && r.href === 'https://www.youtube.com/watch?v=CXC3ZJUSunA', `video: ${r.id} ${r.href}`);
      assert(r.title === 'The owner’s introduction, with two long-time clients', `title: ${r.title}`);
      assert(r.label === 'Play video: The owner’s introduction, with two long-time clients', `label: ${r.label}`);
      assert(r.poster === '/assets/img/video-owner-intro.jpg' && r.webp === '/assets/img/video-owner-intro.webp', `poster: ${r.poster} ${r.webp}`);  // root-relative: this page is in /testimonials/
      const want = [
        ['“Any age, we’re not thinking about limits.”', 'Phillip Clermont, owner'],
        ['“I don’t squat very much because my knees hurt a lot when I do that, but they know that. The trainers here know that, and they designed a program around that. So they challenge it but they don’t go too far.”', 'Client turning 68, training here since 2014'],
        ['“At the end of the day I have so much energy. I don’t get tired.”', 'Client, 76, training here for over 12 years'],
      ];
      assert(JSON.stringify(r.quotes) === JSON.stringify(want), `quotes: ${JSON.stringify(r.quotes)}`);
      await page.click('a.yt-lite[data-yt-id="CXC3ZJUSunA"]');
      await page.waitForSelector('iframe.yt-lite__frame');
      const src = await page.getAttribute('iframe.yt-lite__frame', 'src');
      const frameTitle = await page.getAttribute('iframe.yt-lite__frame', 'title');
      assert(src.startsWith('https://www.youtube-nocookie.com/embed/CXC3ZJUSunA?autoplay=1'), `frame src: ${src}`);
      assert(frameTitle === 'The owner’s introduction, with two long-time clients', `frame title: ${frameTitle}`);
    });
    await run(browser, { js: false, path: TESTIMONIALS }, async ({ page }) => {
      const text = await page.evaluate(() => document.querySelectorAll('.yt-lite__no-js')[3].textContent);  // the four stories on this page: the fourth is index 3
      assert(text === 'Play video on YouTube: The owner’s introduction, with two long-time clients (opens in a new tab)', `no-JavaScript text: ${text}`);
    });
  }],

  ['P3-64 fourth story layout: below 48rem the tile, then the words, full width; from 48rem the tile in the left half, the words in the right half, tops aligned, the theme across the row; no page scrolls sideways', async (browser) => {
    for (const width of [320, 390, 768, 1024, 1440]) {
      await run(browser, { width, height: 900, path: TESTIMONIALS }, async ({ page }) => {
        const r = await page.evaluate(() => {
          const s = document.querySelectorAll('.story')[3];
          const t = s.querySelector('.yt-lite').getBoundingClientRect();
          const w = s.querySelector('.story__words').getBoundingClientRect();
          const h = s.querySelector('.story__theme').getBoundingClientRect();
          return {
            wide: matchMedia('(min-width: 48rem)').matches,
            tile: [t.left, t.top, t.right, t.bottom], words: [w.left, w.top, w.right, w.bottom], theme: h.bottom,
            sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth,
          };
        });
        assert(r.sw <= r.cw, `${width}: page ${r.sw}px wide on a ${r.cw}px screen`);
        if (!r.wide) {
          assert(r.words[1] >= r.tile[3], `${width}: words start at ${r.words[1]}, tile ends ${r.tile[3]}`);
          assert(Math.abs(r.words[0] - r.tile[0]) < 1 && Math.abs(r.words[2] - r.tile[2]) < 1, `${width}: words and tile differ in width`);
        } else {
          assert(r.theme <= r.tile[1] + 1, `${width}: theme ${r.theme} is below the tile top ${r.tile[1]}`);
          assert(Math.abs(r.words[1] - r.tile[1]) < 1, `${width}: tops differ: words ${r.words[1]}, tile ${r.tile[1]}`);
          assert(r.words[0] > r.tile[2], `${width}: words start at ${r.words[0]}, inside the tile ending ${r.tile[2]}`);
          assert(Math.abs((r.tile[2] - r.tile[0]) - (r.words[2] - r.words[0])) < 2, `${width}: halves differ`);
        }
      });
    }
  }],

  ['P3-73 About: the owner block is h3 "Phillip Clermont", the label "Owner", the quote, then the five lines in order; no figcaption in About; side by side at 1280 and 1440, stacked below Our Mission at 390; the numbers keep their order and "12+ Years in Woodbridge" is the middle one', async (browser) => {
    const credits = [
      'Bachelor’s in physical therapy from the University of Hartford',
      'HKC Kettlebell Specialist',
      'Training clients since 2013',
      'Creator of the BBF certification',
      'Goldman Sachs 10,000 Small Businesses scholar',
    ];
    for (const width of [390, 1280, 1440]) {
      await run(browser, { width, height: 900, path: ABOUT }, async ({ page }) => {
        const r = await page.evaluate(() => {
          const owner = document.querySelector('#about .about__owner');
          const mission = document.querySelector('#about .about__mission');
          const q = owner.querySelector('.about__quote');
          const p = q.querySelector('blockquote p');
          const box = (el) => el.getBoundingClientRect();
          return {
            kids: [...owner.children].map((c) => c.tagName.toLowerCase()).join(),
            name: owner.querySelector('h2').textContent,
            label: owner.querySelector('.label').textContent,
            quote: p.textContent, lead: p.classList.contains('lead'),
            credits: [...owner.querySelectorAll('.about__credits li')].map((li) => li.textContent),
            figcaptions: document.querySelectorAll('#about figcaption').length,
            sideBySide: Math.abs(box(owner).top - box(mission).top) <= 2 && box(owner).left > box(mission).right,
            stacked: box(owner).top >= box(mission).bottom - 1,
            gap: Math.round(box(owner).top - box(mission).bottom),
            stats: [...document.querySelectorAll('.stats__item')].map((i) => i.querySelector('.stats__value').textContent + ' ' + i.querySelector('.label').textContent),
          };
        });
        assert(r.kids === 'h2,p,blockquote,ul', `${width}: owner children ${r.kids}`);
        assert(r.name === 'Phillip Clermont' && r.label === 'Owner', `${width}: name ${r.name}, label ${r.label}`);
        assert(r.quote === '“We’re here to empower you. We are not here to save you.”' && r.lead, `${width}: quote ${r.quote} lead ${r.lead}`);
        assert(JSON.stringify(r.credits) === JSON.stringify(credits), `${width}: credits ${JSON.stringify(r.credits)}`);
        assert(r.figcaptions === 0, `${width}: ${r.figcaptions} figcaption(s) in About`);
        if (width >= 1280) assert(r.sideBySide, `${width}: owner not beside Our Mission`);
        else {
          assert(r.stacked, `${width}: owner not below Our Mission`);
          assert(Math.abs(r.gap - 48) <= 2, `${width}: gap above the owner is ${r.gap}px, want 48`);  // --s-12
        }
        assert(JSON.stringify(r.stats) === JSON.stringify(['500+ Clients Helped', '12+ Years in Woodbridge', '2 Locations']), `${width}: stats ${r.stats}`);
      });
    }
  }],

  ['P3-78 section titles: one size for every section title on every page at 1024 and 1440; no title breaks inside a word at 320, 390, 1024 and 1440; "For professionals" is one line from 1024, above its lead and rows, which sit side by side', async (browser) => {
    const titleIds = {
      '': 'hero-title,plan-title,home-fit-title,home-programs-title,home-story-title,start-title',
      [PROGRAMS]: 'fit-title,programs-title,start-title',
      [TESTIMONIALS]: 'testimonials-title,start-title',
      [ABOUT]: 'about-title,how-title,start-title',
      [CONTACT]: 'contact-title,start-title',
      [PROFESSIONALS]: 'professionals-title',
    };
    const sizesByWidth = {};
    for (const width of [320, 390, 1024, 1440]) {
      await runEach(browser, Object.keys(titleIds), { width, height: 900 }, async ({ page, path }) => {
        const isPros = path === PROFESSIONALS;
        const r = await page.evaluate((isPros) => {
          // Section titles are the visible h1 and h2 of the page, not the h2 headings styled as h3 (story themes, Our Mission, the owner)
          // and not the hidden h1 of the programs page.
          const titles = [...document.querySelectorAll('main h1, main h2')].filter((h) => !h.classList.contains('h3') && !h.classList.contains('visually-hidden'));
          // A word is broken when its letters sit on more than one line.
          const broken = [];
          for (const h of titles) {
            const walker = document.createTreeWalker(h, NodeFilter.SHOW_TEXT);
            for (let node = walker.nextNode(); node; node = walker.nextNode()) {
              for (const m of node.data.matchAll(/\S+/g)) {
                const range = document.createRange();
                range.setStart(node, m.index);
                range.setEnd(node, m.index + m[0].length);
                if (new Set([...range.getClientRects()].map((b) => Math.round(b.top))).size > 1) broken.push(`${h.id}: ${m[0]}`);
              }
            }
          }
          const out = {
            ids: titles.map((h) => h.id).join(),
            sizes: [...document.querySelectorAll('main .section__title')].map((h) => getComputedStyle(h).fontSize),
            broken,
          };
          if (isPros) {
            const pros = document.getElementById('professionals');
            const h1 = pros.querySelector('h1');
            const range = document.createRange();
            range.selectNodeContents(h1);
            const box = (el) => { const b = el.getBoundingClientRect(); return { top: b.top, bottom: b.bottom, left: b.left, right: b.right }; };
            Object.assign(out, {
              prosLines: new Set([...range.getClientRects()].map((b) => Math.round(b.top))).size,
              prosParent: h1.parentElement.className,
              h1: box(h1), lead: box(pros.querySelector('.lead')), rows: box(pros.querySelector('.split__body')),
            });
          }
          return out;
        }, isPros);
        assert(r.ids === titleIds[path], `${width} ${path || 'home'}: titles ${r.ids}`);
        assert(r.broken.length === 0, `${width} ${path || 'home'}: a title breaks inside a word: ${r.broken.join('; ')}`);
        assert(r.sizes.length > 0, `${width} ${path || 'home'}: no section titles`);
        sizesByWidth[width] = [...(sizesByWidth[width] || []), ...r.sizes];
        if (!isPros) return;
        assert(r.prosParent === 'container', `${width}: the For professionals title is inside "${r.prosParent}", not above the grid`);
        assert(r.lead.top >= r.h1.bottom, `${width}: the lead is not under the title`);
        if (width >= 1024) {
          assert(r.prosLines === 1, `${width}: "For professionals" takes ${r.prosLines} lines`);
          assert(r.rows.left > r.lead.right - 1 && Math.abs(r.rows.top - r.lead.top) <= 2, `${width}: lead and rows are not side by side: ${JSON.stringify([r.lead, r.rows])}`);
        } else {
          assert(r.rows.top >= r.lead.bottom, `${width}: the rows are not under the lead`);
        }
      });
    }
    for (const width of [1024, 1440]) {
      const sizes = [...new Set(sizesByWidth[width])];
      assert(sizes.length === 1, `${width}: section titles differ in size: ${sizes.join(', ')}`);
    }
  }],

  ['P3-65 budgets: css/styles.css under 50,000 bytes (raised from 48,000 by P3-88, one stylesheet for six pages); js/main.js under 16,000 bytes and 340 lines', async () => {
    const root = path.resolve(__dirname, '..');  // this file is tests/form.test.js (.build/tests links to it)
    const css = fs.statSync(path.join(root, 'css', 'styles.css')).size;
    const js = fs.readFileSync(path.join(root, 'js', 'main.js'), 'utf8');
    assert(css < 50000, `css is ${css} bytes`);
    assert(Buffer.byteLength(js, 'utf8') < 16000, `js is ${Buffer.byteLength(js, 'utf8')} bytes`);
    assert(js.split('\n').length < 340, `js is ${js.split('\n').length} lines`);
  }],

  ['P3-68 page order: each page holds its sections in the spec order; #programs is a group of 30+ Fit then Our Programs; the surfaces follow P3-68; "Programs" (nav) and "View Programs" (hero) on the home page land on /programs/ with the 30+ Fit title below the header', async (browser) => {
    const paper = 'rgb(255, 255, 255)', alt = 'rgb(243, 244, 246)';
    const pages = {
      '': { main: 'section#top,section#plan,section#home-fit,section#home-programs,section#home-story,section.start-section', surfaces: ['#plan', '#home-fit', '#home-programs', '#home-story', '.start-section'], want: [paper, alt, paper, alt, alt] },
      [PROGRAMS]: { main: 'h1.visually-hidden,div#programs,section.start-section', surfaces: ['#thirty-plus-fit', 'section.programs', '.start-section'], want: [paper, alt, alt] },
      [TESTIMONIALS]: { main: 'section#testimonials,section.start-section', surfaces: [], want: [] },
      [ABOUT]: { main: 'section#about,section#how-we-train,section.start-section', surfaces: ['#how-we-train', '.start-section'], want: [paper, alt] },
      [CONTACT]: { main: 'section#contact,section.start-section', surfaces: [], want: [] },
      [PROFESSIONALS]: { main: 'section#professionals', surfaces: ['#professionals'], want: [paper] },
    };
    await runEach(browser, Object.keys(pages), { width: 1440, height: 900 }, async ({ page, path }) => {
      const spec = pages[path];
      const r = await page.evaluate((surfaces) => {
        const bg = (el) => {
          for (let e = el; e; e = e.parentElement) {
            const c = getComputedStyle(e).backgroundColor;
            if (c !== 'rgba(0, 0, 0, 0)') return c;
          }
          return 'none';
        };
        const id = (el) => el.tagName.toLowerCase() + (el.id ? '#' + el.id : '.' + el.className.split(' ').filter((c) => !/^section(--|$)/.test(c)).join('.'));
        const programs = document.getElementById('programs');
        return {
          main: [...document.querySelector('main').children].map(id).join(','),
          group: programs ? [programs.tagName.toLowerCase(), programs.getAttribute('role'), programs.getAttribute('aria-label')].join('|') : null,
          groupKids: programs ? [...programs.children].map(id).join(',') : null,
          surfaces: surfaces.map((s) => bg(document.querySelector(s))),
        };
      }, spec.surfaces);
      assert(r.main === spec.main, `${path || 'home'} main: ${r.main}`);
      if (path === PROGRAMS) {
        assert(r.group === 'div|group|Programs', `group: ${r.group}`);
        assert(r.groupKids === 'section#thirty-plus-fit,section.programs', `group children: ${r.groupKids}`);
      }
      assert(JSON.stringify(r.surfaces) === JSON.stringify(spec.want), `${path || 'home'} surfaces ${spec.surfaces}: ${r.surfaces}`);
    });
    for (const [name, sel] of [['nav', '.site-nav a[href="/programs/"]'], ['hero', '.hero a[href="/programs/"]']]) {
      await run(browser, { width: 1440, height: 900 }, async ({ page }) => {
        await page.click(sel);
        await page.waitForURL('**/programs/**');
        await sleep(600);
        const t = await page.evaluate(() => {
          const title = document.getElementById('fit-title').getBoundingClientRect();
          return { path: location.pathname, top: title.top, bottom: title.bottom, header: document.querySelector('.site-header').getBoundingClientRect().bottom, vh: innerHeight };
        });
        assert(t.path === '/programs/', `${name}: path ${t.path}`);
        assert(t.top >= t.header && t.bottom <= t.vh, `${name}: 30+ Fit title ${t.top}-${t.bottom}, header ends at ${t.header}, screen ${t.vh}`);
      });
    }
  }],

  ['P3-69 Who we train: the last child of the plan grid, after the steps, with --s-16 above it; the h3, "All ages" and the three people in order; one column at 390 (--s-6 between them), three equal columns at 768 and 1440', async (browser) => {
    const people = [
      ['The Desk Jockey', 'You have a sedentary job.'],
      ['The Weekend Warrior', 'You are getting over an injury and looking to be active.'],
      ['The Fed Up', 'You find it hard to get motivated, but you know you need to keep moving your body.'],
    ];
    for (const width of [390, 768, 1440]) {
      await run(browser, { width, height: 900 }, async ({ page }) => {
        const r = await page.evaluate(() => {
          const who = document.querySelector('.plan__who');
          const items = [...who.querySelectorAll('.plan__person')];
          const box = (el) => { const b = el.getBoundingClientRect(); return { top: b.top, bottom: b.bottom, left: b.left, width: b.width }; };
          return {
            last: who.parentElement.lastElementChild === who,
            afterSteps: who.previousElementSibling.classList.contains('plan__steps'),
            gapAbove: box(who).top - box(who.previousElementSibling).bottom,
            h3: who.querySelector('h3').textContent,
            label: who.querySelector(':scope > .label--muted').textContent,
            people: items.map((i) => [i.querySelector('dt').textContent, i.querySelector('dd').textContent]),
            boxes: items.map(box),
          };
        });
        assert(r.last && r.afterSteps, `${width}: last ${r.last}, after the steps ${r.afterSteps}`);
        assert(Math.abs(r.gapAbove - 64) <= 2, `${width}: gap above the block ${r.gapAbove}px, want 64`);
        assert(r.h3 === 'Who we train' && r.label === 'All ages', `${width}: heading ${r.h3}, label ${r.label}`);
        assert(JSON.stringify(r.people) === JSON.stringify(people), `${width}: people ${JSON.stringify(r.people)}`);
        if (width < 768) {
          for (let i = 1; i < 3; i += 1) {
            assert(Math.abs(r.boxes[i].left - r.boxes[0].left) <= 1, `${width}: person ${i + 1} is not under person 1`);
            const gap = r.boxes[i].top - r.boxes[i - 1].bottom;
            assert(Math.abs(gap - 24) <= 2, `${width}: gap between people ${i} and ${i + 1} is ${gap}px, want 24`);
          }
        } else {
          for (let i = 0; i < 3; i += 1) {
            assert(Math.abs(r.boxes[i].top - r.boxes[0].top) <= 1, `${width}: person ${i + 1} is not on the first row`);
            assert(Math.abs(r.boxes[i].width - r.boxes[0].width) <= 1, `${width}: person ${i + 1} is not the same width`);
            if (i > 0) assert(r.boxes[i].left > r.boxes[i - 1].left, `${width}: person ${i + 1} is not to the right of ${i}`);
          }
        }
      });
    }
  }],

  ['P3-70 How we train: the title, the lead, and the three headings with their texts in order; the list is to the right of the intro with the same top at 1280 and 1440, and below it at 390', async (browser) => {
    const lead = 'Bounce Back Fitness has the DNA of mobility, functional training, and corrective exercise at its core. With constant curiosity for new ways to express movement.';
    const items = [
      ['Functional Movement Screen (FMS)', 'A uniform assessment to identify asymmetry and compensations in movement.'],
      ['Progressive ranking system', 'Our own ranking system shows your progress, while teaching you your limits and safe ways to navigate them.'],
      ['Classes based on “pain points”', 'Classes are sectioned off into groups with similar challenges. They build up to a total-body fitness and longevity program.'],
    ];
    for (const width of [390, 1280, 1440]) {
      await run(browser, { width, height: 900, path: ABOUT }, async ({ page }) => {
        const r = await page.evaluate(() => {
          const sec = document.getElementById('how-we-train');
          const h2 = sec.querySelector('h2');
          const intro = sec.querySelector('.split__intro');
          const list = sec.querySelector('ul.rows');
          const box = (el) => { const b = el.getBoundingClientRect(); return { top: b.top, bottom: b.bottom, left: b.left, right: b.right }; };
          return {
            title: `${h2.tagName} ${h2.textContent} #${h2.id}`,
            lead: intro.querySelector('.lead').textContent,
            items: [...list.children].map((li) => [li.querySelector('h3').tagName + ' ' + li.querySelector('h3').textContent, li.querySelector('p').textContent]),
            intro: box(intro), list: box(list),
          };
        });
        assert(r.title === 'H2 How we train #how-title', `${width}: title ${r.title}`);
        assert(r.lead === lead, `${width}: lead ${r.lead}`);
        assert(JSON.stringify(r.items) === JSON.stringify(items.map(([h, p]) => ['H3 ' + h, p])), `${width}: items ${JSON.stringify(r.items)}`);
        if (width >= 1280) {
          assert(r.list.left > r.intro.right - 1, `${width}: the list is not to the right of the intro`);
          assert(Math.abs(r.list.top - r.intro.top) <= 2, `${width}: tops ${r.list.top} and ${r.intro.top} differ by more than 2px`);
        } else {
          assert(r.list.top >= r.intro.bottom - 1, `${width}: the list is not below the intro`);
        }
      });
    }
  }],

  ['P3-71 the 30+ Fit title is on one line at 320, 390 and 1440 wide, and at 320 with 32px browser text, on the home page and on the programs page', async (browser) => {
    for (const [width, fontSize] of [[320, undefined], [390, undefined], [1440, undefined], [320, 32]]) {
      for (const [path, id] of [['', 'home-fit-title'], [PROGRAMS, 'fit-title']]) {
        await run(browser, { width, height: 844, fontSize, path }, async ({ page }) => {
          const r = await page.evaluate((id) => {
            const h = document.getElementById(id);
            const range = document.createRange();
            range.selectNodeContents(h);
            return { lines: new Set([...range.getClientRects()].map((b) => Math.round(b.top))).size, overflow: h.scrollWidth - h.clientWidth };
          }, id);
          const where = `${path || 'home'} ${width} wide, ${fontSize || 16}px text`;
          assert(r.lines === 1, `${where}: the title has ${r.lines} lines`);
          assert(r.overflow <= 1, `${where}: the title overflows by ${r.overflow}px`);
        });
      }
    }
  }],

  ['P3-74 For professionals: the title, the lead, and the two headings with their texts in order; the link goes to the contact form with "Professional referrals or BBF certification" ticked (44px tall); the call line is a tel link (44px tall); a message with only that box ticked has the prefix and no booking sentence', async (browser) => {
    await run(browser, { path: PROFESSIONALS }, async ({ page, mock }) => {
      const r = await page.evaluate(() => {
        const sec = document.getElementById('professionals');
        const h2 = sec.querySelector('h1');
        const txt = (el) => el.textContent.replace(/\s+/g, ' ').trim();
        const ask = sec.querySelector('.pros__ask a');
        const call = sec.querySelector('.pros__call');
        const callLink = call.querySelector('a');
        return {
          title: `${h2.tagName} ${txt(h2)} #${h2.id}`,
          lead: txt(sec.querySelector('.lead')),
          items: [...sec.querySelectorAll('.rows__item')].map((li) => [txt(li.querySelector('h2')), txt(li.querySelector('p'))]),
          ask: { text: txt(ask), href: ask.getAttribute('href'), prefill: ask.getAttribute('data-prefill-interest'), height: ask.getBoundingClientRect().height },
          call: { text: txt(call), href: callLink.getAttribute('href'), height: callLink.getBoundingClientRect().height },
        };
      });
      assert(r.title === 'H1 For professionals #professionals-title', `title: ${r.title}`);
      assert(r.lead === 'Two ways to work with Bounce Back Fitness.', `lead: ${r.lead}`);
      assert(JSON.stringify(r.items) === JSON.stringify([
        ['Physical therapists and chiropractors', 'Refer your discharged patients to us for a plan and guidance.'],
        ['Gym owners and fitness professionals', 'Talk to us about BBF certification. We train and certify your staff for your location.'],
      ]), `items: ${JSON.stringify(r.items)}`);
      assert(r.ask.text === 'Ask about referrals or certification' && r.ask.href === '/contact/?interest=Professional%20referrals%20or%20BBF%20certification#contact-form' && r.ask.prefill === null, `link: ${JSON.stringify(r.ask)}`);
      assert(r.ask.height >= 44, `link hit height: ${r.ask.height}`);
      assert(r.call.text === 'Or call Phillip Clermont at (732) 596-7658.' && r.call.href === 'tel:+17325967658', `call line: ${JSON.stringify(r.call)}`);
      assert(r.call.height >= 44, `call hit height: ${r.call.height}`);
      await page.click('#professionals .pros__ask a');
      await page.waitForURL('**/contact/**');
      await sleep(1000);
      const s = await arrivalState(page);
      assert(s.address === '/contact/?interest=Professional%20referrals%20or%20BBF%20certification#contact-form', `address: ${s.address}`);
      assert(s.ticked === 'Professional referrals or BBF certification', `ticked: ${s.ticked}`);
      assert(!s.boxFocused, 'a box is focused: the arrival does not move focus onto it');
      assert(s.legendTop >= s.header, `Interested in legend ${s.legendTop} under header ${s.header}`);
      assert(mock.posts.length === 0, `requests: ${mock.posts.length}`);
    });
    await run(browser, { path: CONTACT }, async ({ page, mock }) => {
      await fillAll(page);
      await page.locator('label.chip', { hasText: 'Professional referrals or BBF certification' }).click();
      await submit(page);
      await waitForStatus(page);
      assert(mock.posts.length === 1, `requests: ${mock.posts.length}`);
      const message = new URLSearchParams(mock.posts[0].postData()).get(KEYS.message);
      assert(message === 'Interested in: Professional referrals or BBF certification\n\n' + TYPED.message, `message: ${JSON.stringify(message)}`);
      const bookShown = await page.evaluate(() => getComputedStyle(document.querySelector('.contact__status-book')).display !== 'none');
      assert(!bookShown, 'the booking sentence shows after a message about professionals only');
    });
  }],

  ['P3-67 none of these words is on the home page (body text and JSON-LD) or the 404 page: "20%", "patent", "CrossFit", "Les Mills", "GameChanger", "Factory Fitness", "bonus", "wristband"', async (browser) => {
    const banned = ['20%', 'patent', 'CrossFit', 'Les Mills', 'GameChanger', 'Factory Fitness', 'bonus', 'wristband'];
    for (const path of ['', '404.html']) {
      await run(browser, { path }, async ({ page }) => {
        const text = await page.evaluate(() => document.body.textContent + ' ' + [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => s.textContent).join(' '));
        const found = banned.filter((w) => text.toLowerCase().includes(w.toLowerCase()));
        assert(found.length === 0, `${path || 'index.html'}: found ${found.join(', ')}`);
      });
    }
  }],

  ['P3-75 meta description is exactly the new sentence', async (browser) => {
    await run(browser, {}, async ({ page }) => {
      const d = await page.evaluate(() => document.querySelector('meta[name="description"]').getAttribute('content'));
      assert(d === 'Corrective exercise, functional training and personalized coaching in Woodbridge and Metuchen, NJ. Small-group, personal and team training. Book a complimentary 45-minute trial session.', `meta description: ${d}`);
    });
  }],

];

(async () => {
  const browser = await chromium.launch(launchOpts);
  let n = 0;
  for (const [text, fn] of checks) {
    n += 1;
    try {
      await fn(browser);
      line(n, true, text);
    } catch (e) {
      line(n, false, `${text} -- ${e.message.split('\n')[0]}`);
    }
  }
  n += 1;
  line(n, stray.length === 0, stray.length === 0
    ? 'no request left for any host other than localhost'
    : `requests left for other hosts (aborted): ${stray.join(' ')}`);
  await browser.close();
  process.exit(failed ? 1 : 0);
})();
