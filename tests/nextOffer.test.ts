import { describe, expect, it } from 'vitest';
import { NextOffer } from '../src/jobs/nextOffer';
import type { Job, JobSpec } from '../src/jobs/jobTypes';

const spec: JobSpec = {
  video: {
    type: 'series',
    idKind: 'imdb',
    externalId: 'tt1',
    imdbId: 'tt1',
    season: 1,
    episode: 4,
  },
  targetLanguage: 'he',
  prefetch: true,
};
const job = (status: Job['status']): Job => ({ id: 'x', spec, status }) as Job;

describe('NextOffer', () => {
  it('is an offer until answered, then follows the translation job', () => {
    const o = new NextOffer();
    o.open(spec, 'Show', 'k');
    expect(o.view([])?.state).toBe('offer');
    expect(o.accept()).toBe(spec);
    expect(o.accept()).toBeNull(); // a second yes does nothing
    expect(o.view([job('running')])?.state).toBe('working');
    expect(o.view([job('done')])?.state).toBe('ready');
    expect(o.view([job('failed')])?.state).toBe('failed');
  });

  it('shows no failure for a cancelled or forgotten translation', () => {
    const o = new NextOffer();
    o.open(spec, 'Show', 'k');
    o.accept();
    expect(o.view([job('cancelled')])).toBeNull();
    expect(o.view([])).toBeNull();
  });

  it('forgets everything on clear', () => {
    const o = new NextOffer();
    o.open(spec, 'Show', 'k');
    o.clear();
    expect(o.view([])).toBeNull();
    expect(o.pending()).toBeNull();
  });
});

describe('NextOffer.clearUnlessFrom', () => {
  it('keeps the question for the episode it was made from and drops it for any other', () => {
    const o = new NextOffer();
    o.open(spec, 'Show', 'ep3');
    o.clearUnlessFrom('ep3');
    expect(o.pending()).toBe(spec);
    o.clearUnlessFrom('ep9');
    expect(o.pending()).toBeNull();
  });
});
