import { type Conditions, formatWhole, isCollapsed } from "./erosion";

/**
 * The image source for a sample's cross-section drawing, or `null` when there is none. There are no
 * drawings yet (MAS-59), so every row shows the stand-in. To add them, put the files in
 * `src/assets/cave/` and return their URLs here.
 */
export function caveArtFor(_conditions: Conditions, _years: number): string | null {
  return null;
}

/** The museum, and the two cars parked inside it, are drawn from this many years on. */
const CARS_FROM = 20;

/**
 * The large drawing's text alternative, in the prototype's three wordings: limestone, granite and
 * a collapsed roof. `roof` is the sample's weathered rock in mm. The wordings name the museum and
 * the cars only where they are drawn, and use no words for how the rock changed.
 *
 * Wet limestone at year 0 opens on year 10's picture before the roof falls. For that moment, pass
 * year 10's roof with `years` 0 to get the matching text.
 */
export function caveAltText(conditions: Conditions, years: number, roof: number): string {
  const rock = conditions.rock.toLowerCase();
  const cars = years <= CARS_FROM;
  const lead = `Cross-section, ${formatWhole(years)} years before collapse. `;
  const museum = "A museum has been built on the ground above, with two cars parked inside it. ";
  if (isCollapsed(roof)) {
    return (
      `${lead}The ${rock} roof of the cave has given way, opening a sinkhole. ` +
      "The ground above has sunk into the cave" +
      (cars ? ", taking the museum floor and both parked cars down with it." : ".")
    );
  }
  if (conditions.rock === "Granite") {
    return (
      lead +
      (cars ? `${museum}Under the red clay soil, ` : "Under the grass and red clay soil, ") +
      `the rock is ${rock} all the way down. No cave has formed in it. ` +
      `The top ${formatWhole(roof)} millimeters are weathered into rounded blocks, ` +
      `and below that the ${rock} is solid.`
    );
  }
  return (
    lead +
    (cars ? `${museum}Under the soil, ` : "Under the grass and soil, ") +
    `the rock is ${rock} all the way down. An arched cave has formed in it, ` +
    `under ${formatWhole(roof)} millimeters of rock. Blocks of ${rock} have fallen ` +
    "from the cave's ceiling and piled up on its floor."
  );
}
