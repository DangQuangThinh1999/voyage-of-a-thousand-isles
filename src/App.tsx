import { PlayerBar } from './components/PlayerBar';
import { AskTeacher } from './components/AskTeacher';
import { lazy, Suspense, useEffect, useLayoutEffect } from 'react';
import { startChunkQueue } from './lib/chunkQueue';
import { installAudioLock } from './lib/audioLock';
import { purgeJobs } from './lib/jobs';
import { VoicePackBar } from './components/VoicePackBar';
import { startAutoStock } from './state/exam';
import { checkResume } from './state/resume';
import { ErrorBoundary } from './components/ErrorBoundary';
import { LoginPrompt } from './components/LoginPrompt';
import { Drawer } from './components/Drawer';
import { AnimatePresence, motion } from 'motion/react';
import { Header } from './components/Header';
import { Sidebar } from './components/Sidebar';
import { Tabs } from './components/Tabs';
import { Toast } from './components/Toast';
import { SearchModal } from './components/SearchModal';
import { ConfirmDialog } from './components/ConfirmDialog';
import { Celebrate } from './components/Celebrate';
import { TeacherFx } from './components/TeacherFx';
import { WeekSheet } from './components/WeekDetail';
import { NickModal } from './components/NickModal';
import { Home } from './pages/Home';
import { ExamDock } from './components/ExamDock';
/** Trang chỉ tải khi mở (giảm dung lượng lần đầu vào web) */
function lazyPage<T extends Record<string, unknown>>(load: () => Promise<T>, name: keyof T) {
  const C = lazy(() => load().then((m) => ({ default: m[name] as () => JSX.Element | null })));
  return () => <Suspense fallback={<LoadBar label="Đang mở trang" est={2} />}><C /></Suspense>;
}
const Journal = lazyPage(() => import('./pages/Journal'), 'Journal');
const MicTest = lazyPage(() => import('./pages/MicTest'), 'MicTest');
const Plan = lazyPage(() => import('./pages/Plan'), 'Plan');
const Review = lazyPage(() => import('./pages/Review'), 'Review');
const Session = lazyPage(() => import('./pages/Session'), 'Session');
const Settings = lazyPage(() => import('./pages/Settings'), 'Settings');
const Unit = lazyPage(() => import('./pages/Unit'), 'Unit');
const Words = lazyPage(() => import('./pages/Words'), 'Words');
const Grammar = lazyPage(() => import('./pages/Grammar'), 'Grammar');
const Speak = lazyPage(() => import('./pages/Speak'), 'Speak');
const Pron = lazyPage(() => import('./pages/Pron'), 'Pron');
const Skills = lazyPage(() => import('./pages/Skills'), 'Skills');
const Exam = lazyPage(() => import('./pages/Exam'), 'Exam');
const Admin = lazyPage(() => import('./pages/Admin'), 'Admin');
const Stats = lazy(() => import('./pages/Stats'));
const Fun = lazy(() => import('./pages/Fun'));
const FunPage = () => <Suspense fallback={<LoadBar label="Đang mở trang" est={2} />}><Fun /></Suspense>;
const IeltsTest = lazy(() => import('./pages/IeltsTest'));
const FullMock = lazy(() => import('./pages/FullMock'));
const MockPage = () => <Suspense fallback={<LoadBar label="Đang mở trang" est={2} />}><FullMock /></Suspense>;
const IeltsPage = () => <Suspense fallback={<LoadBar label="Đang mở trang" est={2} />}><IeltsTest /></Suspense>;
const Habits = lazy(() => import('./pages/Habits'));
const Coach = lazy(() => import('./pages/Coach'));
const Call = lazyPage(() => import('./pages/Call'), 'Call');
const CoachPage = () => <Suspense fallback={<LoadBar label="Đang mở trang" est={2} />}><Coach /></Suspense>;
const HabitsPage = () => <Suspense fallback={<LoadBar label="Đang mở trang" est={2} />}><Habits /></Suspense>;
const StatsPage = () => <Suspense fallback={<LoadBar label="Đang mở trang" est={2} />}><Stats /></Suspense>;
import { LoadBar } from './components/Progress';
import { app, useApp, type Screen } from './state/store';

const PAGES: Record<Screen, () => JSX.Element | null> = {
  home: Home, coach: CoachPage, unit: Unit, session: Session, words: Words, grammar: Grammar, speak: Speak, ipa: Pron, skills: Skills, stats: StatsPage, review: Review, journal: Journal, plan: Plan, settings: Settings, mic: MicTest, exam: Exam, admin: Admin, fun: FunPage, habits: HabitsPage, ielts: IeltsPage, mock: MockPage, call: Call,
};

export default function App() {
  const { scr, nav } = useApp();
  useAfterRender();
  useEffect(() => { installAudioLock(); purgeJobs(); startChunkQueue(); startAutoStock(); const t = setTimeout(() => checkResume(), 400); return () => clearTimeout(t); }, []);
  const Page = PAGES[scr];
  return (
    <>
      <Sidebar />
      <Header />
      <AnimatePresence mode="wait">
        <motion.main id="main" key={scr + nav} initial={{ opacity: 0, y: 12 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, y: -8 }} transition={{ duration: 0.22 }}><ErrorBoundary k={scr + nav}><Page /></ErrorBoundary></motion.main>
      </AnimatePresence>
      <PlayerBar />
      <AskTeacher />
      <Tabs />
      <Toast />
      <VoicePackBar />
      <SearchModal />
      <ConfirmDialog />
      <Celebrate />
      <TeacherFx />
      <WeekSheet />
      <NickModal />
      <LoginPrompt />
      <Drawer />
      <ExamDock />
    </>
  );
}

// Sau mỗi lần vẽ: cuộn trang khi được yêu cầu, và đặt con trỏ vào ô gõ chính (như bản cũ)
function useAfterRender() {
  useLayoutEffect(() => {
    const req = app.scrollReq;
    if (req) {
      app.scrollReq = null;
      scrollTo(0, 0);
      if (req !== 'top') { const el = document.getElementById(req); if (el) el.scrollIntoView({ block: 'start' }); }
    }
    const inp = document.querySelector<HTMLElement>('#main [data-autofocus]:not(:disabled)');
    if (inp && document.activeElement !== inp) inp.focus({ preventScroll: true });
  });
}
