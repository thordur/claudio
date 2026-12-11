/**
 * Builds content/words.json (top 10,000 dictionary forms), content/advanced-words.json
 * and content/sayings.json from:
 *   - kaikki.org's Italian Wiktionary extract (CC BY-SA), data/kaikki-italian.jsonl
 *   - FrequencyWords it_50k (OpenSubtitles, CC BY-SA 4.0), data/it_50k.txt
 * Run: npx tsx scripts/build-wordlist.ts   (the "Build word list" GitHub Action downloads the inputs)
 */
import fs from "node:fs";
import readline from "node:readline";
import type { Saying, Word } from "../src/domain/types";

interface KaikkiSense {
  glosses?: string[];
  form_of?: { word: string }[];
  alt_of?: { word: string }[];
  tags?: string[];
  examples?: { text?: string }[];
  topics?: string[];
  categories?: (string | { name?: string })[];
}
interface KaikkiEntry {
  word: string;
  pos: string;
  lang_code?: string;
  literal_meaning?: string;
  topics?: string[];
  categories?: (string | { name?: string })[];
  senses?: KaikkiSense[];
}

interface LemmaInfo {
  pos: string;
  gloss: string;
  example?: string;
  topics: string[];
}

// Parts of speech that are never a word to learn.
const SKIP_POS = new Set(["name", "character", "letter", "symbol", "abbrev", "prefix", "suffix", "contraction", "punct"]);
// A form that is also a dictionary word of one of these kinds stays itself (lavoro, conto, spesa).
const CONTENT_POS = new Set(["noun", "adj", "adv"]);

const isRealSense = (s: KaikkiSense) =>
  !s.form_of && !s.alt_of && !(s.tags ?? []).some((t) => t === "misspelling" || t === "abbreviation") &&
  !!s.glosses && s.glosses.length > 0;

const ADVANCED_TOPICS = ["household", "transport", "food", "medicine", "shops", "clothing", "weather"];

function parse(line: string): KaikkiEntry | null {
  if (!line.trim()) return null;
  try {
    const e = JSON.parse(line) as KaikkiEntry;
    return e.lang_code && e.lang_code !== "it" ? null : e;
  } catch {
    return null;
  }
}

const catName = (c: string | { name?: string }) => (typeof c === "string" ? c : c.name ?? "");

/** One pass over kaikki: form → lemma, and lemma → first usable entry. */
async function index(kaikki: AsyncIterable<string>) {
  const formToLemma = new Map<string, string>();
  const lemmas = new Map<string, LemmaInfo>();
  for await (const line of kaikki) {
    const e = parse(line);
    if (!e || !e.word) continue;
    const key = e.word.toLowerCase();
    for (const s of e.senses ?? []) {
      const target = s.form_of?.[0]?.word;
      if (target && !formToLemma.has(key)) formToLemma.set(key, target);
    }
    if (SKIP_POS.has(e.pos) || lemmas.has(e.word)) continue;
    const real = (e.senses ?? []).find(isRealSense);
    if (!real) continue;
    const topics = [
      ...(e.topics ?? []), ...(e.categories ?? []).map(catName),
      ...(e.senses ?? []).flatMap((s) => [...(s.topics ?? []), ...(s.categories ?? []).map(catName)]),
    ].map((t) => t.toLowerCase());
    const example = real.examples?.find((x) => x.text)?.text;
    lemmas.set(e.word, { pos: e.pos, gloss: real.glosses![0], ...(example ? { example } : {}), topics });
  }
  return { formToLemma, lemmas };
}

const formOfLine = (line: string) => line.trim().split(/\s+/)[0]?.toLowerCase() ?? "";

function resolve(form: string, idx: Awaited<ReturnType<typeof index>>): string | null {
  const self = idx.lemmas.get(form);
  if (self && CONTENT_POS.has(self.pos)) return form;
  const viaForm = idx.formToLemma.get(form);
  if (viaForm && idx.lemmas.has(viaForm)) return viaForm;
  if (idx.lemmas.has(form)) return form;
  return null;
}

/** Walks the frequency list and returns the first `limit` dictionary forms, ranked 1…limit. */
export async function buildWordList(kaikki: AsyncIterable<string>, freqLines: string[], limit = 10000): Promise<Word[]> {
  const idx = await index(kaikki);
  const out: Word[] = [];
  const seen = new Set<string>();
  for (const line of freqLines) {
    if (out.length >= limit) break;
    const lemma = resolve(formOfLine(line), idx);
    if (!lemma || seen.has(lemma)) continue;
    seen.add(lemma);
    const info = idx.lemmas.get(lemma)!;
    out.push({ rank: out.length + 1, lemma, pos: info.pos, gloss: info.gloss, ...(info.example ? { example: info.example } : {}) });
  }
  return out;
}

/** Everyday nouns from further down the frequency list (e.g. lavatrice), ranked from 100001. */
export async function pickAdvancedWords(
  kaikki: AsyncIterable<string>, freqLines: string[], taken: Set<string>, limit = 150,
  band: { from: number; to: number } = { from: 2001, to: 20000 },
): Promise<Word[]> {
  const idx = await index(kaikki);
  const out: Word[] = [];
  const seen = new Set(taken);
  for (let i = band.from - 1; i < Math.min(band.to, freqLines.length) && out.length < limit; i++) {
    const lemma = resolve(formOfLine(freqLines[i]), idx);
    if (!lemma || seen.has(lemma)) continue;
    const info = idx.lemmas.get(lemma)!;
    if (info.pos !== "noun") continue;
    if (!info.topics.some((t) => ADVANCED_TOPICS.some((topic) => t.includes(topic)))) continue;
    seen.add(lemma);
    out.push({ rank: 100001 + out.length, lemma, pos: info.pos, gloss: info.gloss, ...(info.example ? { example: info.example } : {}), advanced: true });
  }
  return out;
}

/** Italian phrases and proverbs with their meaning (and literal sense when Wiktionary gives one). */
export async function extractSayings(kaikki: AsyncIterable<string>, limit = 300): Promise<Saying[]> {
  const out: Saying[] = [];
  const seen = new Set<string>();
  for await (const line of kaikki) {
    if (out.length >= limit) break;
    const e = parse(line);
    if (!e || (e.pos !== "phrase" && e.pos !== "proverb") || seen.has(e.word)) continue;
    const gloss = e.senses?.find((s) => s.glosses?.length)?.glosses?.[0];
    if (!gloss) continue;
    seen.add(e.word);
    out.push({ id: out.length + 1, italian: e.word, literal: e.literal_meaning ?? "", meaning: gloss });
  }
  return out;
}

function fileLines(path: string): AsyncIterable<string> {
  return readline.createInterface({ input: fs.createReadStream(path), crlfDelay: Infinity });
}

async function main() {
  const kaikki = process.argv[2] ?? "data/kaikki-italian.jsonl";
  const freq = fs.readFileSync(process.argv[3] ?? "data/it_50k.txt", "utf8").split("\n").filter(Boolean);
  const words = await buildWordList(fileLines(kaikki), freq);
  const advanced = await pickAdvancedWords(fileLines(kaikki), freq, new Set(words.map((w) => w.lemma)));
  const sayings = await extractSayings(fileLines(kaikki));
  fs.mkdirSync("content", { recursive: true });
  fs.writeFileSync("content/words.json", JSON.stringify(words, null, 1) + "\n");
  fs.writeFileSync("content/advanced-words.json", JSON.stringify(advanced, null, 1) + "\n");
  fs.writeFileSync("content/sayings.json", JSON.stringify(sayings, null, 1) + "\n");
  console.log(`words: ${words.length}, advanced: ${advanced.length}, sayings: ${sayings.length}`);
  console.log("first 20:", words.slice(0, 20).map((w) => w.lemma).join(", "));
}

if (import.meta.url === `file://${process.argv[1]}`) {
  main().catch((err) => {
    console.error(err);
    process.exit(1);
  });
}
