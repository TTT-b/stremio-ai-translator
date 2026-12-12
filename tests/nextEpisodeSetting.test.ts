import { describe, expect, it } from 'vitest';
import { loadConfig } from '../src/config/env';
import { effectiveConfig, nextEpisodeMode } from '../src/config/settings';

const base = loadConfig({ GEMINI_API_KEY: 'k'.repeat(12) });

describe('the next-episode setting', () => {
  it('asks by default', () => {
    expect(nextEpisodeMode(base, {})).toBe('ask');
    expect(effectiveConfig(base, {}).prefetchNext).toBe(false);
  });

  it('brings along a user who had the old "translate ahead" switch on', () => {
    expect(nextEpisodeMode(base, { prefetchNext: true })).toBe('auto');
    expect(effectiveConfig(base, { prefetchNext: true }).prefetchNext).toBe(true);
  });

  it('keeps asking when the old switch was explicitly off', () => {
    expect(nextEpisodeMode(base, { prefetchNext: false })).toBe('ask');
  });

  it('lets the new choice win over the old switch, and only "auto" translates ahead', () => {
    expect(nextEpisodeMode(base, { prefetchNext: true, nextEpisode: 'off' })).toBe('off');
    expect(effectiveConfig(base, { nextEpisode: 'off' }).prefetchNext).toBe(false);
    expect(effectiveConfig(base, { nextEpisode: 'ask' }).prefetchNext).toBe(false);
    expect(effectiveConfig(base, { nextEpisode: 'auto' }).prefetchNext).toBe(true);
  });
});
