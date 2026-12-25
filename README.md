# Hair Color Mixer

A phone app for mixing hair color.

1. **Hair now**: photograph the hair next to something white, then tap the white spot, roots, lengths and ends. The app corrects for the light and reads each spot's level (1 to 10) and tone.
2. **Wanted**: pick from the color chart, or tap a color in a photo to find the closest match.
3. **Bottles**: tick your shades on the built-in Paul Mitchell chart, or scan a label. The app reads the shade number (6N, 7/43, 8-77, 6.34) and works out the color. Other brands work too.
4. **Mix**: get grams or ounces of each bottle, the developer strength and the running scale reading. If your bottles can't make the color, it lists the shades to buy.

## Open it on a phone

**https://coopmatth.github.io/Hair-color/**

In the browser's Share or menu button, choose **Add to Home Screen**. It works offline after the first use.

Photos, bottles and saved mixes stay on the phone. Nothing is uploaded.

## What the numbers are

The weights are exact arithmetic, but the expected color is an estimate. Porosity, old color, heat and timing all change the result, and a photo can only get close to the true level. Compare the reading with a level chart, and always test a strand.

Rules the app follows:

- Developer: 10 vol to deposit, 20 vol for 1 level of lift or grey coverage, 30 vol for 2, 40 vol for 3. Fine hair goes one step lower. ([Wella](https://www.wella.com/professional/m/Shadechart_LP/Wella-Professionals_Koleston-Perfect_Leaflet.pdf), [BC open textbook](https://opentextbc.ca/haircolourforhairstylistslevel2/chapter/oxidative-permanent-and-high-lift/))
- Grey: one third natural shade at 25 to 50% grey, half above that (Wella), unless the line has its own table.
- Concentrated boosters: at most 5%, 15% or 25% depending on level. ([Schwarzkopf](https://manuals.plus/m/6b0ad8b08aab01f0981c11c30ac76d8637eea053508e585e98f66eeebf105c10))
- Color isn't used to lift old color. More than 3 levels up needs lightener first.
- Different brands and lines are never blended, and henna or metallic dye gets no mix. ([FDA hair dye safety](https://www.fda.gov/cosmetics/resources-consumers-cosmetics/cosmetics-safety-qa-hair-dyes))
- The same number means different tones by brand: -7 is copper at Schwarzkopf and brown at Wella.

**The directions on the bottle always win.** Patch test for 48 hours before every use. Never use hair dye on eyebrows or eyelashes.

## Paul Mitchell

Built in: The Color, Color XG, Crema XG, The Demi and The Color 10, with each line's own letters, ratio, developer and time.

| Line | Ratio | Developer | Minutes |
|---|---|---|---|
| The Color | 1:1 (Highlift 1:2) | 20 vol to deposit, cover grey or lift 1 to 2. 30 for 2 to 3. 40 for 3 | 35 (Highlift 45) |
| Color XG | 1:1 (Highlift 1:2) | 10 vol to deposit. 20 for grey or 1 to 2 levels. 30 for 2 to 3. 40 for 3 to 4 | 25, 35, 45, 45 to 55 |
| Crema XG | 1:1 | 10 vol | up to 20 |
| The Demi | 1:1 | Processing Liquid (7 vol) | 5 to 20 |
| The Color 10 | 1:1.5 | 20 vol | 10 |

Color XG grey table: half natural shade at 25 to 50% grey, three quarters at 50 to 75%, seven eighths above that. CoverSmart is kept at 20 vol. The Color's published guide has no such table that could be checked, so the app uses a third to a half natural and prefers the plus (+) shades on heavy grey.

Sources: [Color XG chart](https://www.salon-services.com/on/demandware.static/-/Sites-salon-services-Library/default/dwe57a6057/1-PDF/ColorXG_Chart_Digital.pdf), [CoverSmart brochure](https://cdn.shopify.com/s/files/1/0063/3667/5958/files/Color-XG_Cover-Smart-Brochure-Oct-2022.pdf), [The Demi](https://pro.paulmitchell.com/the-demi), [The Color 10 chart](https://www.cosmoprofbeauty.com/on/demandware.static/-/Sites-cosmoprof-master-catalog/default/dw321b0893/MA23_PM10_PaperChart.pdf), and shade lists from [Formula Finder Pro](https://formulafinderpro.com/color-charts/paul-mitchell). Swatch colors are the app's estimates, not Paul Mitchell's. Not affiliated with Paul Mitchell.

## Tuning

- `js/color.js`: `NEUTRAL` sets how light each level is. Change it if readings run light or dark against your swatch book.
- `js/lines.js`: Paul Mitchell shades and rules.
- `js/shades.js`: tones, brand numbering and letter codes.
- `js/engine.js`: developer rules, amounts by hair length, and the blend search.

No build step. Every push to `main` that passes the tests goes live on its own. `npm test` runs the checks. `npm start` serves it locally.

Label reading uses [Tesseract.js](https://github.com/naptha/tesseract.js) (Apache 2.0). The typeface is Sofia Sans (OFL).
