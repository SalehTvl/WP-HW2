export type BoxNumber = 1 | 2 | 3 | 4 | 5;

export interface Deck {
  id: string;
  name: string;
  createdAt: number;
}

export interface Flashcard {
  id: string;
  deckId: string;
  question: string;
  answer: string;
  box: BoxNumber;
  nextReviewAt: number;
  createdAt: number;
  clozeGroupId?: string;
  clozeSourceText?: string;
  clozeIndex?: number;
}

export type StudyMode = 'normal' | 'timed';

export type StudyPhase = 'question' | 'answer' | 'finished';

export interface StudySession {
  id: string;
  deckId: string;
  mode: StudyMode;
  phase: StudyPhase;
  queue: string[];
  currentIndex: number;
  correctCount: number;
  wrongCount: number;
  timedOutCount: number;
  changedBoxCardIds: string[];
  startedAt: number;
  finishedAt: number | null;
  cardDeadlineAt?: number | null;
  frozenRemainingSeconds?: number | null;
}

export interface Settings {
  testModeMinutes: boolean;
}

export type ReviewStatusFilter = 'all' | 'due' | 'not-due';

export interface AppData {
  decks: Deck[];
  cards: Flashcard[];
  activeSession: StudySession | null;
  settings: Settings;
}
