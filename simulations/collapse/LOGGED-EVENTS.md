# Logged Events — Collapse!

This document lists every analytics event the Collapse! simulation logs, for researchers analyzing
portal-report data and for tools/LLMs that need a single reference.

Events are emitted through the shared `useLogEvent` hook, which dual-transports each event to
[`@concord-consortium/lara-interactive-api`](https://github.com/concord-consortium/lara-interactive-api)'s
`log(action, data)` (→ portal-report when embedded) and to GA4 via `gtag` (when configured). Both
transports silently no-op when unavailable. Event names are snake_case; payloads are flat objects.

## Common parameters

| Parameter | Type | Meaning |
| --- | --- | --- |
| `trial` | string | The trial's letter (`"A"`–`"D"`). Present on every event. |

## Events

### Trials column (shared)

| Event | Trigger | Parameters |
| --- | --- | --- |
| `trial_selected` | A trial is selected (card click or keyboard nav) | `{ trial, previous }` |
| `trial_reset` | The selected trial's **Reset** affordance in the Trials column is pressed | `{ trial }` |

### Simulation panel

| Event | Trigger | Parameters |
| --- | --- | --- |
| `sample_years_set` | The timeline value changes, from the timeline slider or the year stepper's arrows | `{ trial, value, previous, source }` |

### Cross Section

| Event | Trigger | Parameters |
| --- | --- | --- |
| `collapse_replayed` | The Cross Section's **Replay** button is pressed (named "Play the collapse" under reduced motion). The collapse that plays by itself when the year-0 row is selected is not logged, because the row selection is. | `{ trial, years }` |

### Data table

| Event | Trigger | Parameters |
| --- | --- | --- |
| `sample_taken` | The **Sample** button is pressed | `{ trial, id, years, rate, roof, collapsed, sampleCount }` |
| `sample_selected` | A table row is selected or deselected (click, Enter, or Space), or keyboard focus selects it | `{ trial, id, years, selected }` |
| `sample_deleted` | A row's delete button is pressed | `{ trial, id, years, remaining }` |
| `table_sorted` | A column heading is pressed, in the data table or the Compare Trials view | `{ trial, key, direction, view }` |

### Compare Trials

| Event | Trigger | Parameters |
| --- | --- | --- |
| `compare_opened` | The **Compare Trials** button is pressed | `{ trial, pinnedYears }` |
| `compare_closed` | The view's close button or Escape closes it | `{ trial, source }` |
| `compare_year_pinned` | A row in the view is pressed (click, Enter, or Space), or keyboard focus pins its year | `{ trial, years, pinned, trials }` |

## Notes

- `trial_selected` carries `previous`, the letter that was selected before the change. It is skipped
  when the target is already the active trial — re-clicking or keyboard-navigating back onto the
  selected card logs nothing.
- Collapse has four fixed trials (A–D), so there is no `trial_added` event.
- `trial_reset`: Reset clears the trial's samples and moves its timeline value back to 200000, with
  no `sample_years_set` event. So the trial's next `previous` can differ from its last logged
  `value`. It can fire on a trial with no samples, when only the timeline value has moved.
- `sample_years_set`: `value` and `previous` are in years before collapse (one of the sixteen timeline
  values, 200000 down to 0). `source` is `"slider"` (keyboard or pointer on the timeline) or
  `"stepper"` (the Earlier / Later arrows). Each key press or arrow press is one event. A pointer
  press and drag on the timeline is also one event, sent when the pointer is released, with
  `previous` the value before the press. It fires only when the value changes, so a press at
  either end, or a drag that ends on its starting value, logs nothing. Each trial has its own
  value; `trial` is the trial whose value changed.
- `id` identifies the sample within its trial: `trial` + `id` is unique, and the same pair appears
  on the sample's `sample_taken`, `sample_selected`, and `sample_deleted` events. Ids count up from
  1 in each trial and are never reused, even after a delete or a reset, so they can have gaps. The
  same year can be sampled more than once; `id` tells those samples apart, `years` does not.
- `sample_taken`: `rate` is the reported erosion rate in mm per 1,000 years, and `roof` is the
  weathered rock in mm (the column students see as "Weathered rock"). For limestone it is the rock
  left above the cave, which shrinks toward year 0, or 0 once the roof has collapsed. For granite
  it is the depth of the weathered layer, which grows toward year 0. Both are logged unrounded; the
  table shows them rounded (a rate under 1 to 2 decimals). `collapsed` is `true` once the roof has
  collapsed. `sampleCount` is the trial's number of samples after this one.
- `sample_selected`: `selected` is `true` when the row became selected and `false` when the
  selected row was pressed again to deselect it. `years` is that row's year either way. Taking a
  sample also selects the new row, but logs only `sample_taken`.
- **Keyboard focus selects and pins, and its event waits.** Keyboard focus on a data table row
  selects it, and keyboard focus on a Compare Trials row pins its year, so a student can arrow
  through the rows to animate the pictures. A keyboard move never deselects or clears, so its
  event always has `selected: true` or `pinned: true`. The event waits 1 second, and each change of
  selection or pin restarts the wait, so only the selection or pin that stays for 1 second is
  logged. A move that keeps it the same (to a row's delete button, or to a row with the pinned
  year) does not restart the wait. The event is logged up to 1 second after the student stopped.
  The next logged action sends a waiting event first, so the order of events stays correct. A
  change of trial, the data table unmounting, or closing the Compare Trials view also sends it at
  once. Moving focus out of the rows does not: the wait goes on.
- `sample_deleted`: `remaining` is the trial's number of samples after the delete.
- `table_sorted`: `key` is the pressed column: `"years"`, `"rate"`, or `"roof"`. `direction` is the
  state after the press: `"ascending"`, `"descending"`, or `"none"` (back to the order the samples
  were taken in). Each heading cycles through the three. The sort is shared by all trials and by
  both views; `trial` is the one selected when it was pressed. `view` is `"table"` for the data
  table's headings and `"compare"` for the Compare Trials view's.
- The Compare Trials view's events carry `trial`, the trial selected in the Trials column while the
  view is open; the view shows all four. Opening and closing it, and pinning, do not change the
  saved state.
- `compare_opened`: `pinnedYears` is the year the view opens with pinned, the year of the selected
  row in the selected trial, or `null` when that trial has no selected row. It is one of the
  sixteen timeline values.
- `compare_closed`: `source` is `"close"` (the close button) or `"escape"`.
- `compare_year_pinned`: `years` is the pressed row's year, one of the sixteen timeline values.
  `pinned` is `true` when that year became the pinned year and `false` when it was already pinned
  and the press cleared it. `trials` lists the letters of the trials with a sample at that year, in
  A–D order. A pin is a year, not a sample, so it names no `id`: every row with that year, in every
  trial, is pinned together.
- These are the only events Collapse logs; new interactions add their events to this file.
