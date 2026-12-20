# Claude Code Prompt — Delete a Soil Test Report (Frontend)

**Repo:** `bhoomitraa-frontend` (farmer portal) · **Date:** 19 December 2026
**Follow:** `AGENTS.md`, `SMART_ACTIONS.md` and the repo's existing guidelines.
**Depends on:** the backend "Delete a Soil Test Report". Its final report is pasted at the end. If it and the backend working tree differ, the working tree wins.

## 1. Goal

In the **Soil Test History** dialog (All Reports / Farm Reports / Crop Reports), each report the farmer may delete gets a **Delete / हटाएँ** button. After a confirmation, the report is deleted, and the dialog and the timeline update.

## 2. Rules

- **Clean, readable code.** Small typed changes in the existing Soil Test history, details and dialog components. No new package or state library.
- **The backend decides.**
  - Show the button **only when `can_delete` is true**.
  - When it is false, show the API `delete_blocker` label as a small muted line, and no button.
  - All messages come from the API, except the few UI keys in §4.
- Reuse the existing confirm dialog, danger button style, toast and the 409 reload pattern.
- **Do not touch:** upload, reading (extraction), the results form, the soil report dialog, the Smart Action definitions or the Crop Timeline layout.
- Every new UI key goes into both `en.json` and `hi.json`, following the screen's English / Hindi pattern.
- **Do not commit.**

## 3. Flow

| Step | What the farmer sees |
|---|---|
| 1 | Each history row: **"Delete / हटाएँ"** as a red outline button with a trash icon, next to "View Details". On mobile both buttons stack. Also on the report details screen, when `can_delete` is true. |
| 2 | A confirmation dialog:<br>– title "Delete this report? / यह रिपोर्ट हटाएँ?";<br>– the report's date, file count and result count, from the row;<br>– the line "The report, its files and all its values will be removed permanently. This cannot be undone. / रिपोर्ट, उसकी फ़ाइलें और सभी मान हमेशा के लिए हट जाएँगे। यह वापस नहीं होगा।";<br>– the API `delete_warning` in amber, if present;<br>– buttons **Cancel** and **Delete / हटाएँ** (red). |
| 3 | While deleting, the button shows progress and the dialog cannot be closed twice. |
| 4 | Success: the toast with the API `message`. The history redraws from the response; no second request. The activity in the timeline updates through the existing `apply()`, so the soil report card refreshes. |
| 5 | Deleting the "Shown now" report: the next report becomes "Shown now", as the response says. Deleting the last report: the existing empty state. If the farmer was on that report's details screen, go back to the history. |
| 6 | Errors:<br>– 409 `historical_crop` / `report_in_use`: show the API message, and keep the row;<br>– 409 stale: the existing reload pattern;<br>– 404: show the not-found message, then reload the history;<br>– a network error: show the error; nothing changes. |

## 4. Step 0 — investigate and plan (no code)

Report with file:line, then **wait for my OK**:
1. The Soil Test History list, its row component, the tabs and the details screen.
2. The existing confirm dialog, danger button, toast and 409 handling in the soil test flow.
3. The Soil Test API client, server actions and types; how `apply()` updates the timeline activity.
4. The plan:
   - changed files;
   - the new API function and server action;
   - types (`can_delete`, `delete_blocker`, `delete_warning`);
   - message keys: button, confirm title, confirm text, cancel, deleting;
   - the test list.

## 5. Tests (node --test)

- **The button:**
  - shows only when `can_delete` is true, in every tab and on details;
  - the blocker label shows when it is false.
- **The confirm dialog:**
  - shows the date, the counts and the permanent-delete line;
  - shows `delete_warning` when present;
  - Cancel deletes nothing.
- **Delete:**
  - calls the API with `expected_updated_at`;
  - shows the toast, redraws the history from the response, and updates the activity;
  - from details, goes back to history.
- **The "Shown now" and last-report cases** follow the response.
- **Errors:** 409 blockers keep the row with the message; stale → reload; 404 → reload; a network error changes nothing.
- **Regression:** upload, reading, the results form, the soil report card and dialog still work.

## 6. Verification

- `npx tsc --noEmit`, ESLint and Prettier on the changed files, `node --test tests/*.test.cjs` (0 failures), `npm run build`, and the en/hi parity check.
- **Manual:**
  - delete a duplicate report;
  - delete the "Shown now" report;
  - try a historical crop's report: no button;
  - delete a farm report used by another crop: the warning shows;
  - check that the timeline card updates;
  - check mobile width.

## 7. Final report

- Changed files, API function, server action, types and keys.
- Test and build results.
- A commit message suggestion.

---
**Backend final report (paste below):**
