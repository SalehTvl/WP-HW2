import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { formatDateTime, formatDuration } from '../logic/format';
import {
  createId,
  getDueCardsForDeck,
  getEarliestNextReviewAt,
  reviewCard,
} from '../logic/leitner';
import type { AppData, Flashcard, StudyMode, StudySession } from '../types/leitner';

const TIMED_SECONDS = 15;

interface HistoryEntry {
  cardBefore: Flashcard;
  sessionBefore: StudySession;
  cardAfter: Flashcard;
  sessionAfter: StudySession;
}

interface StudyPageProps {
  data: AppData;
  onUpdateData: (updater: (prev: AppData) => AppData) => void;
}

export function StudyPage({ data, onUpdateData }: StudyPageProps) {
  const [searchParams] = useSearchParams();
  const queryDeckId = searchParams.get('deckId') ?? '';
  const [selectedDeckId, setSelectedDeckId] = useState<string>(
    queryDeckId || data.decks[0]?.id || '',
  );
  const [selectedMode, setSelectedMode] = useState<StudyMode>('normal');
  const [remainingSeconds, setRemainingSeconds] = useState<number>(TIMED_SECONDS);
  const [startError, setStartError] = useState<string | null>(null);
  const [undoStack, setUndoStack] = useState<HistoryEntry[]>([]);
  const [redoStack, setRedoStack] = useState<HistoryEntry[]>([]);
  const submittedKeyRef = useRef<string | null>(null);
  const dataRef = useRef(data);
  dataRef.current = data;

  const session = data.activeSession;
  const activeDeck = session
    ? data.decks.find((d) => d.id === session.deckId)
    : data.decks.find((d) => d.id === selectedDeckId);

  const handleStartSession = () => {
    if (session && session.phase !== 'finished') {
      setStartError('در حال حاضر یک جلسه نیمه‌تمام فعال دارید.');
      return;
    }

    if (!selectedDeckId) {
      setStartError('لطفاً یک مجموعه انتخاب کنید.');
      return;
    }

    const now = Date.now();
    const dueCards = getDueCardsForDeck(data.cards, selectedDeckId, now);
    if (dueCards.length === 0) {
      setStartError('هیچ کارت سررسیدشده‌ای برای مرور در این مجموعه وجود ندارد.');
      return;
    }

    const newSession: StudySession = {
      id: createId(),
      deckId: selectedDeckId,
      mode: selectedMode,
      phase: 'question',
      queue: dueCards.map((c) => c.id),
      currentIndex: 0,
      correctCount: 0,
      wrongCount: 0,
      timedOutCount: 0,
      changedBoxCardIds: [],
      startedAt: now,
      finishedAt: null,
      cardDeadlineAt:
        selectedMode === 'timed' ? now + TIMED_SECONDS * 1000 : null,
      frozenRemainingSeconds: null,
    };

    onUpdateData((prev) => ({
      ...prev,
      activeSession: newSession,
    }));
    setUndoStack([]);
    setRedoStack([]);
    setStartError(null);
  };

  const handleRevealAnswer = () => {
    const now = Date.now();
    onUpdateData((prev) => {
      const current = prev.activeSession;
      if (!current || current.phase !== 'question') {
        return prev;
      }
      const frozen =
        current.mode === 'timed'
          ? current.cardDeadlineAt
            ? Math.max(0, Math.ceil((current.cardDeadlineAt - now) / 1000))
            : TIMED_SECONDS
          : null;
      return {
        ...prev,
        activeSession: {
          ...current,
          phase: 'answer',
          cardDeadlineAt: null,
          frozenRemainingSeconds: frozen,
        },
      };
    });
  };

  const handleSubmitAnswer = useCallback(
    (isCorrect: boolean, timedOut: boolean = false) => {
      const latest = dataRef.current;
      const current = latest.activeSession;
      if (!current || current.phase === 'finished') {
        return;
      }
      if (!timedOut && current.phase !== 'answer') {
        return;
      }

      const submissionKey = `${current.id}:${current.currentIndex}`;
      if (submittedKeyRef.current === submissionKey) {
        return;
      }

      const currentCardId = current.queue[current.currentIndex];
      if (!currentCardId) return;

      const targetCard = latest.cards.find((c) => c.id === currentCardId);
      if (!targetCard) return;

      submittedKeyRef.current = submissionKey;
      const now = Date.now();

      const updatedCard = reviewCard(
        targetCard,
        isCorrect,
        latest.settings.testModeMinutes,
        now,
      );
      const boxChanged = updatedCard.box !== targetCard.box;
      const nextIndex = current.currentIndex + 1;
      const isFinished = nextIndex >= current.queue.length;

      const nextSession: StudySession = {
        ...current,
        currentIndex: nextIndex,
        phase: isFinished ? 'finished' : 'question',
        correctCount: current.correctCount + (isCorrect ? 1 : 0),
        wrongCount: current.wrongCount + (isCorrect ? 0 : 1),
        timedOutCount: current.timedOutCount + (timedOut ? 1 : 0),
        changedBoxCardIds:
          boxChanged && !current.changedBoxCardIds.includes(targetCard.id)
            ? [...current.changedBoxCardIds, targetCard.id]
            : current.changedBoxCardIds,
        finishedAt: isFinished ? now : null,
        cardDeadlineAt:
          !isFinished && current.mode === 'timed'
            ? now + TIMED_SECONDS * 1000
            : null,
        frozenRemainingSeconds: null,
      };

      onUpdateData((prev) => ({
        ...prev,
        cards: prev.cards.map((c) => (c.id === targetCard.id ? updatedCard : c)),
        activeSession: nextSession,
      }));

      if (current.mode === 'normal') {
        const entry: HistoryEntry = {
          cardBefore: targetCard,
          sessionBefore: current,
          cardAfter: updatedCard,
          sessionAfter: nextSession,
        };
        setUndoStack((stack) => [...stack, entry]);
        setRedoStack([]);
      }
    },
    [onUpdateData],
  );

  useEffect(() => {
    if (!session || session.mode !== 'timed' || session.phase === 'finished') {
      return;
    }

    if (session.phase === 'answer') {
      setRemainingSeconds(session.frozenRemainingSeconds ?? TIMED_SECONDS);
      return;
    }

    submittedKeyRef.current = null;
    const deadline =
      typeof session.cardDeadlineAt === 'number'
        ? session.cardDeadlineAt
        : Date.now() + TIMED_SECONDS * 1000;

    if (typeof session.cardDeadlineAt !== 'number') {
      onUpdateData((prev) => {
        if (
          !prev.activeSession ||
          prev.activeSession.id !== session.id ||
          prev.activeSession.currentIndex !== session.currentIndex
        ) {
          return prev;
        }
        return {
          ...prev,
          activeSession: {
            ...prev.activeSession,
            cardDeadlineAt: deadline,
          },
        };
      });
    }

    const syncTimer = () => {
      const left = Math.max(0, Math.ceil((deadline - Date.now()) / 1000));
      setRemainingSeconds(left);
      if (left <= 0) {
        handleSubmitAnswer(false, true);
      }
    };

    syncTimer();
    const intervalId = window.setInterval(syncTimer, 250);
    document.addEventListener('visibilitychange', syncTimer);

    return () => {
      window.clearInterval(intervalId);
      document.removeEventListener('visibilitychange', syncTimer);
    };
  }, [
    session?.id,
    session?.currentIndex,
    session?.mode,
    session?.phase,
    session?.cardDeadlineAt,
    session?.frozenRemainingSeconds,
    handleSubmitAnswer,
    onUpdateData,
  ]);

  const handleUndo = () => {
    if (!session || session.mode !== 'normal' || undoStack.length === 0) return;
    const last = undoStack[undoStack.length - 1];
    if (!last) return;

    submittedKeyRef.current = null;
    setUndoStack((prev) => prev.slice(0, -1));
    setRedoStack((prev) => [...prev, last]);

    onUpdateData((prev) => ({
      ...prev,
      cards: prev.cards.map((c) =>
        c.id === last.cardBefore.id ? last.cardBefore : c,
      ),
      activeSession: last.sessionBefore,
    }));
  };

  const handleRedo = () => {
    if (!session || session.mode !== 'normal' || redoStack.length === 0) return;
    const next = redoStack[redoStack.length - 1];
    if (!next) return;

    submittedKeyRef.current = null;
    setRedoStack((prev) => prev.slice(0, -1));
    setUndoStack((prev) => [...prev, next]);

    onUpdateData((prev) => ({
      ...prev,
      cards: prev.cards.map((c) =>
        c.id === next.cardAfter.id ? next.cardAfter : c,
      ),
      activeSession: next.sessionAfter,
    }));
  };

  const handleEndEarly = () => {
    const now = Date.now();
    setUndoStack([]);
    setRedoStack([]);
    onUpdateData((prev) => {
      if (!prev.activeSession || prev.activeSession.phase === 'finished') {
        return prev;
      }
      return {
        ...prev,
        activeSession: {
          ...prev.activeSession,
          phase: 'finished',
          finishedAt: now,
        },
      };
    });
  };

  const handleResetFinished = () => {
    setUndoStack([]);
    setRedoStack([]);
    onUpdateData((prev) => ({
      ...prev,
      activeSession: null,
    }));
  };

  if (!session) {
    const now = Date.now();
    const selectedDeckCards = data.cards.filter((c) => c.deckId === selectedDeckId);
    const dueCards = selectedDeckId
      ? getDueCardsForDeck(data.cards, selectedDeckId, now)
      : [];
    const earliestNext = selectedDeckId
      ? getEarliestNextReviewAt(data.cards, selectedDeckId)
      : null;

    return (
      <div className="study-container stack">
        <div className="page-header">
          <h1 className="page-title">جلسه مطالعه</h1>
        </div>

        {data.decks.length === 0 ? (
          <div className="empty-state stack">
            <p>برای شروع مطالعه ابتدا باید یک مجموعه بسازید.</p>
            <div>
              <Link to="/" className="btn btn-primary">
                رفتن به مجموعه‌ها
              </Link>
            </div>
          </div>
        ) : (
          <div className="card stack">
            <div>
              <label htmlFor="study-deck-select" className="field-label">
                انتخاب مجموعه
              </label>
              <select
                id="study-deck-select"
                className="select"
                value={selectedDeckId}
                onChange={(e) => {
                  setSelectedDeckId(e.target.value);
                  setStartError(null);
                }}
              >
                {data.decks.map((deck) => (
                  <option key={deck.id} value={deck.id}>
                    {deck.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="study-mode-select" className="field-label">
                حالت مطالعه
              </label>
              <select
                id="study-mode-select"
                className="select"
                value={selectedMode}
                onChange={(e) =>
                  setSelectedMode(e.target.value === 'timed' ? 'timed' : 'normal')
                }
              >
                <option value="normal">عادی (بدون محدودیت زمان)</option>
                <option value="timed">زمان‌دار (۱۵ ثانیه برای هر کارت)</option>
              </select>
            </div>

            {selectedDeckCards.length === 0 ? (
              <p className="muted">این مجموعه هنوز هیچ کارتی ندارد.</p>
            ) : dueCards.length === 0 && earliestNext !== null ? (
              <div className="banner banner-warning">
                <span>
                  کارت سررسیدشده‌ای وجود ندارد. نزدیک‌ترین مرور بعدی:{' '}
                  {formatDateTime(earliestNext)}
                </span>
              </div>
            ) : (
              <p className="muted">
                تعداد کارت‌های آماده مرور: <strong>{dueCards.length}</strong>
              </p>
            )}

            {startError && <p className="error-text">{startError}</p>}

            <div>
              <button
                type="button"
                className="btn btn-primary"
                disabled={dueCards.length === 0}
                onClick={handleStartSession}
              >
                شروع جلسه مطالعه
              </button>
            </div>
          </div>
        )}
      </div>
    );
  }

  if (session.phase === 'finished') {
    const totalAnswered = session.correctCount + session.wrongCount;
    const successRate =
      totalAnswered > 0 ? Math.round((session.correctCount / totalAnswered) * 100) : 0;
    const durationMs = (session.finishedAt ?? Date.now()) - session.startedAt;

    return (
      <div className="study-container stack">
        <div className="card stack">
          <h1 className="page-title">نتیجه جلسه مطالعه</h1>
          <p className="muted">مجموعه: {activeDeck?.name ?? 'نامشخص'}</p>

          <div className="grid">
            <div className="card">
              <div className="muted">پاسخ‌های درست</div>
              <strong style={{ fontSize: 'var(--text-xl)', color: 'var(--color-success)' }}>
                {session.correctCount}
              </strong>
            </div>
            <div className="card">
              <div className="muted">پاسخ‌های غلط</div>
              <strong style={{ fontSize: 'var(--text-xl)', color: 'var(--color-danger)' }}>
                {session.wrongCount}
              </strong>
            </div>
            <div className="card">
              <div className="muted">درصد موفقیت</div>
              <strong style={{ fontSize: 'var(--text-xl)' }}>{successRate}٪</strong>
            </div>
            <div className="card">
              <div className="muted">مدت جلسه</div>
              <strong style={{ fontSize: 'var(--text-lg)' }}>
                {formatDuration(durationMs)}
              </strong>
            </div>
            <div className="card">
              <div className="muted">تعداد کارت‌هایی که جعبه‌شان تغییر کرده</div>
              <strong style={{ fontSize: 'var(--text-xl)' }}>
                {session.changedBoxCardIds.length}
              </strong>
            </div>
            {session.mode === 'timed' && (
              <div className="card">
                <div className="muted">تعداد کارت‌های میس‌شده</div>
                <strong style={{ fontSize: 'var(--text-xl)', color: 'var(--color-warning)' }}>
                  {session.timedOutCount}
                </strong>
              </div>
            )}
          </div>

          <div className="row">
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleResetFinished}
            >
              شروع جلسه جدید
            </button>
            <Link to="/" className="btn" onClick={handleResetFinished}>
              بازگشت به مجموعه‌ها
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const currentCardId = session.queue[session.currentIndex];
  const currentCard = data.cards.find((c) => c.id === currentCardId);

  if (!currentCard) {
    return (
      <div className="study-container card stack">
        <p>کارت فعلی در حافظه پیدا نشد.</p>
        <button type="button" className="btn btn-primary" onClick={handleResetFinished}>
          بازنشانی جلسه
        </button>
      </div>
    );
  }

  return (
    <div className="study-container stack">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <span className="muted">
          مجموعه: <strong>{activeDeck?.name ?? 'نامشخص'}</strong>
        </span>
        <div className="row">
          <span className="badge">
            کارت {session.currentIndex + 1} از {session.queue.length}
          </span>
          <span className="badge badge-success">درست: {session.correctCount}</span>
          <span className="badge badge-warning">غلط: {session.wrongCount}</span>
          {session.mode === 'normal' && (
            <>
              <button
                type="button"
                className="btn"
                disabled={undoStack.length === 0}
                onClick={handleUndo}
              >
                بازگردانی (Undo)
              </button>
              <button
                type="button"
                className="btn"
                disabled={redoStack.length === 0}
                onClick={handleRedo}
              >
                اعمال دوباره (Redo)
              </button>
            </>
          )}
          <button type="button" className="btn btn-danger" onClick={handleEndEarly}>
            پایان زودهنگام
          </button>
        </div>
      </div>

      <section className="study-card">
        <div className="row" style={{ justifyContent: 'space-between', marginBottom: 'var(--space-3)' }}>
          <span className="badge">جعبه {currentCard.box}</span>
          {session.mode === 'timed' && (
            <span
              className={`timer-pill ${
                remainingSeconds <= 5 ? 'timer-pill-danger' : ''
              }`}
              aria-live="polite"
            >
              زمان باقی‌مانده: {remainingSeconds} ثانیه
            </span>
          )}
        </div>

        <h2
          dir="auto"
          className="bidi-text"
          style={{ margin: 0, fontSize: 'var(--text-xl)' }}
        >
          {currentCard.question}
        </h2>

        {session.phase === 'question' ? (
          <div style={{ marginTop: 'var(--space-6)' }}>
            <button
              type="button"
              className="btn btn-primary"
              onClick={handleRevealAnswer}
            >
              نمایش پاسخ
            </button>
          </div>
        ) : (
          <div className="study-answer-box stack">
            <div>
              <div className="muted">پاسخ:</div>
              <p
                dir="auto"
                className="bidi-text"
                style={{ margin: 'var(--space-1) 0 0', fontSize: 'var(--text-lg)' }}
              >
                {currentCard.answer}
              </p>
            </div>
            <div className="row">
              <button
                type="button"
                className="btn btn-success"
                onClick={() => handleSubmitAnswer(true)}
              >
                بلد بودم
              </button>
              <button
                type="button"
                className="btn btn-danger"
                onClick={() => handleSubmitAnswer(false)}
              >
                بلد نبودم
              </button>
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
