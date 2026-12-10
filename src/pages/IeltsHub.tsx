// 📝 Trang Đề IELTS: 2 tab — Luyện từng phần (nghe lại thoải mái) và 🏁 Thi thử đầy đủ (nghe 1 lần, tính band)
import { lazy, Suspense } from 'react';
import { Pills } from '../components/ui';
import { LoadBar } from '../components/Progress';
import { useRouteParam } from '../lib/route';
const IeltsTest = lazy(() => import('./IeltsTest'));
const FullMock = lazy(() => import('./FullMock'));

export default function IeltsHub() {
  const [t, setT] = useRouteParam<'parts' | 'mock'>('t', 'parts');
  return (
    <>
      <Pills id="ielts-hub" value={t} onChange={setT} items={[['parts', '📝 Luyện từng phần (nghe lại thoải mái)'], ['mock', '🏁 Thi thử đầy đủ (như thi thật)']]} />
      <Suspense fallback={<LoadBar label="Đang mở" est={1} />}>{t === 'mock' ? <FullMock /> : <IeltsTest />}</Suspense>
    </>
  );
}
