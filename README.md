# Hair Color Mixer

A phone app for mixing hair color.

1. **Hair now**: photograph the hair next to something white, then tap the white spot, roots, lengths and ends. The app corrects for the light and reads each spot's level (1 to 10) and tone.
2. **Wanted**: pick from the color chart, or tap a color in a photo to find the closest match.
3. **Bottles**: scan the label. The app reads the shade number (6N, 7/43, 8-77, 6.34) and works out the color.
4. **Mix**: get grams or ounces of each bottle, the developer strength and the running scale reading. If your bottles can't make the color, it lists the shades to buy.

## Open it on a phone

Turn on hosting once: **Settings > Pages > Deploy from a branch > `main` and `/ (root)` > Save**. A minute or two later the app is at **https://coopmatth.github.io/Hair-color/**. In the browser's Share or menu button, choose **Add to Home Screen**. It works offline after the first use.

Photos, bottles and saved mixes stay on the phone. Nothing is uploaded.

## What the numbers are

The weights are exact arithmetic, but the expected color is an estimate. Porosity, old color, heat and timing all change the result, and a photo can only get close to the true level. Compare the reading with a level chart, and always test a strand.

Rules the app follows:

- Developer: 10 vol to deposit, 20 vol for 1 level of lift or grey coverage, 30 vol for 2, 40 vol for 3. Fine hair goes one step lower. ([Wella](https://www.wella.com/professional/m/Shadechart_LP/Wella-Professionals_Koleston-Perfect_Leaflet.pdf), [BC open textbook](https://opentextbc.ca/haircolourforhairstylistslevel2/chapter/oxidative-permanent-and-high-lift/))
- Grey: one third natural shade at 30 to 50% grey, half above that. (Wella)
- Concentrated boosters: at most 5%, 15% or 25% depending on level. ([Schwarzkopf](https://manuals.plus/m/6b0ad8b08aab01f0981c11c30ac76d8637eea053508e585e98f66eeebf105c10))
- Color isn't used to lift old color. More than 3 levels up needs lightener first.
- Different brands and lines are never blended, and henna or metallic dye gets no mix. ([FDA hair dye safety](https://www.fda.gov/cosmetics/resources-consumers-cosmetics/cosmetics-safety-qa-hair-dyes))
- The same number means different tones by brand: -7 is copper at Schwarzkopf and brown at Wella.

**The directions on the bottle always win.** Patch test for 48 hours before every use. Never use hair dye on eyebrows or eyelashes.

## Tuning

- `js/color.js`: `NEUTRAL` sets how light each level is. Change it if readings run light or dark against your swatch book.
- `js/shades.js`: tones, brand numbering and letter codes.
- `js/engine.js`: developer rules, amounts by hair length, and the blend search.

No build step. `npm test` runs the checks. `npm start` serves it locally.

Label reading uses [Tesseract.js](https://github.com/naptha/tesseract.js) (Apache 2.0). The typeface is Sofia Sans (OFL).
