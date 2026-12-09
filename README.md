# Pooja Decor website

A single-page, scroll-driven site.

- **Hero:** a photoreal film (314 frames in `media/frames/`) scrubs with the scroll: you walk up to the bungalow, the walnut door opens and you end up in the living room. There you pick one of four styles from the hanging panels and the wall turns over like louvers to the new photo (`media/web/living-*.jpg`). Gold dots mark the feature wall, ceiling, floor and side panels.
- **Free look in 3D:** a button inside the living room swaps the photo for the real-time three.js room, which follows your mouse.
- **Home tour (right after the hero):** plays like one film of the whole house. It holds on each room's photo with a slow push-in, then the real clips carry the camera on: garden, door opening, living, dining, kitchen, pooja room, then a louver turn up to the bedroom and the whole-home view. It plays while on screen, pauses when you scroll away, and has a play/pause button and chapter buttons. The hold time per room is `tour.hold` in `content.js` (seconds).
- **Also:** wall cost estimator, sample box, FAQ, language picker, optional sound, floating WhatsApp button.
- **If the `media` folder is missing,** the site falls back to the 3D walk-through and hides the tour, so nothing breaks.

## Open it
- Easiest: upload the whole `website` folder to any static host (Netlify, Vercel, GitHub Pages, cPanel).
- On your computer: double-click `index.html`. Everything loads from this folder (no internet needed, except the Google fonts).

## Files
| File | What it is |
|---|---|
| `index.html` | Page structure and text |
| `styles.css` | All styling and the mobile layout |
| `content.js` | **All editable content**: business details, the 4 styles, materials, prices |
| `app.js` | The built site script (3D scene + animations). Do not edit by hand |
| `src/` | Source of `app.js` (`scene.js` = 3D, `film.js` = hero film + louver, `tour.js` = home tour, `extras.js` = estimator, samples, FAQ etc., `main.js` = page logic) |
| `lib/` | GSAP, ScrollTrigger and Lenis (smooth scroll) |
| `assets/` | Logo, showroom photos and the showroom video |
| `media/` | Photoreal stills (`web/`, phone sizes in `web/m/`), hero film frames (`frames/hero`, `frames/hero-m`), tour films (`tour-*.mp4`), and `credits-ledger.md` |

## Change phone, WhatsApp, address, hours
Open `content.js` and edit the `business` block:
```
"phone": "9876543210",      // 10 digits, no +91
"whatsapp": "9876543210",   // 10 digits, no +91. When empty, WhatsApp opens with a contact picker
"address": "...", "hours": "...", "mapsUrl": "https://maps.google.com/..."
```

## Change prices
In `content.js`, each style has `"priceFrom": ""`. Put a number, e.g. `"priceFrom": "180"`, and the site shows “From ₹ 180 / sq ft”. When empty it says the rate is shared after the free site visit.

## Replace photos
Put new photos in `assets/` and change the file names in `content.js` (`swatch` = rail card, `panel` = small hanging panel in the hero, `materials[].img` = gallery). Portrait photos (about 3:5) work best. The current photos are Instagram reel frames with an “@allaboutbelgaum” watermark: replace them with original shoot photos before going live.

## Add a 5th style
Copy one style block in `content.js` and edit its text, palette and photos. The rail, hero chooser, details panel and enquiry form pick it up automatically. The 3D room has four built-in claddings; a fifth 3D cladding needs a small addition in `src/scene.js` (`buildStyles`) and a rebuild.

## Rebuild app.js after editing src/
```
npm i three@0.187.0 gsap@3.13.0 lenis@1.3.30 esbuild
bash src/build.sh   # adjust the OUT path at the top first
```

## Notes
- The enquiry form has no server yet. “Book my free site visit” shows the thank-you state and saves the request in that visitor's browser only. “Send on WhatsApp” sends the full selection to your WhatsApp. To receive form submissions by email, connect a form service such as Formspree or Netlify Forms.
- Reduced-motion users get a simple cross-fade instead of the door sequence, and the tour turns without films.
- **Opening from your computer:** the films and frames load fine when you double-click `index.html` in Chrome or Edge. Some browsers block local video autoplay; on a web host everything plays.
- Speed: the hero film frames are WebP (about 13 MB on desktop, 6.5 MB on phones), the clips are 1280-wide H.264 with fast start (about 1.2 MB each), the photos are WebP, and the 3D engine (`app-3d.js`) loads only when someone presses "Free look in 3D". The page appears as soon as the first film frame is in; the rest streams in while you read the headline.
- Edit tour text in `content.js` under `tour.stops`. Hotspot positions per style are in `hotspotPos` (x, y from 0 to 1 on the photo).
