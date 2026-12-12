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
  /** Senses with no archaic/rare/slang-style label. */
  clean: number;
  /** All usable senses. */
  real: number;
}

// Parts of speech that are never a word to learn.
const SKIP_POS = new Set(["name", "character", "letter", "symbol", "abbrev", "prefix", "suffix", "punct"]);
// Forms of these kinds are function words: always use the base (ti → tu, miei → mio).
const FUNCTION_POS = new Set(["pron", "det", "article", "contraction"]);
// Sense labels that make a sense not worth learning at all.
const JUNK_TAGS = new Set(["misspelling", "abbreviation", "initialism", "acronym", "ellipsis", "alt-of", "clipping", "letter"]);
// Sense labels that make a sense a poor first choice.
const MARKED_TAGS = new Set(["figuratively", "archaic", "obsolete", "poetic", "dated", "historical", "rare", "slang", "literary", "vulgar", "derogatory", "dialectal", "regional"]);
// When a word has several readings, the first kind here wins (essere is a verb before a noun, io a pronoun).
const POS_ORDER = ["verb", "article", "pron", "det", "prep", "conj", "adv", "intj", "adj", "noun", "num"];

const catName = (c: string | { name?: string }) => (typeof c === "string" ? c : c.name ?? "");
const firstGloss = (s: KaikkiSense) => s.glosses?.find((g) => g.trim()) ?? "";

const isLetterSense = (s: KaikkiSense) =>
  (s.categories ?? []).some((c) => /letter names$/i.test(catName(c))) ||
  /^the name of the .*letter/i.test(firstGloss(s)) || /^the \w+ letter of the/i.test(firstGloss(s)) ||
  // Solfège names (do, re, mi, la, si) are not the words to learn.
  /musical note|^the \w+ note\b/i.test(firstGloss(s));

const INFLECTION = /\b(?:person|participle|gerund|infinitive|plural|singular|imperative|masculine|feminine)\b.* of ([\p{L}']+)\s*$/iu;
const GLOSS_TARGET = [
  /^inflection of ([\p{L}']+)/iu,
  /^compound of (?:the (?:infinitive|gerund|imperative|past participle|present participle) )?([\p{L}']+)/iu,
  /^contraction of ([\p{L}']+)/iu,
  INFLECTION,
];

/** The base word a form-like sense points to, or null for a sense that is a word in its own right. */
function formTarget(s: KaikkiSense): string | null {
  const viaField = s.form_of?.[0]?.word;
  if (viaField) return viaField;
  const tags = s.tags ?? [];
  const gloss = firstGloss(s);
  const formish = tags.includes("form-of") || tags.includes("compound-of") || tags.includes("contraction") || GLOSS_TARGET.some((re) => re.test(gloss));
  if (!formish) return null;
  for (const re of GLOSS_TARGET) {
    const m = gloss.match(re);
    if (m) return m[1];
  }
  return null;
}

const INFLECTION_TAGS = new Set(["first-person", "second-person", "third-person", "indicative", "subjunctive", "imperative", "conditional", "participle", "gerund"]);

const isJunk = (s: KaikkiSense, pos: string) =>
  // An inflected verb sense with no base word to point at ("sapete: (you) know").
  (pos === "verb" && (s.tags ?? []).some((t) => INFLECTION_TAGS.has(t))) ||
  !!s.alt_of && !(s.tags ?? []).includes("contraction") ||
  (s.tags ?? []).some((t) => JUNK_TAGS.has(t)) && !(s.tags ?? []).includes("contraction") ||
  isLetterSense(s) || !firstGloss(s);

const isMarked = (s: KaikkiSense) => (s.tags ?? []).some((t) => MARKED_TAGS.has(t));

function parse(line: string): KaikkiEntry | null {
  if (!line.trim()) return null;
  try {
    const e = JSON.parse(line) as KaikkiEntry;
    return e.lang_code && e.lang_code !== "it" ? null : e;
  } catch {
    return null;
  }
}

interface Index {
  /** word → its dictionary-word readings (one per part of speech). */
  selfs: Map<string, LemmaInfo[]>;
  /** word → base words it is a form of, with the part of speech of that form entry. */
  forms: Map<string, { target: string; pos: string }[]>;
}

/** One pass over kaikki: every reading of every word, and every form → base link. */
async function index(kaikki: AsyncIterable<string>): Promise<Index> {
  const selfs = new Map<string, LemmaInfo[]>();
  const forms = new Map<string, { target: string; pos: string }[]>();
  for await (const line of kaikki) {
    const e = parse(line);
    if (!e || !e.word || SKIP_POS.has(e.pos)) continue;
    const realSenses: KaikkiSense[] = [];
    for (const s of e.senses ?? []) {
      const target = formTarget(s);
      if (target) {
        const list = forms.get(e.word) ?? [];
        if (!list.some((f) => f.target === target)) list.push({ target, pos: e.pos });
        forms.set(e.word, list);
      } else if (!isJunk(s, e.pos)) {
        realSenses.push(s);
      }
    }
    if (realSenses.length === 0 || e.pos === "contraction") continue;
    const clean = realSenses.filter((s) => !isMarked(s));
    const best = clean.length > 0 ? clean : realSenses;
    const gloss = [...new Set(best.map(firstGloss))].slice(0, 2).join("; ");
    const example = best.flatMap((s) => s.examples ?? []).find((x) => x.text)?.text;
    const topics = [
      ...(e.topics ?? []), ...(e.categories ?? []).map(catName),
      ...best.flatMap((s) => [...(s.topics ?? []), ...(s.categories ?? []).map(catName)]),
    ].map((t) => t.toLowerCase());
    const list = selfs.get(e.word) ?? [];
    list.push({ pos: e.pos, gloss, ...(example ? { example } : {}), topics, clean: clean.length, real: realSenses.length });
    selfs.set(e.word, list);
  }
  return { selfs, forms };
}

const posRank = (pos: string) => (POS_ORDER.indexOf(pos) === -1 ? POS_ORDER.length : POS_ORDER.indexOf(pos));

/**
 * A word's readings, best first: unlabelled ones before labelled ones, then by kind of word
 * (POS_ORDER). Among only-labelled readings (gente is all "archaic" in the data), the one with most senses.
 */
const readings = (word: string, idx: Index): LemmaInfo[] =>
  [...(idx.selfs.get(word) ?? [])].sort((a, b) => {
    const byClean = Number(b.clean > 0) - Number(a.clean > 0);
    if (byClean) return byClean;
    if (a.clean === 0) return b.real - a.real || posRank(a.pos) - posRank(b.pos);
    return posRank(a.pos) - posRank(b.pos) || b.clean - a.clean || b.real - a.real;
  });

const bestReading = (word: string, idx: Index): LemmaInfo | undefined => readings(word, idx)[0];

/** Follows form → base links (up to three hops) to a word that has a reading of its own. */
function baseOf(target: string, idx: Index, hops = 3): string | null {
  for (const t of [target, target.split(/\s+/)[0]]) {
    // A participle (speso) is a form of its verb even though it is also an adjective.
    const verbLink = hops > 0 ? idx.forms.get(t)?.find((f) => f.pos === "verb") : undefined;
    const viaVerb = verbLink && baseOf(verbLink.target, idx, hops - 1);
    if (viaVerb) return viaVerb;
    if (bestReading(t, idx)) return t;
    if (hops > 0) {
      const next = idx.forms.get(t)?.[0];
      if (next) {
        const b = baseOf(next.target, idx, hops - 1);
        if (b) return b;
      }
    }
  }
  return null;
}

const formOfLine = (line: string) => line.trim().split(/\s+/)[0]?.toLowerCase() ?? "";

// A verb is only added for a form that is also a word of its own when the verb is this common itself.
const VERB_RANK_LIMIT = 10000;
// Readings that make a word a function word of its own (meno, verso, anche, subito).
const OWN_FUNCTION_POS = new Set(["adv", "prep", "conj", "pron", "det", "article", "num"]);

/**
 * The dictionary forms a frequency-list word stands for, in teaching order.
 * - A pronoun or determiner form gives its base (ti → tu, miei → mio).
 * - A word that is also an adverb, preposition and the like stays itself (anche, meno, grazie).
 * - Otherwise a verb form gives its verb, followed by the word itself when that is a noun or
 *   adjective in its own right (lavoro, idea, prego). A rare verb is left out (idea, not ideare).
 */
function resolve(form: string, idx: Index, freqRank: Map<string, number>): string[] {
  const own = readings(form, idx).filter((r) => r.clean >= 1);
  const links = (idx.forms.get(form) ?? [])
    .map((f) => ({ ...f, base: baseOf(f.target, idx) }))
    .filter((f): f is { target: string; pos: string; base: string } => !!f.base && f.base !== form);
  if (links.length === 0) return readings(form, idx).length > 0 ? [form] : [];
  const rank = (w: string) => freqRank.get(w) ?? Number.MAX_SAFE_INTEGER;
  const link = [...links].sort((a, b) => rank(a.base) - rank(b.base))[0];
  const isFunctionWord = own.some((r) => OWN_FUNCTION_POS.has(r.pos) || (r.pos === "intj" && r.clean >= 2)) ||
    (!links.some((l) => l.pos === "verb") && own.some((r) => r.pos === "intj"));
  if (isFunctionWord) return [form];
  // Pronoun forms keep Wiktionary's own order (ti: "of tu" before "of si").
  const pronoun = links.find((l) => FUNCTION_POS.has(l.pos));
  if (pronoun) return [pronoun.base];
  const verbs = links.filter((l) => l.pos === "verb").sort((a, b) => rank(a.base) - rank(b.base));
  if (verbs.length === 0) {
    // A plural with a meaning of its own stays itself (soldi "money", not soldo "penny").
    return own.some((r) => r.pos === link.pos) ? [form] : [link.base];
  }
  const verb = verbs[0];
  const isWord = own.some((r) => r.pos === "noun" || r.pos === "adj");
  if (!isWord) return [verb.base];
  return rank(verb.base) < VERB_RANK_LIMIT ? [verb.base, form] : [form];
}

const freqRanks = (freqLines: string[]) => {
  const m = new Map<string, number>();
  freqLines.forEach((l, i) => {
    const w = formOfLine(l);
    if (w && !m.has(w)) m.set(w, i);
  });
  return m;
};

const toWord = (rank: number, lemma: string, info: LemmaInfo, gloss = info.gloss): Word =>
  ({ rank, lemma, pos: info.pos, gloss, ...(info.example ? { example: info.example } : {}) });

/** The best reading's gloss, plus a second everyday reading when there is one (bene: "good … | adv: well …"). */
function fullGloss(lemma: string, idx: Index): string {
  const [first, ...rest] = readings(lemma, idx);
  const second = rest.find((r) => r.pos !== first.pos && r.clean >= 2);
  return second ? `${first.gloss} | ${second.pos}: ${second.gloss}` : first.gloss;
}

/** Walks the frequency list and returns the first `limit` dictionary forms, ranked 1…limit. */
export async function buildWordList(kaikki: AsyncIterable<string>, freqLines: string[], limit = 10000): Promise<Word[]> {
  const idx = await index(kaikki);
  const ranks = freqRanks(freqLines);
  const out: Word[] = [];
  const seen = new Set<string>();
  for (const line of freqLines) {
    for (const lemma of resolve(formOfLine(line), idx, ranks)) {
      if (out.length >= limit || seen.has(lemma)) continue;
      seen.add(lemma);
      out.push(toWord(out.length + 1, lemma, bestReading(lemma, idx)!, fullGloss(lemma, idx)));
    }
    if (out.length >= limit) break;
  }
  return out;
}

// Wiktionary categories of everyday things (exact names, case-insensitive).
const EVERYDAY_CATEGORIES = new Set([
  "foods", "cooking", "clothing", "buildings", "tools", "furniture", "automotive", "meats", "vegetables", "containers",
  "vehicles", "fruits", "cookware and bakeware", "household", "household appliances", "rail transportation", "weather",
  "roads", "breads", "spices and herbs", "headwear", "cakes and pastries", "desserts", "cheeses", "pasta", "post",
  "rooms", "beverages", "alcoholic beverages", "wines", "light sources", "cutlery", "hygiene", "toys", "banking",
  "currency", "pharmacy", "footwear", "shops", "kitchenware", "transport", "food",
]);

/**
 * Everyday nouns from past the end of the main list (`taken`), ranked from 100001.
 * Lemmas are unique across both lists, so these are words the lessons will not reach soon.
 */
export async function pickAdvancedWords(
  kaikki: AsyncIterable<string>, freqLines: string[], taken: Set<string>, limit = 150,
  band: { from: number; to: number } = { from: 1, to: Number.MAX_SAFE_INTEGER },
): Promise<Word[]> {
  const idx = await index(kaikki);
  const ranks = freqRanks(freqLines);
  const out: Word[] = [];
  const seen = new Set(taken);
  for (let i = band.from - 1; i < Math.min(band.to, freqLines.length) && out.length < limit; i++) {
    for (const lemma of resolve(formOfLine(freqLines[i]), idx, ranks)) {
      if (seen.has(lemma) || out.length >= limit) continue;
      const info = (idx.selfs.get(lemma) ?? []).find((r) => r.pos === "noun");
      if (!info || !info.topics.some((t) => EVERYDAY_CATEGORIES.has(t))) continue;
      seen.add(lemma);
      out.push({ ...toWord(100001 + out.length, lemma, info), advanced: true });
    }
  }
  return out;
}

const NOT_A_SAYING = /^(?:alternative (?:form|spelling)|ellipsis|initialism|abbreviation|acronym|misspelling|clipping|synonym|obsolete (?:form|spelling)|archaic (?:form|spelling)) of\b/i;
const NOT_A_SAYING_TAGS = new Set(["alt-of", "abbreviation", "initialism", "acronym", "ellipsis", "misspelling", "form-of"]);

/** Italian phrases and proverbs with their meaning (and literal sense when Wiktionary gives one). */
export async function extractSayings(kaikki: AsyncIterable<string>, limit = 300): Promise<Saying[]> {
  const out: Saying[] = [];
  const seen = new Set<string>();
  for await (const line of kaikki) {
    if (out.length >= limit) break;
    const e = parse(line);
    if (!e || (e.pos !== "phrase" && e.pos !== "proverb") || seen.has(e.word)) continue;
    if (!/\s/.test(e.word.trim()) || e.word === e.word.toUpperCase()) continue;
    const cats = [...(e.categories ?? []), ...(e.senses ?? []).flatMap((s) => s.categories ?? [])].map(catName);
    if (cats.some((c) => /unadapted borrowings|terms borrowed from latin|latin phrases/i.test(c))) continue;
    const sense = e.senses?.find((s) => firstGloss(s) && !(s.tags ?? []).some((t) => NOT_A_SAYING_TAGS.has(t)) && !s.alt_of && !s.form_of);
    const gloss = sense && firstGloss(sense);
    if (!gloss || NOT_A_SAYING.test(gloss)) continue;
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
