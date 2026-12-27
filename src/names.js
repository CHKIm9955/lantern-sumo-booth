// Every solo player gets a lantern name, so nobody has to spell one out with a single button.
// Both lists are short, friendly and safe to put on a public screen in any order.
const FIRST = ["BRAVE", "CALM", "CLEVER", "COSMIC", "DARING", "EAGER", "FLYING", "GENTLE", "GLOWING", "GOLDEN", "HAPPY", "LUCKY", "MIGHTY", "NIMBLE", "PROUD", "QUICK", "QUIET", "SHINY", "SLEEPY", "SPARKLY", "STEADY", "SUNNY", "SWIFT", "TINY"];
const SECOND = ["BADGER", "BEAR", "COMET", "CRANE", "DRAGON", "FALCON", "FERN", "FIREFLY", "FOX", "FROG", "HERON", "KOI", "LOTUS", "LYNX", "MOTH", "OTTER", "OWL", "PANDA", "RABBIT", "REED", "SPARROW", "TIGER", "TURTLE", "WILLOW"];
export const NAME_COUNT = FIRST.length * SECOND.length;

/** A name that is not in `taken` yet. After a very long day, when every name is gone, names start to repeat with a number. */
export function lanternName(rnd, taken = new Set()) {
  const start = Math.floor(rnd() * NAME_COUNT);
  for (let round = 1; ; round++) {
    for (let k = 0; k < NAME_COUNT; k++) {
      // 145 shares no factor with 576, so this walks over every pair once
      const n = (start + k * 145) % NAME_COUNT, name = `${FIRST[n % FIRST.length]} ${SECOND[Math.floor(n / FIRST.length)]}${round > 1 ? ` ${round}` : ""}`;
      if (!taken.has(name)) return name;
    }
  }
}
