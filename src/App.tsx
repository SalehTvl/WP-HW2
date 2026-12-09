import { useEffect, useState } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { loadAppData, saveAppData } from './logic/storage';
import { AllCardsPage } from './pages/AllCardsPage';
import { DeckCardsPage } from './pages/DeckCardsPage';
import { DecksPage } from './pages/DecksPage';
import { SettingsPage } from './pages/SettingsPage';
import { StudyPage } from './pages/StudyPage';
import { WrittenQuizPage } from './pages/WrittenQuizPage';
import type { AppData } from './types/leitner';

export default function App() {
  const [{ data, warning }, setLoadState] = useState(() => loadAppData());

  const updateData = (updater: (prev: AppData) => AppData) => {
    setLoadState((prev) => ({
      ...prev,
      data: updater(prev.data),
    }));
  };

  useEffect(() => {
    saveAppData(data);
  }, [data]);

  return (
    <BrowserRouter>
      <Layout
        warning={warning}
        onDismissWarning={() => setLoadState((prev) => ({ ...prev, warning: null }))}
        hasActiveSession={
          data.activeSession !== null && data.activeSession.phase !== 'finished'
        }
      >
        <Routes>
          <Route
            path="/"
            element={<DecksPage data={data} onUpdateData={updateData} />}
          />
          <Route
            path="/decks/:deckId"
            element={<DeckCardsPage data={data} onUpdateData={updateData} />}
          />
          <Route
            path="/study"
            element={<StudyPage data={data} onUpdateData={updateData} />}
          />
          <Route
            path="/all-cards"
            element={<AllCardsPage data={data} onUpdateData={updateData} />}
          />
          <Route
            path="/settings"
            element={<SettingsPage data={data} onUpdateData={updateData} />}
          />
          <Route
            path="/quiz/:deckId"
            element={<WrittenQuizPage data={data} />}
          />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Layout>
    </BrowserRouter>
  );
}

export type { AppData };
export type UpdateDataFn = (updater: (prev: AppData) => AppData) => void;
