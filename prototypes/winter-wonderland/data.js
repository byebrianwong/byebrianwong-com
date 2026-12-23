// The places in the village, from lib/apps.ts (Tap Search stays out, as on the live site).
export const APPS = [
  { id: "wonder-lens", name: "Wonder Lens", tagline: "A 3D photo-safari ride", accent: "#7fc7a4", link: "https://wonderlens.byebrianwong.com", game: true, text: "Ride through hand-built 3D worlds from Ghibli, Wes Anderson and Amélie, and photograph the moments that make each one come alive." },
  { id: "mainstream-hipster", name: "Mainstream Hipster", tagline: "Mainstream or hipster?", accent: "#ec4899", link: "https://mainstreamhipster.byebrianwong.com", game: true, text: "Rank everything from mainstream to hipster, scored on real Wikipedia, stream, and view-count data. How niche is your taste?" },
  { id: "edm-atlas", name: "EDM Atlas", tagline: "Map the world of EDM", accent: "#d946ef", link: "https://edmatlas.byebrianwong.com", text: "Explore electronic dance music as a 3D star map. Every genre is a star, and related genres link into constellations." },
  { id: "triveal", name: "Triveal", tagline: "Countdown-clue trivia", accent: "#14b8a6", link: "https://triveal.byebrianwong.com", game: true, text: "A daily trivia game of counting-down clues. Guess early for glory, or hold out for the giveaway." },
  { id: "saturday-boring-cereal", name: "Saturday Boring Cereal", tagline: "Healthy cereal, ranked", accent: "#eab308", link: "https://saturdayboringcereal.byebrianwong.com", text: "One reviewer walks the healthy-cereal aisle so you don't have to. The only aisle where boring is a brag." },
  { id: "little-lexicon", name: "Little Lexicon", tagline: "Big words that stick", accent: "#fb7185", link: "https://littlelexicon.byebrianwong.com", text: "Learn the big words. Spaced repetition brings each word back just before you forget it." },
  { id: "dodone", name: "Do Done", tagline: "AI-native to-do app", accent: "#22d3ee", link: "https://dodone.byebrianwong.com", text: "A tasks and to-do app built for speed, designed to work right inside Claude and Codex." },
  { id: "regibee", name: "Regibee", tagline: "Universal gift registry", accent: "#f59e0b", link: "https://regibee.com", text: "One registry for weddings, baby showers, housewarmings, and more. Pull gifts from any store into a single list." },
  { id: "second-guess", name: "Second Guess", tagline: "Be #2 to become #1", accent: "#8b5cf6", link: "https://secondguess.byebrianwong.com", game: true, text: "A real-time party game where being popular loses. Match the crowd's second-favorite answer." },
  { id: "little-one-percentile", name: "Little One Percentile", tagline: "Interactive baby growth chart", accent: "#eb6834", link: "https://lopercentile.byebrianwong.com", text: "See where a baby's weight, length or head size falls on the WHO growth charts, for every day from birth to 2 years." },
  { id: "about", name: "About Brian", tagline: "Who built this village", accent: "#c8463d", link: "https://byebrianwong.com/about", text: "The log cabin is Brian's. His card would open here, the same as it does on the live site." },
];
export const app = (id) => APPS.find((a) => a.id === id);

/** The six redesigns, in the order they're shown. */
export const DESIGNS = [
  { id: "pop-up-book", name: "Pop-Up Book", line: "The village folds up out of an open storybook on Brian's desk.", hint: "Move to look around. Pull the tab to close the book and open it again.", touch: "Drag sideways to look around, and tap a building to open it." },
  { id: "snow-globe", name: "Snow Globe", line: "The whole town under glass, on a windowsill at dusk.", hint: "Drag to turn the globe. Drag fast to shake up the snow.", touch: "Drag to turn the globe. Drag fast to shake up the snow." },
  { id: "lantern-night", name: "Lantern Night", line: "A shadow box after dark: layers of cut paper with lamps glowing between them.", hint: "Move to slide the paper layers past each other.", touch: "Drag sideways to see the whole street, and tap a building to open it." },
  { id: "paper-mountain", name: "Paper Mountain", line: "Stacked sheets make a mountain, with a train winding around it at sunrise.", hint: "Drag to walk around the mountain.", touch: "Drag to walk around the mountain." },
  { id: "little-planet", name: "Little Planet", line: "A tiny round world with the village wrapped all the way around it.", hint: "Drag to roll the planet.", touch: "Drag to roll the planet." },
  { id: "advent-house", name: "Advent House", line: "One grand paper house, with an app behind each big numbered shutter.", hint: "Point at a shutter to open it.", touch: "Drag sideways to see it all, and tap a shutter to open it." },
];
