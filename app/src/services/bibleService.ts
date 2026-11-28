import AsyncStorage from '@react-native-async-storage/async-storage';
import { getFirstVerseReference } from './scriptureReference';

const CACHE_PREFIX = '@word_alive_scripture_';
export const LAST_POSITION_KEY = '@word_alive_last_position';
const READER_TEXT_SIZE_KEY = '@word_alive_bible_reader_text_size';

// bible-api.com treats "Obadiah 1" (and the other single-chapter books) as
// verse 1. Use an explicit range whenever the reader needs the whole chapter.
const SINGLE_CHAPTER_BOOK_VERSE_COUNTS: Record<string, number> = {
  obadiah: 21,
  philemon: 25,
  '2 john': 13,
  '3 john': 15,
  jude: 25,
};

export type BibleReaderTextSize = 'standard' | 'large' | 'extraLarge';

const BIBLE_READER_TEXT_SIZES: BibleReaderTextSize[] = [
  'standard',
  'large',
  'extraLarge',
];

export type DailyVersePreview = {
  reference: string;
  text: string;
};

export function getReaderChapterReference(book: string, chapter: number) {
  const verseCount = chapter === 1
    ? SINGLE_CHAPTER_BOOK_VERSE_COUNTS[book.trim().toLowerCase()]
    : undefined;

  return verseCount ? `${book} 1:1-${verseCount}` : `${book} ${chapter}`;
}

function getCacheKey(reference: string) {
  return `${CACHE_PREFIX}${reference.replace(/\s+/g, '_').toLowerCase()}`;
}

async function readCached<T>(key: string): Promise<T | null> {
  try {
    const cached = await AsyncStorage.getItem(key);
    return cached ? JSON.parse(cached) : null;
  } catch { return null; }
}

async function requestScripture(reference: string) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const response = await fetch(
      `https://bible-api.com/${encodeURIComponent(reference)}?translation=kjv`,
      { signal: controller.signal }
    );
    if (!response.ok) throw new Error('Unable to download Scripture.');
    return await response.json();
  } finally { clearTimeout(timeout); }
}

export async function getDailyVersePreview(scriptureRef: string) {
  const verseReference = getFirstVerseReference(scriptureRef);

  if (!verseReference) {
    return {
      preview: null,
      error: new Error('The scheduled reading could not be interpreted.'),
    };
  }

  const cacheKey = getCacheKey(`kjv_preview_${verseReference}`);

  const cached = await readCached<DailyVersePreview>(cacheKey);
  if (cached?.text) return { preview: cached, error: null };
  try {
    const data = await requestScripture(verseReference);
    const text = typeof data.text === 'string' ? data.text.trim() : '';

    if (!text) {
      throw new Error('The daily verse preview was empty.');
    }

    const preview: DailyVersePreview = {
      reference:
        typeof data.reference === 'string' ? data.reference : verseReference,
      text,
    };

    await AsyncStorage.setItem(cacheKey, JSON.stringify(preview)).catch(() => undefined);

    return { preview, error: null };
  } catch (error) {
    return {
      preview: null,
      error:
        error instanceof Error
          ? error
          : new Error('Unable to load the daily verse preview.'),
    };
  }
}

export async function fetchScripture(reference: string) {
  const cacheKey = getCacheKey(reference);

  const cached = await readCached<{ reference: string; text: string; verses?: any[] }>(cacheKey);
  if (cached?.text) return cached;
  try {
    const data = await requestScripture(reference);
    if (!data?.text) throw new Error('Empty Scripture response.');
    await AsyncStorage.setItem(cacheKey, JSON.stringify(data)).catch(() => undefined);
    return data;
  } catch {
    return { reference, text: 'This passage has not been downloaded. Connect to the internet and try again.' };
  }
}

// Remembers the last book/chapter/verse the user was reading so the screen
// can restore it after being closed or navigated away from.
export async function saveLastPosition(book: string, chapter: number, verse?: number) {
  try {
    await AsyncStorage.setItem(LAST_POSITION_KEY, JSON.stringify({ book, chapter, verse }));
  } catch (error) {
    console.warn('Unable to save last read position:', error);
  }
}

export async function getLastPosition(): Promise<{ book: string; chapter: number; verse?: number } | null> {
  try {
    const saved = await AsyncStorage.getItem(LAST_POSITION_KEY);
    return saved ? JSON.parse(saved) : null;
  } catch (error) {
    console.warn('Unable to read last position:', error);
    return null;
  }
}

export async function getBibleReaderTextSize(): Promise<BibleReaderTextSize> {
  try {
    const saved = await AsyncStorage.getItem(READER_TEXT_SIZE_KEY);

    return BIBLE_READER_TEXT_SIZES.includes(saved as BibleReaderTextSize)
      ? (saved as BibleReaderTextSize)
      : 'standard';
  } catch (error) {
    console.warn('Unable to load Bible reader text size.', error);
    return 'standard';
  }
}

export async function saveBibleReaderTextSize(
  textSize: BibleReaderTextSize
) {
  try {
    await AsyncStorage.setItem(READER_TEXT_SIZE_KEY, textSize);
  } catch (error) {
    console.warn('Unable to save Bible reader text size.', error);
  }
}
