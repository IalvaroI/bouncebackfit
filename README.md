# Bounce Back Fitness website

This is the one-page marketing site for Bounce Back Fitness, a corrective and functional training studio in Woodbridge and Metuchen, NJ. It is plain HTML, CSS and vanilla JavaScript, with no framework, build step or npm dependencies.

## File layout

- `index.html`: the page. Sections are in `<main>`.
- `404.html`: the not-found page. Hosts serve it for unknown paths only when they are configured to; the Python preview server below does not.
- `css/styles.css`: the only stylesheet. Design tokens are at the top, in `:root`.
- `js/main.js`: mobile menu, click-to-load video tiles, current year.
- `assets/fonts/`: Archivo variable font (`archivo-var.woff2`) and its license.
- `assets/img/`: logo, hero photos, video posters, and `og-image.jpg` for link previews.
- `assets/icons/`: app icons used by the web manifest.
- `favicon.ico`, `apple-touch-icon.png`, `site.webmanifest`, `robots.txt`, `sitemap.xml`: site metadata.
- `.build/`: design spec, reference captures and tools. Not part of the site. Do not publish it.

## Local preview

From the repository root, run:

    python3 -m http.server 8000

Then open http://localhost:8000 in a browser.

## Where to edit

- Copy and sections: `index.html`. Each section is a `<section>` with an `id` that matches its nav link.
- Programs: the `#programs` section in `index.html`.
- Videos: each `.yt-lite` link in `index.html` holds the YouTube ID in `href` and `data-yt-id`. The poster images are in `assets/img/`.
- Form URL: the `src` of the `iframe` in the `#contact` section. The "Open it in a new tab" link beside it uses the same form address without `embedded=true`.
- Booking URL: the Square link appears three times in `index.html`: in the header, in the Contact section and in the footer. `404.html` repeats the header and footer, so it has two more. Change all five.
- Colours, type and spacing: the tokens at the top of `css/styles.css`.

## Owner to confirm

- Tribe Training Membership status: the "Coming July 2025!" label is copied from the live site and is out of date. It is marked with a `TODO(owner)` comment in `index.html`.
- Opening hours in the JSON-LD (Mon–Sat 06:00–21:00): copied from the live site. Check them for each location.
- Phone number: none is published, so none is on the site. Add it to the JSON-LD and the Contact section if wanted.
- The three stats (500+ clients helped, 10+ years, 2 locations) are copied from the live site. Confirm them.

## Deploy

Use any static host. Set the publish directory to the repository root. Leave the build command empty, because there is no build step. Keep `.build/` out of the published files if the host allows it.
