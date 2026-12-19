# Claude Code Prompt — Use API Content Units and Nutrient Labels (Frontend)

**Repo:** `bhoomitraa-frontend` · **Date:** 16 December 2026
**Follow:** `AGENTS.md` and the repo's existing guidelines.
**Depends on:** the backend change "Content Units and Nutrient Labels in Nutrient Options" (done in `bhoomitraa-backend`, not yet committed). If anything below differs from the backend working tree, the working tree wins. Read it to confirm, read only.

## 1. What the backend now returns

`GET /admin/nutrients/options` (admin) returns its existing keys unchanged in shape and order, plus one new key at the end:

```json
{
  "nutrient_codes": [ { "value": "P2O5", "label": "Phosphate (P₂O₅)", "group": "primary", "group_label": "…" }, … ],
  "nutrient_groups": [ { "value": "primary", "label": "…" }, … ],
  "nutrients_by_group": { "primary": [ … ], … },
  "content_units": [
    { "value": "percent_ww", "label": "% w/w" },
    { "value": "percent_wv", "label": "% w/v" },
    { "value": "g_per_l",    "label": "g/L" }
  ]
}
```

- **Content unit labels:** English `% w/w`, `% w/v`, `g/L`; Hindi `% w/w`, `% w/v`, `ग्राम/लीटर`. The order follows the backend config.
- **Nutrient labels now match the frontend's own texts.** Seven labels changed in the backend:

| Code | Language | New backend label (same as the frontend today) |
|---|---|---|
| `P2O5` | en | Phosphate (P₂O₅) |
| `K2O` | en | Potash (K₂O) |
| `OC` | en | Organic Carbon (OC) |
| `P2O5` | hi | फॉस्फेट (P₂O₅) |
| `K2O` | hi | पोटाश (K₂O) |
| `Zn` | hi | जस्ता (Zn) |
| `Ni` | hi | निकेल (Ni) |

  All other nutrient labels were already identical. So when the frontend switches to API labels, **no text on screen changes**.
- `GET /admin/soil-test-standards/options` (`nutrients`) uses the same labels. The Related Nutrients panel already reads them from the API, so it now shows P₂O₅ and K₂O. No frontend change is needed there.

## 2. Goal

Remove the frontend's own copies of the content units and nutrient labels, and read them from `GET /admin/nutrients/options`.

**The screens must look and behave exactly as today.**

## 3. Rules

- Clean and readable code. **No new components, hooks, helpers, contexts or packages.**
- Change only what is needed. No redesign.
- en/hi parity: remove now-unused message keys from both files together.
- **Do not commit.**

## 4. What to change

These locations come from the backend Step 0 audit; confirm each one.

1. **Content units:**
   - Remove the hard-coded unit list in `src/types/admin/fertilizer.ts` (around lines 42–46).
   - In `Step2NutrientComposition.tsx` (around lines 50, 235 and 251), build the unit options from `content_units` in the options response the step already loads for nutrients.
   - The type may describe the shape (`{ value: string; label: string }`). The unit code becomes a plain `string`, not a union of the three codes.
2. **Keep these behaviour rules, now matching the API codes:**
   - the special handling of `g_per_l` (around line 209);
   - the default unit `percent_ww` for a new row (around line 302). If `percent_ww` is not in the API list, use the first unit in the list.
3. **Nutrient labels:**
   - Steps 2 and 5 of the fertilizer editor show the label from the API (`nutrient_codes[].label`), not from the message files.
   - Remove the nutrient and content unit message keys that are no longer used (around line 3343 in `src/messages/en.json`, and the matching keys in `hi.json`).
   - If step 5 does not have the options response today, load it the way step 2 does. Do not add a new API function if an existing one already returns it.
4. **Saved rows:** a saved row whose unit or nutrient code is not in the API list still shows its code (never blank, never dropped). Report whether any such case exists in the local data.
5. **Keep unchanged:** the badge colours by nutrient code in `FertilizersList.tsx` (around lines 148–151). They are presentation, not vocabulary.

## 5. Step 0 — investigate and plan (no code)

Report, with file:line:
1. Every use of the local unit list and of the local nutrient and unit labels.
2. Where the options response is loaded, and whether steps 2 and 5 both have it.
3. The message keys that become unused (en and hi).
4. The tests that use local units or labels.
5. The plan.

**Wait for my OK.**

## 6. Tests

- Update the tests that used local units or labels to API-shaped fixtures.
- **Add:**
  - Unit options come from `content_units`: a unit that exists only in the fixture appears in the select.
  - A new row defaults to `percent_ww`, and to the first unit when `percent_ww` is missing.
  - Steps 2 and 5 show the API nutrient label, for example "Phosphate (P₂O₅)".
  - A saved row with a unit that is not in the list still shows its code.

## 7. Verification

- `npx tsc --noEmit`, ESLint and Prettier on the changed files, `node --test tests/*.test.cjs` (0 failures), `npm run build`, and the en/hi parity check.
- **Manual check (en and hi):**
  - Fertilizer editor step 2: nutrients and units show with the same text as before; add, edit and save a row; the `g_per_l` case still works.
  - Step 5 (Review) shows the same nutrient and unit text as before.
  - The fertilizer list badges are unchanged.
  - Soil Test Standards → Related Nutrients shows P₂O₅ and K₂O.

## 8. Final report

- The changed files, each with one line on what changed.
- The removed message keys (en and hi).
- Test and build results, and a commit message suggestion.
- **Release note:** deploy together with the backend change, and run `php artisan config:cache` on the backend after deploy.
