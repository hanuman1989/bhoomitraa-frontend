# Soil Report & Fertilizer Suggestion Rebuild — Decisions (16 Dec 2026, updated 19 Dec 2026)

## Chain from lab value to fertilizer product

1. Farmer's confirmed lab value (e.g. Nitrogen 180 kg/ha).
2. Soil Test Standard rates it → level (e.g. `nitrogen_in` → Low).
3. `soil_test_standard_nutrients` maps the standard to the fertilizer nutrient code (`nitrogen_in` → `N`, phosphorus → `P2O5`, potassium → `K2O`, S, Zn, Fe, Cu, Mn, B).
4. Fertilizer Recommendation (crop, season, region, irrigation) gives the nutrient quantity for that level, else the General quantity.
5. Products = active fertilizers whose `fertilizer_nutrients.nutrient_code` equals that code.
6. Product quantity = nutrient quantity ÷ (content % ÷ 100), for `percent_ww` only.

No direct mapping between products and standards: the shared `nutrient_code` links them, so a new product with a composition is suggested automatically.

## Decisions

| # | Decision |
|---|---|
| D1 | A product's other nutrients are **not subtracted** (DAP's N is not deducted from Urea). Each nutrient is calculated on its own. |
| D2 | Show other nutrients as information only, from the composition: "DAP — 130 kg/ha · इसमें N भी है (18%)". No calculation from them. |
| D3 | Liquid units (`percent_wv`, `g_per_l`): show the product name; in place of a quantity show "expert से पूछें" (no density data). |

## Farmer report decisions (19 Dec 2026)

| # | Decision |
|---|---|
| D4 | One combined report: Soil Assessment answers, soil test values, problems and treatments, fertilizer guidance. It works with both, either or neither source; no part blocks another. |
| D5 | "क्या करना है?" order: missing evidence first, then **treatments**, then fertilizer. |
| D6 | A problem suggested by the assessment but ruled out by the lab test (e.g. salt build-up with normal EC and pH) **stays visible** with the tag "जांच में नहीं मिला", and its treatments are hidden. |
| D7 | Treatments with no verified amount show "मात्रा के लिए विशेषज्ञ से पूछें", never a number. |
| D8 | The timeline shows the small report summary (chips, basis line, counts, first action, "पूरी रिपोर्ट देखें") below the Smart Actions of **every activity that has the `soil_assessment` or `soil_test` smart action**, and nowhere else. The button opens the full report dialog. **Update 20 Dec 2026:** the card is shown only when there is a completed Soil Assessment or a soil test with confirmed results; with neither (basis `none`) no card is sent. Prototype: `claude/crop-timeline-soil-report-prototype.html`. |

Prototype: `claude/farmer-soil-report-prototype.html` (sample data; five scenarios).

## Data gaps found 15 Dec 2026 (local DB, before the 16 Dec rebuild from seeders)

- 11 active fertilizers that need a composition have none, including all 5 micronutrient products (zinc-sulphate, borax, boric-acid, ferrous-sulphate, nano-zinc) and neem-coated-urea, rock-phosphate, basic-slag, dicalcium-phosphate, magnesium-sulphate, rhenania-phosphate. Without them, no product can be suggested for Zn, Fe, Cu, Mn or B.
- Standards have no knowledge source; before production link sources and unverify any not expert-checked.
- `soil_ph_in` ranges leave gaps (5.55, 6.55, 6.95, 7.05 get no level).
- Olsen P standard applies to alkaline soils only; nothing enforces it.

## Resolved

- Nutrient vocabulary lives in `config/soil_test.php` under `fertilizers` (done 16 Dec).
- Fertilizer Recommendation admin rebuilt (17–19 Dec). Soil test reading with Tesseract rebuilt (19 Dec).
