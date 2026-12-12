import { AppError } from '../../errors';
import type { Logger } from '../../logging/logger';
import type { ConnectionTestResult } from '../../translation/provider';
import { decodeSubtitleBytes } from '../opensubtitles/decode';
import { normalizeTitle } from '../titles';
import type {
  DownloadedSubtitle,
  SourceSubtitleProvider,
  SubtitleCandidate,
  SubtitleQuery,
} from '../types';
import { pickEpisodeEntry } from '../pack';
import { extractZipEntry, readZipEntries } from '../zip';

/**
 * SubDL (subdl.com): a second place to look for subtitles when OpenSubtitles has nothing or its
 * daily downloads are used up. Free API key, API v2: the key travels only in a request header, and
 * downloads need no key at all. A result is a small zip, often with its files also listed one by one.
 */
export const SUBDL_API_URL = 'https://api.subdl.com/api/v2';
export const SUBDL_DOWNLOAD_URL = 'https://dl.subdl.com';

const MAX_ZIP_BYTES = 12 * 1024 * 1024; // a season pack holds one file per episode
const MAX_SUBTITLE_BYTES = 2 * 1024 * 1024;
const DOWNLOAD_PATH = /^\/subtitle\/[\w.-]+(?:\/[\w.-]+)?$/;

export interface SubdlOptions {
  apiKey: string;
  logger: Logger;
  fetchImpl?: typeof fetch;
  timeoutMs?: number;
  /** Use the file of the right episode inside a whole-season zip (default true). */
  seasonPacks?: boolean;
}

interface RawSubtitle {
  release_name?: unknown;
  name?: unknown;
  url?: unknown;
  season?: unknown;
  episode?: unknown;
  full_season?: unknown;
  hi?: unknown;
  language?: unknown;
  unpack_files?: unknown;
}

/** One file inside a result's archive. */
interface RawFile {
  name?: unknown;
  season?: unknown;
  episode?: unknown;
  format?: unknown;
  url?: unknown;
}

interface RawResponse {
  status?: unknown;
  results?: { name?: unknown }[];
  subtitles?: RawSubtitle[];
}

interface WantedEpisode {
  season: number | undefined;
  episode: number | undefined;
}

/** SubDL asks for upper-case language codes, e.g. "EN". */
const apiLanguage = (code: string): string => code.split('-')[0]!.toUpperCase();

const textOf = (value: unknown): string => (typeof value === 'string' ? value : '');

/**
 * The path of a download link without its query: SubDL puts the caller's API key there, and it must
 * never be stored, cached or sent on to the download host.
 */
function safePath(url: unknown): string | undefined {
  const path = textOf(url).split(/[?#]/)[0]!;
  return DOWNLOAD_PATH.test(path) ? path : undefined;
}

/** A real number (SubDL uses 0 or null for "unknown") that is not the wanted one. */
const isOtherNumber = (got: unknown, wanted: number | undefined): boolean =>
  typeof got === 'number' && got > 0 && wanted !== undefined && got !== wanted;

const listedFiles = (raw: unknown): RawFile[] =>
  Array.isArray(raw) ? raw.filter((f): f is RawFile => typeof f === 'object' && f !== null) : [];

const isSrtFile = (f: RawFile): boolean =>
  textOf(f.format).toLowerCase() === 'srt' || /\.srt$/i.test(textOf(f.name));

/** The one listed file to take, or nothing when the whole archive has to be opened instead. */
function pickListedFile(
  files: RawFile[],
  wanted: WantedEpisode | undefined,
  pack: boolean,
): RawFile | undefined {
  if (!pack && files.length === 1) return files[0];
  const episode = wanted?.episode;
  if (episode === undefined) return;
  const numbered = files.find(
    (f) => f.episode === episode && !isOtherNumber(f.season, wanted?.season),
  );
  if (numbered) return numbered;
  // SubDL leaves the numbers of some files empty: their names carry them.
  const unnumbered = files
    .filter((f) => !(typeof f.episode === 'number' && f.episode > 0))
    .map((file) => ({ name: textOf(file.name), file }));
  return pickEpisodeEntry(unnumbered, wanted?.season, episode)?.file;
}

export class SubdlProvider implements SourceSubtitleProvider {
  private readonly fetchImpl: typeof fetch;
  private readonly timeoutMs: number;

  constructor(private readonly opts: SubdlOptions) {
    this.fetchImpl = opts.fetchImpl ?? fetch;
    this.timeoutMs = opts.timeoutMs ?? 20_000;
  }

  getProviderName(): string {
    return 'subdl';
  }

  async testConnection(): Promise<ConnectionTestResult> {
    const base = { provider: 'subdl', model: '-' };
    if (!this.opts.apiKey) {
      return { ...base, ok: false, code: 'CONFIGURATION_INVALID', message: 'Missing SubDL key.' };
    }
    try {
      // The account call: 401/403 to a bad key, 200 to a good one, and it uses no search quota.
      const res = await this.request('/me');
      if (res.status === 401 || res.status === 403) {
        return { ...base, ok: false, code: 'INVALID_API_KEY', message: 'SubDL rejected the key.' };
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return { ...base, ok: true, message: 'SubDL key accepted.' };
    } catch {
      return {
        ...base,
        ok: false,
        code: 'SOURCE_DOWNLOAD_FAILED',
        message: 'Could not reach SubDL.',
      };
    }
  }

  /** An API call (never a download): the key goes in the header, not in the address. */
  private request(path: string): Promise<Response> {
    return this.fetchImpl(`${SUBDL_API_URL}${path}`, {
      headers: { Accept: 'application/json', Authorization: `Bearer ${this.opts.apiKey}` },
      signal: AbortSignal.timeout(this.timeoutMs),
    });
  }

  private async getJson(params: URLSearchParams): Promise<RawResponse | undefined> {
    let res: Response;
    try {
      res = await this.request(`/subtitles/search?${params.toString()}`);
    } catch {
      return undefined;
    }
    if (!res.ok) return undefined;
    const body = (await res.json().catch(() => null)) as RawResponse | null;
    return body && body.status !== false ? body : undefined;
  }

  async search(query: SubtitleQuery): Promise<SubtitleCandidate[]> {
    if (!this.opts.apiKey) return [];
    const v = query.video;
    const log = this.opts.logger.child({ stage: 'SOURCE', provider: 'subdl' });
    const base = new URLSearchParams();
    let wantedTitle: string | undefined;
    let season = v.season;
    let episode = v.episode;
    if (v.idKind === 'imdb' && v.imdbId) base.set('imdb_id', v.imdbId);
    else if (v.idKind === 'tmdb') base.set('tmdb_id', v.externalId);
    else {
      const guess = (await query.resolveTitles?.().catch(() => []))?.[0];
      if (!guess) return [];
      wantedTitle = normalizeTitle(guess.title);
      base.set('film_name', guess.title);
      season = guess.season ?? v.season;
      episode = guess.episode ?? v.episode;
    }
    const isSeries = v.type === 'series';
    base.set('type', isSeries ? 'tv' : 'movie');
    if (isSeries) {
      // These exact names: SubDL silently ignores season_number and returns other episodes.
      if (season !== undefined) base.set('season', String(season));
      if (episode !== undefined) base.set('episode', String(episode));
    }
    // No `hi` parameter: in API v2 it keeps only hearing-impaired subtitles.
    base.set('subs_per_page', '30');

    const out: SubtitleCandidate[] = [];
    // One request per language, so each result's language is known for certain.
    for (const lang of [
      ...new Set(query.languages.map((l) => l.split('-')[0]!.toLowerCase())),
    ].slice(0, 3)) {
      const p = new URLSearchParams(base);
      p.set('languages', apiLanguage(lang));
      const body = await this.getJson(p);
      if (!body) continue;
      if (wantedTitle) {
        const name = body.results?.[0]?.name;
        // A text search can match a different show: keep it only when the title agrees.
        if (typeof name !== 'string' || !normalizeTitle(name).includes(wantedTitle)) continue;
      }
      for (const s of body.subtitles ?? []) {
        const c = this.candidate(s, lang, isSeries ? { season, episode } : undefined);
        if (c) out.push(c);
      }
    }
    log.info({ results: out.length }, 'search');
    return out;
  }

  private candidate(
    s: RawSubtitle,
    language: string,
    wanted: WantedEpisode | undefined,
  ): SubtitleCandidate | undefined {
    const archive = safePath(s.url);
    const ids = /(\d+)-(\d+)/.exec(archive ?? '');
    if (!archive || !ids) return;
    const pack = s.full_season === true;
    // A season pack is used only for a known episode, and only when the user allows it.
    if (pack && (this.opts.seasonPacks === false || wanted?.episode === undefined)) return;
    if (isOtherNumber(s.season, wanted?.season)) return;
    if (!pack && isOtherNumber(s.episode, wanted?.episode)) return;
    const files = listedFiles(s.unpack_files);
    const srtFiles = files.filter(isSrtFile);
    // The files are listed and none is an .srt: downloading it could only fail.
    if (files.length > 0 && srtFiles.length === 0) return;
    // A listed file downloads as plain text; without one the zip is opened after the download.
    const direct = safePath(pickListedFile(srtFiles, wanted, pack)?.url);
    return {
      fileId: Number(ids[2]),
      language,
      fileName: textOf(s.release_name) || textOf(s.name),
      downloadCount: 0,
      rating: 0,
      hashMatch: false,
      hearingImpaired: s.hi === true,
      machineTranslated: false,
      provider: 'subdl',
      downloadPath: direct ?? archive,
      ...(!direct && pack && wanted
        ? {
            pack,
            ...(wanted.season !== undefined ? { season: wanted.season } : {}),
            ...(wanted.episode !== undefined ? { episode: wanted.episode } : {}),
          }
        : {}),
    };
  }

  async download(candidate: SubtitleCandidate): Promise<DownloadedSubtitle> {
    const path = candidate.downloadPath;
    if (!path || !DOWNLOAD_PATH.test(path)) throw new AppError('SOURCE_DOWNLOAD_FAILED');
    let res: Response;
    try {
      res = await this.fetchImpl(`${SUBDL_DOWNLOAD_URL}${path}`, {
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch {
      throw new AppError('SOURCE_DOWNLOAD_FAILED', 'could not reach SubDL');
    }
    if (res.status === 429) throw new AppError('SOURCE_QUOTA_EXCEEDED', 'SubDL download limit');
    if (!res.ok) throw new AppError('SOURCE_DOWNLOAD_FAILED', `HTTP ${res.status}`);
    const declared = Number(res.headers.get('content-length') ?? 0);
    if (declared > MAX_ZIP_BYTES) throw new AppError('SOURCE_FILE_TOO_LARGE');
    const bytes = Buffer.from(await res.arrayBuffer());
    if (bytes.length > MAX_ZIP_BYTES) throw new AppError('SOURCE_FILE_TOO_LARGE');

    if (bytes.subarray(0, 4).toString('latin1') === 'Rar!') {
      throw new AppError('UNSUPPORTED_SUBTITLE_FORMAT', 'rar archive');
    }
    let file: Buffer = bytes;
    // A listed file arrives as it is: its name is the release name, which may lack the extension.
    let fileName = /\.srt$/i.test(candidate.fileName)
      ? candidate.fileName
      : `${candidate.fileName}.srt`;
    if (bytes.length >= 2 && bytes[0] === 0x50 && bytes[1] === 0x4b) {
      try {
        const entries = readZipEntries(bytes);
        const entry =
          candidate.pack && candidate.episode !== undefined
            ? pickEpisodeEntry(entries, candidate.season, candidate.episode)
            : entries.find((e) => /\.srt$/i.test(e.name));
        if (!entry) {
          throw candidate.pack
            ? new AppError('SOURCE_SUBTITLE_NOT_FOUND', 'episode not in the season pack')
            : new AppError('UNSUPPORTED_SUBTITLE_FORMAT', 'no .srt in the archive');
        }
        file = extractZipEntry(bytes, entry, MAX_SUBTITLE_BYTES);
        fileName = entry.name;
      } catch (err) {
        throw err instanceof AppError ? err : new AppError('SOURCE_DOWNLOAD_FAILED', 'bad archive');
      }
    }
    return { content: decodeSubtitleBytes(file), fileName };
  }
}
