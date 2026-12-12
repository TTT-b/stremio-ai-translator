/**
 * A "Name = spelling" list made once before a long file is translated, so a name is written the
 * same way in every part (parts are translated separately and could otherwise spell it differently).
 * The list goes to every part through the existing glossary option; the prompt is unchanged.
 */
import type { ChunkCue } from '../subtitles/chunk';
import { hasCheckedScript, isInTargetScript } from '../subtitles/validate';
import { candidateNames, type GlossaryNames } from './glossary';

/** A name must show up in at least this many lines to be worth a place in the list. */
const MIN_NAME_LINES = 2;
/** Most names asked about in one request. */
export const MAX_LISTED_NAMES = 60;
/** Example lines shown with each name, so the AI knows who or what it is. */
const EXAMPLES_PER_NAME = 2;
const EXAMPLE_MAX_CHARS = 120;

export interface NameRequest {
  id: string;
  name: string;
  examples: ChunkCue[];
}

/** Asks the AI for the target spelling of each name; one answer per request id. */
export type AskNames = (names: NameRequest[]) => Promise<ChunkCue[]>;

export interface BuildNameListInput {
  cues: readonly { text: string }[];
  targetLanguageCode: string;
  /** Names an earlier episode already settled; they are not asked again. */
  known?: Readonly<GlossaryNames> | undefined;
  ask: AskNames;
}

/** Names of the file with their example lines, most frequent first. */
function nameRequests(
  cues: readonly { text: string }[],
  known: Readonly<GlossaryNames> | undefined,
): NameRequest[] {
  const out: NameRequest[] = [];
  for (const [name, at] of candidateNames(cues, MIN_NAME_LINES)) {
    if (known && name in known) continue;
    out.push({
      id: `n${out.length + 1}`,
      name,
      examples: at.slice(0, EXAMPLES_PER_NAME).map((i) => ({
        id: `e${i}`,
        text: (cues[i]?.text ?? '').replace(/\s+/g, ' ').slice(0, EXAMPLE_MAX_CHARS),
      })),
    });
    if (out.length >= MAX_LISTED_NAMES) break;
  }
  return out;
}

/**
 * One request for the whole file's recurring names. Only spellings written in the target alphabet
 * and different from the name are kept. Returns an empty list when nothing applies.
 */
export async function buildNameList(input: BuildNameListInput): Promise<GlossaryNames> {
  if (!hasCheckedScript(input.targetLanguageCode)) return {};
  const wanted = nameRequests(input.cues, input.known);
  if (wanted.length === 0) return {};
  const answers = await input.ask(wanted);
  const byId = new Map(answers.map((a) => [a.id, a.text]));
  const list: GlossaryNames = {};
  for (const w of wanted) {
    const spelling = byId.get(w.id);
    if (typeof spelling !== 'string') continue;
    const clean = spelling.trim();
    if (clean === '' || clean.length > 40) continue;
    if (clean.toLowerCase() === w.name.toLowerCase()) continue;
    if (!isInTargetScript(clean, input.targetLanguageCode)) continue;
    list[w.name] = clean;
  }
  return list;
}
