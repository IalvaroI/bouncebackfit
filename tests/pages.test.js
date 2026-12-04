// Checks for the six pages and the 404 page: Part 4 of the spec (P3-79 to P3-90).
// Run with the site on http://localhost:8799/
//   python3 -m http.server 8799      (from the repository root, in another terminal)
//   node tests/pages.test.js
// Every request to a host other than localhost is aborted, counted, and fails the run. Requests to the Google Form
// (**/formResponse) are answered here and never leave the machine. The sizes and type styles in BLOCKS are fixed
// values for 390 and 1440 wide, and those in TRIAL_QUESTION for 1200, 1280 and 1440 wide. This check reads no other site.
// P3-90 walks the header from 320 to 1600 wide: the logo keeps its size, and the name shows from 48rem on one line.
// Prints one line per check; exits 1 if any check fails.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const ORIGIN = 'http://localhost:8799';
const SITE_ROOT = path.join(__dirname, '..');
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const assert = (cond, msg) => { if (!cond) throw new Error(msg); };
const norm = (s) => s.replace(/\s+/g, ' ').trim();
const launchOpts = { proxy: process.env.HTTPS_PROXY ? { server: process.env.HTTPS_PROXY, bypass: 'localhost,127.0.0.1' } : undefined };
const stray = [];  // requests to other hosts: each one is a failure
let failed = 0;

function line(n, ok, text) {
  if (!ok) failed += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${n} ${text}`);
}

// Opens the page in a fresh context and runs `body` with the page, the response and `log`. `log` collects page
// errors, console errors (not the aborted outside requests, which `stray` counts) and local responses of 400 or more.
// opts.fontSize sets the browser's default text size in px; opts.js === false turns JavaScript off.
async function run(browser, opts, body) {
  const ctx = await browser.newContext({ viewport: { width: opts.width || 1440, height: 900 }, reducedMotion: 'reduce', javaScriptEnabled: opts.js !== false });
  try {
    await ctx.route((url) => !/^(localhost|127\.0\.0\.1)$/.test(url.hostname), (route) => { stray.push(route.request().url()); route.abort(); });
    const page = await ctx.newPage();
    page.setDefaultTimeout(5000);
    if (opts.fontSize) {  // as tests/form.test.js sets it, before the page loads
      const cdp = await ctx.newCDPSession(page);
      await cdp.send('Page.setFontSizes', { fontSizes: { standard: opts.fontSize, fixed: Math.round(opts.fontSize * 13 / 16) } });
    }
    const log = { errors: [], badResponses: [] };
    page.on('pageerror', (e) => log.errors.push(e.message));
    page.on('console', (m) => { if (m.type() === 'error' && !m.text().includes('ERR_FAILED')) log.errors.push(m.text()); });
    page.on('response', (r) => { if (r.status() >= 400) log.badResponses.push(`${r.status()} ${r.url()}`); });
    await page.route('**/formResponse', (route) => route.fulfill({ status: 200, contentType: 'text/html', body: '' }));
    const response = await page.goto(ORIGIN + (opts.path || '/'), { waitUntil: 'load' });
    await page.evaluate(() => document.fonts.ready);
    return await body({ page, response, log });
  } finally {
    await ctx.close();
  }
}

// The six pages, with the head and heading values of P3-87 and P3-80. The 404 page is listed apart.
const PAGES = [
  { path: '/', home: true, h1: 'Bounce Back Fitness', current: null, trial: true,
    title: 'Bounce Back Fitness | Corrective & Functional Training | Woodbridge & Metuchen, NJ',
    description: 'Corrective exercise, functional training and personalized coaching in Woodbridge and Metuchen, NJ. Small-group, personal and team training. Book a complimentary 45-minute trial session.',
    canonical: 'https://bouncebackfit.com/',
    ogTitle: 'Bounce Back Fitness | Corrective & Functional Training',
    ogDescription: 'Evidence-based approach combining corrective exercise, functional training, and personalized coaching. Personal training, tribe training membership, and team training programs in Woodbridge and Metuchen, NJ.',
    twTitle: 'Bounce Back Fitness | Corrective & Functional Training',
    twDescription: 'Specialized fitness programs focusing on mobility, posture, pain-free movement, and proper form. Locations in Woodbridge and Metuchen, NJ.',
    main: ['top', 'plan', 'home-fit', 'home-programs', 'home-story', 'start'] },
  { path: '/programs/', h1: 'Programs and prices', current: 'Programs', trial: true,
    title: 'Programs and Prices | Bounce Back Fitness | Woodbridge & Metuchen, NJ',
    description: '30+ Fit, Tribe Training Membership, Personal Training, Ramp-up Sessions and Team Training in Woodbridge and Metuchen, NJ. Prices, payment and cancellation.',
    canonical: 'https://bouncebackfit.com/programs/', main: ['H1', 'programs', 'start'] },
  { path: '/testimonials/', h1: 'Client Testimonials', current: 'Testimonials', trial: true,
    title: 'Client Testimonials | Bounce Back Fitness',
    description: 'Hear from our clients about their transformation journeys. Video testimonials from clients of Bounce Back Fitness in Woodbridge and Metuchen, NJ.',
    canonical: 'https://bouncebackfit.com/testimonials/', main: ['testimonials', 'start'] },
  { path: '/about/', h1: 'About Bounce Back Fitness', current: 'About', trial: true,
    title: 'About | Bounce Back Fitness | Corrective & Functional Training',
    description: 'We believe that you shouldn’t be forced into fitness. It is a celebration of your ability. Our mission, how we train, and our owner, Phillip Clermont.',
    canonical: 'https://bouncebackfit.com/about/', main: ['about', 'how-we-train', 'start'] },
  { path: '/contact/', h1: 'Contact Bounce Back Fitness', current: 'Contact', trial: true,
    title: 'Contact | Bounce Back Fitness | Woodbridge & Metuchen, NJ',
    description: 'Call (732) 596-7658 or send a message. Studios in Woodbridge and Metuchen, NJ. By appointment: Monday to Friday 6am to 9pm, Saturday and Sunday 8am to 1pm.',
    canonical: 'https://bouncebackfit.com/contact/', main: ['contact', 'start'] },
  { path: '/professionals/', h1: 'For professionals', current: null, trial: false,
    title: 'For Professionals | Bounce Back Fitness',
    description: 'For physical therapists and chiropractors: refer your discharged patients to us for a plan and guidance. For gym owners and fitness professionals: BBF certification.',
    canonical: 'https://bouncebackfit.com/professionals/', main: ['professionals'] },
];
const NOT_FOUND = { path: '/404.html', h1: 'Page not found', current: null, trial: false };
const ALL = [...PAGES, NOT_FOUND];

// The heading outline of each page, in document order: tag and text. P3-80 sets the h1; P3-83 and P3-84 the rest.
const OUTLINE = {
  '/': ['h1 Bounce Back Fitness', 'h2 Are you starting to look like a question mark?', 'h3 Who we train', 'h2 30+ Fit',
    'h2 Our Programs', 'h3 Tribe Training Membership', 'h3 Personal Training', 'h3 Ramp-up Sessions', 'h3 Team Training',
    'h2 Client Testimonials', 'h3 Dedication', 'h2 Book a Trial Session'],
  '/programs/': ['h1 Programs and prices', 'h2 30+ Fit', 'h2 Our Programs', 'h3 Tribe Training Membership',
    'h3 Personal Training', 'h3 Ramp-up Sessions', 'h3 Team Training', 'h2 Book a Trial Session'],
  '/testimonials/': ['h1 Client Testimonials', 'h2 Dedication', 'h2 Hard to Stay Consistent', 'h2 Shoulder Rehab',
    'h2 Any Age', 'h2 Book a Trial Session'],
  '/about/': ['h1 About Bounce Back Fitness', 'h2 Our Mission', 'h2 Phillip Clermont', 'h2 How we train',
    'h3 Functional Movement Screen (FMS)', 'h3 Progressive ranking system', 'h3 Classes based on “pain points”',
    'h2 Book a Trial Session'],
  '/contact/': ['h1 Contact Bounce Back Fitness', 'h2 Message sent', 'h3 What you sent', 'h2 Book a Trial Session'],
  '/professionals/': ['h1 For professionals', 'h2 Physical therapists and chiropractors', 'h2 Gym owners and fitness professionals'],
  '/404.html': ['h1 Page not found'],
};

// Quick Links of the footer, in order (P3-82). The 404 page has no Back to top.
const QUICK_LINKS = [['Programs', '/programs/'], ['Testimonials', '/testimonials/'], ['About', '/about/'],
  ['Contact', '/contact/'], ['For professionals', '/professionals/'], ['Back to top', '#top']];

// Everything the checks read from one page, gathered in one pass at 1440 wide.
function SNAP() {
  const norm = (s) => s.replace(/\s+/g, ' ').trim();
  const attr = (sel, name) => { const e = document.querySelector(sel); return e ? e.getAttribute(name) : null; };
  const meta = (sel) => attr(sel, 'content');
  const chrome = (tag) => {
    const el = document.querySelector(tag).cloneNode(true);
    el.querySelectorAll('[aria-current]').forEach((a) => a.removeAttribute('aria-current'));
    el.querySelectorAll('a[href="/#start"]').forEach((a) => a.setAttribute('href', '#start'));
    el.querySelectorAll('a[href="#top"]').forEach((a) => (a.closest('li') || a).remove());
    return el.outerHTML.replace(/>\s+</g, '><');  // line breaks and indentation between tags are not markup
  };
  const headings = [...document.querySelectorAll('h1,h2,h3,h4,h5,h6')].map((h) => ({ tag: h.tagName, level: +h.tagName[1], text: norm(h.textContent) }));
  const body = document.body.cloneNode(true);
  body.querySelectorAll('script').forEach((s) => s.remove());
  const owner = document.querySelector('.about__owner');
  const rawAttrs = [];
  for (const e of document.querySelectorAll('[href],[src],[srcset]')) {
    for (const name of ['href', 'src', 'srcset']) {
      if (!e.hasAttribute(name)) continue;
      const value = e.getAttribute(name);
      if (name === 'srcset') value.split(',').forEach((part) => rawAttrs.push({ name, value: part.trim().split(/\s+/)[0] }));
      else rawAttrs.push({ name, value });
    }
  }
  const units = (sel) => [...document.querySelectorAll(sel)].map((e) => norm(e.textContent));
  const titleOf = (e) => e.tagName + (e.className ? '.' + e.className : '');
  const kidsOf = (sel) => { const e = document.querySelector(sel); return e ? [...e.children].map(titleOf) : null; };
  const topLevel = [...document.querySelector('main').children].map((e) => e.id || (e.querySelector('#start') ? 'start' : e.tagName));
  return {
    title: document.title,
    charset: document.characterSet,
    viewport: meta('meta[name="viewport"]'),
    robots: meta('meta[name="robots"]'),
    themeColor: meta('meta[name="theme-color"]'),
    description: meta('meta[name="description"]'),
    canonical: attr('link[rel="canonical"]', 'href'),
    icon: attr('link[rel="icon"]', 'href'),
    appleTouch: attr('link[rel="apple-touch-icon"]', 'href'),
    manifest: attr('link[rel="manifest"]', 'href'),
    stylesheets: [...document.querySelectorAll('link[rel="stylesheet"]')].map((l) => l.getAttribute('href')),
    scripts: [...document.querySelectorAll('script[src]')].map((s) => s.getAttribute('src')),
    inlineJs: [...document.querySelectorAll('script:not([src])')].some((s) => s.textContent.includes("classList.add('js')")),
    preloads: [...document.querySelectorAll('link[rel="preload"]')].map((l) => l.getAttribute('as') + ' ' + l.getAttribute('href')),
    og: { type: meta('meta[property="og:type"]'), url: meta('meta[property="og:url"]'), siteName: meta('meta[property="og:site_name"]'),
      locale: meta('meta[property="og:locale"]'), title: meta('meta[property="og:title"]'), description: meta('meta[property="og:description"]'),
      image: meta('meta[property="og:image"]'), imageWidth: meta('meta[property="og:image:width"]'),
      imageHeight: meta('meta[property="og:image:height"]'), imageAlt: meta('meta[property="og:image:alt"]') },
    tw: { card: meta('meta[name="twitter:card"]'), title: meta('meta[name="twitter:title"]'), description: meta('meta[name="twitter:description"]'),
      image: meta('meta[name="twitter:image"]'), imageAlt: meta('meta[name="twitter:image:alt"]') },
    jsonld: document.querySelectorAll('script[type="application/ld+json"]').length,
    jsonldText: [...document.querySelectorAll('script[type="application/ld+json"]')].map((s) => s.textContent).join(' '),
    headings,
    outline: headings.map((h) => h.tag.toLowerCase() + ' ' + h.text),
    topLevel,
    sections: [...document.querySelectorAll('section[id], #programs')].map((e) => ({ id: e.id, cls: e.className, by: e.getAttribute('aria-labelledby') })),
    programsGroup: [...document.querySelectorAll('#programs > section')].map((s) => s.id + '|' + s.getAttribute('aria-labelledby')),
    labelledby: [...document.querySelectorAll('[aria-labelledby]')].map((e) => [e.getAttribute('aria-labelledby'), !!document.getElementById(e.getAttribute('aria-labelledby'))]),
    ids: [...document.querySelectorAll('[id]')].map((e) => e.id),
    hasTop: !!document.getElementById('top'),
    hasStart: !!document.getElementById('start'),
    headerMarkup: chrome('header'),
    footerMarkup: chrome('footer'),
    currentLinks: [...document.querySelectorAll('header [aria-current]')].map((a) => ({ text: norm(a.textContent), href: a.getAttribute('href'), value: a.getAttribute('aria-current') })),
    currentAnywhere: document.querySelectorAll('[aria-current]').length,
    menuLinks: [...document.querySelectorAll('.site-nav a')].map((a) => [norm(a.textContent), a.getAttribute('href')]),
    brand: attr('.site-header__brand', 'href'),
    quickLinks: [...document.querySelectorAll('footer a')].map((a) => [norm(a.textContent), a.getAttribute('href')])
      .filter(([, href]) => (href.startsWith('/') || href === '#top') && !href.includes('#start')),
    trialLinks: [...document.querySelectorAll('header a, footer a')].filter((a) => norm(a.textContent) === 'Book a Trial Session').map((a) => a.getAttribute('href')),
    backToTop: document.querySelectorAll('footer a[href="#top"]').length,
    formLinks: [...document.querySelectorAll('a[href]')].map((a) => ({ text: norm(a.textContent), href: a.getAttribute('href'),
      prefill: a.getAttribute('data-prefill-interest'), message: a.hasAttribute('data-message-us') })),
    hrefs: [...document.querySelectorAll('a[href]')].map((a) => a.href),
    rawAttrs,
    bodyWords: norm(body.textContent),
    ownerText: owner ? norm(owner.textContent) : null,
    allTexts: [...new Set([...document.querySelectorAll('body *')].map((e) => norm(e.textContent)))],
    units: {
      fit: units('#home-fit .split__intro > *, #home-fit .fit__facts li'),
      programs: units('#home-programs .split__intro > *, #home-programs .rows__item h3, #home-programs .programs__format'),
      story: units('#home-story .split__intro > p.lead'),
      storyCards: units('#home-story .home__story > li.story'),
      testimonialCards: units('#testimonials .testimonials__list > li.story'),
    },
    structure: {
      fitClass: document.querySelector('#home-fit') && document.querySelector('#home-fit').className,
      fitBy: attr('#home-fit', 'aria-labelledby'),
      fitIntro: kidsOf('#home-fit .split__intro'),
      fitBody: kidsOf('#home-fit .split__body'),
      fitFacts: kidsOf('#home-fit .fit__facts'),
      progClass: document.querySelector('#home-programs') && document.querySelector('#home-programs').className,
      progBy: attr('#home-programs', 'aria-labelledby'),
      progIntro: kidsOf('#home-programs .split__intro'),
      progBody: kidsOf('#home-programs .split__body'),
      progRows: [...document.querySelectorAll('#home-programs .rows__item')].map((li) => [...li.children].map(titleOf).join(' ')),
      storyClass: document.querySelector('#home-story') && document.querySelector('#home-story').className,
      storyBy: attr('#home-story', 'aria-labelledby'),
      storyIntro: kidsOf('#home-story .split__intro'),
      storyBody: kidsOf('#home-story .split__body'),
      storyCards: document.querySelectorAll('#home-story .home__story > li.story').length,
    },
  };
}

// Caches one page's snapshot (see SNAP) and its log, read at 1440 wide.
const snaps = {};
async function snap(browser, p) {
  if (!snaps[p.path]) {
    snaps[p.path] = await run(browser, { path: p.path }, async ({ page, response, log }) => ({
      status: response.status(),
      log,
      d: await page.evaluate(SNAP),
    }));
  }
  return snaps[p.path];
}

const FONT = 'Archivo, system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
const SHARED = {
  charset: 'UTF-8', viewport: 'width=device-width, initial-scale=1', robots: 'index, follow', themeColor: '#ffffff',
  icon: '/favicon.ico', appleTouch: '/apple-touch-icon.png', manifest: '/site.webmanifest',
  ogType: 'website', ogSiteName: 'Bounce Back Fitness', ogLocale: 'en_US',
  ogImage: 'https://bouncebackfit.com/assets/img/og-image.jpg', ogImageWidth: '1200', ogImageHeight: '630',
  ogImageAlt: 'Bounce Back Fitness – Corrective and Functional Training',
  twCard: 'summary_large_image', twImage: 'https://bouncebackfit.com/assets/img/og-image.jpg',
  twImageAlt: 'Bounce Back Fitness – Corrective and Functional Training',
};
const FONT_PRELOAD = 'font /assets/fonts/archivo-var.woff2';
const HERO_PRELOAD = 'image /assets/img/hero-1920.webp';

// Type styles and sizes of five blocks that this part does not change (P3-79 rule 5). Each row: selector, width, height,
// font-size, font-weight, line-height, letter-spacing, colour, text-transform, text-align. Sizes are the boxes'
// own widths and heights; the tolerance is 0.6px. Page: where the block is on the site.
const BLOCKS = [
  { name: 'hero title', page: '/', at: {
    390: [['h1.hero__title', 350, 166.69, '58.5px', '900', '55.575px', '-0.585px', 'rgb(255, 255, 255)', 'uppercase', 'start']],
    1440: [['h1.hero__title', 1136, 182.38, '96px', '900', '91.2px', '-0.96px', 'rgb(255, 255, 255)', 'uppercase', 'start']],
  } },
  { name: '30+ Fit section', page: '/programs/', at: {
    390: [
      ['#thirty-plus-fit', 390, 1095.33, '17px', '400', '27.2px', 'normal', 'rgb(10, 10, 10)', 'none', 'start'],
      ['.fit__title', 350, 40, '40px', '900', '40px', '-0.4px', 'rgb(10, 10, 10)', 'uppercase', 'start'],
      ['.fit__title + .lead', 350, 57, '19px', '400', '28.5px', 'normal', 'rgb(75, 85, 99)', 'none', 'start'],
      ['.fit__facts li:first-child', 350, 52.19, '17px', '400', '27.2px', 'normal', 'rgb(10, 10, 10)', 'none', 'start'],
      ['.prices__row dt', 304.2, 27.19, '17px', '400', '27.2px', 'normal', 'rgb(10, 10, 10)', 'none', 'start'],
      ['.prices__row dd', 29.8, 27.19, '17px', '700', '27.2px', 'normal', 'rgb(10, 10, 10)', 'none', 'start'],
      ['.fit__cta .btn', 226.27, 48, '15px', '800', '18px', '0.3px', 'rgb(10, 10, 10)', 'uppercase', 'start'],
    ],
    1440: [
      ['#thirty-plus-fit', 1440, 774.39, '17px', '400', '27.2px', 'normal', 'rgb(10, 10, 10)', 'none', 'start'],
      ['.fit__title', 450, 72, '72px', '900', '72px', '-0.72px', 'rgb(10, 10, 10)', 'uppercase', 'start'],
      ['.fit__title + .lead', 450, 60, '20px', '400', '30px', 'normal', 'rgb(75, 85, 99)', 'none', 'start'],
      ['.fit__facts li:first-child', 450, 52.19, '17px', '400', '27.2px', 'normal', 'rgb(10, 10, 10)', 'none', 'start'],
      ['.prices__row dt', 502.2, 27.19, '17px', '400', '27.2px', 'normal', 'rgb(10, 10, 10)', 'none', 'start'],
      ['.prices__row dd', 29.8, 27.19, '17px', '700', '27.2px', 'normal', 'rgb(10, 10, 10)', 'none', 'start'],
      ['.fit__cta .btn', 226.27, 48, '15px', '800', '18px', '0.3px', 'rgb(10, 10, 10)', 'uppercase', 'start'],
    ],
  } },
  { name: 'first program entry', page: '/programs/', at: {
    390: [
      ['.programs__item:first-child', 350, 559.36, '17px', '400', '27.2px', 'normal', 'rgb(10, 10, 10)', 'none', 'start'],
      ['.programs__item:first-child h3', 350, 21.59, '18px', '800', '21.6px', '0.18px', 'rgb(10, 10, 10)', 'uppercase', 'start'],
      ['.programs__format', 350, 16.89, '13px', '700', '16.9px', '1.04px', 'rgb(75, 85, 99)', 'uppercase', 'start'],
      ['.programs__item:first-child .prices__row dt', 294.05, 27.19, '17px', '400', '27.2px', 'normal', 'rgb(10, 10, 10)', 'none', 'start'],
      ['.programs__item:first-child .prices__row dd', 39.95, 27.19, '17px', '700', '27.2px', 'normal', 'rgb(10, 10, 10)', 'none', 'start'],
    ],
    1440: [
      ['.programs__item:first-child', 548, 507.39, '17px', '400', '27.2px', 'normal', 'rgb(10, 10, 10)', 'none', 'start'],
      ['.programs__item:first-child h3', 548, 24, '20px', '800', '24px', '0.2px', 'rgb(10, 10, 10)', 'uppercase', 'start'],
      ['.programs__format', 479.56, 16.89, '13px', '700', '16.9px', '1.04px', 'rgb(75, 85, 99)', 'uppercase', 'start'],
      ['.programs__item:first-child .prices__row dt', 492.05, 27.19, '17px', '400', '27.2px', 'normal', 'rgb(10, 10, 10)', 'none', 'start'],
      ['.programs__item:first-child .prices__row dd', 39.95, 27.19, '17px', '700', '27.2px', 'normal', 'rgb(10, 10, 10)', 'none', 'start'],
    ],
  } },
  { name: 'about owner block', page: '/about/', at: {
    390: [
      ['.about__owner', 350, 471.8, '17px', '400', '27.2px', 'normal', 'rgb(255, 255, 255)', 'none', 'start'],
      ['.about__owner > :first-child', 350, 21.59, '18px', '800', '21.6px', '0.18px', 'rgb(255, 255, 255)', 'uppercase', 'start'],
      ['.about__owner .label', 350, 16.89, '13px', '700', '16.9px', '1.04px', 'rgb(184, 189, 184)', 'uppercase', 'start'],
      ['.about__quote .lead', 350, 57, '19px', '400', '28.5px', 'normal', 'rgb(184, 189, 184)', 'none', 'start'],
      ['.about__credits li', 350, 79.38, '17px', '400', '27.2px', 'normal', 'rgb(255, 255, 255)', 'none', 'start'],
    ],
    1440: [
      ['.about__owner', 548, 392.83, '17px', '400', '27.2px', 'normal', 'rgb(255, 255, 255)', 'none', 'start'],
      ['.about__owner > :first-child', 548, 24, '20px', '800', '24px', '0.2px', 'rgb(255, 255, 255)', 'uppercase', 'start'],
      ['.about__owner .label', 479.56, 16.89, '13px', '700', '16.9px', '1.04px', 'rgb(184, 189, 184)', 'uppercase', 'start'],
      ['.about__quote .lead', 548, 30, '20px', '400', '30px', 'normal', 'rgb(184, 189, 184)', 'none', 'start'],
      ['.about__credits li', 548, 52.19, '17px', '400', '27.2px', 'normal', 'rgb(255, 255, 255)', 'none', 'start'],
    ],
  } },
  { name: 'contact details', page: '/contact/', at: {
    390: [
      ['.contact__details', 350, 763.14, '17px', '400', '27.2px', 'normal', 'rgb(10, 10, 10)', 'none', 'start'],
      ['.contact__row dt', 350, 16.89, '13px', '700', '16.9px', '1.04px', 'rgb(10, 10, 10)', 'uppercase', 'start'],
      ['.contact__row dd a', 118.2, 47.78, '17px', '400', '27.2px', 'normal', 'rgb(10, 10, 10)', 'none', 'start'],
      ['.contact__row', 350, 85.08, '17px', '400', '27.2px', 'normal', 'rgb(10, 10, 10)', 'none', 'start'],
    ],
    1440: [
      ['.contact__details', 450, 739.14, '17px', '400', '27.2px', 'normal', 'rgb(10, 10, 10)', 'none', 'start'],
      ['.contact__row dt', 450, 16.89, '13px', '700', '16.9px', '1.04px', 'rgb(10, 10, 10)', 'uppercase', 'start'],
      ['.contact__row dd a', 118.2, 47.78, '17px', '400', '27.2px', 'normal', 'rgb(10, 10, 10)', 'none', 'start'],
      ['.contact__row', 450, 85.08, '17px', '400', '27.2px', 'normal', 'rgb(10, 10, 10)', 'none', 'start'],
    ],
  } },
];

// Headings that take a higher level (P3-84): their look must stay the same. Each row: label, page, selector, index, the
// tag the spec gives, then [font-size, weight, line-height, letter-spacing, colour, case, margin-top, margin-bottom]
// at 390 and at 1440.
const HEADS = [
  ['story 1', '/testimonials/', '#testimonials .story__theme', 0, 'H2', ['18px', '800', '21.6px', '0.18px', 'rgb(10, 10, 10)', 'uppercase', '0px', '16px'], ['20px', '800', '24px', '0.2px', 'rgb(10, 10, 10)', 'uppercase', '0px', '16px']],
  ['story 2', '/testimonials/', '#testimonials .story__theme', 1, 'H2', ['18px', '800', '21.6px', '0.18px', 'rgb(10, 10, 10)', 'uppercase', '0px', '16px'], ['20px', '800', '24px', '0.2px', 'rgb(10, 10, 10)', 'uppercase', '0px', '16px']],
  ['story 3', '/testimonials/', '#testimonials .story__theme', 2, 'H2', ['18px', '800', '21.6px', '0.18px', 'rgb(10, 10, 10)', 'uppercase', '0px', '16px'], ['20px', '800', '24px', '0.2px', 'rgb(10, 10, 10)', 'uppercase', '0px', '16px']],
  ['story 4', '/testimonials/', '#testimonials .story__theme', 3, 'H2', ['18px', '800', '21.6px', '0.18px', 'rgb(10, 10, 10)', 'uppercase', '0px', '16px'], ['20px', '800', '24px', '0.2px', 'rgb(10, 10, 10)', 'uppercase', '0px', '16px']],
  ['Our Mission', '/about/', '.about__mission > :first-child', 0, 'H2', ['18px', '800', '21.6px', '0.18px', 'rgb(255, 255, 255)', 'uppercase', '0px', '16px'], ['20px', '800', '24px', '0.2px', 'rgb(255, 255, 255)', 'uppercase', '0px', '16px']],
  ['Phillip Clermont', '/about/', '.about__owner > :first-child', 0, 'H2', ['18px', '800', '21.6px', '0.18px', 'rgb(255, 255, 255)', 'uppercase', '0px', '12px'], ['20px', '800', '24px', '0.2px', 'rgb(255, 255, 255)', 'uppercase', '0px', '12px']],
  ['Message sent', '/contact/', '.contact__status > :first-child', 0, 'H2', ['18px', '800', '21.6px', '0.18px', 'rgb(10, 10, 10)', 'uppercase', '0px', '12px'], ['20px', '800', '24px', '0.2px', 'rgb(10, 10, 10)', 'uppercase', '0px', '12px']],
  ['What you sent', '/contact/', '.contact__sent-title', 0, 'H3', ['13px', '700', '16.9px', '1.04px', 'rgb(10, 10, 10)', 'uppercase', '32px', '12px'], ['13px', '700', '16.9px', '1.04px', 'rgb(10, 10, 10)', 'uppercase', '32px', '12px']],
  ['pros row 1', '/professionals/', '#professionals .h3', 0, 'H2', ['18px', '800', '21.6px', '0.18px', 'rgb(10, 10, 10)', 'uppercase', '0px', '12px'], ['20px', '800', '24px', '0.2px', 'rgb(10, 10, 10)', 'uppercase', '0px', '12px']],
  ['pros row 2', '/professionals/', '#professionals .h3', 1, 'H2', ['18px', '800', '21.6px', '0.18px', 'rgb(10, 10, 10)', 'uppercase', '0px', '12px'], ['20px', '800', '24px', '0.2px', 'rgb(10, 10, 10)', 'uppercase', '0px', '12px']],
];

// The question row of the trial panel, its three cells: [left, top, width, height] relative to the row (P3-85).
const TRIAL_QUESTION = {
  1200: [[0, 29.55, 148.91, 16.89], [180.28, 16, 151.06, 44], [362.7, 16, 147.3, 44]],
  1280: [[0, 29.55, 148.91, 16.89], [183.69, 16, 151.06, 44], [369.52, 16, 147.3, 44]],
  1440: [[0, 29.55, 148.91, 16.89], [183.28, 16, 151.06, 44], [368.7, 16, 147.3, 44]],
};

// Form links from pages without the form (P3-85, P3-86). A link with `absent` must not carry those attributes.
// A link with `attr` carries the attribute with that value (on /contact/ the prefill links keep their data attributes).
const FORM_LINKS = [
  { page: '/', text: 'Ask about 30+ Fit trial week', href: '/contact/?interest=30%2B%20Fit#contact-form', absent: ['prefill', 'message'] },
  { page: '/', text: 'Message us', href: '/contact/#contact-form', absent: ['prefill', 'message'] },
  { page: '/', text: 'See 30+ Fit and prices', href: '/programs/#thirty-plus-fit', absent: ['prefill', 'message'] },
  { page: '/', text: 'View Programs', href: '/programs/', absent: ['prefill', 'message'] },
  { page: '/programs/', text: 'Ask about 30+ Fit', href: '/contact/?interest=30%2B%20Fit#contact-form', absent: ['prefill', 'message'] },
  { page: '/programs/', text: 'Ask about Team Training', href: '/contact/?interest=Team%20Training#contact-form', absent: ['prefill', 'message'] },
  { page: '/programs/', text: 'Ask about 30+ Fit trial week', href: '/contact/?interest=30%2B%20Fit#contact-form', absent: ['prefill', 'message'] },
  { page: '/programs/', text: 'Message us', href: '/contact/#contact-form', absent: ['prefill', 'message'] },
  { page: '/testimonials/', text: 'Ask about 30+ Fit trial week', href: '/contact/?interest=30%2B%20Fit#contact-form', absent: ['prefill', 'message'] },
  { page: '/testimonials/', text: 'Message us', href: '/contact/#contact-form', absent: ['prefill', 'message'] },
  { page: '/about/', text: 'Ask about 30+ Fit trial week', href: '/contact/?interest=30%2B%20Fit#contact-form', absent: ['prefill', 'message'] },
  { page: '/about/', text: 'Message us', href: '/contact/#contact-form', absent: ['prefill', 'message'] },
  { page: '/professionals/', text: 'Ask about referrals or certification', href: '/contact/?interest=Professional%20referrals%20or%20BBF%20certification#contact-form', absent: ['prefill', 'message'] },
  { page: '/contact/', text: 'Ask about 30+ Fit trial week', href: '#contact-form', attr: { prefill: '30+ Fit' } },
  { page: '/contact/', text: 'Message us', href: '#contact-form', attr: { message: true } },
];

// Words that must not be on any page or in its structured data (P3-67). Matched without regard to case.
const BANNED = ['20%', 'First 20 members', 'patent', 'CrossFit', 'Les Mills', 'GameChanger', 'Factory Fitness', 'bonus', 'wristband', 'August', 'September'];

// The checks.
const checks = [
  ['P3-80 the six pages and 404.html answer 200', async (browser) => {
    for (const p of ALL) {
      const s = await snap(browser, p);
      assert(s.status === 200, `${p.path} answered ${s.status}`);
    }
  }],

  ['P3-80 each page has exactly one h1, with the text the table gives', async (browser) => {
    for (const p of ALL) {
      const s = await snap(browser, p);
      const h1s = s.d.headings.filter((h) => h.tag === 'H1');
      assert(h1s.length === 1, `${p.path}: ${h1s.length} h1`);
      assert(h1s[0].text === p.h1, `${p.path}: h1 is "${h1s[0].text}", want "${p.h1}"`);
    }
  }],

  ['P3-80 P3-84 P3-83 the heading outline of each page: tags and words', async (browser) => {
    for (const p of ALL) {
      const s = await snap(browser, p);
      const want = OUTLINE[p.path].join(' | ');
      const got = s.d.outline.join(' | ');
      assert(got === want, `${p.path}\n     got:  ${got}\n     want: ${want}`);
    }
  }],

  ['P3-84 no heading level is skipped, and the first heading is the h1, on every page', async (browser) => {
    for (const p of ALL) {
      const s = await snap(browser, p);
      let prev = 0;
      s.d.headings.forEach((h, i) => {
        if (i === 0) assert(h.level === 1, `${p.path}: first heading is ${h.tag}`);
        else assert(h.level <= prev + 1, `${p.path}: ${h.tag} "${h.text}" follows h${prev}`);
        prev = h.level;
      });
    }
  }],

  ['P3-80 main holds the sections in order, the trial section last; the group and the white sections as given', async (browser) => {
    for (const p of PAGES) {
      const s = await snap(browser, p);
      assert(JSON.stringify(s.d.topLevel) === JSON.stringify(p.main), `${p.path}: main holds ${s.d.topLevel.join(',')}, want ${p.main.join(',')}`);
      assert(s.d.hasStart === p.trial, `${p.path}: #start ${s.d.hasStart ? 'present' : 'missing'}`);
    }
    const prog = await snap(browser, PAGES[1]);
    assert(JSON.stringify(prog.d.programsGroup) === JSON.stringify(['thirty-plus-fit|fit-title', '|programs-title']),
      `programs group sections: ${prog.d.programsGroup.join(', ')}`);
    const about = await snap(browser, PAGES[3]);
    const how = about.d.sections.find((e) => e.id === 'how-we-train');
    assert(how && how.cls === 'section', `#how-we-train class is "${how && how.cls}", want "section"`);
    const pros = await snap(browser, PAGES[5]);
    const pr = pros.d.sections.find((e) => e.id === 'professionals');
    assert(pr && pr.cls === 'section', `#professionals class is "${pr && pr.cls}", want "section"`);
  }],

  ['P3-80 P3-83 sections keep their aria-labelledby, and every target exists on its page', async (browser) => {
    for (const p of ALL) {
      const s = await snap(browser, p);
      const missing = s.d.labelledby.filter(([, ok]) => !ok).map(([id]) => id);
      assert(missing.length === 0, `${p.path}: aria-labelledby to missing ids ${missing.join(', ')}`);
    }
    const home = await snap(browser, PAGES[0]);
    const want = { 'home-fit': 'home-fit-title', 'home-programs': 'home-programs-title', 'home-story': 'home-story-title' };
    for (const [id, by] of Object.entries(want)) {
      const sec = home.d.sections.find((e) => e.id === id);
      assert(sec && sec.by === by, `#${id} aria-labelledby is "${sec && sec.by}", want "${by}"`);
    }
  }],

  ['P3-87 title, description, canonical and the social copies of each page', async (browser) => {
    for (const p of PAGES) {
      const s = await snap(browser, p);
      const d = s.d;
      assert(d.title === p.title, `${p.path}: title "${d.title}"`);
      assert(d.description === p.description, `${p.path}: description "${d.description}"`);
      assert(d.canonical === p.canonical, `${p.path}: canonical ${d.canonical}`);
      assert(d.og.url === p.canonical, `${p.path}: og:url ${d.og.url}`);
      const ogTitle = p.home ? p.ogTitle : p.title;
      const ogDesc = p.home ? p.ogDescription : p.description;
      const twTitle = p.home ? p.twTitle : p.title;
      const twDesc = p.home ? p.twDescription : p.description;
      assert(d.og.title === ogTitle, `${p.path}: og:title "${d.og.title}"`);
      assert(d.og.description === ogDesc, `${p.path}: og:description "${d.og.description}"`);
      assert(d.tw.title === twTitle, `${p.path}: twitter:title "${d.tw.title}"`);
      assert(d.tw.description === twDesc, `${p.path}: twitter:description "${d.tw.description}"`);
    }
  }],

  ['P3-87 titles, descriptions and canonicals are all different across the six pages', async (browser) => {
    const titles = new Set(), descs = new Set(), canon = new Set();
    for (const p of PAGES) {
      const d = (await snap(browser, p)).d;
      titles.add(d.title); descs.add(d.description); canon.add(d.canonical);
    }
    assert(titles.size === 6, `${titles.size} different titles`);
    assert(descs.size === 6, `${descs.size} different descriptions`);
    assert(canon.size === 6, `${canon.size} different canonicals`);
  }],

  ['P3-87 the shared head parts are the same on the six pages; the 404 page keeps its own head', async (browser) => {
    for (const p of PAGES) {
      const d = (await snap(browser, p)).d;
      const got = {
        charset: d.charset, viewport: d.viewport, robots: d.robots, themeColor: d.themeColor, icon: d.icon,
        appleTouch: d.appleTouch, manifest: d.manifest, ogType: d.og.type, ogSiteName: d.og.siteName, ogLocale: d.og.locale,
        ogImage: d.og.image, ogImageWidth: d.og.imageWidth, ogImageHeight: d.og.imageHeight, ogImageAlt: d.og.imageAlt,
        twCard: d.tw.card, twImage: d.tw.image, twImageAlt: d.tw.imageAlt,
      };
      for (const [k, v] of Object.entries(SHARED)) assert(got[k] === v, `${p.path}: ${k} is "${got[k]}", want "${v}"`);
      assert(d.stylesheets.includes('/css/styles.css'), `${p.path}: no /css/styles.css`);
      assert(d.scripts.includes('/js/main.js'), `${p.path}: no /js/main.js`);
      assert(d.inlineJs, `${p.path}: no js class script`);
      assert(d.preloads.includes(FONT_PRELOAD), `${p.path}: no font preload`);
      const heroPreloads = d.preloads.filter((x) => x.startsWith('image '));
      assert(JSON.stringify(heroPreloads) === JSON.stringify(p.home ? [HERO_PRELOAD] : []), `${p.path}: image preloads ${heroPreloads.join(',')}`);
      assert(d.jsonld === (p.home ? 1 : 0), `${p.path}: ${d.jsonld} JSON-LD blocks`);
    }
    const nf = (await snap(browser, NOT_FOUND)).d;
    assert(nf.charset === 'UTF-8' && nf.viewport === SHARED.viewport && nf.themeColor === '#ffffff', '404.html: charset, viewport or theme colour');
    assert(nf.stylesheets.includes('/css/styles.css') && nf.scripts.includes('/js/main.js') && nf.preloads.includes(FONT_PRELOAD), '404.html: stylesheet, script or font preload missing');
  }],

  ['P3-81 every address is root-absolute, and an internal page address ends with a slash', async (browser) => {
    const bad = [];
    for (const p of ALL) {
      const s = await snap(browser, p);
      assert(s.d.rawAttrs.length > 0, `${p.path}: no addresses found`);
      for (const { name, value } of s.d.rawAttrs) {
        if (/^(mailto:|tel:|https:\/\/|http:\/\/|#)/.test(value)) continue;
        if (!value.startsWith('/') || value.startsWith('//')) { bad.push(`${p.path} ${name}="${value}"`); continue; }
        const file = value.split(/[?#]/)[0];
        if (!(file === '/' || file.endsWith('/') || /\.[A-Za-z0-9]+$/.test(file))) bad.push(`${p.path} ${name}="${value}"`);
      }
    }
    assert(bad.length === 0, bad.slice(0, 5).join('; '));
  }],

  ['P3-82 header and footer are the same markup on the six pages and the 404 page, apart from the three stated differences', async (browser) => {
    const base = (await snap(browser, PAGES[0])).d;
    for (const p of ALL) {
      const d = (await snap(browser, p)).d;
      assert(d.headerMarkup === base.headerMarkup, `${p.path}: header differs from the home page after the three differences`);
      assert(d.footerMarkup === base.footerMarkup, `${p.path}: footer differs from the home page after the three differences`);
    }
  }],

  ['P3-82 the three differences are exactly as stated on each page', async (browser) => {
    for (const p of ALL) {
      const d = (await snap(browser, p)).d;
      const label = p.path;
      if (p.current) {
        assert(d.currentLinks.length === 1, `${label}: ${d.currentLinks.length} current links`);
        const c = d.currentLinks[0];
        assert(c.text === p.current && c.href === p.path && c.value === 'page', `${label}: current link ${c.text} ${c.href} ${c.value}`);
      } else {
        assert(d.currentLinks.length === 0, `${label}: current link on a page with none`);
      }
      assert(d.currentAnywhere === d.currentLinks.length, `${label}: aria-current outside the header`);
      const wantStart = p.trial ? '#start' : '/#start';
      assert(d.trialLinks.length === 3, `${label}: ${d.trialLinks.length} trial links`);
      for (const h of d.trialLinks) assert(h === wantStart, `${label}: trial link to ${h}, want ${wantStart}`);
      assert(d.backToTop === (p === NOT_FOUND ? 0 : 1), `${label}: Back to top count ${d.backToTop}`);
    }
  }],

  ['P3-82 the brand link, the menu and the Quick Links go to the addresses of P3-81', async (browser) => {
    const menu = [['Programs', '/programs/'], ['Testimonials', '/testimonials/'], ['About', '/about/'], ['Contact', '/contact/']];
    for (const p of ALL) {
      const d = (await snap(browser, p)).d;
      assert(d.brand === '/', `${p.path}: brand goes to ${d.brand}`);
      const got = d.menuLinks.filter(([, h]) => !h.includes('#start'));
      assert(JSON.stringify(got) === JSON.stringify(menu), `${p.path}: menu ${JSON.stringify(got)}`);
      const quick = p === NOT_FOUND ? QUICK_LINKS.slice(0, 5) : QUICK_LINKS;
      assert(JSON.stringify(d.quickLinks) === JSON.stringify(quick), `${p.path}: Quick Links ${JSON.stringify(d.quickLinks)}`);
    }
  }],

  ['P3-82 the current page\'s menu link is underlined, in the header row at 1440 and in the menu panel at 390', async (browser) => {
    for (const p of PAGES.filter((x) => x.current)) {
      await run(browser, { path: p.path, width: 1440 }, async ({ page }) => {
        const css = await page.evaluate(() => {
          const a = document.querySelector('.site-nav__link[aria-current="page"]');
          const cs = getComputedStyle(a);
          return { line: cs.textDecorationLine, thick: cs.textDecorationThickness, offset: cs.textUnderlineOffset, size: cs.fontSize };
        });
        assert(css.line.includes('underline') && css.thick === '2px', `${p.path} 1440: ${css.line} ${css.thick}`);
        assert(Math.abs(parseFloat(css.offset) - 0.4 * parseFloat(css.size)) < 0.3, `${p.path} 1440: offset ${css.offset} at ${css.size}`);
      });
      await run(browser, { path: p.path, width: 390 }, async ({ page }) => {
        await page.click('button.nav-toggle');
        await sleep(200);
        const css = await page.evaluate(() => {
          const a = document.querySelector('.site-nav__link[aria-current="page"]');
          const cs = getComputedStyle(a);
          return { visible: a.getBoundingClientRect().width > 0, line: cs.textDecorationLine, thick: cs.textDecorationThickness, offset: cs.textUnderlineOffset, size: cs.fontSize };
        });
        assert(css.visible, `${p.path} 390: menu link not visible after opening the menu`);
        assert(css.line.includes('underline') && css.thick === '2px', `${p.path} 390: ${css.line} ${css.thick}`);
        assert(Math.abs(parseFloat(css.offset) - 0.4 * parseFloat(css.size)) < 0.3, `${p.path} 390: offset ${css.offset} at ${css.size}`);
      });
    }
  }],

  ['P3-83 the three home blocks: ids, classes, title tags, grid parts, lists and their links', async (browser) => {
    const s = (await snap(browser, PAGES[0])).d.structure;
    const want = {
      fitClass: 'section section--alt fit', fitBy: 'home-fit-title',
      fitIntro: ['P.label label--muted', 'H2.fit__title', 'P.lead'],
      fitBody: ['UL.fit__facts home__facts', 'DIV.fit__cta'],
      progClass: 'section', progBy: 'home-programs-title',
      progIntro: ['H2.section__title', 'P.lead'],
      progBody: ['UL.rows', 'P.pros__ask'],
      progRows: ['H3 P.label programs__format', 'H3 P.label programs__format', 'H3 P.label programs__format', 'H3 P.label programs__format'],
      storyClass: 'section section--alt', storyBy: 'home-story-title',
      storyIntro: ['P.lead', 'P.pros__ask'],
      storyBody: ['UL.testimonials__list home__story'],
      storyCards: 1,
    };
    assert(s.fitClass === want.fitClass, `#home-fit class "${s.fitClass}"`);
    assert(s.fitBy === want.fitBy, `#home-fit aria-labelledby "${s.fitBy}"`);
    assert(JSON.stringify(s.fitIntro) === JSON.stringify(want.fitIntro), `home 30+ Fit intro: ${s.fitIntro}`);
    assert(JSON.stringify(s.fitBody) === JSON.stringify(want.fitBody), `home 30+ Fit body: ${s.fitBody}`);
    assert(s.progClass === want.progClass, `#home-programs class "${s.progClass}"`);
    assert(s.progBy === want.progBy, `#home-programs aria-labelledby "${s.progBy}"`);
    assert(JSON.stringify(s.progIntro) === JSON.stringify(want.progIntro), `home programs intro: ${s.progIntro}`);
    assert(JSON.stringify(s.progBody) === JSON.stringify(want.progBody), `home programs body: ${s.progBody}`);
    assert(JSON.stringify(s.progRows) === JSON.stringify(want.progRows), `home program rows: ${s.progRows}`);
    assert(s.storyClass === want.storyClass, `#home-story class "${s.storyClass}"`);
    assert(s.storyBy === want.storyBy, `#home-story aria-labelledby "${s.storyBy}"`);
    assert(JSON.stringify(s.storyIntro) === JSON.stringify(want.storyIntro), `home story intro: ${s.storyIntro}`);
    assert(JSON.stringify(s.storyBody) === JSON.stringify(want.storyBody), `home story body: ${s.storyBody}`);
    assert(s.storyCards === 1, `home story holds ${s.storyCards} stories`);
    const links = await run(browser, { path: '/' }, async ({ page }) => page.evaluate(() => {
      const t = (sel) => { const e = document.querySelector(sel); return e ? [e.getAttribute('href'), norm(e.textContent)] : null; };
      function norm(x) { return x.replace(/\s+/g, ' ').trim(); }
      const titles = ['#home-fit-title', '#home-programs-title', '#home-story-title'].map((sel) => {
        const e = document.querySelector(sel);
        return e.tagName + ' ' + norm(e.textContent);
      });
      const grid = document.querySelector('#home-story .grid');
      const title = document.getElementById('home-story-title');
      return {
        titles,
        storyTitleAboveGrid: !!grid && !grid.contains(title) && !!(title.compareDocumentPosition(grid) & Node.DOCUMENT_POSITION_FOLLOWING),
        fitCta: t('#home-fit .fit__cta a'),
        progCta: t('#home-programs .pros__ask a'),
        storyCta: t('#home-story .pros__ask a'),
        heroView: t('#top a[href="/programs/"]'),
      };
    }));
    assert(JSON.stringify(links.titles) === JSON.stringify(['H2 30+ Fit', 'H2 Our Programs', 'H2 Client Testimonials']), `home block titles ${links.titles}`);
    assert(links.storyTitleAboveGrid, 'the home story title is not above its grid');
    assert(JSON.stringify(links.fitCta) === JSON.stringify(['/programs/#thirty-plus-fit', 'See 30+ Fit and prices']), `home 30+ Fit link ${links.fitCta}`);
    assert(JSON.stringify(links.progCta) === JSON.stringify(['/programs/', 'See all programs and prices']), `home programs link ${links.progCta}`);
    assert(JSON.stringify(links.storyCta) === JSON.stringify(['/testimonials/', 'See all testimonials']), `home story link ${links.storyCta}`);
    assert(JSON.stringify(links.heroView) === JSON.stringify(['/programs/', 'View Programs']), `hero link ${links.heroView}`);
  }],

  ['P3-83 the home blocks hold the same words as their pages, and the home story is the first story', async (browser) => {
    const home = (await snap(browser, PAGES[0])).d;
    const progs = (await snap(browser, PAGES[1])).d;
    const tests = (await snap(browser, PAGES[2])).d;
    assert(home.units.fit.length === 6 && home.units.programs.length === 10 && home.units.story.length === 1, 'home block words not found');
    for (const u of home.units.fit) assert(progs.allTexts.includes(u), `30+ Fit words not on /programs/: "${u}"`);
    for (const u of home.units.programs) assert(progs.allTexts.includes(u), `Our Programs words not on /programs/: "${u}"`);
    for (const u of home.units.story) assert(tests.allTexts.includes(u), `story lead not on /testimonials/: "${u}"`);
    assert(home.units.storyCards.length === 1, `home story cards: ${home.units.storyCards.length}`);
    assert(tests.units.testimonialCards.includes(home.units.storyCards[0]), 'the home story is not the first testimonial, word for word');
    assert(home.units.storyCards[0] === tests.units.testimonialCards[0], 'the home story is not the Dedication story');
  }],

  ['P3-86 links from other pages to the form: addresses, and the data attributes they keep or lose', async (browser) => {
    const bad = [];
    for (const want of FORM_LINKS) {
      const s = (await snap(browser, PAGES.find((p) => p.path === want.page))).d;
      const matches = s.formLinks.filter((a) => a.text === want.text);
      if (matches.length === 0) { bad.push(`${want.page} no link "${want.text}"`); continue; }
      for (const a of matches) {
        if (a.href !== want.href) bad.push(`${want.page} "${want.text}" href ${a.href}, want ${want.href}`);
        if (want.absent) {
          if (a.prefill !== null) bad.push(`${want.page} "${want.text}" keeps data-prefill-interest`);
          if (a.message) bad.push(`${want.page} "${want.text}" keeps data-message-us`);
        }
        if (want.attr && want.attr.prefill !== undefined && a.prefill !== want.attr.prefill) bad.push(`${want.page} "${want.text}" data-prefill-interest is ${a.prefill}`);
        if (want.attr && want.attr.message && !a.message) bad.push(`${want.page} "${want.text}" lost data-message-us`);
      }
    }
    assert(bad.length === 0, bad.join('; '));
  }],

  ['P3-86 a link to the form arrives with the form in view and the right box ticked', async (browser) => {
    const cases = [
      { width: 1440, from: '/programs/', href: '/contact/?interest=30%2B%20Fit#contact-form', ticked: ['30+ Fit'] },
      { width: 1440, from: '/programs/', href: '/contact/?interest=Team%20Training#contact-form', ticked: ['Team Training'] },
      { width: 1440, from: '/professionals/', href: '/contact/?interest=Professional%20referrals%20or%20BBF%20certification#contact-form', ticked: ['Professional referrals or BBF certification'] },
      { width: 1440, from: '/about/', href: '/contact/#contact-form', ticked: [] },
      { width: 1440, from: '/', href: '/contact/?interest=30%2B%20Fit#contact-form', ticked: ['30+ Fit'] },
      { width: 390, from: '/programs/', href: '/contact/?interest=30%2B%20Fit#contact-form', ticked: ['30+ Fit'] },
    ];
    for (const c of cases) {
      await run(browser, { path: c.from, width: c.width }, async ({ page }) => {
        await page.locator(`a[href="${c.href}"]`).first().click();
        await page.waitForURL((u) => u.pathname === '/contact/' && u.hash === '#contact-form');
        await page.waitForLoadState('load');
        await sleep(300);
        const st = await page.evaluate(() => {
          const r = document.getElementById('contact-form').getBoundingClientRect();
          const h = document.querySelector('.site-header').getBoundingClientRect();
          return {
            inView: r.top < innerHeight && r.bottom > h.bottom,
            ticked: [...document.querySelectorAll('input[name="interest"]:checked')].map((i) => i.value),
          };
        });
        const what = `${c.from} -> ${c.href} at ${c.width}`;
        assert(st.inView, `${what}: form not in view`);
        assert(JSON.stringify(st.ticked) === JSON.stringify(c.ticked), `${what}: ticked ${st.ticked.join(', ') || 'nothing'}`);
      });
    }
  }],

  ['P3-86 the address prefill ticks the boxes named in the address, nothing else, and moves nothing', async (browser) => {
    const cases = [
      { path: '/contact/?interest=Team%20Training&interest=Nonsense', ticked: ['Team Training'] },
      { path: '/contact/?interest=team%20training', ticked: [] },
      { path: '/contact/?interest=30%2B%20Fit&interest=Personal%20Training', ticked: ['30+ Fit', 'Personal Training'] },
      { path: '/contact/?interest=Professional%20referrals%20or%20BBF%20certification', ticked: ['Professional referrals or BBF certification'] },
    ];
    for (const c of cases) {
      await run(browser, { path: c.path }, async ({ page, log }) => {
        const st = await page.evaluate(() => ({
          ticked: [...document.querySelectorAll('input[name="interest"]:checked')].map((i) => i.value),
          activeIsBox: document.activeElement && document.activeElement.tagName === 'INPUT',
          scrollY: window.scrollY,
        }));
        assert(JSON.stringify(st.ticked) === JSON.stringify(c.ticked), `${c.path}: ticked ${st.ticked.join(', ') || 'nothing'}`);
        assert(!st.activeIsBox, `${c.path}: focus moved to a box`);
        assert(st.scrollY === 0, `${c.path}: scrolled to ${st.scrollY}`);
        assert(log.errors.length === 0, `${c.path}: ${log.errors[0]}`);
      });
    }
  }],

  ['P3-86 Back to top on each inner page goes to the top of the page', async (browser) => {
    for (const p of PAGES.slice(1)) {
      await run(browser, { path: p.path }, async ({ page }) => {
        await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
        await sleep(150);
        const before = await page.evaluate(() => window.scrollY);
        assert(before > 0, `${p.path}: page does not scroll`);
        await page.click('footer a[href="#top"]');
        await sleep(300);
        const st = await page.evaluate(() => ({ y: window.scrollY, hash: location.hash, hasTop: !!document.getElementById('top') }));
        assert(st.y === 0 && st.hash === '#top', `${p.path}: scrollY ${st.y}, hash ${st.hash}`);
        assert(!st.hasTop, `${p.path}: an element has the id top`);
      });
    }
  }],

  ['P3-84 the moved headings keep the h3 look at 390 and 1440', async (browser) => {
    const bad = [];
    for (const [label, pagePath, sel, index, tag, s390, s1440] of HEADS) {
      for (const [width, want] of [[390, s390], [1440, s1440]]) {
        await run(browser, { path: pagePath, width }, async ({ page }) => {
          const got = await page.evaluate(({ sel, index }) => {
            const el = document.querySelectorAll(sel)[index];
            if (!el) return null;
            const cs = getComputedStyle(el);
            return { tag: el.tagName, vals: [cs.fontSize, cs.fontWeight, cs.lineHeight, cs.letterSpacing, cs.color, cs.textTransform, cs.marginTop, cs.marginBottom] };
          }, { sel, index });
          if (!got) { bad.push(`${label} ${width}: no element for ${sel}`); return; }
          if (got.tag !== tag) bad.push(`${label}: tag ${got.tag}, want ${tag}`);
          const diff = want.map((v, i) => (v === got.vals[i] ? null : `${v} vs ${got.vals[i]}`)).filter(Boolean);
          if (diff.length) bad.push(`${label} ${width}: ${diff.join('; ')}`);
        });
      }
    }
    assert(bad.length === 0, bad.slice(0, 4).join(' | '));
  }],

  ['P3-79 rule 5 the five unchanged blocks keep their type styles and sizes at 390 and 1440', async (browser) => {
    const bad = [];
    for (const b of BLOCKS) {
      for (const width of [390, 1440]) {
        await run(browser, { path: b.page, width }, async ({ page }) => {
          const got = await page.evaluate((rows) => rows.map(([sel]) => {
            const el = document.querySelector(sel);
            if (!el) return null;
            const r = el.getBoundingClientRect();
            const cs = getComputedStyle(el);
            return [r.width, r.height, cs.fontFamily, cs.fontSize, cs.fontWeight, cs.lineHeight, cs.letterSpacing, cs.color, cs.textTransform, cs.textAlign];
          }), b.at[width]);
          b.at[width].forEach((exp, i) => {
            const g = got[i];
            const where = `${b.name} ${width} ${exp[0]}`;
            if (!g) { bad.push(`${where}: missing`); return; }
            if (Math.abs(g[0] - exp[1]) > 0.6 || Math.abs(g[1] - exp[2]) > 0.6) bad.push(`${where}: box ${g[0].toFixed(2)}x${g[1].toFixed(2)}, want ${exp[1]}x${exp[2]}`);
            if (g[2] !== FONT) bad.push(`${where}: font family ${g[2]}`);
            const names = ['font-size', 'font-weight', 'line-height', 'letter-spacing', 'color', 'text-transform', 'text-align'];
            for (let k = 0; k < names.length; k++) {
              if (g[3 + k] !== exp[3 + k]) bad.push(`${where}: ${names[k]} ${g[3 + k]}, want ${exp[3 + k]}`);
            }
          });
        });
      }
    }
    assert(bad.length === 0, bad.slice(0, 4).join(' | '));
  }],

  ['P3-85 the trial panel rows fit inside the row and the panel from 64rem to 75rem, and at 75rem and wider', async (browser) => {
    const bad = [];
    for (const p of ['/', '/contact/']) {
      for (const width of [1024, 1100, 1180, 1199, 1280, 1440]) {
        await run(browser, { path: p, width }, async ({ page }) => {
          const rows = await page.evaluate(() => {
            const panel = document.getElementById('start').getBoundingClientRect();
            return [...document.querySelectorAll('#start .start__row')].map((row) => {
              const rr = row.getBoundingClientRect();
              const outside = [...row.querySelectorAll('*')]
                .filter((k) => !k.closest('.visually-hidden') && k.getBoundingClientRect().width > 0)
                .filter((k) => { const r = k.getBoundingClientRect(); return r.left < rr.left - 0.5 || r.right > rr.right + 0.5; })
                .map((k) => k.tagName.toLowerCase());
              const cells = [...row.children].map((c) => c.getBoundingClientRect());
              const touching = [];
              for (let i = 0; i + 1 < cells.length; i++) {
                if (Math.abs(cells[i].top - cells[i + 1].top) < 1 && cells[i].right > cells[i + 1].left + 0.5) touching.push(i);
              }
              return { outside: outside.length, touching: touching.length, inPanel: rr.left >= panel.left - 0.5 && rr.right <= panel.right + 0.5 };
            });
          });
          if (rows.length !== 3) bad.push(`${p} ${width}: ${rows.length} trial rows, want 3`);
          rows.forEach((r, i) => {
            if (r.outside || r.touching || !r.inPanel) bad.push(`${p} ${width} row ${i + 1}: outside ${r.outside}, touching ${r.touching}, inPanel ${r.inPanel}`);
          });
        });
      }
    }
    assert(bad.length === 0, bad.slice(0, 5).join(' | '));
  }],

  ['P3-85 the trial question row keeps its layout at 1200, 1280 and 1440', async (browser) => {
    const bad = [];
    for (const [width, want] of Object.entries(TRIAL_QUESTION)) {
      await run(browser, { path: '/', width: +width }, async ({ page }) => {
        const got = await page.evaluate(() => {
          const row = document.querySelector('#start .start__row:last-child');
          const rr = row.getBoundingClientRect();
          return [...row.children].map((c) => {
            const r = c.getBoundingClientRect();
            return [r.left - rr.left, r.top - rr.top, r.width, r.height];
          });
        });
        want.forEach((cell, i) => {
          cell.forEach((v, k) => {
            if (!got[i] || Math.abs(got[i][k] - v) > 0.6) bad.push(`${width} cell ${i + 1}: ${got[i] ? got[i].map((x) => x.toFixed(2)).join(' ') : 'missing'} vs ${cell.join(' ')}`);
          });
        });
      });
    }
    assert(bad.length === 0, bad.slice(0, 4).join(' | '));
  }],

  ['P3-88 sitemap.xml lists the six addresses, each with lastmod 2026-12-04', async () => {
    const xml = fs.readFileSync(path.join(SITE_ROOT, 'sitemap.xml'), 'utf8');
    const urls = [...xml.matchAll(/<url>\s*<loc>([^<]+)<\/loc>\s*<lastmod>([^<]+)<\/lastmod>\s*<\/url>/g)].map((m) => [m[1], m[2]]);
    const want = PAGES.map((p) => ['https://bouncebackfit.com' + p.path, '2026-12-04']);
    assert(JSON.stringify(urls) === JSON.stringify(want), `sitemap entries: ${JSON.stringify(urls)}`);
  }],

  ['P3-67 none of the banned words is on any page, in its text or its structured data; the owner block has no "physical therapist"', async (browser) => {
    const hits = [];
    for (const p of ALL) {
      const d = (await snap(browser, p)).d;
      const text = (d.bodyWords + ' ' + d.jsonldText).toLowerCase();
      for (const w of BANNED) if (text.includes(w.toLowerCase())) hits.push(`${p.path}: ${w}`);
      if (d.ownerText && d.ownerText.toLowerCase().includes('physical therapist')) hits.push(`${p.path}: owner block`);
    }
    assert(hits.length === 0, hits.join('; '));
  }],

  ['P3-88 every page loads with no script error and no failed request on this site', async (browser) => {
    const bad = [];
    for (const p of ALL) {
      const s = await snap(browser, p);
      for (const e of s.log.errors) bad.push(`${p.path}: ${e}`);
      for (const r of s.log.badResponses) bad.push(`${p.path}: ${r}`);
    }
    assert(bad.length === 0, bad.slice(0, 4).join('; '));
  }],

  ['P3-89 every internal link leads to a page that answers and to an id that exists', async (browser) => {
    const targets = new Map();  // page address -> set of fragments
    for (const p of ALL) {
      const d = (await snap(browser, p)).d;
      assert(d.hrefs.length > 0, `${p.path}: no links found`);
      for (const href of d.hrefs) {
        const u = new URL(href);
        if (u.origin !== ORIGIN) continue;
        if (!targets.has(u.pathname)) targets.set(u.pathname, new Set());
        if (u.hash) targets.get(u.pathname).add(u.hash.slice(1));
      }
    }
    for (const p of PAGES) assert(targets.has(p.path), `no link reaches ${p.path}`);
    const bad = [];
    for (const [target, hashes] of targets) {
      const tp = ALL.find((p) => p.path === target);
      if (!tp) { bad.push(`${target} is not a page of the site`); continue; }
      const s = await snap(browser, tp);
      if (s.status !== 200) bad.push(`${target} answered ${s.status}`);
      for (const h of hashes) {
        // #top is the top of the page; browsers take it when no element has the id (P3-82).
        if (h === 'top' && target !== '/') continue;
        if (!s.d.ids.includes(h)) bad.push(`${target}#${h} has no such id`);
      }
    }
    assert(bad.length === 0, bad.join('; '));
  }],

  ['P3-89 no page scrolls sideways at 320, 390, 768, 1024 or 1440 wide', async (browser) => {
    const bad = [];
    for (const p of ALL) {
      for (const width of [320, 390, 768, 1024, 1440]) {
        await run(browser, { path: p.path, width }, async ({ page }) => {
          const st = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, cw: document.documentElement.clientWidth }));
          if (st.sw > st.cw) bad.push(`${p.path} at ${width}: ${st.sw} > ${st.cw}`);
        });
      }
    }
    assert(bad.length === 0, bad.join('; '));
  }],

  ['P3-90 header at every width: the logo keeps its size, the name shows from 48rem on one line, and nothing overlaps or leaves the screen (16px and 24px text, with and without JavaScript)', async (browser) => {
    const widthsOf = (from, to, extra) => [...new Set([...extra, ...Array.from({ length: Math.floor((to - from) / 8) + 1 }, (_, i) => from + 8 * i)])];
    const w16 = widthsOf(320, 1440, [479, 480, 767, 768, 1023, 1024]);
    const w24 = widthsOf(320, 1600, [719, 720, 1151, 1152, 1535, 1536]);
    const cases = [
      { path: '/', fontSize: 16, js: true, widths: w16 },
      { path: '/programs/', fontSize: 16, js: true, widths: w16 },
      { path: '/404.html', fontSize: 16, js: true, widths: w16 },
      { path: '/', fontSize: 24, js: true, widths: w24 },
      { path: '/', fontSize: 16, js: false, widths: w16 },
    ];
    // One read of the header at the current width: numbers only, the box of each row item with its centre line.
    const measure = () => {
      const cs = (el) => getComputedStyle(el);
      const shown = (el) => !!el && cs(el).display !== 'none';
      const boxOf = (el) => el.getBoundingClientRect();
      const logo = document.querySelector('.site-header__logo');
      const name = document.querySelector('.site-header__name');
      const brand = document.querySelector('.site-header__brand');
      const rem = parseFloat(cs(document.documentElement).fontSize);
      const items = [{ name: 'brand', el: brand }];
      for (const [label, sel] of [['button', '.site-header__cta'], ['Menu', '.nav-toggle'], ['nav', 'nav.site-nav']]) {
        const el = document.querySelector(sel);
        if (shown(el) && boxOf(el).width > 0) items.push({ name: label, el });
      }
      return {
        innerWidth: window.innerWidth,
        scrollWidth: document.documentElement.scrollWidth,
        rem,
        logoW: boxOf(logo).width,
        logoH: boxOf(logo).height,
        logoWant: parseFloat(cs(logo).height) * 58 / 40,
        nameShown: shown(name) ? 1 : 0,
        nameWant: window.innerWidth >= 48 * rem ? 1 : 0,
        nameH: shown(name) ? boxOf(name).height : 0,
        nameLine: shown(name) ? parseFloat(cs(name).lineHeight) : 0,
        nameOver: shown(name) ? boxOf(name).right - boxOf(brand).right : 0,
        items: items.map(({ name: n, el }) => { const b = boxOf(el); return { name: n, l: b.left, r: b.right, c: (b.top + b.bottom) / 2 }; }),
      };
    };
    const bad = [];
    for (const c of cases) {
      const tag = `${c.path} ${c.fontSize}px js:${c.js ? 'on' : 'off'}`;
      await run(browser, { path: c.path, fontSize: c.fontSize, js: c.js }, async ({ page }) => {
        for (const width of c.widths) {
          const where = `${tag} ${width}`;
          const fail = (msg) => bad.push(`${where}: ${msg}`);
          await page.setViewportSize({ width, height: 900 });  // no reload
          // Reading the boxes lays the page out at the new width. No animation frame is awaited: with JavaScript
          // off the page never runs one.
          let m = await page.evaluate(measure);
          for (let tries = 0; m.innerWidth !== width && tries < 20; tries += 1) {
            await sleep(25);
            m = await page.evaluate(measure);
          }
          if (m.innerWidth !== width) fail(`the window is ${m.innerWidth}px wide, not ${width}`);
          if (Math.abs(m.logoW - m.logoWant) > 1) fail(`logo ${m.logoW.toFixed(1)}px wide, want ${m.logoWant.toFixed(1)}`);
          if (m.logoH < 30) fail(`logo ${m.logoH.toFixed(1)}px tall, want at least 30`);
          if (m.nameShown !== m.nameWant) fail(`name ${m.nameShown ? 'shown' : 'hidden'}, want ${m.nameWant ? 'shown' : 'hidden'} (48rem is ${48 * m.rem}px)`);
          if (m.nameShown && m.nameH > 1.5 * m.nameLine) fail(`name ${m.nameH.toFixed(1)}px tall, more than one line of ${m.nameLine}px`);
          if (m.nameShown && m.nameOver > 1) fail(`name ends ${m.nameOver.toFixed(1)}px past the brand`);
          if (m.scrollWidth > m.innerWidth) fail(`page ${m.scrollWidth}px wide in ${m.innerWidth}px`);
          if (c.js) {
            const row = [...m.items].sort((a, b) => a.l - b.l);
            row.forEach((it, i) => {
              if (it.l < -0.5 || it.r > m.innerWidth + 0.5) fail(`${it.name} from ${it.l.toFixed(1)} to ${it.r.toFixed(1)} leaves the screen`);
              if (i > 0 && it.l < row[i - 1].r - 0.5) fail(`${it.name} starts at ${it.l.toFixed(1)}, before ${row[i - 1].name} ends at ${row[i - 1].r.toFixed(1)}`);
            });
            const centres = row.map((it) => it.c);
            const spread = Math.max(...centres) - Math.min(...centres);
            if (spread > 30) fail(`header items are not in one row (centres ${spread.toFixed(1)}px apart)`);
          } else {
            for (const it of m.items) if (it.r > m.innerWidth + 0.5) fail(`${it.name} ends at ${it.r.toFixed(1)}, past the screen`);
          }
        }
      });
    }
    assert(bad.length === 0, `${bad.length} header failures, first 6: ${bad.slice(0, 6).join(' | ')}`);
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
    ? 'P3-89 no request to another host'
    : `P3-89 requests to other hosts (aborted): ${stray.join(' ')}`);
  await browser.close();
  process.exit(failed ? 1 : 0);
})();
