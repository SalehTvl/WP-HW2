import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import { formatDateTime } from '../logic/format';
import { createId, isCardDue } from '../logic/leitner';
import type { AppData, Flashcard } from '../types/leitner';

interface DeckCardsPageProps {
  data: AppData;
  onUpdateData: (updater: (prev: AppData) => AppData) => void;
}

export function DeckCardsPage({ data, onUpdateData }: DeckCardsPageProps) {
  const { deckId } = useParams<{ deckId: string }>();
  const deck = data.decks.find((d) => d.id === deckId);

  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [createError, setCreateError] = useState<string | null>(null);

  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [editQuestion, setEditQuestion] = useState('');
  const [editAnswer, setEditAnswer] = useState('');
  const [editError, setEditError] = useState<string | null>(null);

  if (!deck) {
    return (
      <div className="empty-state stack">
        <p>مجموعه مورد نظر پیدا نشد.</p>
        <div>
          <Link to="/" className="btn btn-primary">
            بازگشت به مجموعه‌ها
          </Link>
        </div>
      </div>
    );
  }

  const deckCards = data.cards.filter((c) => c.deckId === deck.id);
  const now = Date.now();

  const handleCreateCard = (event: FormEvent) => {
    event.preventDefault();
    const q = question.trim();
    const a = answer.trim();
    if (!q || !a) {
      setCreateError('سوال و پاسخ کارت نمی‌توانند خالی باشند.');
      return;
    }

    const timestamp = Date.now();
    const newCard: Flashcard = {
      id: createId(),
      deckId: deck.id,
      question: q,
      answer: a,
      box: 1,
      nextReviewAt: timestamp,
      createdAt: timestamp,
    };

    onUpdateData((prev) => ({
      ...prev,
      cards: [...prev.cards, newCard],
    }));

    setQuestion('');
    setAnswer('');
    setCreateError(null);
  };

  const startEdit = (card: Flashcard) => {
    setEditingCardId(card.id);
    setEditQuestion(card.question);
    setEditAnswer(card.answer);
    setEditError(null);
  };

  const handleSaveEdit = (cardId: string) => {
    const q = editQuestion.trim();
    const a = editAnswer.trim();
    if (!q || !a) {
      setEditError('سوال و پاسخ کارت نمی‌توانند خالی باشند.');
      return;
    }

    onUpdateData((prev) => ({
      ...prev,
      cards: prev.cards.map((c) =>
        c.id === cardId ? { ...c, question: q, answer: a } : c,
      ),
    }));
    setEditingCardId(null);
    setEditError(null);
  };

  const handleDeleteCard = (cardId: string) => {
    onUpdateData((prev) => ({
      ...prev,
      cards: prev.cards.filter((c) => c.id !== cardId),
      activeSession: prev.activeSession
        ? {
            ...prev.activeSession,
            queue: prev.activeSession.queue.filter((id) => id !== cardId),
          }
        : null,
    }));
  };

  return (
    <div className="stack">
      <div className="page-header">
        <div>
          <Link to="/" className="muted">
            ← بازگشت به مجموعه‌ها
          </Link>
          <h1 className="page-title">{deck.name}</h1>
        </div>
        <div className="row">
          <Link to={`/study?deckId=${deck.id}`} className="btn btn-primary">
            شروع مطالعه
          </Link>
        </div>
      </div>

      <form className="card stack" onSubmit={handleCreateCard} noValidate>
        <h2 style={{ margin: 0, fontSize: 'var(--text-lg)' }}>افزودن کارت جدید</h2>
        <div>
          <label htmlFor="card-question" className="field-label">
            سوال
          </label>
          <textarea
            id="card-question"
            rows={2}
            className="textarea"
            placeholder="متن سوال را بنویسید..."
            value={question}
            onChange={(e) => {
              setQuestion(e.target.value);
              if (createError) setCreateError(null);
            }}
          />
        </div>
        <div>
          <label htmlFor="card-answer" className="field-label">
            پاسخ
          </label>
          <textarea
            id="card-answer"
            rows={2}
            className="textarea"
            placeholder="متن پاسخ را بنویسید..."
            value={answer}
            onChange={(e) => {
              setAnswer(e.target.value);
              if (createError) setCreateError(null);
            }}
          />
        </div>
        {createError && <p className="error-text">{createError}</p>}
        <div>
          <button type="submit" className="btn btn-primary">
            افزودن کارت
          </button>
        </div>
      </form>

      {deckCards.length === 0 ? (
        <div className="empty-state">
          <p>این مجموعه هنوز کارتی ندارد.</p>
          <p className="muted">اولین فلش‌کارت را از فرم بالا اضافه کنید.</p>
        </div>
      ) : (
        <div className="stack">
          <h2 style={{ margin: 0, fontSize: 'var(--text-lg)' }}>
            فهرست کارت‌ها ({deckCards.length})
          </h2>
          {deckCards.map((card) => {
            const due = isCardDue(card, now);
            const isEditing = editingCardId === card.id;

            return (
              <article key={card.id} className="card stack">
                {isEditing ? (
                  <div className="stack">
                    <div>
                      <label className="field-label">سوال</label>
                      <textarea
                        rows={2}
                        className="textarea"
                        value={editQuestion}
                        onChange={(e) => {
                          setEditQuestion(e.target.value);
                          if (editError) setEditError(null);
                        }}
                      />
                    </div>
                    <div>
                      <label className="field-label">پاسخ</label>
                      <textarea
                        rows={2}
                        className="textarea"
                        value={editAnswer}
                        onChange={(e) => {
                          setEditAnswer(e.target.value);
                          if (editError) setEditError(null);
                        }}
                      />
                    </div>
                    {editError && <p className="error-text">{editError}</p>}
                    <div className="row">
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => handleSaveEdit(card.id)}
                      >
                        ذخیره تغییرات
                      </button>
                      <button
                        type="button"
                        className="btn"
                        onClick={() => {
                          setEditingCardId(null);
                          setEditError(null);
                        }}
                      >
                        انصراف
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="row" style={{ justifyContent: 'space-between' }}>
                      <div className="row">
                        <span className="badge">جعبه {card.box}</span>
                        <span className={`badge ${due ? 'badge-due' : ''}`}>
                          {due
                            ? 'آماده مرور'
                            : `مرور بعدی: ${formatDateTime(card.nextReviewAt)}`}
                        </span>
                      </div>
                      <div className="row">
                        <button
                          type="button"
                          className="btn"
                          onClick={() => startEdit(card)}
                        >
                          ویرایش
                        </button>
                        <button
                          type="button"
                          className="btn btn-danger"
                          onClick={() => handleDeleteCard(card.id)}
                        >
                          حذف
                        </button>
                      </div>
                    </div>
                    <div>
                      <strong>سوال: </strong>
                      <span>{card.question}</span>
                    </div>
                    <div className="muted">
                      <strong>پاسخ: </strong>
                      <span>{card.answer}</span>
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
