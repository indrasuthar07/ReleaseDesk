import {
  briefSchema,
  generatedKitSchema,
  makeKit,
  type SavedRelease,
} from "./schemas";

const examples = [
  {
    name: "Dooriyan",
    type: "Song" as const,
    genre: "Hindi indie",
    mood: "Emotional and nostalgic",
    language: "Hindi and English",
    concept:
      "An emotional Hindi indie song about two people who love each other but are separated by time and distance, holding on through memories.",
    titles: [
      "Dooriyan | A Hindi Indie Song About Love & Distance",
      "Dooriyan — Some Distances Stay With Us",
      "Dooriyan | Tum Door Ho, Yaadein Nahi",
      "What Remains When Love Is Far Away? | Dooriyan",
      "Dooriyan — Hindi Indie Song",
    ],
    description:
      "Tum door ho, par yaadein paas hain.\n\nDooriyan is a Hindi indie song about the quiet space between two people who still love each other. Time moves on; familiar moments refuse to fade.\n\nFor anyone who has found a little comfort in an old memory, this song leaves room to feel it all.\n\nListen, share it with someone you miss, and tell us which memory it brings back.",
    hashtags: [
      "Dooriyan",
      "HindiIndie",
      "IndieSong",
      "LoveAndDistance",
      "HindiMusic",
      "NostalgicMusic",
      "IndieRomance",
      "SongsAboutLove",
    ],
    thumbnailTexts: [
      "Tum Door, Yaadein Paas",
      "Love Across The Distance",
      "Some Memories Stay",
    ],
    socialCaption:
      "Kuch dooriyan sirf faasle nahi hoti. Dooriyan is a Hindi indie song for the memories that stay, even when someone can't. Listen and share it with the person it reminds you of.",
  },
  {
    name: "The Last Light",
    type: "Short Film" as const,
    genre: "Science fiction",
    mood: "Quiet suspense",
    language: "English",
    concept:
      "A science fiction short film about a photographer discovering that the last photograph taken each day reveals a future event.",
    titles: [
      "The Last Light | A Sci-Fi Short Film",
      "The Last Light — Tomorrow, Caught in a Frame",
      "What Would You Do With a Photograph of Tomorrow?",
      "The Last Photo of the Day Shows the Future | The Last Light",
      "The Last Light — A Photographer's Uncertain Future",
    ],
    description:
      "One last photograph. A moment that hasn't happened yet.\n\nThe Last Light follows a photographer who discovers that the final image taken each day reveals a future event. A familiar act becomes an unsettling question: what do you do when you can see what comes next?\n\nA science fiction short film about anticipation, observation and the uncertainty of knowing.\n\nWatch the film and tell us: would you take another photograph?",
    hashtags: [
      "TheLastLight",
      "SciFiShort",
      "ShortFilm",
      "ScienceFiction",
      "PhotographyFilm",
      "FutureVisions",
      "SpeculativeFiction",
      "FilmDiscussion",
    ],
    thumbnailTexts: [
      "Tomorrow In A Frame",
      "One Photo Too Many",
      "The Future Looks Back",
    ],
    socialCaption:
      "The last photograph of the day reveals tomorrow. Would you keep looking? Step into The Last Light, a science fiction short film about a photographer facing an impossible discovery. Watch and share your answer.",
  },
  {
    name: "Neon Nights",
    type: "Music Video" as const,
    genre: "Electronic",
    mood: "Atmospheric and solitary",
    language: "English",
    concept:
      "An electronic music video following a solitary character through a neon-lit city at midnight.",
    titles: [
      "Neon Nights | Electronic Music Video",
      "Neon Nights — Alone in a City That Never Dims",
      "A Midnight Walk Through Neon Nights",
      "Where Do You Go When the City Won't Sleep? | Neon Nights",
      "Neon Nights — Electronic Sounds After Midnight",
    ],
    description:
      "Midnight. Electric light. One person moving through it all.\n\nNeon Nights pairs electronic music with a solitary journey through a neon-lit city. The streets become a space to drift, watch and feel the distance between a busy city and a quiet mind.\n\nWatch the music video, settle into its atmosphere, and tell us which moment stayed with you.",
    hashtags: [
      "NeonNights",
      "ElectronicMusic",
      "MusicVideo",
      "MidnightCity",
      "NeonCity",
      "NightWalk",
      "ElectronicVideo",
      "CityAtNight",
    ],
    thumbnailTexts: [
      "Alone After Midnight",
      "Lost In City Light",
      "The Night Keeps Moving",
    ],
    socialCaption:
      "A city full of light. A journey taken alone. Neon Nights follows one character through the streets at midnight, set to electronic music. Watch the video and stay in the atmosphere a little longer.",
  },
];
export const demoOptions = examples.map((example, index) => ({
  index,
  name: example.name,
  type: example.type,
  genre: example.genre,
}));
export function loadDemo(index: number): SavedRelease {
  const example = examples[index];
  if (!example) throw new Error("Choose an available example.");
  const brief = briefSchema.parse({
    contentType: example.type,
    concept: example.concept,
    releaseName: example.name,
    genre: example.genre,
    mood: example.mood,
    language: example.language,
  });
  const kit = makeKit(
    generatedKitSchema.parse({
      titles: example.titles.map((text, i) => ({
        text,
        approach: [
          "Search-friendly",
          "Cinematic",
          "Emotional",
          "Curiosity-driven",
          "Professional",
        ][i],
      })),
      description: example.description,
      hashtags: example.hashtags.map((tag) => `#${tag}`),
      thumbnailTexts: example.thumbnailTexts,
      socialCaption: example.socialCaption,
    }),
  );
  const now = new Date().toISOString();
  return {
    id: crypto.randomUUID(),
    schemaVersion: 1,
    brief,
    kit,
    selectedTitleId: kit.titles[0].id,
    createdAt: now,
    updatedAt: now,
    source: "demo",
  };
}
