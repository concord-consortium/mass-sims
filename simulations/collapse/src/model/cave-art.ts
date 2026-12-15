import { type Conditions, formatWhole, isCollapsed } from "./erosion";

/**
 * The image source for a sample's cross-section drawing, or `null` when there is none. There are no
 * drawings yet (MAS-59), so every row shows the stand-in. To add them, put the files in
 * `src/assets/cave/` and return their URLs here.
 */
export function caveArtFor(_conditions: Conditions, _years: number): string | null {
  return null;
}

/**
 * The large drawing's text alternative, in the prototype's three wordings: a collapsed roof,
 * granite (which names its three layers, so the reader knows where the measured one starts), and
 * limestone. `roof` is the sample's weathered rock in mm.
 */
export function caveAltText(conditions: Conditions, years: number, roof: number): string {
  const rock = conditions.rock.toLowerCase();
  const lead = `Cross-section ${formatWhole(years)} years before collapse:`;
  if (isCollapsed(roof)) {
    return `${lead} the ${rock} roof has given way and the ground above has sunk into the cave.`;
  }
  if (conditions.rock === "Granite") {
    return (
      `${lead} red clay soil over ${formatWhole(roof)} millimeters of weathered rock ` +
      "with rounded corestones, over solid granite."
    );
  }
  return `${lead} soil over ${rock}, with ${formatWhole(roof)} millimeters of weathered rock.`;
}
