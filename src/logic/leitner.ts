import type { BoxNumber, Flashcard, StudySession } from '../types/leitner';

export const BOX_INTERVALS: Record<BoxNumber, number> = {
  1: 1,
  2: 2,
  3: 4,
  4: 8,
  5: 16,
};

const NEXT_BOX_ON_CORRECT: Record<BoxNumber, BoxNumber> = {
  1: 2,
  2: 3,
  3: 4,
  4: 5,
  5: 5,
};

const MS_PER_MINUTE = 60_000;
const MS_PER_DAY = 24 * 60 * MS_PER_MINUTE;

export function createId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`;
}

export function getNextBox(currentBox: BoxNumber, isCorrect: boolean): BoxNumber {
  return isCorrect ? NEXT_BOX_ON_CORRECT[currentBox] : 1;
}

export function getIntervalMs(box: BoxNumber, testModeMinutes: boolean): number {
  const unitMs = testModeMinutes ? MS_PER_MINUTE : MS_PER_DAY;
  return BOX_INTERVALS[box] * unitMs;
}

export function calculateNextReviewAt(
  box: BoxNumber,
  testModeMinutes: boolean,
  now: number = Date.now(),
): number {
  return now + getIntervalMs(box, testModeMinutes);
}

export function reviewCard(
  card: Flashcard,
  isCorrect: boolean,
  testModeMinutes: boolean,
  now: number = Date.now(),
): Flashcard {
  const nextBox = getNextBox(card.box, isCorrect);
  return {
    ...card,
    box: nextBox,
    nextReviewAt: calculateNextReviewAt(nextBox, testModeMinutes, now),
  };
}

export function isCardDue(card: Flashcard, now: number = Date.now()): boolean {
  return card.nextReviewAt <= now;
}

export function getDueCardsForDeck(
  cards: Flashcard[],
  deckId: string,
  now: number = Date.now(),
): Flashcard[] {
  return cards
    .filter((card) => card.deckId === deckId && isCardDue(card, now))
    .sort((a, b) => a.nextReviewAt - b.nextReviewAt || a.createdAt - b.createdAt);
}

export function getEarliestNextReviewAt(
  cards: Flashcard[],
  deckId: string,
): number | null {
  let earliest: number | null = null;
  for (const card of cards) {
    if (card.deckId !== deckId) continue;
    if (earliest === null || card.nextReviewAt < earliest) {
      earliest = card.nextReviewAt;
    }
  }
  return earliest;
}

export function removeCardsFromSession(
  session: StudySession | null,
  removedIds: Set<string>,
  now: number = Date.now(),
): StudySession | null {
  if (!session || removedIds.size === 0) {
    return session;
  }

  let removedBeforeCurrent = 0;
  let currentWasRemoved = false;

  for (let i = 0; i < session.queue.length; i += 1) {
    const id = session.queue[i];
    if (!id || !removedIds.has(id)) continue;
    if (i < session.currentIndex) {
      removedBeforeCurrent += 1;
    } else if (i === session.currentIndex) {
      currentWasRemoved = true;
    }
  }

  const nextQueue = session.queue.filter((id) => !removedIds.has(id));

  if (session.phase === 'finished') {
    return {
      ...session,
      queue: nextQueue,
      currentIndex: Math.min(session.currentIndex, nextQueue.length),
    };
  }

  const nextIndex = Math.max(0, session.currentIndex - removedBeforeCurrent);
  if (nextIndex >= nextQueue.length) {
    return {
      ...session,
      queue: nextQueue,
      currentIndex: nextQueue.length,
      phase: 'finished',
      finishedAt: now,
    };
  }

  return {
    ...session,
    queue: nextQueue,
    currentIndex: nextIndex,
    phase: currentWasRemoved ? 'question' : session.phase,
    cardDeadlineAt:
      currentWasRemoved && session.mode === 'timed'
        ? now + 15_000
        : session.cardDeadlineAt,
    frozenRemainingSeconds: currentWasRemoved ? null : session.frozenRemainingSeconds,
  };
}
