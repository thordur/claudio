/**
 * Writes a slim copy of the kaikki dump: only entries whose word is in the frequency list (plus
 * phrases and proverbs, for the sayings),
 * and only the fields the word-list builder reads. Lets the parser be developed offline.
 * Run: npx tsx scripts/kaikki-subset.ts data/kaikki-italian.jsonl data/it_50k.txt data/kaikki-subset.jsonl
 */
import fs from "node:fs";
import readline from "node:readline";

async function main() {
  const [src, freqPath, out] = process.argv.slice(2);
  const words = new Set(
    fs.readFileSync(freqPath, "utf8").split("\n").map((l) => l.trim().split(/\s+/)[0]?.toLowerCase()).filter(Boolean),
  );
  const keepSense = (s: any) => ({
    glosses: s.glosses, form_of: s.form_of, alt_of: s.alt_of, tags: s.tags, topics: s.topics,
    categories: s.categories, examples: s.examples?.slice(0, 1),
  });
  const w = fs.createWriteStream(out);
  let kept = 0;
  for await (const line of readline.createInterface({ input: fs.createReadStream(src), crlfDelay: Infinity })) {
    if (!line.trim()) continue;
    let e: any;
    try { e = JSON.parse(line); } catch { continue; }
    const isSaying = e.pos === "phrase" || e.pos === "proverb";
    if (!e.word || (!isSaying && !words.has(String(e.word).toLowerCase()))) continue;
    w.write(JSON.stringify({
      word: e.word, pos: e.pos, lang_code: e.lang_code, literal_meaning: e.literal_meaning,
      topics: e.topics, categories: e.categories, senses: (e.senses ?? []).map(keepSense),
    }) + "\n");
    kept++;
  }
  w.end();
  console.log(`kept ${kept} entries`);
}

main().catch((err) => { console.error(err); process.exit(1); });
