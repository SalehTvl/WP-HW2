import type {
  AppData,
  BoxNumber,
  Deck,
  Flashcard,
  Settings,
  StudyMode,
  StudyPhase,
  StudySession,
} from '../types/leitner';

export const STORAGE_KEY = 'leitner-box-app-v1';

export const DEFAULT_APP_DATA: AppData = {
  decks: [],
  cards: [],
  activeSession: null,
  settings: {
    testModeMinutes: false,
  },
};

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function isNonEmptyString(value: unknown): value is string {
  return typeof value === 'string' && value.trim().length > 0;
}

function isFiniteNumber(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value);
}

function isBoxNumber(value: unknown): value is BoxNumber {
  return value === 1 || value === 2 || value === 3 || value === 4 || value === 5;
}

function isStudyMode(value: unknown): value is StudyMode {
  return value === 'normal' || value === 'timed';
}

function isStudyPhase(value: unknown): value is StudyPhase {
  return value === 'question' || value === 'answer' || value === 'finished';
}

function parseDeck(value: unknown): Deck | null {
  if (!isRecord(value)) return null;
  if (!isNonEmptyString(value.id) || !isNonEmptyString(value.name)) return null;
  if (!isFiniteNumber(value.createdAt)) return null;
  return {
    id: value.id,
    name: value.name.trim(),
    createdAt: value.createdAt,
  };
}

function parseFlashcard(value: unknown): Flashcard | null {
  if (!isRecord(value)) return null;
  if (
    !isNonEmptyString(value.id) ||
    !isNonEmptyString(value.deckId) ||
    !isNonEmptyString(value.question) ||
    !isNonEmptyString(value.answer)
  ) {
    return null;
  }
  if (!isBoxNumber(value.box)) return null;
  if (!isFiniteNumber(value.nextReviewAt) || !isFiniteNumber(value.createdAt)) {
    return null;
  }

  const card: Flashcard = {
    id: value.id,
    deckId: value.deckId,
    question: value.question,
    answer: value.answer,
    box: value.box,
    nextReviewAt: value.nextReviewAt,
    createdAt: value.createdAt,
  };

  if (typeof value.clozeGroupId === 'string') {
    card.clozeGroupId = value.clozeGroupId;
  }
  if (typeof value.clozeSourceText === 'string') {
    card.clozeSourceText = value.clozeSourceText;
  }
  if (isFiniteNumber(value.clozeIndex)) {
    card.clozeIndex = value.clozeIndex;
  }

  return card;
}

function parseStringArray(value: unknown): string[] | null {
  if (!Array.isArray(value)) return null;
  const result: string[] = [];
  for (const item of value) {
    if (typeof item !== 'string') return null;
    result.push(item);
  }
  return result;
}

function parseStudySession(value: unknown): StudySession | null {
  if (!isRecord(value)) return null;
  if (!isNonEmptyString(value.id) || !isNonEmptyString(value.deckId)) return null;
  if (!isStudyMode(value.mode) || !isStudyPhase(value.phase)) return null;

  const queue = parseStringArray(value.queue);
  const changedBoxCardIds = parseStringArray(value.changedBoxCardIds);
  if (!queue || !changedBoxCardIds) return null;

  if (
    !isFiniteNumber(value.currentIndex) ||
    !isFiniteNumber(value.correctCount) ||
    !isFiniteNumber(value.wrongCount) ||
    !isFiniteNumber(value.timedOutCount) ||
    !isFiniteNumber(value.startedAt)
  ) {
    return null;
  }

  if (value.finishedAt !== null && !isFiniteNumber(value.finishedAt)) {
    return null;
  }

  if (value.currentIndex < 0 || value.currentIndex > queue.length) {
    return null;
  }

  const session: StudySession = {
    id: value.id,
    deckId: value.deckId,
    mode: value.mode,
    phase: value.phase,
    queue,
    currentIndex: value.currentIndex,
    correctCount: value.correctCount,
    wrongCount: value.wrongCount,
    timedOutCount: value.timedOutCount,
    changedBoxCardIds,
    startedAt: value.startedAt,
    finishedAt: value.finishedAt,
  };

  if (isFiniteNumber(value.cardDeadlineAt) || value.cardDeadlineAt === null) {
    session.cardDeadlineAt = value.cardDeadlineAt;
  }
  if (
    isFiniteNumber(value.frozenRemainingSeconds) ||
    value.frozenRemainingSeconds === null
  ) {
    session.frozenRemainingSeconds = value.frozenRemainingSeconds;
  }

  return session;
}

function parseSettings(value: unknown): Settings {
  if (!isRecord(value)) {
    return { testModeMinutes: false };
  }
  return {
    testModeMinutes: typeof value.testModeMinutes === 'boolean' ? value.testModeMinutes : false,
  };
}

export interface LoadResult {
  data: AppData;
  warning: string | null;
}

export function loadAppData(): LoadResult {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw === null || raw.trim() === '') {
      return { data: DEFAULT_APP_DATA, warning: null };
    }

    const parsed: unknown = JSON.parse(raw);
    if (!isRecord(parsed)) {
      return {
        data: DEFAULT_APP_DATA,
        warning: 'داده‌های ذخیره‌شده نامعتبر بودند و برنامه با وضعیت اولیه بازنشانی شد.',
      };
    }

    const rawDecks = Array.isArray(parsed.decks) ? parsed.decks : null;
    const rawCards = Array.isArray(parsed.cards) ? parsed.cards : null;
    if (!rawDecks || !rawCards) {
      return {
        data: DEFAULT_APP_DATA,
        warning: 'ساختار مجموعه‌ها یا کارت‌ها در حافظه خراب بود و داده‌ها بازنشانی شدند.',
      };
    }

    const decks: Deck[] = [];
    let droppedItems = 0;
    const deckIds = new Set<string>();

    for (const item of rawDecks) {
      const deck = parseDeck(item);
      if (deck && !deckIds.has(deck.id)) {
        decks.push(deck);
        deckIds.add(deck.id);
      } else {
        droppedItems += 1;
      }
    }

    const cards: Flashcard[] = [];
    const cardIds = new Set<string>();
    for (const item of rawCards) {
      const card = parseFlashcard(item);
      if (card && deckIds.has(card.deckId) && !cardIds.has(card.id)) {
        cards.push(card);
        cardIds.add(card.id);
      } else {
        droppedItems += 1;
      }
    }

    let activeSession: StudySession | null = null;
    if (parsed.activeSession !== null && parsed.activeSession !== undefined) {
      const session = parseStudySession(parsed.activeSession);
      if (session && deckIds.has(session.deckId)) {
        activeSession = session;
      } else {
        droppedItems += 1;
      }
    }

    const settings = parseSettings(parsed.settings);
    const warning =
      droppedItems > 0
        ? `تعدادی از داده‌های ناقص یا خراب (${droppedItems} مورد) هنگام بارگذاری نادیده گرفته شدند.`
        : null;

    return {
      data: { decks, cards, activeSession, settings },
      warning,
    };
  } catch {
    return {
      data: DEFAULT_APP_DATA,
      warning: 'خواندن داده‌ها از LocalStorage با خطا مواجه شد (JSON نامعتبر) و وضعیت اولیه بارگذاری شد.',
    };
  }
}

export function saveAppData(data: AppData): boolean {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
    return true;
  } catch {
    return false;
  }
}

export type ImportResult =
  | { ok: true; decks: Deck[]; cards: Flashcard[] }
  | { ok: false; error: string };

export function parseImportedJson(raw: string): ImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: 'فایل انتخاب‌شده JSON معتبر نیست.' };
  }

  if (!isRecord(parsed) || !Array.isArray(parsed.decks) || !Array.isArray(parsed.cards)) {
    return {
      ok: false,
      error: 'ساختار فایل باید شامل آرایه‌های معتبر decks و cards باشد.',
    };
  }

  const decks: Deck[] = [];
  const deckIds = new Set<string>();
  const deckNames = new Set<string>();

  for (const item of parsed.decks) {
    const deck = parseDeck(item);
    if (!deck) {
      return { ok: false, error: 'یک یا چند مجموعه در فایل ساختار نامعتبر دارند.' };
    }
    const normalizedName = deck.name.toLowerCase();
    if (deckIds.has(deck.id) || deckNames.has(normalizedName)) {
      return { ok: false, error: 'شناسه یا نام تکراری در مجموعه‌های فایل وجود دارد.' };
    }
    decks.push(deck);
    deckIds.add(deck.id);
    deckNames.add(normalizedName);
  }

  const cards: Flashcard[] = [];
  const cardIds = new Set<string>();

  for (const item of parsed.cards) {
    const card = parseFlashcard(item);
    if (!card) {
      return { ok: false, error: 'یک یا چند کارت در فایل ساختار نامعتبر یا فیلد خالی دارند.' };
    }
    if (!deckIds.has(card.deckId)) {
      return { ok: false, error: 'کارتی در فایل به مجموعه‌ای ناموجود اشاره دارد.' };
    }
    if (cardIds.has(card.id)) {
      return { ok: false, error: 'شناسه کارت تکراری در فایل وجود دارد.' };
    }
    cards.push(card);
    cardIds.add(card.id);
  }

  return { ok: true, decks, cards };
}
