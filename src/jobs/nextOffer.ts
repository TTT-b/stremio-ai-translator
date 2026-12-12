import { videoKey, type Job, type JobSpec } from './jobTypes';

/** What the main screen shows about "translate the next episode?". */
export interface NextEpisodeView {
  /** offer: waiting for the user's answer. working/ready/failed: after they said yes. */
  state: 'offer' | 'working' | 'ready' | 'failed';
  title: string;
  season?: number;
  /** The next episode (the one that would be translated). */
  episode: number;
}

/**
 * The one open question "translate the next episode now?" and what became of a yes. Pure state: the
 * job manager decides when to open it and starts the translation itself.
 */
export class NextOffer {
  private current: { spec: JobSpec; title: string; accepted: boolean; fromKey: string } | null =
    null;

  /** The next episode's request, when an offer is open and not yet answered. */
  pending(): JobSpec | null {
    return this.current && !this.current.accepted ? this.current.spec : null;
  }

  /** The request of the offer in any state (needed to retry a failed one). */
  spec(): JobSpec | null {
    return this.current?.spec ?? null;
  }

  /** Episodes the user said "not now" to: they are not asked about again until the app restarts. */
  private declined = new Set<string>();

  /** Open the question about `spec`, made while the episode with key `fromKey` was the one watched. */
  open(spec: JobSpec, title: string, fromKey: string): void {
    if (this.declined.has(videoKey(spec))) return;
    this.current = { spec, title, accepted: false, fromKey };
  }

  /** "Not now": forget the question and do not ask about this episode again. */
  decline(): void {
    if (this.current && !this.current.accepted) this.declined.add(videoKey(this.current.spec));
    this.current = null;
  }

  /** Has an accepted offer (so a retry has something to retry)? */
  accepted(): boolean {
    return !!this.current?.accepted;
  }

  /**
   * A request for a video came in: forget the question unless it is for the episode the question
   * was made from (Stremio asks twice for one episode, the second time with the file hash).
   */
  clearUnlessFrom(key: string): void {
    if (this.current && this.current.fromKey !== key) this.current = null;
  }

  accept(): JobSpec | null {
    if (!this.current || this.current.accepted) return null;
    this.current = { ...this.current, accepted: true };
    return this.current.spec;
  }

  /** Forget the offer (declined, dismissed, or the user moved on to another video). */
  clear(): void {
    this.current = null;
  }

  view(jobs: Iterable<Job>): NextEpisodeView | null {
    const cur = this.current;
    if (!cur) return null;
    const v = cur.spec.video;
    const base = {
      title: cur.title,
      ...(v.season !== undefined ? { season: v.season } : {}),
      episode: v.episode ?? 0,
    };
    if (!cur.accepted) return { state: 'offer', ...base };
    const key = videoKey(cur.spec);
    const mine = [...jobs].filter((j) => videoKey(j.spec) === key);
    if (mine.some((j) => j.status === 'done')) return { state: 'ready', ...base };
    if (mine.some((j) => j.status === 'pending' || j.status === 'running')) {
      return { state: 'working', ...base };
    }
    // A cancelled or forgotten job (cleared translations, a library delete) is not a failure.
    if (mine.some((j) => j.status === 'failed')) return { state: 'failed', ...base };
    return null;
  }
}
