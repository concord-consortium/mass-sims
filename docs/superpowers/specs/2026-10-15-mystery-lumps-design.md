# Mystery Lumps — design

**Story:** [MAS-57](https://concord-consortium.atlassian.net/browse/MAS-57)
**Date:** 2026-10-15
**Status:** approved design, not yet planned

## What it is

Four pale lumps washed up on a beach. A student runs tests on them to work out what each
one is, and writes the argument up on paper. **The sim never asks for an identification and
never grades one** — its whole job is to produce observations a student can cite as evidence.

The lumps are shell rock, sea salt, palm oil and paraffin wax. Handling a lump sorts them
into a rough pair and a waxy pair; past that, every claim has to rest on a reaction.

## The science model

Fixed assignment, the same for every student, so a class can talk about "sample X" and mean
the same thing:

| Lump | W | X | Y | Z |
|---|---|---|---|---|
| | paraffin wax | sea salt | palm oil | shell rock |

One action is **free, repeatable and non-destructive**: *observe*. Three are
**destructive — each lump has material for exactly one**: water, vinegar, warm bath.

### Observations

Nothing is interpreted for the student. Captions describe what happens; they never name a
substance or a class of substance ("a steady stream of small bubbles", never "a carbonate").

| | Handle | Water | Vinegar | Warm bath |
|---|---|---|---|---|
| **Sea salt** | pale and rough | dissolves away, water stays clear | dissolves away, no bubbles | nothing (it stays dry) |
| **Shell rock** | pale and rough | nothing | **a steady stream of small bubbles** | nothing, at any temperature |
| **Palm oil** | pale and waxy | nothing | nothing | **slumps and runs at 35 °C** |
| **Paraffin** | pale and waxy | nothing | nothing | **softens, then melts, at 55 °C** |

### Settings

The warm bath has no student-facing dial; it runs its whole range every time. The lump sits in
a dry dish inside the bath, so only heat reaches it. One run starts at room temperature (20 °C),
steps through 35, 55 and 65 °C, and returns to 20 °C, two simulated minutes at each. The note
reports the step where the lump changes. The bath stands on a hot plate whose
reading shows each temperature as the run reaches it. A melted lump hardens on the last step, which is what lets it be weighed:
the dish is carried to the scale and turned over just above it, and the lump drops out onto the
platform. The dish never touches the scale. Palm oil melts at the 35 °C step and paraffin at 55 °C, matching the known-substances table in the
student handout. Salt and shell rock never change.

### Mass

A digital scale stands in the middle of the bench and is where a lump rests, with the test
equipment off to its right. **The scale weighs the bare lump, never the equipment**, to
0.1 g:

1. A chosen lump comes down from the tray onto the scale, and the reading settles on its mass.
2. Observe records that mass along with the description.
3. Run lifts the lump into the equipment. The scale drops to 0.0 g and stays there while the test
   plays.
4. Whatever is left returns to the scale and is weighed again. A
   melted lump comes back as a cooled, flat disc. A dissolved one does not come back: the scale
   stands empty at 0.0 g.

**A test records only the mass after it.** The mass before is on record only if the student used
Observe first: planning for a comparison is part of designing the experiment. Lumps are roughly
5–7 × 3 × 2 cm and deliberately differ in size, so the starting mass doesn't rank densities
and split a pair for free. Only a change in mass counts as evidence.

| Lump | Density (g/cm³) | Volume (cm³) | Mass (g) |
|---|---|---|---|
| W paraffin | 0.90 | 38 | 34.2 |
| X sea salt | 2.17 | 31 | 67.3 |
| Y palm oil | 0.89 | 40 | 35.6 |
| Z shell rock | 2.70 | 36 | 97.2 |

Dissolving takes the lump's mass to 0, worded as "no lump left to weigh" because the salt is still in the water. Shell rock in vinegar loses 0.4 g. Melting and softening change nothing, because
the material is all still there.

### Where the mass went

**Weigh test** weighs the water or vinegar itself. The lump is set aside on the counter, the vessel
goes onto the scale and back, and the lump returns. The scale is zeroed for the empty vessel, so the
reading is the liquid and whatever is in it. It goes on record as soon as it settles, while the
liquid is still on the scale. The button is disabled for the warm bath, which keeps the lump dry, and
while anything is moving. It works before the test and, for the liquid the test used, after it.

Every run starts with 250.0 g of fresh liquid, enough to dissolve all the salt.

| Test | Lump (g) | Liquid (g) | Total (g) |
|---|---|---|---|
| Sea salt in water or vinegar | 67.3 → 0.0 | 250.0 → 317.3 | 317.3 → 317.3 |
| Shell rock in vinegar | 97.2 → 96.8 | 250.0 → 250.2 | 347.2 → 347.0 |
| Any other lump in water or vinegar | unchanged | 250.0 → 250.0 | unchanged |

Of the 0.4 g the shell rock loses, carbon dioxide is 44% by mass, so about 0.2 g leaves as gas and
0.2 g stays in the vinegar. The tube is labeled "open tube of vinegar" so the shortfall has an explanation.

Nothing reminds a student to weigh the liquid first. Weighed only afterwards, it has a dash under
Pre Test, and the student has no evidence of a change.

### What the puzzle costs

Handling leaves two look-alike pairs. One test on *one member* of a pair cracks that pair by
elimination, so a sharp student finishes on **two tests** — water or vinegar for the rough
pair, the bath for the waxy pair. A student who wants a reaction behind every claim
spends all four. That gap between "solved" and "evidenced" is the thing the
paper assignment can ask about; the sim takes no position on it.

## What a student does

The Simulation column is a **sample tray** across its full width and a **Test Lab** filling the
rest below it.

The tray holds the lumps that still have material, each a picture and a letter, W to Z. **Clicking one
puts it on the bench** — click to select rather than drag, so the tray is reachable by keyboard
and screen reader like every other control in the repo. Drag-and-drop can be added later as a
second way in, never as the only one.

The Test Lab is a drawing of a lab bench with the chosen lump on it:

- **Choose a Test** — a bubble down the right side of the Test Lab: water, vinegar, warm bath.
  Choosing one brings that test's apparatus onto the bench: an open tube of vinegar, a dry dish in
  the bath, and so on.
- **Observe** — on the counter at the left, staying put when the lump goes
  to the apparatus; not in the test bubble, because it is free. Available
  whenever a lump is on the bench, before its test and after but not while it runs (that would
  give the result away early), and never consuming it. What it reports changes as the lump does: palm
  oil is a pale, waxy lump beforehand and a cooled, flat disc after the bath, dissolved salt cannot be
  picked up at all. Both the before and the after observation are kept, because the pair is the
  argument a student writes up.
- **Run** — in the bench's bottom-right corner. Once the lump's test has run, **Reset Test**
  takes its place and gives that one lump its material back.

The latest observation's caption is laid over the bench's wall, below the timer, so the bench keeps its full height.

Running a test spends the lump. **It then leaves the tray**, because there is no material left
to test — but it **stays on the bench until the student picks a different lump**. That window is
the only time it can still be examined, and how it feels after its test is evidence too.
Everything already observed stays in the Data column regardless.

**New** starts a fresh trial: four new lumps of the same four substances, every budget restored,
and the previous trial's card stays on screen. **Reset Trial** clears the current trial's results
in place — cheaper than a new trial but it erases the record of what was tried, which is why New
is the better habit.

Animations run about four seconds regardless of the time they represent. The compression is
stated in the caption rather than hidden, and that caption doubles as the accessible description.

## Layout

Shared three-region frame, built to Nor'easter's shipped look — pale blue surface, white panels,
blue borders, navy text, pill chips. (`docs/ui-design-plan.md` describes grey panels with notched
chips; it is stale, and this sim does not follow it.)

- **Trials** — one tall card per trial, accumulating a row per lump: a small icon of the lump as
  its test left it, "Sample W", and the test it was given. `New` at the foot; reset on the selected card.
- **Simulation** — the sample tray ("Choose a sample") across the full width on top, and the
  Test Lab below it with its bench and test bubble ("Choose a Test").
- **Data** — the record, and the only place results persist once a lump has left the bench. An
  **Observations** table with two columns, **Pre Test** and **Post Test**, and a row per sample
  that has been examined or tested. Pre Test holds a dash unless the student used Observe
  before the test. The masses sit in a row of their own under the notes, so they
  line up across the columns. A liquid that was weighed adds a row, "Mass of water" or "Mass of vinegar". Notes are terse: a test that does nothing reads "No change." Since the sim asks
  for no identification, this panel is the deliverable.

## Under the hood

Scaffolded with `yarn new-sim mystery-lumps`; shared frame, controls and charts throughout, per
`docs/adding-a-new-sim.md`.

```
src/model/
  substances.ts   the four substances and the fixed lump assignment
  tests.ts        the five actions, and which consume material
  observe.ts      observe(substance, test, prior?) -> { caption, visual }
src/components/
  lump-row.tsx        the four lumps; click to put on the bench; holds end states
  test-stage.tsx      the apparatus a lump animates into, in place
  test-lab.tsx        the bench: apparatus, lump, Observe, Run / Reset Test
  test-picker.tsx     the Choose a Test bubble
  trial-card-body.tsx what fills a shared <TrialCard>
  evidence-panel.tsx  the Data region
```

`observe()` is a pure function with no randomness — every fact in the table above lives there
and nowhere else, which is what the unit tests point at. State is the trial list plus the
selection; animation progress is never persisted.

### Saved state

```ts
interface Touches { before: boolean; after: boolean }
interface LumpRecord {
  examined: Touches;
  weighed: { before: LiquidId[]; after: boolean };
  result: { test: TestId } | null;
}
interface Trial { id: string; lumps: Record<LumpId, LumpRecord> }
interface SavedState { trials: Trial[]; selectedTrialId: string }
```

Captions are derived from `observe()` on render rather than stored, so a wording fix reaches
work a student saved earlier.

### Logging

`lump_examined`, `test_weighed` and `test_run` (params: lump, test), `trial_started`,
`trial_reset`. All snake_case, within GA4's limits.

## Testing

- **`observe()`** — every substance against every test, asserted against the
  table above. The bath's full 20/35/55/65/20 sequence gets its own case for each wax.
- **The one-shot rule** — a lump with a result is absent from the Lump dropdown; `New` restores
  every budget; `Reset Trial` restores the current trial's.
- **Free action** — examining never consumes a lump.
- **Saved state** — a round trip through `SavedState` reproduces the trials and the selection.

## Deliberately out of scope

Identification UI and any notion of a right answer. Scoring. Varying the lump assignment per
student — rejected for fairness. A fifth substance (sea glass was dropped). A UV lamp test and smell (also dropped).
