import fs from "node:fs";
import path from "node:path";
import { describe, it, expect } from "vitest";
import { buildWordList, pickAdvancedWords } from "@/scripts/build-wordlist";

// Real kaikki.org entries (Wiktionary, CC BY-SA) for words the first build got wrong.
const FIXTURE = fs.readFileSync(path.join(__dirname, "../fixtures/kaikki-real.jsonl"), "utf8").split("\n").filter(Boolean);
async function* real() {
  for (const l of FIXTURE) yield l;
}
const lemmasFor = async (freq: string[]) => (await buildWordList(real(), freq.map((f, i) => `${f} ${1000 - i}`))).map((w) => w.lemma);

describe("buildWordList on real kaikki entries", () => {
  it("reads e, a and o as words, not letter names", async () => {
    const words = await buildWordList(real(), ["e 9", "a 8", "o 7"]);
    expect(words.map((w) => [w.lemma, w.pos, w.gloss.split(";")[0]])).toEqual([
      ["e", "conj", "and"], ["a", "prep", expect.stringContaining("indirect object")], ["o", "conj", "or"],
    ]);
  });

  it("maps verb forms to their verb even when the form is also a rare noun", async () => {
    expect(await lemmasFor(["ha", "ero", "possiamo", "farlo", "avere"])).toEqual(["avere", "essere", "potere", "fare"]);
  });

  it("keeps an everyday noun after its verb (lavoro, conto, spesa)", async () => {
    expect(await lemmasFor(["lavoro", "conto", "spesa", "lavorare", "contare", "spendere"])).toEqual(["lavorare", "lavoro", "contare", "conto", "spendere", "spesa"]);
  });

  it("keeps prego as 'you're welcome', not 'I pray'", async () => {
    const words = await buildWordList(real(), ["prego 9", "pregare 8"]);
    expect(words[0]).toMatchObject({ lemma: "prego", pos: "intj" });
    expect(words[0].gloss).toContain("welcome");
  });

  it("glosses both everyday readings of bene, and gente is a noun", async () => {
    const words = await buildWordList(real(), ["bene 9", "gente 8"]);
    expect(words[0].lemma).toBe("bene");
    expect(words[0]).toMatchObject({ pos: "adv" });
    expect(words[0].gloss).toMatch(/^well/);
    expect(words[1]).toMatchObject({ lemma: "gente", pos: "noun" });
  });

  it("maps pronoun and determiner forms to their base (ti → tu, miei → mio) and keeps ci", async () => {
    expect(await lemmasFor(["ti", "miei", "ci", "si", "tu"])).toEqual(["tu", "mio", "ci", "si"]);
  });

  it("leaves out a rare verb for a common noun (idea, not ideare)", async () => {
    expect(await lemmasFor(["idea"])).toEqual(["idea"]);
  });

  it("keeps an adverb that is also a form (anche is 'also', not the plural of 'hip')", async () => {
    expect(await lemmasFor(["anche", "meno"])).toEqual(["anche", "meno"]);
  });

  it("keeps a plural with its own meaning, and a pronoun that is also a form (soldi, nulla)", async () => {
    expect(await lemmasFor(["soldi", "nulla", "cose"])).toEqual(["soldi", "nulla", "cosa"]);
  });

  it("picks the common verb for a form of two verbs (volto → voltare, not volgere)", async () => {
    expect(await lemmasFor(["volto", "voltare"])).toEqual(["voltare", "volto"]);
  });

  it("prefers the everyday reading: essere and avere are verbs, io is 'I', not 'ego'", async () => {
    const words = await buildWordList(real(), ["essere 9", "avere 8", "io 7"]);
    expect(words.map((w) => [w.lemma, w.pos])).toEqual([["essere", "verb"], ["avere", "verb"], ["io", "pron"]]);
  });

  it("skips musical notes: mi and la are pronouns or articles", async () => {
    const words = await buildWordList(real(), ["mi 9", "la 8"]);
    expect(words.map((w) => [w.lemma, w.pos])).toEqual([["mi", "pron"], ["la", "article"]]);
    expect(words.map((w) => w.gloss).join(" ")).not.toContain("note");
  });

  it("maps a contraction to its preposition, not to a rare plant name", async () => {
    expect(await lemmasFor(["sulla"])).toEqual(["su"]);
  });
});

describe("pickAdvancedWords on real kaikki entries", () => {
  it("finds everyday nouns through their Wiktionary categories", async () => {
    const freq = ["lavatrice 9", "farmacia 8", "spesa 7"];
    const words = await pickAdvancedWords(real(), freq, new Set(), 150, { from: 1, to: 3 });
    expect(words.map((w) => w.lemma)).toContain("farmacia");
  });
});
