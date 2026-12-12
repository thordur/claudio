import { describe, it, expect } from "vitest";
import { buildWordList, pickAdvancedWords, extractSayings } from "@/scripts/build-wordlist";

const e = (o: object) => JSON.stringify({ lang_code: "it", ...o });
const sense = (gloss: string, extra: object = {}) => ({ glosses: [gloss], ...extra });
const formOf = (lemma: string) => ({ glosses: [`inflection of ${lemma}`], form_of: [{ word: lemma }] });

const KAIKKI = [
  e({ word: "essere", pos: "verb", senses: [sense("to be", { examples: [{ text: "Sono stanco." }] })] }),
  e({ word: "sono", pos: "verb", senses: [formOf("essere")] }),
  e({ word: "è", pos: "verb", senses: [formOf("essere")] }),
  e({ word: "avere", pos: "verb", senses: [sense("to have")] }),
  e({ word: "ha", pos: "verb", senses: [formOf("avere")] }),
  e({ word: "non", pos: "adv", senses: [sense("not")] }),
  e({ word: "che", pos: "conj", senses: [sense("that")] }),
  e({ word: "Roma", pos: "name", senses: [sense("Rome")] }),
  e({ word: "caffè", pos: "noun", senses: [sense("coffee")] }),
  e({ word: "casa", pos: "noun", senses: [sense("house", { topics: ["household"] })] }),
  e({ word: "lavatrice", pos: "noun", senses: [sense("washing machine", { categories: [{ name: "Household appliances" }] })] }),
  e({ word: "frigorifero", pos: "noun", senses: [sense("refrigerator", { topics: ["household"] })] }),
  e({ word: "treno", pos: "noun", senses: [sense("train", { topics: ["transport"] })] }),
  e({ word: "bello", pos: "adj", senses: [sense("beautiful")] }),
  e({ word: "boh", pos: "intj", senses: [{ glosses: [] }] }),
  e({ word: "in bocca al lupo", pos: "phrase", literal_meaning: "in the mouth of the wolf", senses: [sense("good luck")] }),
  e({ word: "chi dorme non piglia pesci", pos: "proverb", senses: [sense("the early bird catches the worm")] }),
  e({ word: "giallo", pos: "adj", senses: [sense("yellow")] }),
  e({ word: "cane", pos: "noun", senses: [sense("dog")] }),
  e({ word: "gatto", pos: "noun", senses: [sense("cat")] }),
];

// Real-data traps: nouns that are also verb forms, letters, abbreviations, misspellings.
const TRAPS = [
  e({ word: "lavorare", pos: "verb", senses: [sense("to work")] }),
  e({ word: "lavoro", pos: "verb", senses: [formOf("lavorare")] }),
  e({ word: "lavoro", pos: "noun", senses: [sense("work"), sense("job")] }),
  e({ word: "l", pos: "character", senses: [sense("The letter L")] }),
  e({ word: "kg", pos: "abbrev", senses: [sense("kilogram")] }),
  e({ word: "perchè", pos: "conj", senses: [{ glosses: ["Misspelling of perché."], alt_of: [{ word: "perché" }], tags: ["misspelling"] }] }),
  e({ word: "perché", pos: "conj", senses: [sense("why; because")] }),
];
async function* trapLines() {
  for (const l of TRAPS) yield l;
}

// rank = line number
const FREQ = [
  "sono 900", "non 800", "è 700", "che 600", "roma 550", "ha 500", "boh 450", "caffè 400", "casa 390", "bello 380",
  "cane 370", "gatto 360", "giallo 350", "xyz 340", "treno 330", "abc 320", "def 310", "ghi 300", "lavatrice 290", "jkl 280",
  "mno 270", "frigorifero 260", "pqr 250", "stu 240", "vwx 230", "yz 220", "aa 210", "bb 200", "cc 190", "dd 180",
];

async function* lines() {
  for (const l of KAIKKI) yield l;
}

describe("buildWordList", () => {
  it("resolves forms to one dictionary form at the rank of its first form", async () => {
    const words = await buildWordList(lines(), FREQ);
    const lemmas = words.map((w) => w.lemma);
    expect(lemmas.slice(0, 4)).toEqual(["essere", "non", "che", "avere"]);
    expect(lemmas.filter((l) => l === "essere")).toHaveLength(1);
    expect(words[0]).toEqual({ rank: 1, lemma: "essere", pos: "verb", gloss: "to be", example: "Sono stanco." });
  });

  it("skips proper nouns, words without a gloss and unknown words", async () => {
    const lemmas = (await buildWordList(lines(), FREQ)).map((w) => w.lemma);
    expect(lemmas).not.toContain("Roma");
    expect(lemmas).not.toContain("boh");
    expect(lemmas).not.toContain("xyz");
  });

  it("ranks are consecutive and the limit is respected", async () => {
    const words = await buildWordList(lines(), FREQ, 5);
    expect(words.map((w) => w.rank)).toEqual([1, 2, 3, 4, 5]);
  });
});

describe("buildWordList on real-data traps", () => {
  it("keeps an everyday noun that is also a verb form, right after its verb", async () => {
    const lemmas = (await buildWordList(trapLines(), ["lavoro 9", "lavorare 8"])).map((w) => w.lemma);
    expect(lemmas).toEqual(["lavorare", "lavoro"]);
  });

  it("skips letters, abbreviations and misspellings", async () => {
    const lemmas = (await buildWordList(trapLines(), ["l 9", "kg 8", "perchè 7", "perché 6"])).map((w) => w.lemma);
    expect(lemmas).toEqual(["perché"]);
  });
});

describe("pickAdvancedWords", () => {
  it("picks everyday-topic nouns from the frequency band that are not already taken", async () => {
    const taken = new Set(["casa"]);
    const words = await pickAdvancedWords(lines(), FREQ, taken, 150, { from: 9, to: 30 });
    expect(words.map((w) => w.lemma)).toEqual(["treno", "lavatrice", "frigorifero"]);
    expect(words[0]).toMatchObject({ rank: 100001, advanced: true, gloss: "train" });
  });
});

describe("extractSayings", () => {
  it("leaves out initialisms, ellipses and alternative spellings (seen in the first real build)", async () => {
    async function* junk() {
      for (const l of [
        e({ word: "RIP", pos: "phrase", senses: [sense("initialism of riposi in pace; RIP")] }),
        e({ word: "TVB", pos: "phrase", senses: [sense("abbreviation of ti voglio bene", { tags: ["abbreviation", "alt-of"] })] }),
        e({ word: "sto", pos: "phrase", senses: [sense("ellipsis of sto bene (“I'm fine”)")] }),
        e({ word: "e pur si muove", pos: "phrase", senses: [sense("alternative spelling of eppur si muove")] }),
        e({ word: "di notte tutti i gatti sono grigi", pos: "proverb", senses: [sense("alternative form of di notte tutti i gatti sono bigi")] }),
        e({ word: "lupus in fabula", pos: "phrase", categories: [{ name: "Italian unadapted borrowings from Latin" }], senses: [sense("speak of the devil")] }),
        e({ word: "grazie mille", pos: "phrase", senses: [sense("thank you very much")] }),
      ]) yield l;
    }
    expect((await extractSayings(junk())).map((s) => s.italian)).toEqual(["grazie mille"]);
  });

  it("keeps phrases and proverbs with meaning and literal sense", async () => {
    const sayings = await extractSayings(lines());
    expect(sayings).toEqual([
      { id: 1, italian: "in bocca al lupo", literal: "in the mouth of the wolf", meaning: "good luck" },
      { id: 2, italian: "chi dorme non piglia pesci", literal: "", meaning: "the early bird catches the worm" },
    ]);
  });
});
