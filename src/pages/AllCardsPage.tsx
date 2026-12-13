import { useMemo, useRef, useState, type ChangeEvent } from 'react';
import { formatDateTime } from '../logic/format';
import { isCardDue } from '../logic/leitner';
import { parseImportedJson } from '../logic/storage';
import type { AppData, ReviewStatusFilter } from '../types/leitner';

interface AllCardsPageProps {
  data: AppData;
  onUpdateData: (updater: (prev: AppData) => AppData) => void;
}

export function AllCardsPage({ data, onUpdateData }: AllCardsPageProps) {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<ReviewStatusFilter>('all');
  const [importMessage, setImportMessage] = useState<{
    type: 'success' | 'error';
    text: string;
  } | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const now = Date.now();

  const deckNameById = useMemo(() => {
    const map = new Map<string, string>();
    for (const deck of data.decks) {
      map.set(deck.id, deck.name);
    }
    return map;
  }, [data.decks]);

  const filteredCards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return data.cards.filter((card) => {
      const due = isCardDue(card, now);
      if (statusFilter === 'due' && !due) return false;
      if (statusFilter === 'not-due' && due) return false;

      if (!q) return true;
      return (
        card.question.toLowerCase().includes(q) ||
        card.answer.toLowerCase().includes(q)
      );
    });
  }, [data.cards, searchQuery, statusFilter, now]);

  const handleExportJson = () => {
    const payload = {
      decks: data.decks,
      cards: data.cards,
    };
    const blob = new Blob([JSON.stringify(payload, null, 2)], {
      type: 'application/json',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'leitner-export.json';
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleImportFile = async (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    try {
      const text = await file.text();
      const result = parseImportedJson(text);
      if (!result.ok) {
        setImportMessage({ type: 'error', text: result.error });
        return;
      }

      onUpdateData((prev) => ({
        ...prev,
        decks: result.decks,
        cards: result.cards,
        activeSession: null,
      }));
      setImportMessage({
        type: 'success',
        text: `${result.decks.length} مجموعه و ${result.cards.length} کارت با موفقیت وارد شدند.`,
      });
    } catch {
      setImportMessage({
        type: 'error',
        text: 'خواندن فایل انتخاب‌شده با خطا مواجه شد.',
      });
    }
  };

  return (
    <div className="stack">
      <div className="page-header">
        <h1 className="page-title">همه کارت‌ها</h1>
        <div className="row">
          <button type="button" className="btn" onClick={handleExportJson}>
            خروجی JSON
          </button>
          <button
            type="button"
            className="btn btn-primary"
            onClick={() => fileInputRef.current?.click()}
          >
            ورودی JSON
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,application/json"
            style={{ display: 'none' }}
            onChange={handleImportFile}
          />
        </div>
      </div>

      {importMessage && (
        <div
          className={`banner ${
            importMessage.type === 'error' ? 'banner-error' : 'banner-success'
          }`}
          role="alert"
        >
          <span>{importMessage.text}</span>
          <button
            type="button"
            className="btn"
            onClick={() => setImportMessage(null)}
          >
            بستن
          </button>
        </div>
      )}

      <div className="card row">
        <div style={{ flex: 2, minWidth: '220px' }}>
          <label htmlFor="all-cards-search" className="field-label">
            جست‌وجو در سوال یا پاسخ
          </label>
          <input
            id="all-cards-search"
            dir="auto"
            type="search"
            className="input bidi-text"
            placeholder="عبارت مورد نظر را بنویسید..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>
        <div style={{ flex: 1, minWidth: '180px' }}>
          <label htmlFor="all-cards-filter" className="field-label">
            وضعیت مرور
          </label>
          <select
            id="all-cards-filter"
            className="select"
            value={statusFilter}
            onChange={(e) => {
              const val = e.target.value;
              if (val === 'all' || val === 'due' || val === 'not-due') {
                setStatusFilter(val);
              }
            }}
          >
            <option value="all">همه کارت‌ها</option>
            <option value="due">سررسیدشده</option>
            <option value="not-due">سررسیدنشده</option>
          </select>
        </div>
      </div>

      <p className="muted">
        نمایش {filteredCards.length} کارت از مجموع {data.cards.length} کارت
      </p>

      {filteredCards.length === 0 ? (
        <div className="empty-state">
          <p>کارتی مطابق با جست‌وجو یا فیلتر انتخاب‌شده پیدا نشد.</p>
        </div>
      ) : (
        <div className="stack">
          {filteredCards.map((card) => {
            const due = isCardDue(card, now);
            return (
              <article key={card.id} className="card stack">
                <div className="row" style={{ justifyContent: 'space-between' }}>
                  <div className="row">
                    <span className="badge">
                      مجموعه: {deckNameById.get(card.deckId) ?? 'نامشخص'}
                    </span>
                    <span className="badge">جعبه {card.box}</span>
                    <span className={`badge ${due ? 'badge-due' : ''}`}>
                      {due
                        ? 'آماده مرور'
                        : `مرور بعدی: ${formatDateTime(card.nextReviewAt)}`}
                    </span>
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
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}
