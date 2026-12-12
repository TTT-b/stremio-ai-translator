import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { z } from 'zod';
import type { Config } from './env';
import { findLanguage } from './languages';

/** A model id as providers write it (letters, digits, dot, dash, underscore, colon). */
const MODEL_NAME = z.string().regex(/^[A-Za-z0-9][A-Za-z0-9._:-]{0,99}$/);

/** Non-secret settings editable on the config page. Stored in settings.json (gitignored). */
const settingsSchema = z.object({
  targetLanguage: z
    .string()
    .refine((v) => findLanguage(v) !== undefined, 'unsupported language')
    .optional(),
  dualSubtitles: z.boolean().optional(),
  embeddedSubtitles: z.boolean().optional(),
  cleanSubtitles: z.boolean().optional(),
  partialSubtitles: z.boolean().optional(),
  /** Developer settings (Settings > Developers). */
  seasonPacks: z.boolean().optional(),
  preferTranslation: z.boolean().optional(),
  /** Old developer switch; read only, to bring users of "translate the next episode ahead" along. */
  prefetchNext: z.boolean().optional(),
  /** What to do when an episode is done: ask to translate the next one, do it by itself, or nothing. */
  nextEpisode: z.enum(['ask', 'auto', 'off']).optional(),
  soundCheck: z.enum(['background', 'wait', 'off']).optional(),
  embeddedWaitSec: z.number().int().min(0).max(120).optional(),
  embeddedMaxEtaSec: z.number().int().min(0).max(600).optional(),
  /** Order the subtitle sources are preferred in; a source left out is not used. */
  sourceOrder: z
    .array(z.enum(['subdl', 'opensubtitles', 'jimaku']))
    .max(3)
    .optional(),
  /** auto: translate right away. ask: wait for the user's OK in the app. */
  translationMode: z.enum(['auto', 'ask']).optional(),
  /** Language of the app's own screens. */
  uiLanguage: z.enum(['he', 'en']).optional(),
  /** Which subtitle source is asked first. subdl needs a SubDL key; OpenSubtitles is the backup. */
  subtitleSource: z.enum(['opensubtitles', 'subdl']).optional(),
  /** The model the user picked, per provider (a key from the other provider is never reused). */
  aiModels: z
    .object({
      gemini: MODEL_NAME.optional(),
      anthropic: MODEL_NAME.optional(),
      openai: MODEL_NAME.optional(),
    })
    .strict()
    .optional(),
  /** Gemini only: switch to the next model on its own while the chosen one is overloaded. */
  autoSwitchModel: z.boolean().optional(),
  /** Developer test mode: made-up subtitles and a pretend AI, nothing leaves the computer. */
  testMode: z.boolean().optional(),
});

export type Settings = z.infer<typeof settingsSchema>;

export const DEFAULT_SETTINGS_PATH = resolve(process.cwd(), 'settings.json');

export function readSettings(path = DEFAULT_SETTINGS_PATH): Settings {
  try {
    const raw = JSON.parse(readFileSync(path, 'utf8')) as unknown;
    const parsed = settingsSchema.safeParse(raw);
    return parsed.success ? parsed.data : {};
  } catch {
    return {};
  }
}

/** False when a settings file exists but cannot be read (damaged or invalid): it must not be rewritten. */
export function settingsFileReadable(path = DEFAULT_SETTINGS_PATH): boolean {
  if (!existsSync(path)) return true;
  try {
    return settingsSchema.safeParse(JSON.parse(readFileSync(path, 'utf8'))).success;
  } catch {
    return false;
  }
}

export function parseSettingsUpdate(input: unknown): Settings {
  return settingsSchema.parse(input);
}

export function writeSettings(settings: Settings, path = DEFAULT_SETTINGS_PATH): void {
  mkdirSync(dirname(path), { recursive: true });
  const tmp = `${path}.tmp`;
  writeFileSync(tmp, JSON.stringify(settings, null, 2), 'utf8');
  renameSync(tmp, path);
}

/**
 * The "next episode" choice in force. A user who had switched the old developer setting "translate
 * the next episode ahead" on keeps getting that (it becomes "auto"); everyone else is asked.
 */
export function nextEpisodeMode(config: Config, settings: Settings): 'ask' | 'auto' | 'off' {
  if (settings.nextEpisode) return settings.nextEpisode;
  return (settings.prefetchNext ?? config.prefetchNext) ? 'auto' : config.nextEpisode;
}

/** Environment config with settings.json overrides applied. */
export function effectiveConfig(config: Config, settings: Settings): Config {
  const nextEpisode = nextEpisodeMode(config, settings);
  return {
    ...config,
    targetLanguage: settings.targetLanguage ?? config.targetLanguage,
    dualSubtitles: settings.dualSubtitles ?? config.dualSubtitles,
    embeddedSubtitles: settings.embeddedSubtitles ?? config.embeddedSubtitles,
    cleanSubtitles: settings.cleanSubtitles ?? config.cleanSubtitles,
    partialSubtitles: settings.partialSubtitles ?? config.partialSubtitles,
    seasonPacks: settings.seasonPacks ?? config.seasonPacks,
    preferTranslation: settings.preferTranslation ?? config.preferTranslation,
    nextEpisode,
    prefetchNext: nextEpisode === 'auto',
    soundCheck: settings.soundCheck ?? config.soundCheck,
    embeddedWaitSec: settings.embeddedWaitSec ?? config.embeddedWaitSec,
    embeddedMaxEtaSec: settings.embeddedMaxEtaSec ?? config.embeddedMaxEtaSec,
    translationMode: settings.translationMode ?? config.translationMode,
    aiModel: settings.aiModels?.[config.aiProvider] ?? config.aiModel,
    autoSwitchModel: settings.autoSwitchModel ?? config.autoSwitchModel,
  };
}
