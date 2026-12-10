# Spec: Date/Time Picker

## Purpose

Let the user set (or correct) the note's meeting date/time without typing a
raw datetime string, and have that value flow into the exported frontmatter.

## Behavior

- Custom picker UI (`panel/date-picker.mjs`, a 42-cell month grid), not the
  native `<input type="date">` picker — gives consistent cross-platform
  styling.
- One compound calendar/date/time button opens the picker. It exposes expanded
  state and the full selected date/time to assistive technology. There are no
  separate calendar/now icons in the metadata row.
- Use current time lives inside the picker, resets the value and displayed
  month to now. Existing Today and all Chrome date commands remain available.
- Done/Escape close and restore focus to the trigger; outside click closes
  without moving focus away from the newly clicked control. Opening focuses
  the selected day so arrow navigation is immediately available.
- Material 3 styling: circular day cells, the selected day filled with the
  primary colour, today outlined (`is-today`), "Today" as a text button and
  "Done" as the filled button.
- Keyboard navigation: arrow keys move within the grid while preserving the
  selected time.
- Time adjustment via increment/decrement controls for hour and minute
  independently. Crossing midnight wraps the time without changing the date.
- The resulting value is stored as a local `"YYYY-MM-DDTHH:MM"` string with
  no timezone component (`meetingDate` in the draft/form data) — see
  [`../architecture.md`](../architecture.md#note-draft--chromestoragelocalnotedraft).
  This is intentional: notes are personal/local artifacts, not
  timezone-portable calendar events.
- `toLocalDateTimeParts()` (`panel/date-time.mjs`, used when building
  frontmatter) derives
  `date`/`time`/`datetime` from this value, falling back to "now" if the
  stored value fails to parse.

## Edge cases to preserve

- An unparseable stored date must fall back gracefully to the current
  date/time, not throw or export a broken frontmatter value.
- Calendar rollover strings such as `2026-02-31T10:00` are invalid and must
  take the same fallback path instead of silently becoming a March date.
- The picker's keyboard navigation and click-outside-to-close should keep
  working if the picker markup changes — these are accessibility-relevant,
  don't regress them silently while touching styling.
