/* eslint-disable @typescript-eslint/no-explicit-any */
import fs from "node:fs";
import path from "node:path";
import { translate } from "@vitalets/google-translate-api";
import { cyrillicToLatin } from "./cyrillicToLatin";
import { DELIMITER, isCorruptedValue } from "./localeIntegrity";

const LOCALES_DIR = path.join(process.cwd(), "public/locales");
const SOURCE_LANG = "en";

const TARGET_LANGS = ["de", "tr", "sr-Latn"];

const FOLDER_MAP: Record<string, string> = {
  de: "de",
  tr: "tr",
  "sr-Latn": "sr-Latn",
};

// Google free web API defaults to Cyrillic for 'sr' and ignores '-Latn'
const GOOGLE_LANG_MAP: Record<string, string> = {
  de: "de",
  tr: "tr",
  "sr-Latn": "sr",
};

// `common` is NOT a namespace in this repo — the files are assets/general/guest/host.
// Listing it was inert (`existsSync` guards it) but made `general.json`'s `common.` KEY
// PREFIX read as though it lived outside the audited set, which is how the corruption in
// `common.loadingImage` went unnoticed.
// D2: one of THREE hardcoded namespace lists — the others are localeParity.test.ts and
// localeIntegrity.test.ts. A namespace missing from this one is silently SKIPPED by the
// translator, so its copy quietly stays English.
const NAMESPACES = ["assets", "general", "guest", "host", "home", "calculator"];

/**
 * Segmentation no longer depends on `<split/>`.
 *
 * The translator TRANSLITERATES that tag — `<split/>` comes back as `<сплит/>` for `sr` —
 * so the old regex never matched, a whole chunk returned as one segment, and every key
 * after the first was written from the wrong offset (or fell back to English). Values like
 * `"Ostava <split/ Kotlarnica"` and `"Dodaj __VAR_0__"` are the result.
 *
 * A Private Use Area pair survives translation with its codepoints intact, so the split is
 * exact. See the `DELIMITER` doc comment in `./localeIntegrity`.
 */

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

/** Translate with retry/backoff on the free endpoint's 429. */
async function translateWithRetry(
  text: string,
  to: string,
  attempts = 4,
): Promise<string | null> {
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      const res = await translate(text, { to });
      return res.text;
    } catch (err: any) {
      const message = String(err?.message ?? err);
      const rateLimited = /too many requests|\b429\b/i.test(message);

      if (!rateLimited || attempt === attempts - 1) {
        console.error(`  translate failed (${attempt + 1}/${attempts}): ${message}`);
        return null;
      }

      // 2s, 4s, 8s — the free endpoint recovers in seconds, not minutes.
      const wait = 2000 * 2 ** attempt;
      console.log(`  rate limited; retrying in ${wait / 1000}s`);
      await sleep(wait);
    }
  }
  return null;
}

function flattenObject(
  obj: Record<string, any>,
  prefix = "",
): Record<string, string> {
  return Object.keys(obj).reduce(
    (acc, key) => {
      const pre = prefix.length ? `${prefix}.` : "";
      if (typeof obj[key] === "object" && obj[key] !== null) {
        Object.assign(acc, flattenObject(obj[key], pre + key));
      } else if (typeof obj[key] === "string") {
        acc[pre + key] = obj[key];
      }
      return acc;
    },
    {} as Record<string, string>,
  );
}

/**
 * Deep-merge two shapes, preferring `preferred` where it has a value.
 *
 * A shallow spread would let a whole subtree of the target's parse shadow the source's, so
 * a key present only in `en` would lose its array shape. Only plain objects merge; arrays
 * and scalars are taken whole from whichever side has them.
 */
function mergeShape(
  fallback: Record<string, any>,
  preferred: Record<string, any>,
): Record<string, any> {
  const out: Record<string, any> = { ...fallback };
  for (const key of Object.keys(preferred)) {
    const a = out[key];
    const b = preferred[key];
    const bothPlainObjects =
      a !== null &&
      b !== null &&
      typeof a === "object" &&
      typeof b === "object" &&
      !Array.isArray(a) &&
      !Array.isArray(b);
    out[key] = bothPlainObjects ? mergeShape(a, b) : b;
  }
  return out;
}

/**
 * Rebuild the nested object, using `shape` to decide OBJECT vs ARRAY at every level.
 *
 * `flattenObject` recurses into arrays, so `guide.sections.*.points` becomes the string
 * paths `…points.0/1/2`. Rebuilding those as an object turned every bullet list into
 * `{"0": …, "1": …}`, which `DamageClaimGuidePage` called `.map()` on — the page threw in
 * every non-English locale (the `guidePoints` helper in `src/lib/helpers` is the runtime
 * workaround, and says so). `shape` is the target file's OWN previous parse, so a shape
 * that is already correct is preserved rather than inferred.
 */
function unflattenObject(
  flatObj: Record<string, string>,
  shape: Record<string, any>,
): Record<string, any> {
  const result: Record<string, any> = {};
  for (const pathKey of Object.keys(flatObj)) {
    const keys = pathKey.split(".");
    let current: Record<string, any> = result;
    let shapeNode: any = shape;
    for (let i = 0; i < keys.length; i++) {
      const k = keys[i];
      if (i === keys.length - 1) {
        current[k] = flatObj[pathKey];
        break;
      }
      const nextShape: any =
        shapeNode !== null && typeof shapeNode === "object"
          ? shapeNode[k]
          : undefined;
      if (current[k] === undefined) {
        // An array shape rebuilds as an array; numeric keys then land as indices, and
        // `JSON.stringify` renders it back as a list.
        current[k] = Array.isArray(nextShape) ? [] : {};
      }
      current = current[k];
      shapeNode = nextShape;
    }
  }
  return result;
}

/**
 * Interpolations are masked with the same PUA pair, not `__VAR_<n>__`.
 *
 * The old mask was transliterated (`__VAR_0__` → `__ВАР_0__`), so the unmask regex did not
 * match and the placeholder was written to the locale file verbatim — visible today as
 * `host::incidentPage.evidence.handymanInvoice` = `"Dodaj __VAR_0__"`.
 */
function maskInterpolations(text: string): {
  maskedText: string;
  vars: string[];
} {
  const vars: string[] = [];
  const maskedText = text.replace(/\{\{[^}]+\}\}/g, (match) => {
    vars.push(match);
    return `${DELIMITER}${vars.length - 1}${DELIMITER}`;
  });
  return { maskedText, vars };
}

function unmaskInterpolations(text: string, vars: string[]): string {
  let restored = text;
  vars.forEach((originalVar, idx) => {
    const regex = new RegExp(`${DELIMITER}\\s*${idx}\\s*${DELIMITER}`, "g");
    restored = restored.replace(regex, originalVar);
  });
  return restored;
}

/** One string per request — the fallback when a chunk does not split cleanly. */
async function translateSingle(
  source: string,
  to: string,
): Promise<string | null> {
  const { maskedText, vars } = maskInterpolations(source);
  const out = await translateWithRetry(maskedText, to);
  if (out === null) return null;
  return unmaskInterpolations(out, vars);
}

async function translateChunk(
  keys: string[],
  flatSource: Record<string, string>,
  to: string,
  isSerbianLatin: boolean,
): Promise<Record<string, string> | null> {
  const masked = keys.map((key) => maskInterpolations(flatSource[key]));
  const batchedText = masked
    .map((entry) => entry.maskedText)
    .join(DELIMITER);

  let translatedText = await translateWithRetry(batchedText, to);
  if (translatedText === null) return null;

  if (isSerbianLatin) translatedText = cyrillicToLatin(translatedText);

  const segments = translatedText.split(DELIMITER).map((s) => s.trim());

  // A batch that did not split into exactly one segment per key must never be written:
  // that is how a neighbour's text landed on a key.
  if (segments.length !== keys.length) {
    console.log(
      `  chunk split ${segments.length}/${keys.length} — retrying one key at a time`,
    );
    const single: Record<string, string> = {};
    for (const key of keys) {
      const value = await translateSingle(flatSource[key], to);
      if (value !== null) single[key] = value;
      await sleep(1000);
    }
    return single;
  }

  const out: Record<string, string> = {};
  keys.forEach((key, idx) => {
    const raw = segments[idx];
    // An empty segment is a failure of this chunk, NOT a licence to write English.
    if (!raw) return;
    out[key] = unmaskInterpolations(raw, masked[idx].vars);
  });
  return out;
}

async function syncTranslations() {
  for (const ns of NAMESPACES) {
    const sourcePath = path.join(LOCALES_DIR, SOURCE_LANG, `${ns}.json`);
    if (!fs.existsSync(sourcePath)) continue;

    const sourceData = JSON.parse(fs.readFileSync(sourcePath, "utf-8"));
    const flatSource = flattenObject(sourceData);

    for (const lang of TARGET_LANGS) {
      const folderName = FOLDER_MAP[lang] || lang;
      const targetGoogleLang = GOOGLE_LANG_MAP[lang] || lang;

      console.log(`\nSyncing namespace '${ns}' for: ${lang}`);

      const targetDir = path.join(LOCALES_DIR, folderName);
      const targetPath = path.join(targetDir, `${ns}.json`);

      if (!fs.existsSync(targetDir)) {
        fs.mkdirSync(targetDir, { recursive: true });
      }

      let flatTarget: Record<string, string> = {};
      // The target's own current parse, kept so `unflattenObject` can tell an object from
      // an array. Empty for a locale file that does not exist yet.
      let targetShape: Record<string, any> = {};
      if (fs.existsSync(targetPath)) {
        try {
          const rawTarget = JSON.parse(fs.readFileSync(targetPath, "utf-8"));
          targetShape = rawTarget;
          flatTarget = flattenObject(rawTarget);
        } catch {
          flatTarget = {};
        }
      }

      // Re-translate a key when it is ABSENT, or when the value it already holds is
      // damaged. The old filter only looked for absence and the two dead delimiter
      // strings, so a present-but-wrong value was never revisited — it selected 0 keys in
      // every locale, meaning the script could add but never repair.
      const keysToFix = Object.keys(flatSource).filter((key) =>
        isCorruptedValue(flatTarget[key], flatSource[key]),
      );

      if (keysToFix.length === 0) {
        console.log(`  [${lang}] All keys up to date.`);
        continue;
      }

      console.log(`  [${lang}] repairing/adding ${keysToFix.length} key(s)`);

      // Batches of 15 stay within the GET URL limit.
      const CHUNK_SIZE = 15;
      for (let i = 0; i < keysToFix.length; i += CHUNK_SIZE) {
        const chunkKeys = keysToFix.slice(i, i + CHUNK_SIZE);
        const translated = await translateChunk(
          chunkKeys,
          flatSource,
          targetGoogleLang,
          lang === "sr-Latn",
        );

        if (translated) {
          // Merge, never clobber: a key the chunk could not translate keeps whatever it
          // had. Writing English over it would erase the evidence that it was ever wrong.
          Object.assign(flatTarget, translated);
        }

        await sleep(1000);
      }

      // Fall back to the SOURCE's shape for keys the target does not have yet — a brand
      // new locale file, or a block added to `en` since the last run. Without this a
      // translated bullet list would be rebuilt as an object on first write.
      const updatedData = unflattenObject(
        flatTarget,
        mergeShape(sourceData, targetShape),
      );
      // Preserve the file's existing trailing newline. Writing without it turns a
      // one-value repair into a whole-file diff on the 12 files that end in one, which
      // makes the change unreviewable and buries the value that mattered.
      const hadTrailingNewline = fs.existsSync(targetPath)
        ? fs.readFileSync(targetPath, "utf-8").endsWith("\n")
        : true;
      fs.writeFileSync(
        targetPath,
        JSON.stringify(updatedData, null, 2) +
          (hadTrailingNewline ? "\n" : ""),
        "utf-8",
      );
    }
  }
  console.log("\n✅ Translation sync complete!");
}

syncTranslations();
