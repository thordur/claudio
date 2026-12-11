import { z } from "zod";
import type { Lesson } from "../domain/types";
import type { LessonBrief } from "./plan";
import type { LessonModel } from "./model";

export const DraftSchema = z.object({
  frame: z.string().nullable().describe("The phrase frame drilled in this lesson, e.g. 'Vorrei …', or null"),
  drills: z.array(z.string()).describe("6 to 10 short Italian drill sentences using the frame and the new words"),
  dialogue: z.string().describe("A short, natural Italian dialogue (6 to 10 lines) that uses the new words"),
  mission: z.string().nullable().describe("For place lessons: one small real-world task, in English; otherwise null"),
});
export type Draft = z.infer<typeof DraftSchema>;

const WRITER_SYSTEM = `You write short Italian lessons for adult beginners who learn by speaking and writing with an AI tutor.
Write in Italian directly. Do not translate from English. The Italian must sound like something an Italian would really say.
Use only the lesson's new words, the known words you are given, and the most basic function words (articles, prepositions, pronouns, common forms of essere and avere).`;

const SCENE: Record<string, string> = {
  survival: "survival Italian: greetings, please and thank you, yes and no, numbers, getting by",
  frames: "a phrase frame to swap words into (e.g. Vorrei …, Avete …?, Quanto costa …?, Dov'è …?)",
};

function describe(brief: LessonBrief): string {
  if (brief.layer === "place") return `a scene at the ${brief.place === "cafe" ? "café (bar)" : brief.place}`;
  if (brief.layer === "everyday") return `everyday life: ${brief.topic}`;
  return SCENE[brief.layer];
}

export function writerPrompt(brief: LessonBrief, known: string[], problems?: string[]): string {
  const lines = [
    `Lesson ${brief.number}: ${describe(brief)}.`,
    `New words (dictionary form, meaning): ${brief.words.map((w) => `${w.lemma} (${w.gloss})`).join("; ")}.`,
    known.length ? `Known words: ${known.join(", ")}.` : "There are no known words yet: this is the very first lesson.",
    "Use every new word at least once, in whatever form fits.",
  ];
  if (problems?.length) {
    lines.push("A reviewer rejected the previous draft. Fix these problems:", ...problems.map((p) => `- ${p}`));
  }
  return lines.join("\n");
}

/** One writer call. Returns the lesson without a status; the checker decides that. */
export async function writeLesson(
  model: LessonModel, brief: LessonBrief, known: string[], problems?: string[],
): Promise<Omit<Lesson, "status">> {
  const d = await model.generate(WRITER_SYSTEM, writerPrompt(brief, known, problems), DraftSchema);
  return {
    number: brief.number,
    layer: brief.layer,
    ...(brief.place ? { place: brief.place } : {}),
    wordRanks: brief.words.map((w) => w.rank),
    ...(d.frame ? { frame: d.frame } : {}),
    drills: d.drills,
    dialogue: d.dialogue,
    ...(d.mission ? { mission: d.mission } : {}),
  };
}
