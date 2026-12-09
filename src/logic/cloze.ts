import { createId } from './leitner';
import type { Flashcard } from '../types/leitner';

export interface ParsedClozeItem {
  index: number;
  question: string;
  answer: string;
}

export type ClozeParseResult =
  | { ok: true; items: ParsedClozeItem[] }
  | { ok: false; error: string };

interface BlankSpan {
  start: number;
  end: number;
  answer: string;
}

export function parseClozeText(rawText: string): ClozeParseResult {
  const text = rawText.trim();
  if (!text) {
    return { ok: false, error: 'متن کارت جای‌خالی نمی‌تواند خالی باشد.' };
  }

  const spans: BlankSpan[] = [];
  let cursor = 0;

  while (cursor < text.length) {
    const openIdx = text.indexOf('[[', cursor);
    const closeIdx = text.indexOf(']]', cursor);

    if (closeIdx !== -1 && (openIdx === -1 || closeIdx < openIdx)) {
      return { ok: false, error: 'علامت ]] بدون [[ باز متناظر وجود دارد.' };
    }

    if (openIdx === -1) {
      break;
    }

    const matchingClose = text.indexOf(']]', openIdx + 2);
    if (matchingClose === -1) {
      return { ok: false, error: 'جای‌خالی باز مانده و با ]] بسته نشده است.' };
    }

    const inner = text.slice(openIdx + 2, matchingClose);
    if (inner.includes('[[')) {
      return { ok: false, error: 'جای‌خالی‌های تودرتو مجاز نیستند.' };
    }

    const answer = inner.trim();
    if (!answer) {
      return { ok: false, error: 'متن داخل [[ ]] نمی‌تواند خالی باشد.' };
    }

    spans.push({ start: openIdx, end: matchingClose + 2, answer });
    cursor = matchingClose + 2;
  }

  if (spans.length === 0) {
    return {
      ok: false,
      error: 'متن باید حداقل یک جای‌خالی با فرمت [[متن]] داشته باشد.',
    };
  }

  const items: ParsedClozeItem[] = spans.map((targetSpan, targetIndex) => {
    let question = '';
    let pos = 0;
    for (let i = 0; i < spans.length; i += 1) {
      const span = spans[i];
      if (!span) continue;
      question += text.slice(pos, span.start);
      question += i === targetIndex ? '[...]' : span.answer;
      pos = span.end;
    }
    question += text.slice(pos);

    return {
      index: targetIndex,
      question: question.trim(),
      answer: targetSpan.answer,
    };
  });

  return { ok: true, items };
}

export function createClozeCards(
  deckId: string,
  sourceText: string,
  items: ParsedClozeItem[],
  now: number = Date.now(),
): Flashcard[] {
  const clozeGroupId = createId();
  const trimmedSource = sourceText.trim();

  return items.map((item) => ({
    id: createId(),
    deckId,
    question: item.question,
    answer: item.answer,
    box: 1,
    nextReviewAt: now,
    createdAt: now,
    clozeGroupId,
    clozeSourceText: trimmedSource,
    clozeIndex: item.index,
  }));
}

export function updateClozeGroupCards(
  existingGroupCards: Flashcard[],
  deckId: string,
  clozeGroupId: string,
  sourceText: string,
  items: ParsedClozeItem[],
  now: number = Date.now(),
): Flashcard[] {
  const trimmedSource = sourceText.trim();
  const usedIds = new Set<string>();
  const result: Flashcard[] = [];

  for (const item of items) {
    const exactMatch = existingGroupCards.find(
      (c) =>
        !usedIds.has(c.id) &&
        c.answer === item.answer &&
        c.clozeIndex === item.index,
    );
    const fallbackMatch =
      exactMatch ??
      existingGroupCards.find(
        (c) => !usedIds.has(c.id) && c.answer === item.answer,
      );

    if (fallbackMatch) {
      usedIds.add(fallbackMatch.id);
      result.push({
        ...fallbackMatch,
        question: item.question,
        clozeSourceText: trimmedSource,
        clozeIndex: item.index,
      });
    } else {
      result.push({
        id: createId(),
        deckId,
        question: item.question,
        answer: item.answer,
        box: 1,
        nextReviewAt: now,
        createdAt: now,
        clozeGroupId,
        clozeSourceText: trimmedSource,
        clozeIndex: item.index,
      });
    }
  }

  return result;
}
