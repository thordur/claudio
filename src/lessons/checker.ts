import { z } from "zod";
import type { Lesson } from "../domain/types";
import type { LessonBrief } from "./plan";
import type { LessonModel } from "./model";

export const VerdictSchema = z.object({
  pass: z.boolean(),
  problems: z.array(z.string()).describe("Each concrete problem, with the fix. Empty when pass is true."),
});
export type Verdict = z.infer<typeof VerdictSchema>;

const CHECKER_SYSTEM = `You are a strict Italian teacher reviewing a lesson written for adult beginners.
Pass it only if all of these hold:
1. The Italian is correct: grammar, agreement, spelling and accents.
2. It sounds natural, like real Italian, not a translation.
3. It uses the new words, and otherwise only the known words and basic function words.
4. It suits the level: short, clear sentences a beginner can follow.
List every problem with its fix.`;

/** A separate model call that judges the lesson. */
export async function checkLesson(
  model: LessonModel, lesson: Omit<Lesson, "status">, brief: LessonBrief, known: string[],
): Promise<Verdict> {
  const prompt = [
    `New words: ${brief.words.map((w) => w.lemma).join(", ")}.`,
    known.length ? `Known words: ${known.join(", ")}.` : "No known words yet.",
    `Frame: ${lesson.frame ?? "(none)"}`,
    `Drills:\n${lesson.drills.map((d) => `- ${d}`).join("\n")}`,
    `Dialogue:\n${lesson.dialogue}`,
    lesson.mission ? `Mission: ${lesson.mission}` : "",
  ].join("\n\n");
  return model.generate(CHECKER_SYSTEM, prompt, VerdictSchema);
}
