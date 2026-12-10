import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

import { speak, stopSpeech } from '../../../native/speech';

import { toast } from '../../components/ui';
import { msg, t } from '../../i18n';


export type TtsState = 'idle' | 'playing' | 'paused';

export type Tts = {
  state: TtsState;
  index: number | null;
  start: (paragraphs: readonly string[], from: number) => void;
  pause: () => void;
  resume: () => void;
  stop: () => void;
};

/** An English key marked with msg(): show it with t(). */
export const TTS_UNSUPPORTED = msg("This device doesn't support text-to-speech");

const MAX_CHUNK = 3900;
// Android's TextToSpeech takes up to 4000 characters per utterance.
const chunkLimit = () => MAX_CHUNK;

export function splitForSpeech(text: string, limit: number): string[] {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (!clean) {
    return [];
  }
  if (clean.length <= limit) {
    return [clean];
  }
  const sentences = clean.match(/[^.!?…。！？]+[.!?…。！？]*\s*/g) ?? [clean];
  const chunks: string[] = [];
  let buffer = '';
  for (const sentence of sentences) {
    if (buffer.length + sentence.length <= limit) {
      buffer += sentence;
      continue;
    }
    if (buffer.trim()) {
      chunks.push(buffer.trim());
    }
    buffer = sentence;
    while (buffer.length > limit) {
      const cut = buffer.lastIndexOf(' ', limit);
      const at = cut > 0 ? cut : limit;
      chunks.push(buffer.slice(0, at).trim());
      buffer = buffer.slice(at);
    }
  }
  if (buffer.trim()) {
    chunks.push(buffer.trim());
  }
  return chunks;
}

/** Language used when the source does not say which one its text is in. */
const FALLBACK_LANGUAGE = 'vi';

/**
 * Reads a chapter aloud paragraph by paragraph with Manganova's speech module (src/native/speech.ts). Each
 * speak() resolves when its chunk ends, so the next chunk starts from there. The module cannot pause, so
 * pause stops and remembers the chunk, and resume reads that chunk again from its start.
 */
export function useTts({
  rate,
  pitch,
  language,
  onChapterEnd,
}: {
  rate: number;
  pitch: number;
  language?: string;
  onChapterEnd: () => boolean;
}): Tts {
  const [state, setStateValue] = useState<TtsState>('idle');
  const [index, setIndex] = useState<number | null>(null);
  const stateRef = useRef<TtsState>('idle');
  const run = useRef({
    paragraphs: [] as readonly string[],
    paragraph: 0,
    chunks: [] as string[],
    chunk: 0,
    // Bumped whenever speaking is cut off, so a reply from an older chunk is ignored.
    token: 0,
  });
  const onChapterEndRef = useRef(onChapterEnd);
  onChapterEndRef.current = onChapterEnd;
  const voiceRef = useRef({ rate, pitch, language: language || FALLBACK_LANGUAGE });
  voiceRef.current = { rate, pitch, language: language || FALLBACK_LANGUAGE };

  const setState = useCallback((next: TtsState) => {
    stateRef.current = next;
    setStateValue(next);
  }, []);

  const halt = useCallback(() => {
    run.current.token += 1;
    stopSpeech();
  }, []);

  const reset = useCallback(() => {
    halt();
    setState('idle');
    setIndex(null);
  }, [halt, setState]);

  const fail = useCallback(() => {
    reset();
    toast(t(TTS_UNSUPPORTED));
  }, [reset]);

  const advanceRef = useRef<() => void>(() => {});

  const speakCurrent = useCallback(() => {
    const r = run.current;
    const token = r.token;
    speak(r.chunks[r.chunk], voiceRef.current).then(
      finished => {
        if (finished && run.current.token === token && stateRef.current === 'playing') {
          advanceRef.current();
        }
      },
      () => {
        if (run.current.token === token) {
          fail();
        }
      },
    );
  }, [fail]);

  const beginParagraph = useCallback(
    (from: number) => {
      const r = run.current;
      const limit = chunkLimit();
      for (let i = Math.max(0, from); i < r.paragraphs.length; i++) {
        const chunks = splitForSpeech(r.paragraphs[i], limit);
        if (chunks.length) {
          r.paragraph = i;
          r.chunks = chunks;
          r.chunk = 0;
          setIndex(i);
          speakCurrent();
          return true;
        }
      }
      return false;
    },
    [speakCurrent],
  );

  const finishChapter = useCallback(() => {
    setIndex(null);
    if (!onChapterEndRef.current()) {
      reset();
    }
  }, [reset]);

  const advance = useCallback(() => {
    const r = run.current;
    if (r.chunk + 1 < r.chunks.length) {
      r.chunk += 1;
      speakCurrent();
    } else if (!beginParagraph(r.paragraph + 1)) {
      finishChapter();
    }
  }, [speakCurrent, beginParagraph, finishChapter]);
  advanceRef.current = advance;

  useEffect(() => halt, [halt]);

  const start = useCallback(
    (paragraphs: readonly string[], from: number) => {
      halt();
      run.current.paragraphs = paragraphs;
      setState('playing');
      if (!beginParagraph(from)) {
        finishChapter();
      }
    },
    [halt, setState, beginParagraph, finishChapter],
  );

  const pause = useCallback(() => {
    if (stateRef.current !== 'playing') {
      return;
    }
    setState('paused');
    halt();
  }, [halt, setState]);

  const resume = useCallback(() => {
    if (stateRef.current !== 'paused') {
      return;
    }
    setState('playing');
    speakCurrent();
  }, [setState, speakCurrent]);

  const stop = useCallback(() => {
    if (stateRef.current !== 'idle') {
      reset();
    }
  }, [reset]);

  return useMemo(
    () => ({ state, index, start, pause, resume, stop }),
    [state, index, start, pause, resume, stop],
  );
}
