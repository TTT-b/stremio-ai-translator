import { describe, expect, it } from 'vitest';
import { buildNameList, type AskNames } from '../src/translation/nameList';
import { translateSubtitle } from '../src/translation/pipeline';
import { FakeProvider, silentLogger } from './helpers';

const cues = (texts: string[]) =>
  texts.map((text, i) => ({ index: i + 1, startMs: i * 1000, endMs: i * 1000 + 900, text }));

const story = [
  'Where is Tomer?',
  'Tomer went home.',
  'I saw Tomer today.',
  'Hello Dana.',
  'Dana is here.',
  'Ask Dana later.',
  'It is late.',
];

describe('buildNameList', () => {
  it('asks once for the names that come back often and keeps clean spellings', async () => {
    const asked: string[][] = [];
    const ask: AskNames = async (names) => {
      asked.push(names.map((n) => n.name));
      return names.map((n) => ({ id: n.id, text: n.name === 'Tomer' ? 'תומר' : 'דנה' }));
    };
    const list = await buildNameList({ cues: cues(story), targetLanguageCode: 'he', ask });
    expect(list).toEqual({ Tomer: 'תומר', Dana: 'דנה' });
    expect(asked).toHaveLength(1);
  });

  it('drops answers that are not written in the target alphabet or equal the name', async () => {
    const ask: AskNames = async (names) =>
      names.map((n) => ({ id: n.id, text: n.name === 'Tomer' ? 'Tomer' : 'דנה!!1x' }));
    expect(await buildNameList({ cues: cues(story), targetLanguageCode: 'he', ask })).toEqual({});
  });

  it('does not ask for a language whose alphabet is Latin', async () => {
    const ask: AskNames = async () => {
      throw new Error('must not be called');
    };
    expect(await buildNameList({ cues: cues(story), targetLanguageCode: 'es', ask })).toEqual({});
  });

  it('does not ask for names the series already knows', async () => {
    const asked: string[] = [];
    const ask: AskNames = async (names) => {
      asked.push(...names.map((n) => n.name));
      return names.map((n) => ({ id: n.id, text: 'דנה' }));
    };
    const list = await buildNameList({
      cues: cues(story),
      targetLanguageCode: 'he',
      known: { Tomer: 'תומר' },
      ask,
    });
    expect(asked).toEqual(['Dana']);
    expect(list).toEqual({ Dana: 'דנה' });
  });

  it('returns an empty list when there are no names', async () => {
    const ask: AskNames = async () => {
      throw new Error('must not be called');
    };
    expect(
      await buildNameList({
        cues: cues(['no names here', 'none at all']),
        targetLanguageCode: 'he',
        ask,
      }),
    ).toEqual({});
  });
});

describe('translateSubtitle with a name list', () => {
  const longStory = Array.from({ length: 10 }, (_, i) =>
    i % 2 === 0 ? `Tomer said line ${i}.` : `Then Dana left ${i}.`,
  );
  const file = { format: 'srt' as const, cues: cues(longStory) };
  const base = {
    targetLanguageCode: 'he',
    targetLanguageName: 'Hebrew',
    chunkSize: 5,
    concurrency: 1,
    maxValidationRetries: 0,
    rtlFix: false,
    logger: silentLogger(),
    logDialogue: false,
  };

  it('gives the same list to every part and never fails the job when the list fails', async () => {
    const seen: (string[] | undefined)[] = [];
    const provider = new FakeProvider((req) => {
      if (req.cues.every((c) => /^(Tomer|Dana)$/.test(c.text))) {
        return { translations: req.cues.map((c) => ({ id: c.id, text: 'תומר' })) };
      }
      seen.push(req.glossary);
      return { translations: req.cues.map((c) => ({ id: c.id, text: 'תרגום' })) };
    });
    await translateSubtitle(file, provider, base);
    expect(seen).toHaveLength(2);
    for (const g of seen) expect(g).toBeDefined();

    const broken = new FakeProvider((req, n) => {
      if (n === 1) throw new Error('boom');
      return { translations: req.cues.map((c) => ({ id: c.id, text: 'תרגום' })) };
    });
    const out = await translateSubtitle(file, broken, base);
    expect(out.file.cues).toHaveLength(10);
  });

  it('skips the extra request when the whole file is one part', async () => {
    const provider = new FakeProvider();
    await translateSubtitle(file, provider, { ...base, chunkSize: 50 });
    expect(provider.calls).toBe(1);
  });
});
