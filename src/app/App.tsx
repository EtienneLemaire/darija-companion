import { BrowserRouter, Route, Routes } from 'react-router-dom';
import { QuickAddProvider } from '../features/capture/QuickAddContext';
import { AlphabetPage } from '../features/alphabet/AlphabetPage';
import { AlphabetStudio } from '../features/dev/AlphabetStudio';
import { PronunciationLab } from '../features/dev/PronunciationLab';
import { UiGallery } from '../features/dev/UiGallery';
import { DictionaryPage } from '../features/dictionary/DictionaryPage';
import { HomePage } from '../features/home/HomePage';
import { LessonFormPage } from '../features/lessons/LessonFormPage';
import { LessonListPage } from '../features/lessons/LessonListPage';
import { LessonPage } from '../features/lessons/LessonPage';
import { ArabicReviewPage } from '../features/library/ArabicReviewPage';
import { ItemDetailPage } from '../features/library/ItemDetailPage';
import { ItemEditPage } from '../features/library/ItemEditPage';
import { LibraryPage } from '../features/library/LibraryPage';
import { NumberBuilderPage } from '../features/numbers/NumberBuilderPage';
import { NumbersPage } from '../features/numbers/NumbersPage';
import { PracticePage } from '../features/practice/PracticePage';
import { SentenceBuilderPage } from '../features/practice/SentenceBuilderPage';
import { SituationPage } from '../features/practice/SituationPage';
import { ToAskPage } from '../features/practice/ToAskPage';
import { PronunciationPage } from '../features/pronunciation/PronunciationPage';
import { ReviewPage } from '../features/review/ReviewPage';
import { SettingsPage } from '../features/settings/SettingsPage';
import { ToastProvider } from '../ui';
import { AppLayout } from './AppLayout';
import { FocusLayout } from './FocusLayout';
import { NotFound } from './NotFound';

export function App() {
  return (
    <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
      <ToastProvider>
        <QuickAddProvider>
          <Routes>
            <Route element={<FocusLayout />}>
              <Route path="revision" element={<ReviewPage />} />
              <Route path="pratiquer/prononciation" element={<PronunciationPage />} />
            </Route>
            <Route element={<AppLayout />}>
              <Route index element={<HomePage />} />
              <Route path="lecons" element={<LessonListPage />} />
              <Route path="lecons/nouvelle" element={<LessonFormPage />} />
              <Route path="lecons/:lessonId" element={<LessonPage />} />
              <Route path="lecons/:lessonId/modifier" element={<LessonFormPage />} />
              <Route path="bibliotheque" element={<LibraryPage />} />
              <Route path="bibliotheque/arabe" element={<ArabicReviewPage />} />
              <Route path="element/:itemId" element={<ItemDetailPage />} />
              <Route path="element/:itemId/modifier" element={<ItemEditPage />} />
              <Route path="pratiquer" element={<PracticePage />} />
              <Route path="pratiquer/situation/:categoryId" element={<SituationPage />} />
              <Route path="pratiquer/constructeur" element={<SentenceBuilderPage />} />
              <Route path="pratiquer/alphabet" element={<AlphabetPage />} />
              <Route path="pratiquer/nombres" element={<NumbersPage />} />
              <Route path="pratiquer/nombres/construire" element={<NumberBuilderPage />} />
              <Route path="a-demander" element={<ToAskPage />} />
              <Route path="dictionnaire" element={<DictionaryPage />} />
              <Route path="reglages" element={<SettingsPage />} />
              <Route path="dev/ui" element={<UiGallery />} />
              <Route path="dev/prononciation" element={<PronunciationLab />} />
              <Route path="dev/alphabet" element={<AlphabetStudio />} />
              <Route path="*" element={<NotFound />} />
            </Route>
          </Routes>
        </QuickAddProvider>
      </ToastProvider>
    </BrowserRouter>
  );
}
