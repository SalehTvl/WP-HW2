import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import {
  createClozeCards,
  parseClozeText,
  updateClozeGroupCards,
} from '../logic/cloze';
import { formatDateTime } from '../logic/format';
import { createId, isCardDue, removeCardsFromSession } from '../logic/leitner';
import type { AppData, Flashcard } from '../types/leitner';

interface DeckCardsPageProps {
  data: AppData;
  onUpdateData: (updater: (prev: AppData) => AppData) => void;
}

export function DeckCardsPage({ data, onUpdateData }: DeckCardsPageProps) {
  const { deckId } = useParams<{ deckId: string }>();
  const deck = data.decks.find((d) => d.id === deckId);

  const [cardType, setCardType] = useState<'basic' | 'cloze'>('basic');
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState('');
  const [clozeText, setClozeText] = useState('');
  const [createError, setCreateError] = useState<string | null>(null);

  const [editingCardId, setEditingCardId] = useState<string | null>(null);
  const [editingClozeGroupId, setEditingClozeGroupId] = useState<string | null>(null);
  const [editQuestion, setEditQuestion] = useState('');
  const [editAnswer, setEditAnswer] = useState('');
  const [editClozeText, setEditClozeText] = useState('');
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
    const timestamp = Date.now();

    if (cardType === 'cloze') {
      const parsed = parseClozeText(clozeText);
      if (!parsed.ok) {
        setCreateError(parsed.error);
        return;
      }
      const newCards = createClozeCards(deck.id, clozeText, parsed.items, timestamp);
      onUpdateData((prev) => ({
        ...prev,
        cards: [...prev.cards, ...newCards],
      }));
      setClozeText('');
      setCreateError(null);
      return;
    }

    const q = question.trim();
    const a = answer.trim();
    if (!q || !a) {
      setCreateError('سوال و پاسخ کارت نمی‌توانند خالی باشند.');
      return;
    }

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
    if (card.clozeGroupId && card.clozeSourceText) {
      setEditingClozeGroupId(card.clozeGroupId);
      setEditClozeText(card.clozeSourceText);
      setEditingCardId(null);
    } else {
      setEditingCardId(card.id);
      setEditQuestion(card.question);
      setEditAnswer(card.answer);
      setEditingClozeGroupId(null);
    }
    setEditError(null);
  };

  const handleSaveClozeEdit = (groupId: string) => {
    const parsed = parseClozeText(editClozeText);
    if (!parsed.ok) {
      setEditError(parsed.error);
      return;
    }

    const nowTs = Date.now();
    onUpdateData((prev) => {
      const existingGroup = prev.cards.filter((c) => c.clozeGroupId === groupId);
      const updatedGroup = updateClozeGroupCards(
        existingGroup,
        deck.id,
        groupId,
        editClozeText,
        parsed.items,
        nowTs,
      );
      const updatedIds = new Set(updatedGroup.map((c) => c.id));
      const removedIds = new Set(
        existingGroup.filter((c) => !updatedIds.has(c.id)).map((c) => c.id),
      );

      let inserted = false;
      const nextCards: Flashcard[] = [];
      for (const c of prev.cards) {
        if (c.clozeGroupId === groupId) {
          if (!inserted) {
            nextCards.push(...updatedGroup);
            inserted = true;
          }
        } else {
          nextCards.push(c);
        }
      }

      return {
        ...prev,
        cards: nextCards,
        activeSession: removeCardsFromSession(prev.activeSession, removedIds, nowTs),
      };
    });

    setEditingClozeGroupId(null);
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
    const removedIds = new Set([cardId]);
    const nowTs = Date.now();
    onUpdateData((prev) => ({
      ...prev,
      cards: prev.cards.filter((c) => c.id !== cardId),
      activeSession: removeCardsFromSession(prev.activeSession, removedIds, nowTs),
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
          <Link to={`/quiz/${deck.id}`} className="btn">
            آزمون نوشتاری
          </Link>
        </div>
      </div>

      <form className="card stack" onSubmit={handleCreateCard} noValidate>
        <div className="row" style={{ justifyContent: 'space-between' }}>
          <h2 style={{ margin: 0, fontSize: 'var(--text-lg)' }}>افزودن کارت جدید</h2>
          <div className="row">
            <button
              type="button"
              className={`btn ${cardType === 'basic' ? 'btn-primary' : ''}`}
              onClick={() => {
                setCardType('basic');
                setCreateError(null);
              }}
            >
              کارت ساده
            </button>
            <button
              type="button"
              className={`btn ${cardType === 'cloze' ? 'btn-primary' : ''}`}
              onClick={() => {
                setCardType('cloze');
                setCreateError(null);
              }}
            >
              کارت جای‌خالی
            </button>
          </div>
        </div>

        {cardType === 'basic' ? (
          <>
            <div>
              <label htmlFor="card-question" className="field-label">
                سوال
              </label>
              <textarea
                id="card-question"
                dir="auto"
                rows={2}
                className="textarea bidi-text"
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
                dir="auto"
                rows={2}
                className="textarea bidi-text"
                placeholder="متن پاسخ را بنویسید..."
                value={answer}
                onChange={(e) => {
                  setAnswer(e.target.value);
                  if (createError) setCreateError(null);
                }}
              />
            </div>
          </>
        ) : (
          <div>
            <label htmlFor="cloze-text" className="field-label">
              متن جای‌خالی (عبارت‌های مخفی را داخل [[ ]] بگذارید)
            </label>
            <textarea
              id="cloze-text"
              dir="auto"
              rows={3}
              className="textarea bidi-text"
              placeholder="مثال: پایتخت ایران [[تهران]] است و زبان رسمی آن [[فارسی]] می‌باشد."
              value={clozeText}
              onChange={(e) => {
                setClozeText(e.target.value);
                if (createError) setCreateError(null);
              }}
            />
          </div>
        )}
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
          {editingClozeGroupId && (
            <div className="card stack">
              <h3 style={{ margin: 0, fontSize: 'var(--text-base)' }}>
                ویرایش کارت جای‌خالی (جعبه و زمان مرور کارت‌های بدون تغییر حفظ می‌شود)
              </h3>
              <textarea
                dir="auto"
                rows={3}
                className="textarea bidi-text"
                value={editClozeText}
                onChange={(e) => {
                  setEditClozeText(e.target.value);
                  if (editError) setEditError(null);
                }}
              />
              {editError && <p className="error-text">{editError}</p>}
              <div className="row">
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => handleSaveClozeEdit(editingClozeGroupId)}
                >
                  ذخیره تغییرات جای‌خالی
                </button>
                <button
                  type="button"
                  className="btn"
                  onClick={() => {
                    setEditingClozeGroupId(null);
                    setEditError(null);
                  }}
                >
                  انصراف
                </button>
              </div>
            </div>
          )}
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
                        dir="auto"
                        rows={2}
                        className="textarea bidi-text"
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
                        dir="auto"
                        rows={2}
                        className="textarea bidi-text"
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
                        {card.clozeGroupId && <span className="badge">جای‌خالی</span>}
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
                      <bdi dir="auto" className="bidi-text">
                        {card.question}
                      </bdi>
                    </div>
                    <div className="muted">
                      <strong>پاسخ: </strong>
                      <bdi dir="auto" className="bidi-text">
                        {card.answer}
                      </bdi>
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
