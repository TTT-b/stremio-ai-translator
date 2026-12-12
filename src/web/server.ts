import { randomBytes, randomUUID } from 'node:crypto';
import { rmSync, statSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { FileCache } from '../cache/fileCache';
import { RETENTION_CHECK_INTERVAL_MS, purgeExpiredSubtitles } from '../cache/retention';
import { Library, srtFileName } from '../jobs/library';
import { RELEASE_NOTES } from '../electron/whatsNew';
import { describeStats, recentLogLines, videoTable } from '../logging/diagnostics';
import { findStream, locateTools } from '../sources/embedded';
import { compareVersionsDesc, NEWS_URL, NewsFeed } from '../news/news';
import { isJobId, JobManager, type JobManagerDeps } from '../jobs/manager';
import { createStremioRouter, MANIFEST } from '../stremio/addon';
import {
  CANCELLED_MESSAGE,
  pendingMessage,
  placeholderSrt,
  failureMessage,
  waitingMessage,
} from '../stremio/placeholder';
import { fitSubtitleToEmbeddedCues } from '../sync/cueFit';
import { fitSubtitleToVideo } from '../sync/videoFit';
import { openStremio } from '../stremio/launcher';
import { MuxError, muxSubtitle, type MuxProgress, type RunFfmpeg } from '../video/mux';
import { estimateTranslateSec } from '../jobs/eta';
import { pickSample, readableLines } from './sample';
import express, { type NextFunction, type Request, type Response } from 'express';
import { findLanguage, LANGUAGES } from '../config/languages';
import type { Config } from '../config/env';
import {
  effectiveConfig,
  parseSettingsUpdate,
  readSettings,
  settingsFileReadable,
  writeSettings,
  type Settings,
} from '../config/settings';
import { AppError, isAppError } from '../errors';
import type { Logger } from '../logging/logger';
import { z } from 'zod';
import { loadConfig } from '../config/env';
import { updateEnvFile } from '../config/envFile';
import { JimakuProvider } from '../sources/jimaku/provider';
import { sourceOrderFrom } from '../sources/order';
import { OrderedSource, type OrderedEntry, type SourceId } from '../sources/ordered';
import { OpenSubtitlesProvider } from '../sources/opensubtitles/provider';
import { SubdlProvider } from '../sources/subdl/provider';
import { selectSubtitle } from '../sources/select';
import { makeTitleResolver } from '../sources/titles';
import { parseVideoId, type SourceSubtitleProvider } from '../sources/types';
import { makeTestProvider, makeTestSource, randomTestVideoId } from '../testmode';
import { parseSubtitle, stripOverrideTags } from '../subtitles/parse';
import { serializeSubtitle } from '../subtitles/serialize';
import { GeminiProvider } from '../translation/gemini';
import { AnthropicProvider, OpenAiProvider } from '../translation/httpProviders';
import { ModelFallbackProvider } from '../translation/fallback';
import { listModels } from '../translation/models';
import { GEMINI_FALLBACKS, PROVIDERS } from '../translation/providers';
import { verifyAiKey, type VerifyResult } from '../translation/verify';
import type { TranslationProvider } from '../translation/provider';
import { translateSubtitle } from '../translation/pipeline';
import { renderStatusPage, type StatusPageData } from './html';

export interface ServerDeps {
  /** Config from the environment (before settings.json overrides). */
  config: Config;
  logger: Logger;
  settingsPath?: string;
  /** Builds the translation provider for the effective config. Injectable for tests. */
  createProvider?: (config: Config) => TranslationProvider;
  /** Test hook: replaces the real model-list request. */
  listModels?: typeof listModels;
  /** Builds the subtitle source provider. Injectable for tests. */
  createSourceProvider?: (config: Config, logger: Logger) => SourceSubtitleProvider;
  fetchImpl?: typeof fetch;
  /** Asks the providers which one accepts an AI key. Injectable for tests. */
  verifyAiKey?: (key: string) => Promise<VerifyResult>;
  /** .env file the key form writes to. Defaults to ./.env */
  envPath?: string;
  /** Called with the new config after keys are saved (so logging redaction stays current). */
  onConfigChange?: (config: Config) => void;
  /** Ask mode: a new request is waiting for the user's OK (the desktop app shows a notification). */
  onPending?: JobManagerDeps['onPending'];
  onUpgraded?: JobManagerDeps['onUpgraded'];
  onFinished?: JobManagerDeps['onFinished'];
  onFailed?: JobManagerDeps['onFailed'];
  /** Where cache and job files live. Defaults to ./data */
  dataDir?: string;
  /** Reads a subtitle track from the playing video file. Injectable for tests. */
  loadEmbedded?: JobManagerDeps['loadEmbedded'];
  /** Test hooks for precise sync: where the video is on Stremio's server, and which ffmpeg. */
  findStream?: JobManagerDeps['findStream'];
  ffmpegFor?: JobManagerDeps['ffmpegFor'];
  speechFit?: JobManagerDeps['speechFit'];
  cueFit?: JobManagerDeps['cueFit'];
  /** Where the author's news.json is downloaded from. Tests point it elsewhere. */
  newsUrl?: string;
  /** Test hook: caps on how long one step of a job may take. */
  limits?: JobManagerDeps['limits'];
  /** Folder of the app's log files (for the diagnostics copy). */
  logDir?: string;
  /** Test hook: how soon a guessed-timing subtitle is checked again. */
  refreshGuessAfterMs?: number;
  stallAfterMs?: number;
  /** Test hook: opens the Stremio app. */
  openStremio?: () => Promise<{ ok: boolean; code?: string }>;
  /** Test hook: stands in for ffmpeg when a video is saved with its subtitle. */
  muxRun?: RunFfmpeg;
  cancelCooldownMs?: number;
  /** Test hook: receives the job manager and cache. */
  onReady?: (ctx: { jobs: JobManager; cache: FileCache }) => void;
}

/** Browser origins Stremio apps are known to use for add-on requests. */
const DEFAULT_STREMIO_ORIGINS = [
  'https://app.strem.io',
  'https://web.stremio.com',
  'https://web.strem.io',
  'http://127.0.0.1:11470',
  'http://localhost:11470',
];

const isStremioPath = (p: string) =>
  p === '/manifest.json' || p.startsWith('/subtitles/') || p.startsWith('/sub/');

const keysSchema = z
  .object({
    aiApiKey: z.string().trim().max(256).optional(),
    openSubtitlesApiKey: z.string().trim().max(256).optional(),
    subdlApiKey: z.string().trim().max(256).optional(),
    jimakuApiKey: z.string().trim().max(256).optional(),
    openSubtitlesUsername: z.string().trim().max(128).optional(),
    openSubtitlesPassword: z.string().trim().max(256).optional(),
  })
  .strict();

const KEY_ENV_NAMES = {
  aiApiKey: 'AI_API_KEY',
  openSubtitlesApiKey: 'OPENSUBTITLES_API_KEY',
  subdlApiKey: 'SUBDL_API_KEY',
  jimakuApiKey: 'JIMAKU_API_KEY',
  openSubtitlesUsername: 'OPENSUBTITLES_USERNAME',
  openSubtitlesPassword: 'OPENSUBTITLES_PASSWORD',
} as const;

const MAX_SUBTITLE_BYTES = 2 * 1024 * 1024;

export function createApp(deps: ServerDeps): express.Express {
  const { logger } = deps;
  let envConfig = deps.config;
  const envPath = deps.envPath ?? resolve(process.cwd(), '.env');
  const app = express();
  app.disable('x-powered-by');

  const current = (): Config => effectiveConfig(envConfig, readSettings(deps.settingsPath));
  const dataDir = deps.dataDir ?? resolve(process.cwd(), 'data');
  const testMode = () => readSettings(deps.settingsPath).testMode === true;
  const makeSource =
    deps.createSourceProvider ??
    ((c: Config, log: Logger): SourceSubtitleProvider => {
      const fetchPart = deps.fetchImpl ? { fetchImpl: deps.fetchImpl } : {};
      const opensubtitles = new OpenSubtitlesProvider({
        credentials: {
          apiKey: c.openSubtitlesApiKey,
          username: c.openSubtitlesUsername,
          password: c.openSubtitlesPassword,
          userAgent: c.openSubtitlesUserAgent,
        },
        logger: log,
        ...fetchPart,
      });
      // Every source that has what it needs (keys), in the order the user (or the default) gives.
      const settings = readSettings(deps.settingsPath);
      const available: Record<string, OrderedEntry | undefined> = {
        opensubtitles: { id: 'opensubtitles', provider: opensubtitles },
        subdl: c.subdlApiKey
          ? {
              id: 'subdl',
              provider: new SubdlProvider({
                apiKey: c.subdlApiKey,
                logger: log,
                seasonPacks: c.seasonPacks,
                ...fetchPart,
              }),
            }
          : undefined,
        jimaku: c.jimakuApiKey
          ? {
              id: 'jimaku',
              provider: new JimakuProvider({ apiKey: c.jimakuApiKey, logger: log, ...fetchPart }),
            }
          : undefined,
      };
      const entries = sourceOrderFrom(settings)
        .map((id) => available[id])
        .filter((e): e is OrderedEntry => e !== undefined);
      return new OrderedSource(
        entries.length > 0 ? entries : [{ id: 'opensubtitles', provider: opensubtitles }],
      );
    });
  const makeProvider =
    deps.createProvider ??
    ((c: Config): TranslationProvider => {
      const opts = { apiKey: c.aiApiKey, model: c.aiModel, timeoutMs: c.aiTimeoutMs };
      if (c.aiProvider === 'anthropic') {
        return new AnthropicProvider({
          ...opts,
          ...(deps.fetchImpl ? { fetchImpl: deps.fetchImpl } : {}),
        });
      }
      if (c.aiProvider === 'openai') {
        return new OpenAiProvider({
          ...opts,
          ...(deps.fetchImpl ? { fetchImpl: deps.fetchImpl } : {}),
        });
      }
      if (!c.autoSwitchModel) return new GeminiProvider(opts);
      const chain = [c.aiModel, ...GEMINI_FALLBACKS.filter((m) => m !== c.aiModel)];
      return new ModelFallbackProvider(
        chain,
        (model) => new GeminiProvider({ ...opts, model }),
        (from, to) =>
          logger.warn({ stage: 'API', from, to }, 'AI model overloaded: switched to another model'),
      );
    });

  const verify = deps.verifyAiKey ?? ((key: string) => verifyAiKey(key, deps.fetchImpl));

  const cache = new FileCache(join(dataDir, 'cache'), envConfig.cacheTtlDays * 86_400_000, logger);
  const library = new Library(join(dataDir, 'library.json'));
  // The old speech-sync tool (whisper) is gone: free the disk it used.
  for (const old of ['tools/whisper', 'sync-cache']) {
    try {
      rmSync(join(dataDir, old), { recursive: true, force: true });
    } catch (err) {
      logger.warn({ stage: 'CONFIG', error: String(err) }, 'could not remove the old sync tool');
    }
  }
  const news = new NewsFeed({
    url: deps.newsUrl ?? NEWS_URL,
    cacheFile: join(dataDir, 'news-cache.json'),
    seenFile: join(dataDir, 'news-seen.json'),
    enabled: envConfig.newsEnabled,
    ...(deps.fetchImpl ? { fetchImpl: deps.fetchImpl } : {}),
  });
  const jobs = new JobManager({
    config: current,
    logger,
    cache,
    library,
    speechFit: deps.speechFit ?? fitSubtitleToVideo,
    cueFit: deps.cueFit ?? fitSubtitleToEmbeddedCues,
    ...(deps.findStream ? { findStream: deps.findStream } : {}),
    ...(deps.ffmpegFor ? { ffmpegFor: deps.ffmpegFor } : {}),
    ...(deps.loadEmbedded ? { loadEmbedded: deps.loadEmbedded } : {}),
    ...(deps.onPending ? { onPending: deps.onPending } : {}),
    ...(deps.onUpgraded ? { onUpgraded: deps.onUpgraded } : {}),
    ...(deps.onFinished ? { onFinished: deps.onFinished } : {}),
    ...(deps.onFailed ? { onFailed: deps.onFailed } : {}),
    ...(deps.limits ? { limits: deps.limits } : {}),
    ...(deps.cancelCooldownMs !== undefined ? { cancelCooldownMs: deps.cancelCooldownMs } : {}),
    ...(deps.stallAfterMs !== undefined ? { stallAfterMs: deps.stallAfterMs } : {}),
    ...(deps.refreshGuessAfterMs !== undefined
      ? { refreshGuessAfterMs: deps.refreshGuessAfterMs }
      : {}),
    testMode,
    jobsDir: join(dataDir, 'jobs'),
    glossaryFile: join(dataDir, 'glossary.json'),
    makeSource: (c, l) => (testMode() ? makeTestSource(dataDir) : makeSource(c, l)),
    makeProvider: (c) => (testMode() ? makeTestProvider() : makeProvider(c)),
    // The meter only reads the account's allowance, so it stays real in test mode.
    makeQuotaSource: (c, l) => makeSource(c, l),
    ...(deps.fetchImpl ? { fetchImpl: deps.fetchImpl } : {}),
  });
  // Saved subtitles are deleted 90 days after they were made: at start, then once a day.
  const purgeOld = (): void => {
    purgeExpiredSubtitles({ library, cache, jobsDir: join(dataDir, 'jobs'), logger });
  };
  purgeOld();
  setInterval(purgeOld, RETENTION_CHECK_INTERVAL_MS).unref();
  deps.onReady?.({ jobs, cache });

  const allowedHosts = new Set([`127.0.0.1:${envConfig.port}`, `localhost:${envConfig.port}`]);
  const allowedOrigins = new Set([...allowedHosts].map((h) => `http://${h}`));

  // Per-request id, host allow-list (blocks DNS rebinding), origin check (blocks cross-site POSTs).
  app.use((req: Request, res: Response, next: NextFunction) => {
    const reqId = randomUUID().slice(0, 8);
    res.locals.reqId = reqId;
    res.locals.log = logger.child({ reqId });
    if (!allowedHosts.has(req.headers.host ?? '')) {
      res.status(403).type('text/plain').send('Forbidden host');
      return;
    }
    const origin = req.headers.origin;
    const stremioOrigins = new Set([
      ...DEFAULT_STREMIO_ORIGINS,
      ...envConfig.stremioAllowedOrigins,
    ]);
    const originOk =
      !origin ||
      allowedOrigins.has(origin) ||
      (isStremioPath(req.path) && stremioOrigins.has(origin));
    if (!originOk) {
      logger.warn(
        { stage: 'STREMIO', origin, path: req.path.split('/')[1] },
        'request from unknown origin blocked',
      );
      res.status(403).type('text/plain').send('Forbidden origin');
      return;
    }
    res.setHeader('X-Content-Type-Options', 'nosniff');
    res.setHeader('Referrer-Policy', 'no-referrer');
    res.setHeader('X-Frame-Options', 'DENY');
    res.setHeader('Cache-Control', 'no-store');
    next();
  });

  app.use('/api', express.json({ limit: '10kb' }));

  /** What Settings > Developers shows: the values in force and every source (in use first). */
  const devPageValues = (c: Config): NonNullable<StatusPageData['dev']> => {
    const inUse = sourceOrderFrom(readSettings(deps.settingsPath));
    const everySource: SourceId[] = ['subdl', 'opensubtitles', 'jimaku'];
    const hasKey = (id: SourceId) =>
      id === 'subdl' ? c.subdlApiKey !== '' : id === 'jimaku' ? c.jimakuApiKey !== '' : true;
    return {
      soundCheck: c.soundCheck,
      seasonPacks: c.seasonPacks,
      preferTranslation: c.preferTranslation,
      embeddedWaitSec: c.embeddedWaitSec,
      embeddedMaxEtaSec: c.embeddedMaxEtaSec,
      sources: [
        ...inUse.map((id) => ({ id, on: true, hasKey: hasKey(id) })),
        ...everySource
          .filter((id) => !inUse.includes(id))
          .map((id) => ({ id, on: false, hasKey: hasKey(id) })),
      ],
    };
  };

  // The gear button in Stremio's add-on list opens this address; it leads to the settings screen.
  app.get('/configure', (_req, res) => {
    res.redirect(302, '/');
  });

  app.get('/', (req, res) => {
    const c = current();
    const nonce = randomBytes(16).toString('base64');
    res.setHeader(
      'Content-Security-Policy',
      `default-src 'none'; script-src 'nonce-${nonce}'; style-src 'nonce-${nonce}'; connect-src 'self'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'`,
    );
    const manifestUrl = `http://127.0.0.1:${c.port}/manifest.json`;
    res.type('html').send(
      renderStatusPage({
        desktop: (req.get('user-agent') ?? '').includes('Electron/'),
        appVersion: /^\d+(\.\d+){1,3}$/.test(process.env.TTT_APP_VERSION ?? '')
          ? process.env.TTT_APP_VERSION
          : '',
        devSettings: process.env.SHOW_DEV_SETTINGS === '1',
        nonce,
        aiConfigured: c.aiApiKey !== '',
        aiProviderLabel: PROVIDERS.find((p) => p.id === c.aiProvider)?.label ?? '',
        aiModel: c.aiModel,
        aiProvider: c.aiApiKey === '' ? '' : c.aiProvider,
        autoSwitchModel: c.autoSwitchModel,
        dualSubtitles: c.dualSubtitles,
        embeddedSubtitles: c.embeddedSubtitles,
        cleanSubtitles: c.cleanSubtitles,
        translationMode: c.translationMode,
        nextEpisode: c.nextEpisode,
        openSubtitlesKeyConfigured: c.openSubtitlesApiKey !== '',
        subdlKeyConfigured: c.subdlApiKey !== '',
        jimakuKeyConfigured: c.jimakuApiKey !== '',
        dev: devPageValues(c),
        openSubtitlesLoginConfigured:
          c.openSubtitlesUsername !== '' && c.openSubtitlesPassword !== '',
        openSubtitlesUsername: c.openSubtitlesUsername,
        languages: LANGUAGES.map((l) => ({ code: l.code, name: l.name })),
        targetLanguage: c.targetLanguage,
        manifestUrl,
        // Stremio rewrites stremio:// links to https and drops the port, so a local http add-on
        // cannot be installed that way. Stremio Web accepts the http manifest URL as a parameter.
        installUrl: `https://web.stremio.com/#/addons?addon=${encodeURIComponent(manifestUrl)}`,
        stremioReady: true,
        rtlFix: c.rtlFix,
        testMode: testMode(),
        subtitleSource: sourceOrderFrom(readSettings(deps.settingsPath))[0],
        uiLang: readSettings(deps.settingsPath).uiLanguage ?? 'he',
      }),
    );
  });

  app.post('/api/settings', (req, res) => {
    try {
      const update = parseSettingsUpdate(req.body);
      const saved = readSettings(deps.settingsPath);
      const before = current();
      const merged: Settings = {
        ...saved,
        ...update,
        // The model pick is stored per provider: keep the other providers' picks.
        ...(update.aiModels ? { aiModels: { ...saved.aiModels, ...update.aiModels } } : {}),
      };
      writeSettings(merged, deps.settingsPath);
      // A question about the next episode belongs to the setting it was asked under.
      // (only when the value really changes: every save of the drawer sends both)
      if (
        (update.nextEpisode !== undefined && update.nextEpisode !== before.nextEpisode) ||
        (update.translationMode !== undefined && update.translationMode !== before.translationMode)
      )
        jobs.clearNext();
      logger.info({ stage: 'CONFIG', ...merged }, 'settings saved');
      res.json({ ok: true });
    } catch {
      res.status(400).json({ ok: false, message: 'Invalid settings.' });
    }
  });

  // The models this key can use, for the model picker. The key never leaves the request headers.
  app.post('/api/models', async (_req, res) => {
    const c = current();
    const info = PROVIDERS.find((p) => p.id === c.aiProvider) ?? PROVIDERS[0];
    const base = { provider: c.aiProvider, label: info?.label ?? '', selected: c.aiModel };
    if (!c.aiApiKey) {
      res.json({ ok: false, ...base, code: 'CONFIGURATION_INVALID' });
      return;
    }
    try {
      const models = await (deps.listModels ?? listModels)(
        c.aiProvider,
        c.aiApiKey,
        deps.fetchImpl,
      );
      logger.info({ stage: 'API', provider: c.aiProvider, count: models.length }, 'model list');
      res.json({ ok: true, ...base, models });
    } catch (err) {
      const code = isAppError(err) ? err.code : 'PROVIDER_RESPONSE_INVALID';
      logger.warn({ stage: 'API', provider: c.aiProvider, errorCode: code }, 'model list failed');
      res.json({ ok: false, ...base, code });
    }
  });

  // Developer tool: make a saved subtitle again from scratch, from one source only.
  app.post('/api/dev/redo', (req, res) => {
    const parsed = z
      .object({
        id: z.string().regex(/^[0-9a-f]{32}$/),
        source: z.enum(['subdl', 'opensubtitles', 'jimaku']),
      })
      .strict()
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ ok: false, message: 'Invalid input.' });
      return;
    }
    const c = current();
    const { id, source } = parsed.data;
    if ((source === 'subdl' && !c.subdlApiKey) || (source === 'jimaku' && !c.jimakuApiKey)) {
      res
        .status(400)
        .json({ ok: false, code: 'CONFIGURATION_INVALID', message: 'No key for that source.' });
      return;
    }
    if (!jobs.redo(id, source)) {
      res.status(409).json({ ok: false, message: 'That subtitle is busy or was not found.' });
      return;
    }
    logger.info({ stage: 'API', source }, 'developer redo started');
    res.json({ ok: true });
  });

  // The "try another subtitle" button: the file in use is dropped and the next best one is used.
  app.post('/api/try-another', (req, res) => {
    const id = (req.body as { id?: unknown } | undefined)?.id;
    if (typeof id !== 'string' || !isJobId(id)) {
      res.status(400).json({ ok: false, message: 'Invalid request.' });
      return;
    }
    const done = jobs.tryAnother(id);
    logger.info({ stage: 'API', jobId: id.slice(0, 8), done }, 'try another subtitle');
    res.json({ ok: done });
  });

  // Test mode: puts a made-up episode in the real queue (made-up subtitle, pretend AI).
  app.post('/api/test/run', (_req, res) => {
    if (!testMode()) {
      res.status(400).json({ ok: false, message: 'Test mode is off.' });
      return;
    }
    const c = current();
    const video = parseVideoId('series', randomTestVideoId());
    jobs.ensure({ video, targetLanguage: c.targetLanguage });
    logger.info({ stage: 'API' }, 'test mode request started');
    res.json({ ok: true });
  });

  // /api/test/gemini is the older name of the same route.
  app.post(['/api/test/ai', '/api/test/gemini'], async (_req, res) => {
    const c = current();
    const { details, ...result } = await makeProvider(c).testConnection();
    logger.info(
      {
        stage: 'API',
        provider: c.aiProvider,
        model: c.aiModel,
        ok: result.ok,
        errorCode: result.code,
        ...(details ? { details } : {}),
      },
      'ai provider test',
    );
    res.json(result);
  });

  // Live numbers for the status card (polled by the page; local only). The queue lines carry video
  // titles, so this is never copied into the diagnostics (see below); it contains no dialogue.
  app.get('/api/status', (_req, res) => {
    void jobs.refreshQuota();
    res.json({ ok: true, ...jobs.stats() });
  });

  // Pause or continue translating (the tray menu uses this too). Body: { paused: boolean }.
  app.post('/api/pause', (req, res) => {
    const paused = (req.body as { paused?: unknown } | undefined)?.paused;
    if (typeof paused !== 'boolean') {
      res.status(400).json({ ok: false, message: 'Invalid request.' });
      return;
    }
    jobs.setPaused(paused);
    logger.info({ stage: 'API', paused }, 'pause');
    res.json({ ok: true, paused });
  });

  // Ask mode: the user says yes or no to a translation waiting in the queue (or stops a running one).
  app.post('/api/jobs/:id/:action', (req, res) => {
    const id = req.params.id ?? '';
    const action = req.params.action;
    if (!isJobId(id) || (action !== 'approve' && action !== 'cancel' && action !== 'skip')) {
      res.status(400).json({ ok: false, message: 'Invalid request.' });
      return;
    }
    const done =
      action === 'approve' ? jobs.approve(id) : action === 'skip' ? jobs.skip(id) : jobs.cancel(id);
    logger.info({ stage: 'API', jobId: id.slice(0, 8), action, done }, 'queue action');
    res.json({ ok: done });
  });

  // "Translate the next episode?" on the main card. Body: { never?: boolean } - "don't offer again"
  // turns the Next episode setting off (it can be turned back on in Settings > Translation).
  app.post('/api/next/:action', (req, res) => {
    const action = req.params.action;
    const never = (req.body as { never?: unknown } | undefined)?.never === true;
    if (action !== 'accept' && action !== 'decline' && action !== 'retry' && action !== 'dismiss') {
      res.status(400).json({ ok: false, message: 'Invalid request.' });
      return;
    }
    if (never && action === 'accept' && !settingsFileReadable(deps.settingsPath)) {
      res.status(500).json({ ok: false, message: 'The settings file could not be read.' });
      return;
    }
    const done =
      action === 'accept' ? jobs.acceptNext() : action === 'retry' ? jobs.retryNext() : true;
    if (action === 'decline') jobs.declineNext();
    if (action === 'dismiss') jobs.clearNext();
    if (never && ((action === 'accept' && done) || action === 'decline')) {
      if (!settingsFileReadable(deps.settingsPath)) {
        // Never rewrite a settings file that could not be read: it would erase everything in it.
        res.status(500).json({ ok: false, message: 'The settings file could not be read.' });
        return;
      }
      try {
        writeSettings(
          { ...readSettings(deps.settingsPath), nextEpisode: 'off' },
          deps.settingsPath,
        );
      } catch {
        res.status(500).json({ ok: false, message: 'Could not save the setting.' });
        return;
      }
    }
    logger.info({ stage: 'API', action, never, done }, 'next episode answer');
    res.json({ ok: done });
  });

  // The Open Stremio button: starts the Stremio app through its stremio:// link type.
  app.post('/api/open-stremio', async (_req, res) => {
    const result = await (deps.openStremio ?? openStremio)();
    logger.info({ stage: 'API', ok: result.ok, code: result.code }, 'open stremio');
    res.json(result);
  });

  // The Continue button: cut a translation that is not being answered, or restart a cancelled/failed one.
  app.post('/api/resume', (_req, res) => {
    const action = jobs.resume();
    logger.info({ stage: 'API', action }, 'resume');
    res.json({ ok: action !== 'none', action });
  });

  // Skip / Cancel after the subtitle was delivered: Skip ends only the search inside the video,
  // Cancel ends that and the sound check too.
  app.post('/api/background/skip', (_req, res) => {
    const skipped = jobs.skipBackgroundSearch();
    logger.info({ stage: 'API', skipped }, 'background skip');
    res.json({ ok: skipped });
  });

  app.post('/api/background/stop', (_req, res) => {
    const stopped = jobs.stopBackground();
    logger.info({ stage: 'API', stopped }, 'background stop');
    res.json({ ok: stopped });
  });

  app.post('/api/sync-now', (_req, res) => {
    const r = jobs.syncNow();
    logger.info({ stage: 'API', started: r.ok, ...(r.ok ? {} : { code: r.code }) }, 'sync now');
    res.status(r.ok ? 200 : 409).json(r);
  });

  // Delete translated subtitles from the local cache. Downloaded source files are kept.
  app.post('/api/cache/clear', (_req, res) => {
    try {
      const { removed, bytes } = cache.clear('translation');
      jobs.forgetFinished();
      library.clear();
      logger.info({ stage: 'CACHE', removed, bytes }, 'translation cache cleared');
      const size =
        bytes < 1024 * 1024
          ? `${(bytes / 1024).toFixed(1)} KB`
          : `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
      res.json({ ok: true, removed, bytes, message: `Translation cache cleared (${size}).` });
    } catch {
      logger.warn({ stage: 'CACHE', errorCode: 'CACHE_WRITE_FAILED' }, 'clearing cache failed');
      res.status(500).json({ ok: false, message: 'Could not clear the cache.' });
    }
  });

  // The user's subtitles, for the "My subtitles" screen (titles and numbers only, no dialogue).
  app.get('/api/library', (_req, res) => {
    const items = library.list().map(({ keys: _keys, ...rest }) => rest);
    res.json({ ok: true, items, totalBytes: items.reduce((n, e) => n + e.bytes, 0) });
  });

  // Save a finished subtitle as a plain SRT file.
  const savedSubtitle = (id: string) => {
    const entry = isJobId(id) ? library.get(id) : undefined;
    let content = entry ? jobs.get(id)?.result?.content : undefined;
    if (entry && !content) {
      for (const key of entry.keys) {
        const hit = cache.get(key);
        if (
          hit &&
          hit.kind === 'translation' &&
          hit.cues === entry.cues &&
          hit.content.includes('-->')
        ) {
          content = hit.content;
          break;
        }
      }
    }
    return { entry, content };
  };

  app.get('/api/library/:id/srt', (req, res) => {
    const { entry, content } = savedSubtitle(req.params.id ?? '');
    if (!entry || !content) {
      res.status(404).json({ ok: false, message: 'Subtitle not found.' });
      return;
    }
    res.setHeader('Content-Type', 'application/x-subrip; charset=utf-8');
    res.setHeader(
      'Content-Disposition',
      `attachment; filename*=UTF-8''${encodeURIComponent(srtFileName(entry))}`,
    );
    res.setHeader('Cache-Control', 'no-store');
    res.send(stripOverrideTags(content));
  });

  // Is the video of this subtitle on Stremio's server right now (so it can be saved without picking a file)?
  const streamFor = async (filename: string | undefined) => {
    if (!filename) return undefined;
    try {
      return await (deps.findStream ?? findStream)(
        current().stremioServerUrl,
        filename,
        deps.fetchImpl,
      );
    } catch {
      return undefined;
    }
  };
  app.get('/api/library/:id/stream', async (req, res) => {
    const { entry } = savedSubtitle(req.params.id ?? '');
    const stream = entry ? await streamFor(entry.filename) : undefined;
    const bytes = stream?.files[stream.fileIdx]?.length ?? 0;
    res.json({ ok: !!stream, ...(bytes > 0 ? { bytes } : {}) });
  });

  // Saving a video can take minutes: the page follows it by a task id it makes up and can cancel it.
  const muxTasks = new Map<
    string,
    {
      abort: AbortController;
      startedAt: number;
      progress: MuxProgress | undefined;
      sourceBytes: number;
    }
  >();
  app.get('/api/mux/:task', (req, res) => {
    const task = muxTasks.get(req.params.task ?? '');
    if (!task) {
      res.json({ ok: false });
      return;
    }
    const p = task.progress;
    // The video's length is not always known (a stream): fall back to bytes written over the source size.
    const pct = p?.totalSec
      ? Math.min(1, p.doneSec / p.totalSec)
      : p && task.sourceBytes > 0
        ? Math.min(0.99, p.bytes / task.sourceBytes)
        : undefined;
    const elapsed = Date.now() - task.startedAt;
    res.json({
      ok: true,
      percent: pct === undefined ? null : Math.round(pct * 100),
      etaSec: estimateTranslateSec(elapsed, Math.round((pct ?? 0) * 1000), 1000),
      bytes: p?.bytes ?? 0,
      totalBytes:
        task.sourceBytes > 0
          ? task.sourceBytes
          : pct && pct > 0.05 && p
            ? Math.round(p.bytes / pct)
            : null,
    });
  });
  app.post('/api/mux/:task/cancel', (req, res) => {
    muxTasks.get(req.params.task ?? '')?.abort.abort();
    res.json({ ok: true });
  });

  // Save a copy of a video file that has the subtitle inside it as an extra track (picture and sound are copied).
  app.post('/api/library/:id/mux', async (req, res) => {
    const { entry, content } = savedSubtitle(req.params.id ?? '');
    if (!entry || !content) {
      res.status(404).json({ ok: false, code: 'NOT_FOUND', message: 'Subtitle not found.' });
      return;
    }
    const body = z
      .object({
        video: z.string().max(1000).optional(),
        stremio: z.boolean().optional(),
        output: z.string().max(1000).optional(),
        format: z.enum(['mkv', 'mp4']).optional(),
        task: z
          .string()
          .regex(/^[0-9a-f]{16,32}$/)
          .optional(),
      })
      .strict()
      .safeParse(req.body);
    if (!body.success) {
      res.status(400).json({ ok: false, code: 'BAD_PATH', message: 'No video file chosen.' });
      return;
    }
    const taskId = body.data.task;
    const task = {
      abort: new AbortController(),
      startedAt: Date.now(),
      progress: undefined as MuxProgress | undefined,
      sourceBytes: 0,
    };
    if (taskId) muxTasks.set(taskId, task);
    const stream = body.data.stremio ? await streamFor(entry.filename) : undefined;
    task.sourceBytes = stream
      ? (stream.files[stream.fileIdx]?.length ?? 0)
      : (() => {
          try {
            return body.data.video ? statSync(body.data.video).size : 0;
          } catch {
            return 0;
          }
        })();
    if (body.data.stremio && !stream) {
      res.status(404).json({ ok: false, code: 'NO_STREAM' });
      return;
    }
    try {
      const output = await muxSubtitle({
        ffmpeg: locateTools(current().ffmpegPath)?.ffmpeg,
        ...(stream ? { url: stream.url } : { video: body.data.video }),
        ...(body.data.output ? { output: body.data.output } : {}),
        ...(body.data.format ? { format: body.data.format } : {}),
        srt: content,
        language: entry.language,
        signal: task.abort.signal,
        onProgress: (p) => {
          task.progress = p;
        },
        ...(deps.muxRun ? { run: deps.muxRun } : {}),
      });
      logger.info({ stage: 'API', mux: 'done' }, 'video with subtitle saved');
      let bytes = 0;
      try {
        bytes = statSync(output).size;
      } catch {
        /* the size is only shown, not needed */
      }
      res.json({ ok: true, name: basename(output), folder: dirname(output), path: output, bytes });
    } catch (err) {
      if (task.abort.signal.aborted) {
        logger.info({ stage: 'API', mux: 'cancelled' }, 'saving the video was cancelled');
        res.json({ ok: false, code: 'CANCELLED' });
        return;
      }
      const code = err instanceof MuxError ? err.code : 'FAILED';
      logger.warn({ stage: 'API', mux: 'failed', code }, 'could not save the video');
      res.status(code === 'FAILED' ? 500 : 400).json({ ok: false, code });
    } finally {
      if (taskId) muxTasks.delete(taskId);
    }
  });

  const deleteSchema = z.union([
    z.object({ all: z.literal(true) }).strict(),
    z.object({ ids: z.array(z.string().regex(/^[0-9a-f]{32}$/)).max(200) }).strict(),
  ]);

  // Delete chosen subtitles (or all). Downloaded source files stay, so no OpenSubtitles quota is lost.
  app.post('/api/library/delete', (req, res) => {
    const parsed = deleteSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ ok: false, message: 'Invalid input.' });
      return;
    }
    try {
      const gone = 'all' in parsed.data ? library.clear() : library.remove(parsed.data.ids);
      for (const entry of gone) {
        for (const key of entry.keys) cache.delete(key);
        jobs.forget(entry.id);
      }
      logger.info({ stage: 'CACHE', removed: gone.length }, 'library entries deleted');
      res.json({ ok: true, removed: gone.length });
    } catch {
      logger.warn({ stage: 'CACHE', errorCode: 'CACHE_WRITE_FAILED' }, 'library delete failed');
      res.status(500).json({ ok: false, message: 'Could not delete.' });
    }
  });

  app.get('/api/news', async (_req, res) => {
    const { items, online } = await news.get();
    const releases = Object.entries(RELEASE_NOTES)
      .sort((a, b) => compareVersionsDesc(a[0], b[0]))
      .map(([version, notes]) => ({ version, notes }));
    res.json({ ok: true, online, items, seen: news.seen(), releases });
  });

  // A short report the user can copy and send when something does not work: settings as yes/no,
  // whether Stremio's server and ffmpeg are found, and the latest log lines. No keys, no subtitle text.
  app.get('/api/diagnostics', async (req, res) => {
    const c = current();
    let stremio = 'not reachable';
    try {
      const r = await (deps.fetchImpl ?? fetch)(`${c.stremioServerUrl}/heartbeat`, {
        signal: AbortSignal.timeout(2000),
      });
      stremio = r.ok ? 'reachable' : `answered ${r.status}`;
    } catch {
      /* stays "not reachable" */
    }
    const yes = (b: boolean) => (b ? 'yes' : 'no');
    const version = Object.keys(RELEASE_NOTES).sort(compareVersionsDesc)[0] ?? '?';
    const lines = [
      'TTT Sub - diagnostics',
      `version: ${version}`,
      `time: ${new Date().toISOString()}`,
      `system: ${process.platform} ${process.arch}, node ${process.versions.node}`,
      `AI provider: ${c.aiProvider} (key set: ${yes(c.aiApiKey !== '')})`,
      `OpenSubtitles key / login set: ${yes(c.openSubtitlesApiKey !== '')} / ${yes(c.openSubtitlesUsername !== '' && c.openSubtitlesPassword !== '')}`,
      `SubDL / Jimaku key set: ${yes(c.subdlApiKey !== '')} / ${yes(c.jimakuApiKey !== '')}`,
      `sources in use: ${sourceOrderFrom(readSettings(deps.settingsPath)).join(' > ')}, season packs: ${yes(c.seasonPacks)}, next episode: ${c.nextEpisode}`,
      `sound check: ${c.soundCheck}, wait for the video's own subtitle: ${c.embeddedWaitSec} s, skip it above ${c.embeddedMaxEtaSec} s`,
      `translation mode: ${c.translationMode}`,
      `target language: ${c.targetLanguage}, dual: ${yes(c.dualSubtitles)}, embedded subtitles: ${yes(c.embeddedSubtitles)}`,
      `Stremio server (${c.stremioServerUrl}): ${stremio}`,
      `ffmpeg found: ${yes(locateTools(c.ffmpegPath) !== undefined)}`,
      '',
      // Counters and codes only: no titles of what the user watches.
      'state now:',
      ...describeStats(jobs.stats(), Date.now()).map((l) => `  ${l}`),
      '',
      ...(deps.logDir
        ? [
            ...videoTable(deps.logDir),
            'timing: "estimated -> exact" = a first subtitle with guessed timing was replaced by the',
            "video's own subtitle. Sound check shows what happened to the first version only.",
            'Times in this report are UTC.',
            '',
          ]
        : []),
      req.query.scope === 'all' ? 'recent events:' : 'recent events (latest video and problems):',
      ...(deps.logDir
        ? recentLogLines(deps.logDir, 60, req.query.scope === 'all' ? 'all' : 'latest')
        : ['(no log folder)']),
    ];
    res.type('text/plain').send(lines.join('\n'));
  });

  app.post('/api/news/seen', (req, res) => {
    const ids: unknown = (req.body as { ids?: unknown } | undefined)?.ids;
    if (!news.markSeen(ids)) {
      res.status(400).json({ ok: false, message: 'Invalid input.' });
      return;
    }
    res.json({ ok: true });
  });

  // Local self-test of the add-on: asks our own /manifest.json over loopback the way Stremio does.
  // No job, no download, no quota; nothing leaves this machine. It cannot know whether the add-on is
  // installed inside Stremio (only Stremio knows), so that is a separate, neutral row.
  app.post('/api/test/selftest', async (_req, res) => {
    const c = current();
    try {
      const r = await fetch(`http://127.0.0.1:${c.port}/manifest.json`, {
        signal: AbortSignal.timeout(5000),
      });
      const m = (await r.json()) as { id?: unknown; resources?: unknown };
      const ok = r.ok && m.id === MANIFEST.id && Array.isArray(m.resources);
      logger.info({ stage: 'STREMIO', ok, status: r.status }, 'addon self-test');
      res.json(ok ? { ok: true } : { ok: false, code: 'STREMIO_REQUEST_INVALID' });
    } catch {
      logger.warn({ stage: 'STREMIO' }, 'addon self-test failed');
      res.json({ ok: false, code: 'STREMIO_REQUEST_INVALID' });
    }
  });

  app.post('/api/test/opensubtitles', async (_req, res) => {
    const c = current();
    const { details, ...result } = await makeSource(c, logger).testConnection();
    logger.info(
      {
        stage: 'SOURCE',
        provider: 'opensubtitles',
        ok: result.ok,
        errorCode: result.code,
        ...(details ? { details } : {}),
      },
      'opensubtitles test',
    );
    // The check button also asks how many downloads are left today (not only "is the login valid").
    if (result.ok) await jobs.refreshQuota(true);
    res.json(result);
  });

  // Only used when a SubDL key is saved: checks that SubDL accepts it (no download is made).
  app.post('/api/test/subdl', async (_req, res) => {
    const c = current();
    const { details, ...result } = await new SubdlProvider({
      apiKey: c.subdlApiKey,
      logger,
      ...(deps.fetchImpl ? { fetchImpl: deps.fetchImpl } : {}),
    }).testConnection();
    logger.info(
      {
        stage: 'SOURCE',
        provider: 'subdl',
        ok: result.ok,
        errorCode: result.code,
        ...(details ? { details } : {}),
      },
      'subdl test',
    );
    res.json(result);
  });

  // Only used when a Jimaku key is saved: checks that Jimaku accepts it (no download is made).
  app.post('/api/test/jimaku', async (_req, res) => {
    const c = current();
    const { details, ...result } = await new JimakuProvider({
      apiKey: c.jimakuApiKey,
      logger,
      ...(deps.fetchImpl ? { fetchImpl: deps.fetchImpl } : {}),
    }).testConnection();
    logger.info(
      {
        stage: 'SOURCE',
        provider: 'jimaku',
        ok: result.ok,
        errorCode: result.code,
        ...(details ? { details } : {}),
      },
      'jimaku test',
    );
    res.json(result);
  });

  // Save API keys to the local .env file. Values are never echoed back or logged.
  app.post('/api/keys', async (req, res) => {
    const parsed = keysSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ ok: false, message: 'Invalid input.' });
      return;
    }
    const updates: Record<string, string> = {};
    for (const [field, envName] of Object.entries(KEY_ENV_NAMES)) {
      const value = parsed.data[field as keyof typeof KEY_ENV_NAMES];
      if (value) updates[envName] = value;
    }
    // An AI key is saved only after a provider has accepted it; that provider is remembered.
    let verifiedLabel = '';
    if (updates.AI_API_KEY) {
      const verdict = await verify(updates.AI_API_KEY);
      logger.info(
        {
          stage: 'API',
          ok: verdict.ok,
          provider: verdict.ok ? verdict.provider.id : undefined,
          reason: verdict.ok ? undefined : verdict.reason,
        },
        'ai key verification',
      );
      if (!verdict.ok) {
        const unreachable = verdict.reason === 'unreachable';
        res.status(unreachable ? 503 : 401).json({
          ok: false,
          message: unreachable
            ? 'Could not verify the key right now (no clear answer from the providers). Check your internet connection and try again. Nothing was saved.'
            : 'The key was rejected by Google Gemini, OpenAI and Anthropic. Nothing was saved - check that you copied the whole key.',
        });
        return;
      }
      updates.AI_PROVIDER = verdict.provider.id;
      verifiedLabel = verdict.provider.label;
    }
    if (Object.keys(updates).length === 0) {
      res.status(400).json({ ok: false, message: 'Nothing to save.' });
      return;
    }
    try {
      updateEnvFile(envPath, updates);
      const nextEnv = { ...process.env, ...updates };
      envConfig = loadConfig(nextEnv);
      Object.assign(process.env, updates);
      deps.onConfigChange?.(envConfig);
      logger.info({ stage: 'CONFIG', updated: Object.keys(updates) }, 'keys saved to .env');
      const others = Object.keys(updates).filter((k) => k !== 'AI_API_KEY' && k !== 'AI_PROVIDER');
      const parts = [
        ...(verifiedLabel ? [`Key verified: ${verifiedLabel}`] : []),
        ...(others.length ? [`Saved: ${others.join(', ')}`] : []),
      ];
      res.json({
        ok: true,
        message: parts.join('. ') || 'Saved',
        ...(verifiedLabel ? { provider: verifiedLabel } : {}),
      });
    } catch (err) {
      const e = isAppError(err) ? err : new AppError('CONFIGURATION_INVALID');
      logger.warn({ stage: 'CONFIG', errorCode: e.code }, 'saving keys failed');
      res.status(500).json({
        ok: false,
        message: `Could not save keys (${e.message}). Make sure the app data folder is writable.`,
      });
    }
  });

  // Remove a saved key or login (the page asks "remove?" first).
  app.post('/api/keys/remove', (req, res) => {
    const parsed = z
      .object({
        field: z.enum([
          'aiApiKey',
          'openSubtitlesApiKey',
          'subdlApiKey',
          'jimakuApiKey',
          'openSubtitlesLogin',
        ]),
      })
      .strict()
      .safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ ok: false, message: 'Invalid input.' });
      return;
    }
    const names =
      parsed.data.field === 'openSubtitlesLogin'
        ? [KEY_ENV_NAMES.openSubtitlesUsername, KEY_ENV_NAMES.openSubtitlesPassword]
        : [KEY_ENV_NAMES[parsed.data.field]];
    const cleared = Object.fromEntries(names.map((n) => [n, '']));
    try {
      updateEnvFile(envPath, cleared);
      const nextEnv = { ...process.env, ...cleared };
      envConfig = loadConfig(nextEnv);
      Object.assign(process.env, cleared);
      deps.onConfigChange?.(envConfig);
      logger.info({ stage: 'CONFIG', removed: names }, 'key removed from .env');
      res.json({ ok: true });
    } catch (err) {
      const e = isAppError(err) ? err : new AppError('CONFIGURATION_INVALID');
      logger.warn({ stage: 'CONFIG', errorCode: e.code }, 'removing a key failed');
      res.status(500).json({ ok: false, message: 'Could not remove the key.' });
    }
  });

  // Dev route: show what OpenSubtitles has for a title (search only - uses no download quota).
  app.get('/dev/source-search', async (req, res) => {
    const log = (res.locals.log as Logger).child({ route: 'dev-source-search' });
    try {
      const c = current();
      const type = typeof req.query.type === 'string' ? req.query.type : 'movie';
      const id = typeof req.query.id === 'string' ? req.query.id : '';
      const hash = typeof req.query.hash === 'string' ? req.query.hash : undefined;
      if (hash !== undefined && !/^[0-9a-f]{16}$/i.test(hash)) {
        throw new AppError('STREMIO_REQUEST_INVALID', 'hash must be 16 hex characters');
      }
      const filename =
        typeof req.query.filename === 'string' ? req.query.filename.slice(0, 300) : undefined;
      const video = parseVideoId(type, id);
      const candidates = await makeSource(c, log).search({
        video,
        languages: [...new Set([c.targetLanguage, 'en'])],
        ...(hash ? { movieHash: hash } : {}),
        resolveTitles: makeTitleResolver({
          video,
          filename,
          logger: log,
          ...(deps.fetchImpl ? { fetchImpl: deps.fetchImpl } : {}),
        }),
      });
      const selection = selectSubtitle(candidates, c.targetLanguage, 'en', filename);
      res.json({
        ok: true,
        found: candidates.length,
        decision: selection.kind,
        chosen: selection.kind === 'none' ? null : selection.candidate,
      });
    } catch (err) {
      const e = isAppError(err) ? err : new AppError('SOURCE_DOWNLOAD_FAILED');
      log.warn({ errorCode: e.code }, 'dev source search failed');
      res.status(e.httpStatus).json({ ok: false, code: e.code, message: e.message });
    }
  });

  async function translateText(
    raw: string,
    c: Config,
    log: Logger,
  ): Promise<{
    output: string;
    lines: string;
    cues: number;
    tokens: { inputTokens: number; outputTokens: number };
  }> {
    const source = parseSubtitle(raw);
    const lang = findLanguage(c.targetLanguage);
    if (!lang) throw new AppError('CONFIGURATION_INVALID', 'TARGET_LANGUAGE');
    const result = await translateSubtitle(source, makeProvider(c), {
      targetLanguageCode: lang.code,
      targetLanguageName: lang.name,
      chunkSize: c.chunkSize,
      concurrency: c.chunkConcurrency,
      maxValidationRetries: c.chunkMaxRetries,
      rtlFix: c.rtlFix && lang.rtl,
      dualSubtitles: c.dualSubtitles,
      logger: log,
      logDialogue: c.logDialogue,
    });
    return {
      output: serializeSubtitle(result.file),
      lines: readableLines(result.file.cues.map((cue) => cue.text)),
      cues: source.cues.length,
      tokens: result.usage,
    };
  }

  app.post('/api/dev/sample', async (_req, res) => {
    const log = (res.locals.log as Logger).child({ route: 'dev-sample' });
    const c = current();
    try {
      const r = await translateText(pickSample(), c, log);
      res.json({
        ok: true,
        message: `Translated ${r.cues} cues to ${c.targetLanguage}.`,
        preview: r.lines,
      });
    } catch (err) {
      const e = isAppError(err) ? err : new AppError('PROVIDER_RESPONSE_INVALID');
      log.warn({ errorCode: e.code }, 'sample translation failed');
      res.json({ ok: false, code: e.code, message: e.userMessage });
    }
  });

  // Dev route: POST raw SRT/VTT text, get the translated file back.
  app.post(
    '/dev/translate',
    express.text({ type: '*/*', limit: MAX_SUBTITLE_BYTES }),
    async (req, res) => {
      const log = (res.locals.log as Logger).child({ route: 'dev-translate' });
      if (typeof req.body !== 'string' || req.body.trim() === '') {
        res.status(400).type('text/plain').send('Send the SRT/VTT file as the request body.');
        return;
      }
      try {
        const base = current();
        const lang = typeof req.query.lang === 'string' ? req.query.lang : base.targetLanguage;
        if (!findLanguage(lang)) throw new AppError('STREMIO_REQUEST_INVALID', 'unsupported lang');
        const r = await translateText(req.body, { ...base, targetLanguage: lang }, log);
        const isVtt = r.output.startsWith('WEBVTT');
        res
          .type(isVtt ? 'text/vtt; charset=utf-8' : 'application/x-subrip; charset=utf-8')
          .send(r.output);
      } catch (err) {
        const e = isAppError(err) ? err : new AppError('PROVIDER_RESPONSE_INVALID');
        log.warn({ errorCode: e.code }, 'dev translate failed');
        res.status(e.httpStatus).type('text/plain').send(`${e.code}: ${e.userMessage}`);
      }
    },
  );

  // Serve a job's subtitle. Waits briefly for a running translation, then falls back to a placeholder.
  app.get('/sub/:file', async (req, res) => {
    const log = (res.locals.log as Logger).child({ stage: 'DELIVERY' });
    const started = Date.now();
    res.setHeader('Access-Control-Allow-Origin', '*');
    res.setHeader('Cache-Control', 'no-store');
    const send = (body: string, state: string, jobId?: string) => {
      res.type('application/x-subrip; charset=utf-8').send(stripOverrideTags(body));
      log.info(
        {
          state,
          jobId: jobId?.slice(0, 8),
          bytes: Buffer.byteLength(body),
          durationMs: Date.now() - started,
          httpStatus: 200,
        },
        'subtitle delivered',
      );
    };
    const m = /^([0-9a-f]{32})\.srt$/.exec(req.params.file ?? '');
    const job = m ? jobs.get(m[1] as string) : undefined;
    if (!job) {
      send(
        placeholderSrt('Unknown subtitle request — reselect the subtitle in Stremio'),
        'unknown',
      );
      return;
    }
    // Choosing the subtitle in Stremio is the user's yes: a request waiting for approval starts now.
    if (job.status === 'pending') jobs.approve(job.id);
    await jobs.waitFor(job, current().subWaitMs);
    const uiLang = readSettings(deps.settingsPath).uiLanguage ?? 'he';
    if (job.status === 'done' && job.result) {
      send(job.result.content, `ready:${job.result.via}`, job.id);
      void jobs.noteDelivered(job);
    } else if (job.status === 'failed' && job.partial) {
      send(jobs.partialSrt(job, uiLang, true) ?? '', 'partial-stopped', job.id);
    } else if (job.status === 'failed' && job.error) {
      send(
        placeholderSrt(failureMessage(uiLang, job.error.code)),
        `failed:${job.error.code}`,
        job.id,
      );
    } else if (job.status === 'pending') {
      send(placeholderSrt(pendingMessage(uiLang)), 'pending', job.id);
    } else if (job.status === 'cancelled') {
      send(placeholderSrt(CANCELLED_MESSAGE), 'cancelled', job.id);
    } else if (job.partial) {
      send(jobs.partialSrt(job, uiLang, false) ?? '', 'partial', job.id);
    } else {
      send(placeholderSrt(waitingMessage(uiLang)), 'in-progress', job.id);
    }
  });

  // Stremio add-on protocol: /manifest.json and /subtitles/... (mounted last, after the UI routes).
  app.use(createStremioRouter({ config: current, jobs, logger }));

  // Never leak internals: map every failure to a safe response.
  app.use((err: unknown, _req: Request, res: Response, _next: NextFunction) => {
    void _next;
    const e = isAppError(err) ? err : new AppError('STREMIO_REQUEST_INVALID');
    logger.warn({ errorCode: e.code }, 'request failed');
    res.status(e.httpStatus).type('text/plain').send(`${e.code}: ${e.userMessage}`);
  });

  return app;
}
