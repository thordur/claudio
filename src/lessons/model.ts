import Anthropic from "@anthropic-ai/sdk";
import { betaZodOutputFormat } from "@anthropic-ai/sdk/helpers/beta/zod";
import type { ZodType } from "zod";

/** The one thing the writer and checker need from a model: a prompt in, a value matching the schema out. */
export interface LessonModel {
  generate<T>(system: string, prompt: string, schema: ZodType<T>): Promise<T>;
}

export const LESSON_MODEL_ID = "claude-opus-5-5";

/** Claude Opus 5.5 with structured output. Refusals fall back server-side; a final refusal throws. */
export function anthropicModel(client: Anthropic = new Anthropic()): LessonModel {
  return {
    async generate<T>(system: string, prompt: string, schema: ZodType<T>): Promise<T> {
      const res = await client.beta.messages.parse({
        model: LESSON_MODEL_ID,
        max_tokens: 8000,
        betas: ["server-side-fallback-2026-07-01"],
        fallbacks: "default",
        output_config: { effort: "high", format: betaZodOutputFormat(schema) },
        system,
        messages: [{ role: "user", content: prompt }],
      });
      if (res.stop_reason === "refusal") throw new Error("The model declined to write this lesson");
      if (res.stop_reason === "max_tokens") throw new Error("The lesson was cut off (max_tokens)");
      if (res.parsed_output == null) throw new Error("The model's answer did not match the lesson schema");
      return res.parsed_output as T;
    },
  };
}
