# Auyamaland 3: design system

The website of a 14-night Minecraft anarchy season. It reads like the game's own title screen after dark: warm black, blood crimson, ember gold, the Minecraft pixel font for names and numbers. Everything here is a token in `theme.css`; read them with `var()`, never copy a value.

## 1. Atmosphere

- Night, not neon. The page is burnt-wood black with a red cast. Light comes from a few things that matter: the state of the world, a countdown, a relic's name, a live number.
- Menace through restraint. One red thing per view does more than ten. Crimson is for danger and the main action, gold for highlighted facts. Most of the page is muted brown-grey type on darkness.
- Info floats. Text sits on the dark with space around it; boxes appear only where they group something (a form, an inventory, a post). Borders are hairlines (`--glass-edge`, `--edge-soft`), never heavy frames.
- Texture, not decoration: a fixed film-grain layer over the page, a vignette in the hero, embers in the sky canvas. No gradient washes as filler, no glassmorphism stacks, no emoji.
- Two looks. `data-theme="dark"` (default) and `data-theme="light"` on `<html>`. Light is ash and bone with the same crimson and a darker gold; it must read as the same place by day.

## 2. Colour (OKLCH, hex fallback inside `@supports not (color: oklch(0 0 0))`)

| token | role | dark | light |
|---|---|---|---|
| `--bg` | the page | oklch(0.145 0.012 40) | oklch(0.925 0.009 62) |
| `--bg-2` | bands: under the hero, the footer | oklch(0.165 0.014 40) | oklch(0.895 0.012 58) |
| `--panel` | cards, popovers | oklch(0.19 0.017 42) | oklch(0.968 0.006 68) |
| `--panel-2` | raised: hover, inputs, slots | oklch(0.235 0.022 44) | oklch(0.88 0.014 58) |
| `--edge` | borders you must see | oklch(0.32 0.03 48) | oklch(0.79 0.022 55) |
| `--edge-soft` | dividers inside cards | oklch(0.245 0.02 45) | oklch(0.87 0.015 58) |
| `--text` | body and titles | oklch(0.925 0.02 70) | oklch(0.2 0.018 45) |
| `--muted` | secondary text | oklch(0.74 0.03 62) | oklch(0.43 0.026 48) |
| `--faint` | small print (4.5:1 on `--bg`) | oklch(0.6 0.028 56) | oklch(0.5 0.025 50) |
| `--on-accent` | text on crimson | oklch(0.975 0.012 75) | oklch(0.98 0.01 75) |
| `--gold` | highlighted facts: countdowns, relic names, numbers | oklch(0.84 0.15 80) | oklch(0.5 0.11 68) |
| `--blood` | closed, danger, the last night, errors | oklch(0.64 0.225 29) | oklch(0.53 0.2 29) |
| `--crimson` | the one filled button, glows | oklch(0.46 0.18 27) | oklch(0.47 0.18 27) |
| `--pumpkin` / `--pumpkin-hi` | the season's progress, tonight | oklch(0.64 0.16 45) / (0.71 0.16 48) | (0.56 0.16 45) / (0.62 0.17 47) |
| `--ok` | open, online | oklch(0.8 0.19 140) | oklch(0.48 0.15 145) |
| `--xp` | experience | oklch(0.87 0.2 131) | oklch(0.5 0.13 132) |
| `--discord` | the Discord mark only | oklch(0.6 0.2 274) | oklch(0.5 0.19 274) |
| `--tier-table/found/ceiling/commons` | where an enchantment level comes from | blue / green / rose / orchid | darker of each |

Derived, theme-aware: `--glass` (translucent panel), `--glass-edge` (hairline), `--scrim`, `--sh-1..3` (shadows), `--glow-gold`, `--glow-blood`, `--glow-ok`, `--mc-shadow` (the Minecraft text shadow: pixel titles cast it one font pixel down-right, 4px at 32px), `--inset` (recessed slots), `--grain-opacity`.
Dark islands: `data-theme="dark"` on any element gives it and its children the dark tokens whatever the page look is. Nothing uses one now: the light look reaches the whole page (owner, Dec 21), the hero, the relic altar and the map included.
Measured: every text token passes 4.5:1 on `--bg` and `--panel` in both looks; `--on-accent` on `--crimson` is 7:1. Never put white on `--pumpkin` (3.3:1).
Minecraft's own item-name colours (relic gold #FFAA00, cursed red, enchanted aqua) stay literal in tooltips and slots: they are game data, not theme.

## 3. Type

- `--font-display`: "MC", the Minecraft pixel font (font.js). Only at 16, 24, 32, 48, 64 or 96px so its pixels land on whole screen pixels. Names, numbers, section titles, the state sign. Never for paragraphs. `-webkit-font-smoothing: none` on it.
- `--font-body`: Geist (Google Fonts, 400/500/600/700). Everything you read.

| role | font | size / line-height | weight |
|---|---|---|---|
| sign (the world's state) | MC | 96px desktop, 64px tablet, 48px phone / 1 | 400 |
| countdown digits | MC | 48px, 32px phone / 1 | 400, `tabular-nums` |
| section title `h2` | MC | 32px, 24px phone / 1.15 | 400 |
| card title `h3` | Geist | 1.0625rem / 1.3 | 600 |
| body | Geist | 1rem / 1.6 | 400 |
| UI text, buttons | Geist | 0.875rem / 1.4 | 500-600 |
| caption, meta | Geist | 0.8125rem / 1.45 | 500 |
| tag | Geist | 0.75rem / 1.3 | 600, sentence case, `letter-spacing: .02em` |

Rules: sentence case everywhere (no all-caps labels, no eyebrow text over headings); `text-wrap: balance` on headings, `pretty` on paragraphs; `tabular-nums` on anything that counts; `…` not `...`; inputs at 16px on phones; 60-75 characters per line for prose.

## 4. Shape, depth, motion

- Radii: `--r-xs` 3px (slots, level chips), `--r-sm` 6px (buttons, inputs, tags), `--r` 10px (cards), `--r-lg` 16px (drawer, popovers), `--r-pill`.
- Depth: cards sit flat with a hairline; only floating things (popovers, drawer, tooltip, the wall button) get `--sh-2`/`--sh-3`. Glows are for live states only (open, closed, current night).
- Easing: `--ease-out` for arrivals and state changes, `--ease-in-out` for things moving between places, `--ease-spring` only for presses and pops.
- Durations: `--t-fast` 140ms (hover, press), `--t` 280ms (tabs, toggles, popovers), `--t-slow` 600ms (drawer, big state change), `--t-reveal` 900ms (scroll reveals).
- Press: `scale(.96)` over `--t-fast`. Popovers enter from `scale(.97)` + 8px toward their trigger; panels from `.98`. Exits are shorter than enters.
- Scroll reveals (`[data-reveal]`, fx.js adds `.in`): opacity, 12px rise, 4px blur, once. Lists stagger 40-60ms per item, capped.
- Looping motion: the sky canvas, the sign's slow glow, the live dot, and the reliquary (the middle card only: a found relic floating in its own light with rays and a ring of glyphs turning, motes rising and a sheen crossing it now and then; on a sealed card smoke, ash and a red light leaking round a relic's silhouette cut out in the sigil's circle with a 1-pixel red rim (64px, twice its canvas, for even pixels) (a relic nobody has found yet, dealt at random each visit, never the slot's own; the last-numbered sealed card beyond the relics left, X while sealed, a shape of no relic drawn alike (a horned demon's head, solid like every silhouette; at the relics' scale) and nine question marks for a name, that card darker and stronger: red light, rays, rising embers, the shape shuddering, a red aura breathing round it); the altar's great ring and embers: the section is meant to feel alive and watched), and an enchanted item's glint (the game's own, items.js). Every loop pauses while it is off screen (the reliquary's `.is-away`) or the tab is hidden, and stops under reduced motion. Nothing else loops.
- `prefers-reduced-motion: reduce`: no movement, blur or loops; opacity fades only; tickers jump to their value.

## 5. Components

- **Button** `.btn`: dark glass (`--glass`, 1px `--glass-edge`), Geist 600 14px. Hover: a crimson wash from the left, a 2px gold left edge, gold text (the game's dark button). `.btn.primary`: filled `--crimson`, `--on-accent` text, a slow sheen on hover; one per view. `.btn.discord`: dark glass with the mark in `--discord`. `.btn.sm`, `.btn.icon`.
- **Tag** `.tag` (`.ok`, `.bad`, `.gold`): small pill, coloured text and edge, no fill. **Chip** `.chip`: muted pill for lists of things.
- **Section heading** `.sec-head`: MC `h2`, a muted line under it, a crimson hairline that draws in on reveal. No eyebrow.
- **Card** `.card`: `--panel` at rest with a hairline, a cursor spotlight on hover (fine pointers), lift 2px. Use only to group.
- **Filters** `.filters`: a wrap of `.btn.sm` with `aria-pressed`; the pressed one is filled `--text` on `--bg`. Counts in `.n`.
- **Switch** `.switch`: native checkbox, 40x24 track, crimson when on.
- **Tooltip** `.tip`: `--panel` glass, `--sh-2`, title in its `--tc` colour, 150ms fade.
- **Slot** `.slot`: a recessed square like the game's inventory (inner shadow, `--panel-2`), item art pixelated at 70%.
- **Skeleton** `.skel`: `--panel-2` block with a slow sheen; give it a size.
- **Drawer** `.drawer`, **account popover** `.acc`: `--bg`/`--panel`, `--r-lg`, `--sh-3`, `overscroll-behavior: contain`.

## 6. Layout

- Content width `--wrap` 1120px, gutters 16px (safe areas included). Sections 128px apart on desktop, 96px on phones (`main` is a one-column grid, `minmax(0, 1fr)`, so nothing wide can push the page past the screen).
- The hero is the sky canvas, full width, about 88% of the first screen: logo, then the state sign (word, when, countdown), then the actions. Everything centred there; everything else starts-aligned.
- Sticky top bar 60px (56px phones) with `backdrop-filter`; sections carry `scroll-margin-top`, `html` the same `scroll-padding-top`.
- Breakpoints: 980px (two columns become one, the bar's links fold into the menu button), 760px (phone: smaller pixel sizes), 420px.
- Phones first: most players read the site on a phone, so design each part at 360px before widening it (new rules as `min-width` layers). Under 760px or on any touch screen (`pointer: coarse`) every control is at least 44px; text never under 12px, inputs 16px; nothing wider than the screen (`main` clips glows with `overflow-x: clip`).

## 7. Do

- Say the state of the world first and biggest: Cerrado, Abierto, Sin respuesta, Terminó.
- Name things plainly in Spanish (neutral Latin American): "Abre hoy a las 7:00pm", not a slogan.
- Keep 12-hour times (`9:40pm`) and season days (1-14).
- Let numbers count up once when they first appear; keep them `tabular-nums`.
- Redraw canvases on `document` event `auy:theme`. Canvas code that needs numbers gets them with `UI.rgb('--token')` ([r, g, b]); `UI.cssv('--token')` gives the CSS string (OKLCH), which canvas `fillStyle` accepts.
- Test both looks and a 360px phone.

## 8. Don't

- No all-caps labels, eyebrows over headings, "A · B · C" strings as decoration, or `→` on buttons.
- No second filled button in a view, no Discord-blue fill.
- No new hex in component CSS: add or reuse a token.
- No `transition: all`, no animation that never ends except the loops listed in 4.
- No text over a busy image without a scrim; no pure #000 or #fff surfaces.
- Never suggest what an undiscovered relic is or where hidden places are (the season's rules).

## 9. Shared scripts (for the relics, map and items work)

- `fx.js` loads before `app.js` and gives `window.FX`: `FX.reveal(el)` (adds `.in` once it scrolls into view; CSS hooks `[data-reveal]`, `[data-reveal-list]`), `FX.scan(scope)`, `FX.tick(el, to)` (a number counting to its value), `FX.countdown(el).set(ms)`, `FX.theme()`, `FX.still()` (true under reduced motion).
- `app.js` exposes `window.AUY = { sb, demo, S, session(), signedIn() }` once it has started.
- The look switch dispatches `auy:theme` on `document`; redraw canvases there. The hero follows the look: night in the dark one, a pale dusk in the light one (the sky canvas reseeds on `auy:theme`: no stars, darker rain and ash, pale fog); its pixel shadows in the light look are a pale tint of the text's own colour, never a dark one.
- Cards that want the pointer lamp: give them `position: relative` and a `::before` reading `--mx`/`--my` (fx.js sets them on `.book`; widen its selector if needed).
- `relics.js`: `Relics.render(board, { relDay, t12 })` from `app.js` whenever the board document changes, `Relics.render(null)` while it is unpublished. The ten slots are cards on an altar (`.rq-stage`: night in the dark look; in the light one a pale stone altar with paper cards in brown ink, card X blood-stained; `--rq-void`, `--rq-shade`, `--rq-drop`, `--rq-x-void`), one rail that scrolls and snaps on phones (swipe, tap a side card, the hotbar under it, arrow keys; arrows from 760px), the middle card turned in 3D toward the reader and the rest falling back into shadow; a found card turns over from the sealed back the first time it is seen, every sealed card shows the same back. Under the altar the middle card's reading (name, what it does, who has it, its history; `aria-live`) and the latest hand-overs. No dialog. It draws with CSS and the relics' own textures (and the game's enchanting glyphs, `textures/minecraft/particle/sga_*`), so the look switch needs no redraw.
- `mcmap.js`: `MCMap.mount(el, { texts })` gives `{ setData(live_map, updated_at), refresh() }`; it rereads its colours on `auy:theme`. Its canvas follows the look: the `--mx-*` colours in `map.css` have a light set (pale ground, dark text on a pale halo, deeper accents). Biome names come from `textures/map/biomes.json` (its legend), then `textos.js` `T.biomas`.
- `items.js`: `ITEMS.icon(id, { enchanted, tex, fallback })` draws an item as the game does (3D blocks, glint); `UI.slot()` uses it and falls back to the flat texture on `iconerror`.
