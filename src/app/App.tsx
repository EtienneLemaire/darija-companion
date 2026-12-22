import {
  createBrowserRouter,
  createRoutesFromElements,
  Outlet,
  Route,
  RouterProvider,
  useLocation,
} from 'react-router-dom';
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
import { MemoPage } from '../features/lessons/notes/MemoPage';
import { ArabicReviewPage } from '../features/library/ArabicReviewPage';
import { ItemDetailPage } from '../features/library/ItemDetailPage';
import { ItemEditPage } from '../features/library/ItemEditPage';
import { LibraryPage } from '../features/library/LibraryPage';
import { NumberBuilderPage } from '../features/numbers/NumberBuilderPage';
import { NumbersPage } from '../features/numbers/NumbersPage';
import { ConjugationPage } from '../features/practice/ConjugationPage';
import { PracticePage } from '../features/practice/PracticePage';
import { SentenceBuilderPage } from '../features/practice/SentenceBuilderPage';
import { SituationPage } from '../features/practice/SituationPage';
import { ToAskPage } from '../features/practice/ToAskPage';
import { PronunciationPage } from '../features/pronunciation/PronunciationPage';
import { ReviewPage } from '../features/review/ReviewPage';
import { SettingsPage } from '../features/settings/SettingsPage';
import { WelcomePage } from '../features/welcome/WelcomePage';
import { ExercisePage } from '../features/writing/ExercisePage';
import { LandmarksPage } from '../features/writing/LandmarksPage';
import { LetterPage } from '../features/writing/LetterPage';
import { PlacementPage } from '../features/writing/PlacementPage';
import { RecognizePage } from '../features/writing/RecognizePage';
import { WordsPage } from '../features/writing/WordsPage';
import { WritingPage } from '../features/writing/WritingPage';
import { useTrackHistory } from '../platform/navigation';
import { ToastProvider } from '../ui';
import { AppLayout } from './AppLayout';
import { FocusLayout } from './FocusLayout';
import { NotFound } from './NotFound';

/** Providers that need the router (QuickAdd's sheet, toasts) and the history tracker. */
function Root() {
  useTrackHistory();
  return (
    <ToastProvider>
      <QuickAddProvider>
        <Outlet />
      </QuickAddProvider>
    </ToastProvider>
  );
}

/** A new navigation to /revision (e.g. "Ajouter 5 nouvelles cartes" from the summary) starts a new session. */
function ReviewRoute() {
  const { key } = useLocation();
  return <ReviewPage key={key} />;
}

// A data router: needed for useBlocker (unsaved changes, platform/navigation.ts).
const router = createBrowserRouter(
  createRoutesFromElements(
    <Route element={<Root />}>
      <Route element={<FocusLayout />}>
        <Route path="revision" element={<ReviewRoute />} />
        <Route path="pratiquer/prononciation" element={<PronunciationPage />} />
        <Route path="pratiquer/conjugaison" element={<ConjugationPage />} />
        <Route path="bienvenue" element={<WelcomePage />} />
      </Route>
      <Route element={<AppLayout />}>
        <Route index element={<HomePage />} />
        <Route path="lecons" element={<LessonListPage />} />
        <Route path="lecons/nouvelle" element={<LessonFormPage />} />
        <Route path="lecons/:lessonId" element={<LessonPage />} />
        <Route path="lecons/:lessonId/modifier" element={<LessonFormPage />} />
        <Route path="bibliotheque" element={<LibraryPage />} />
        <Route path="bibliotheque/arabe" element={<ArabicReviewPage />} />
        <Route path="bibliotheque/memo" element={<MemoPage />} />
        <Route path="element/:itemId" element={<ItemDetailPage />} />
        <Route path="element/:itemId/modifier" element={<ItemEditPage />} />
        <Route path="pratiquer" element={<PracticePage />} />
        <Route path="pratiquer/situation/:categoryId" element={<SituationPage />} />
        <Route path="pratiquer/constructeur" element={<SentenceBuilderPage />} />
        <Route path="pratiquer/alphabet" element={<AlphabetPage />} />
        <Route path="pratiquer/ecriture" element={<WritingPage />} />
        <Route path="pratiquer/ecriture/lettre/:letterId" element={<LetterPage />} />
        <Route path="pratiquer/ecriture/exercice" element={<ExercisePage />} />
        <Route path="pratiquer/ecriture/points" element={<RecognizePage />} />
        <Route path="pratiquer/ecriture/mots" element={<WordsPage />} />
        <Route path="pratiquer/ecriture/reperes" element={<LandmarksPage />} />
        <Route path="pratiquer/ecriture/faire-le-point" element={<PlacementPage />} />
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
    </Route>,
  ),
  {
    future: {
      v7_fetcherPersist: true,
      v7_normalizeFormMethod: true,
      v7_partialHydration: true,
      v7_relativeSplatPath: true,
      v7_skipActionErrorRevalidation: true,
    },
  },
);

export function App() {
  return <RouterProvider router={router} future={{ v7_startTransition: true }} />;
}
