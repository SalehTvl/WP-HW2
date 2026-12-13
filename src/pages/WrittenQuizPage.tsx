import { useState, type FormEvent } from 'react';
import { Link, useParams } from 'react-router-dom';
import type { AppData } from '../types/leitner';

interface WrittenQuizPageProps {
  data: AppData;
}

interface QuizMistake {
  cardId: string;
  question: string;
  userAnswer: string;
  correctAnswer: string;
}

export function WrittenQuizPage({ data }: WrittenQuizPageProps) {
  const { deckId } = useParams<{ deckId: string }>();
  const deck = data.decks.find((d) => d.id === deckId);
  const deckCards = deck ? data.cards.filter((c) => c.deckId === deck.id) : [];

  const [currentIndex, setCurrentIndex] = useState(0);
  const [userInput, setUserInput] = useState('');
  const [checkedResult, setCheckedResult] = useState<boolean | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [mistakes, setMistakes] = useState<QuizMistake[]>([]);
  const [finished, setFinished] = useState(false);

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

  if (deckCards.length === 0) {
    return (
      <div className="empty-state stack">
        <p>این مجموعه کارتی برای آزمون نوشتاری ندارد.</p>
        <div>
          <Link to={`/decks/${deck.id}`} className="btn btn-primary">
            افزودن کارت
          </Link>
        </div>
      </div>
    );
  }

  const handleRestart = () => {
    setCurrentIndex(0);
    setUserInput('');
    setCheckedResult(null);
    setCorrectCount(0);
    setMistakes([]);
    setFinished(false);
  };

  if (finished) {
    return (
      <div className="study-container stack">
        <div className="card stack">
          <h1 className="page-title">نتیجه آزمون نوشتاری</h1>
          <p className="muted">
            مجموعه: {deck.name} (این آزمون تمرینی است و جعبه کارت‌ها را تغییر نمی‌دهد)
          </p>

          <div className="row">
            <span className="badge badge-success">درست: {correctCount}</span>
            <span className="badge badge-warning">غلط: {mistakes.length}</span>
          </div>

          {mistakes.length === 0 ? (
            <div className="banner banner-success">
              <span>آفرین! به همه سوالات پاسخ درست دادید.</span>
            </div>
          ) : (
            <div className="stack">
              <h2 style={{ margin: 0, fontSize: 'var(--text-lg)' }}>مرور اشتباه‌ها</h2>
              {mistakes.map((m) => (
                <div key={m.cardId} className="card stack">
                  <div>
                    <strong>سوال: </strong>
                    <bdi dir="auto" className="bidi-text">
                      {m.question}
                    </bdi>
                  </div>
                  <div style={{ color: 'var(--color-danger)' }}>
                    <strong>پاسخ شما: </strong>
                    <bdi dir="auto" className="bidi-text">
                      {m.userAnswer || '(خالی)'}
                    </bdi>
                  </div>
                  <div style={{ color: 'var(--color-success)' }}>
                    <strong>پاسخ درست: </strong>
                    <bdi dir="auto" className="bidi-text">
                      {m.correctAnswer}
                    </bdi>
                  </div>
                </div>
              ))}
            </div>
          )}

          <div className="row">
            <button type="button" className="btn btn-primary" onClick={handleRestart}>
              آزمون دوباره
            </button>
            <Link to={`/decks/${deck.id}`} className="btn">
              بازگشت به مجموعه
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const currentCard = deckCards[currentIndex];
  if (!currentCard) return null;

  const handleCheckAnswer = (event: FormEvent) => {
    event.preventDefault();
    if (checkedResult !== null) return;

    const trimmedUser = userInput.trim();
    const trimmedExpected = currentCard.answer.trim();
    const isCorrect =
      trimmedUser.toLowerCase() === trimmedExpected.toLowerCase();

    setCheckedResult(isCorrect);
    if (isCorrect) {
      setCorrectCount((prev) => prev + 1);
    } else {
      setMistakes((prev) => [
        ...prev,
        {
          cardId: currentCard.id,
          question: currentCard.question,
          userAnswer: trimmedUser,
          correctAnswer: currentCard.answer,
        },
      ]);
    }
  };

  const handleNext = () => {
    const nextIdx = currentIndex + 1;
    if (nextIdx >= deckCards.length) {
      setFinished(true);
    } else {
      setCurrentIndex(nextIdx);
      setUserInput('');
      setCheckedResult(null);
    }
  };

  return (
    <div className="study-container stack">
      <div className="row" style={{ justifyContent: 'space-between' }}>
        <span className="muted">
          آزمون نوشتاری: <strong>{deck.name}</strong>
        </span>
        <span className="badge">
          سوال {currentIndex + 1} از {deckCards.length}
        </span>
      </div>

      <section className="study-card stack">
        <h2
          dir="auto"
          className="bidi-text"
          style={{ margin: 0, fontSize: 'var(--text-xl)' }}
        >
          {currentCard.question}
        </h2>

        <form className="stack" onSubmit={handleCheckAnswer}>
          <div>
            <label htmlFor="quiz-answer-input" className="field-label">
              پاسخ شما
            </label>
            <input
              id="quiz-answer-input"
              dir="auto"
              type="text"
              className="input bidi-text"
              placeholder="پاسخ را تایپ کنید..."
              value={userInput}
              disabled={checkedResult !== null}
              onChange={(e) => setUserInput(e.target.value)}
            />
          </div>

          {checkedResult === null ? (
            <div>
              <button type="submit" className="btn btn-primary">
                بررسی پاسخ
              </button>
            </div>
          ) : (
            <div className="study-answer-box stack">
              <div
                className={`banner ${
                  checkedResult ? 'banner-success' : 'banner-error'
                }`}
              >
                <span>
                  {checkedResult ? (
                    'پاسخ شما درست بود!'
                  ) : (
                    <>
                      پاسخ نادرست بود. جواب درست:{' '}
                      <bdi dir="auto" className="bidi-text">
                        {currentCard.answer}
                      </bdi>
                    </>
                  )}
                </span>
              </div>
              <div>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={handleNext}
                >
                  {currentIndex + 1 >= deckCards.length ? 'مشاهده نتیجه' : 'سوال بعدی'}
                </button>
              </div>
            </div>
          )}
        </form>
      </section>
    </div>
  );
}
