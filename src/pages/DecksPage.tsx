import { useState, type FormEvent } from 'react';
import { Link } from 'react-router-dom';
import { createId, isCardDue } from '../logic/leitner';
import type { AppData, Deck } from '../types/leitner';

interface DecksPageProps {
  data: AppData;
  onUpdateData: (updater: (prev: AppData) => AppData) => void;
}

export function DecksPage({ data, onUpdateData }: DecksPageProps) {
  const [newName, setNewName] = useState('');
  const [createError, setCreateError] = useState<string | null>(null);

  const [editingId, setEditingId] = useState<string | null>(null);
  const [editName, setEditName] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  const now = Date.now();

  const validateDeckName = (name: string, excludeId?: string): string | null => {
    const trimmed = name.trim();
    if (!trimmed) {
      return 'نام مجموعه نمی‌تواند خالی باشد.';
    }
    const duplicate = data.decks.some(
      (deck) =>
        deck.id !== excludeId && deck.name.trim().toLowerCase() === trimmed.toLowerCase(),
    );
    if (duplicate) {
      return 'مجموعه‌ای با این نام از قبل وجود دارد.';
    }
    return null;
  };

  const handleCreateDeck = (event: FormEvent) => {
    event.preventDefault();
    const error = validateDeckName(newName);
    if (error) {
      setCreateError(error);
      return;
    }

    const deck: Deck = {
      id: createId(),
      name: newName.trim(),
      createdAt: Date.now(),
    };

    onUpdateData((prev) => ({
      ...prev,
      decks: [...prev.decks, deck],
    }));
    setNewName('');
    setCreateError(null);
  };

  const startEditing = (deck: Deck) => {
    setEditingId(deck.id);
    setEditName(deck.name);
    setEditError(null);
  };

  const handleSaveEdit = (deckId: string) => {
    const error = validateDeckName(editName, deckId);
    if (error) {
      setEditError(error);
      return;
    }

    const trimmed = editName.trim();
    onUpdateData((prev) => ({
      ...prev,
      decks: prev.decks.map((d) => (d.id === deckId ? { ...d, name: trimmed } : d)),
    }));
    setEditingId(null);
    setEditError(null);
  };

  const handleDeleteDeck = (deck: Deck) => {
    const deckCardsCount = data.cards.filter((c) => c.deckId === deck.id).length;
    const confirmed = window.confirm(
      `آیا از حذف مجموعه «${deck.name}» مطمئن هستید؟ ${deckCardsCount} کارت و جلسه نیمه‌تمام مرتبط با آن نیز حذف خواهند شد.`,
    );
    if (!confirmed) return;

    onUpdateData((prev) => ({
      ...prev,
      decks: prev.decks.filter((d) => d.id !== deck.id),
      cards: prev.cards.filter((c) => c.deckId !== deck.id),
      activeSession:
        prev.activeSession?.deckId === deck.id ? null : prev.activeSession,
    }));
  };

  return (
    <div className="stack">
      <div className="page-header">
        <h1 className="page-title">مجموعه‌ها</h1>
        <span className="muted">{data.decks.length} مجموعه</span>
      </div>

      <form className="card stack" onSubmit={handleCreateDeck} noValidate>
        <div>
          <label htmlFor="new-deck-name" className="field-label">
            ساخت مجموعه جدید
          </label>
          <div className="row">
            <input
              id="new-deck-name"
              type="text"
              className="input"
              style={{ flex: 1, minWidth: '200px' }}
              placeholder="مثلاً: لغات انگلیسی یا مفاهیم سیستم‌عامل"
              value={newName}
              onChange={(e) => {
                setNewName(e.target.value);
                if (createError) setCreateError(null);
              }}
            />
            <button type="submit" className="btn btn-primary">
              افزودن مجموعه
            </button>
          </div>
          {createError && <p className="error-text">{createError}</p>}
        </div>
      </form>

      {data.decks.length === 0 ? (
        <div className="empty-state">
          <p>هنوز هیچ مجموعه‌ای ساخته نشده است.</p>
          <p className="muted">از فرم بالا اولین مجموعه خود را بسازید.</p>
        </div>
      ) : (
        <div className="grid">
          {data.decks.map((deck) => {
            const deckCards = data.cards.filter((c) => c.deckId === deck.id);
            const dueCount = deckCards.filter((c) => isCardDue(c, now)).length;
            const isEditing = editingId === deck.id;

            return (
              <article key={deck.id} className="card stack">
                {isEditing ? (
                  <div className="stack">
                    <input
                      type="text"
                      className="input"
                      aria-label="ویرایش نام مجموعه"
                      value={editName}
                      onChange={(e) => {
                        setEditName(e.target.value);
                        if (editError) setEditError(null);
                      }}
                    />
                    {editError && <p className="error-text">{editError}</p>}
                    <div className="row">
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => handleSaveEdit(deck.id)}
                      >
                        ذخیره
                      </button>
                      <button
                        type="button"
                        className="btn"
                        onClick={() => {
                          setEditingId(null);
                          setEditError(null);
                        }}
                      >
                        انصراف
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div
                      className="row"
                      style={{
                        justifyContent: 'space-between',
                        alignItems: 'flex-start',
                        flexWrap: 'nowrap',
                      }}
                    >
                      <h2 style={{ margin: 0, fontSize: 'var(--text-lg)' }}>
                        {deck.name}
                      </h2>
                      <div className="row" style={{ gap: 'var(--space-1)', flexShrink: 0 }}>
                        <button
                          type="button"
                          className="btn btn-icon"
                          aria-label={`ویرایش ${deck.name}`}
                          title="ویرایش"
                          onClick={() => startEditing(deck)}
                        >
                          <svg
                            width="15"
                            height="15"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            <path d="M12 20h9" />
                            <path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4Z" />
                          </svg>
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger btn-icon"
                          aria-label={`حذف ${deck.name}`}
                          title="حذف"
                          onClick={() => handleDeleteDeck(deck)}
                        >
                          <svg
                            width="15"
                            height="15"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                            aria-hidden="true"
                          >
                            <path d="M3 6h18" />
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6" />
                            <path d="M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                          </svg>
                        </button>
                      </div>
                    </div>

                    <div className="row">
                      <span className="badge">کل کارت‌ها: {deckCards.length}</span>
                      <span className={`badge ${dueCount > 0 ? 'badge-due' : ''}`}>
                        آماده مرور: {dueCount}
                      </span>
                    </div>

                    <div className="deck-actions">
                      <Link to={`/decks/${deck.id}`} className="btn btn-primary">
                        <svg
                          width="15"
                          height="15"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <rect width="14" height="14" x="8" y="8" rx="2" />
                          <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
                        </svg>
                        کارت‌ها
                      </Link>
                      <Link to={`/study?deckId=${deck.id}`} className="btn">
                        <svg
                          width="15"
                          height="15"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <polygon points="6 3 20 12 6 21 6 3" />
                        </svg>
                        مطالعه
                      </Link>
                      <Link
                        to={`/quiz/${deck.id}`}
                        className="btn deck-action-full"
                      >
                        <svg
                          width="15"
                          height="15"
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                          aria-hidden="true"
                        >
                          <path d="M12 20h9" />
                          <path d="M16.5 3.5a2.121 2.121 0 1 1 3 3L7 19l-4 1 1-4Z" />
                        </svg>
                        آزمون نوشتاری
                      </Link>
                    </div>
                  </>
                )}
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
