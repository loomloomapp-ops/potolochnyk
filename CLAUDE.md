# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this project is

The website for **ТМ «Потолочник»** — a Ukrainian company doing stretch ceilings (натяжні стелі), shadow-gap and fabric ceilings, fabric walls, LED light lines, and magnetic track lighting in Zhytomyr and Zhytomyr oblast.

All user-facing copy is **Ukrainian**. Not a git repository. No package manager, build step, linter, or test suite — do not add tooling unless asked.

```
site/                     ← the actual website (this is what ships)
assets/Roofinger Webflow Backup/   ← source template, design reference only
assets/ТМ Потолочник/              ← client logo files + brand icon set (originals)
assets/Роботи Потолочник/          ← client photo/video originals
```

## Running it

Static site, no build:

```bash
cd site && python3 -m http.server 8000
```

Only external dependency is Google Fonts (Manrope, with Cyrillic). Everything else is local.

To verify a change visually, headless Chrome is available:

```bash
"/Applications/Google Chrome.app/Contents/MacOS/Google Chrome" --headless=new --disable-gpu \
  --hide-scrollbars --window-size=1440,9000 --screenshot=out.png --virtual-time-budget=8000 \
  "http://localhost:8000/"
```

**Never screenshot with a window tall enough to fit the whole page** (e.g. `--window-size=1440,13000`) and conclude the page renders. Everything lands in the viewport at once, so scroll-triggered behaviour appears to work when it does not. This exact mistake hid a bug that left 18 blocks at `opacity: 0` — most of the site invisible — through several rounds of "verified" screenshots. Check rendering at a real viewport (1440×900) and drive scrolling explicitly.

Two headless traps that produce false failures — do not "fix" code because of them:
- **CSS transitions never advance** under `--virtual-time-budget`, so `getComputedStyle` returns the pre-transition value forever. Set `element.style.transition = 'none'` before asserting a transitioned property.
- **Scroll events do not fire** in a headless iframe even when `scrollY` changes, so scroll-driven state (the sticky header) cannot be observed that way.

Note: `--window-size` narrower than ~400 does **not** emulate mobile — it crops the screenshot while the layout viewport stays wider, which looks like a broken responsive layout when nothing is wrong. To check mobile, load the page inside a fixed-width `<iframe>` on a wrapper page and screenshot that, or measure `documentElement.scrollWidth` from inside the iframe.

## Architecture

Three files carry everything:

- **`site/index.html`** — static shell and all section copy. Section order is fixed by the client's ТЗ and must not be rearranged: Header → Hero+Quiz → Pain/Solution → Cases → CTA(social-proof band) → Advantages → Reviews → FAQ → CTA(form) → Footer.
- **`site/js/config.js`** — `window.TM_CONFIG`. Single source of truth for everything that changes: contacts, Top20 rating, stats, reviews, cases, quiz steps, FAQ. **Edit content here, not in index.html.**
- **`site/js/app.js`** — renders the config-driven lists (cases, reviews, FAQ, quiz, stats), runs the quiz state machine, filters, FAQ accordion, header scroll state, mobile menu, scroll reveals, and injects JSON-LD.

Cases, reviews, FAQ and quiz steps are rendered from config at runtime — they are **not** in the HTML source. FAQ JSON-LD is generated from the same config array, so the schema can never drift from the visible text.

### CSS

`site/css/base.min.css` is the Webflow template's compiled output, kept for its typography scale, spacing and button styles. **Never hand-edit it** — it is generated and keyed to class names.

`site/css/brand.css` loads after it and owns the brand: it redefines the template's `:root` tokens (`--color--primary-1`, `--color--black`, `--color--gray-3`, radii…) and defines every `tm-`prefixed component. All new work belongs here.

Brand palette, with the ratio the client specified (50–60% sand / 25–30% black / 8–12% yellow):

| | |
|---|---|
| `#0C0C0C` | black — text, dark sections, header/footer |
| `#FFD000` | yellow — CTA, progress bar, active states, numbers, accents **only** |
| `#F4F2EC` | warm sand — main background |
| `#FFFFFF` | white — text on black, form fields |
| `#686868` | grey — secondary text |

Measured distribution of the built page (whole page, including photography): sand 41%, black 22%, yellow 2%, white 4%, photos 31%. Excluding photos — which the ТЗ ratio does not account for but a ceiling portfolio cannot avoid — sand lands at 59% and black at 31%, both on target.

**Yellow sits at ~2%, not the 8–12% the ТЗ asks for, and this is a deliberate, client-approved decision.** Reaching 8–12% requires large yellow planes, which contradicts the same document's ban on yellow section backgrounds. Asked to choose, the client kept yellow as a precise accent. Do not "fix" the ratio by yellowing sections. Yellow's approved surfaces are: CTA buttons, the footer CTA plate, the FAQ conversion card, the `~18 років` stat card, active filter/quiz states, the progress bar, the thin rule above every section heading, and `.tm-mark` word highlighting.

The client explicitly rejected a "hardware store / hazard tape" look: no yellow-black diagonal stripes, no yellow section backgrounds, no yellow borders on everything, no yellow body text. The recurring motif is a **thin yellow line** (shadow-gap / light-line metaphor) — `.tm-rule`, `.tm-eyebrow::before`, `.tm-proof-stat` top border, `.tm-adv-item:hover::after`.

### Template markup is reused deliberately

`index.html` uses the Roofinger template's own class names and component markup — `navbar-white` with its `shape-01.svg` notch cutouts, `hero-wrap-split` (the inset dark rounded block), `split-about`, `service-accordion`, the `grid-state` number mosaic with its notch tab, `testimonial-section` with the notch title plate, `quote-section`, `footer`. That is what makes the site read as the template. Do not replace these with hand-rolled components — recolor and re-content them.

### Content must never depend on JS to be visible

`.tm-reveal` blocks are visible by default. They are only hidden once the inline script in `<head>` confirms `IntersectionObserver` support and sets `.js-reveal` on `<html>`; `app.js` additionally force-reveals everything after 2.5s if the observer never fires. Do not move the hidden state back onto `.tm-reveal` itself — that is what made the whole site render blank below the hero.

`jquery` + `webflow.js` are loaded, but only `w-nav` (the mobile menu) actually depends on them. The IX2 scroll animations are **not** wired up: the markup carries no `data-w-id`, so nothing in the Webflow interaction config matches. Reveals are a small IntersectionObserver (`.tm-reveal` → `.in`); accordion, quiz, filters and reviews are in `app.js`.

## Brand rules (from the client's ТЗ — these are constraints, not preferences)

- Full name: **Торгова марка «Потолочник»**. Short: **ТМ «Потолочник»**. Logo wordmark: **ПОТОЛОЧНИК**.
- **Never add ®** — there is no confirmation the symbol may be used.
- Do not add "ТМ" inside the logo image. The approved logo already carries its own tagline (`МАЙСТЕРНЯ НАТЯЖНИХ СТЕЛЬ`), so do not stack a second "Торгова марка" caption next to it.
- `site/images/logo.png` (dark wordmark, for light backgrounds) and `logo-light.png` (white wordmark, for dark) are derived from `assets/ТМ Потолочник/IMG_3065.PNG`, which is an RGBA original whose wordmark is **white**. Knocking out white destroys it — recolor the light neutral ink instead.
- `site/images/icons/` is the client's own yellow-and-black icon set, extracted from `assets/ТМ Потолочник/IMG_614*.JPG`. Use these, not generic icons.

### Reviews are legally sensitive

Source is **Top20, not Google** — label it that way everywhere. Never invent a review, never alter a review's wording (spelling fixes require client approval). Six on the homepage, the rest behind the link to the Top20 profile. `TM_CONFIG.reviews` ships empty on purpose; the section renders a placeholder until real reviews are entered.

`aggregateRating` is deliberately **absent** from the JSON-LD: Google requires ratings collected on your own site, not carried over from a third-party aggregator.

## Before launch

Two blockers, both marked in the code:

1. `LEAD_ENDPOINT` in `site/js/app.js` is empty — the quiz and contact form show a success message but send nothing. Needs a real handler (Telegram bot, CRM, form service).
2. `TM_CONFIG.contacts.facebook.url` is empty, so the footer Facebook entry renders as plain text rather than a link.

Also unresolved: the client's `.MOV` videos in `assets/Роботи Потолочник/` are unused — `ffmpeg` is not installed on this machine, so no poster frames or web-encoded versions were produced.
