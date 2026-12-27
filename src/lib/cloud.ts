// Đăng nhập Google + lưu tiến độ lên Firestore (tài liệu saves/{uid}).
// Không có cấu hình Firebase thì app vẫn chạy, chỉ lưu trên trình duyệt.
// Firebase được tải từ gstatic khi chạy (không đóng gói vào bản build).
import { CLOUD_CONFIG } from '../config';
import { clearKey, LOCKED } from './vault';
import type { Progress } from './progress';

export interface CloudUser { uid: string; email: string | null; displayName: string | null; photoURL: string | null }
interface Hooks { get: () => Progress; merge: (r: Progress) => void; changed: () => void }

/* eslint-disable @typescript-eslint/no-explicit-any */
const C = CLOUD_CONFIG;
const st: { ok: boolean; user: CloudUser | null; fb: any; timer: ReturnType<typeof setTimeout> | undefined; hooks: Hooks | null } =
  { ok: false, user: null, fb: null, timer: undefined, hooks: null };
/** đã biết chắc trạng thái đăng nhập (Firebase trả lời) */
let resolved = false;
let resolveReady: () => void = () => {};
/** Hoàn tất khi biết chắc trạng thái đăng nhập (hoặc Firebase không tải được) */
const readyP = new Promise<void>((r) => { resolveReady = r; });

const FB = 'https://www.gstatic.com/firebasejs/10.12.2/';
const load = (m: string): Promise<any> => import(/* @vite-ignore */ FB + m + '.js');

let started: Promise<void> | null = null;
/** Tải Firebase + nghe trạng thái đăng nhập (gọi sớm được, trước khi app có tiến độ) */
function start(): Promise<void> {
  return started ||= (async () => {
    if (!C.firebase) { resolveReady(); return; }
    try {
      const [app, auth, fs] = await Promise.all(['firebase-app', 'firebase-auth', 'firebase-firestore'].map(load));
      const a = app.initializeApp(C.firebase);
      st.fb = { auth, fs, au: auth.getAuth(a), db: fs.getFirestore(a) };
      st.ok = true;
      auth.onAuthStateChanged(st.fb.au, async (u: CloudUser | null) => {
        st.user = u; resolved = true; resolveReady();
        if (!st.hooks) return;
        if (u) await pull();
        st.hooks.changed();
      });
    } catch (e) { console.warn('Cloud init', e); resolveReady(); }
  })();
}

async function init(hooks: Hooks) {
  st.hooks = hooks;
  const was = resolved;
  await start();
  // Firebase đã trả lời trước khi app gắn vào (màn hình khoá đã chờ) → tự chạy phần sau đăng nhập
  if (was) { if (st.user) await pull(); hooks.changed(); }
}

async function signIn() {
  if (!st.ok) throw new Error('Chưa kết nối được máy chủ, thử lại sau');
  await st.fb.auth.signInWithPopup(st.fb.au, new st.fb.auth.GoogleAuthProvider());
}
async function signOut() {
  if (!st.ok) return;
  await push();
  await st.fb.auth.signOut(st.fb.au);
  // nội dung bài học khoá theo đăng nhập → đăng xuất là bỏ chìa khoá, về màn hình đăng nhập
  if (LOCKED) { clearKey(); location.reload(); }
}

async function pull() {
  const { fs, db } = st.fb;
  try {
    const d = await fs.getDoc(fs.doc(db, 'saves', st.user!.uid));
    if (d.exists() && d.data().app === 'english') st.hooks!.merge(JSON.parse(d.data().data));
    await push();
  } catch (e) { console.warn('Cloud pull', e); }
}

function schedulePush() {
  if (!st.user) return;
  clearTimeout(st.timer);
  st.timer = setTimeout(push, 4000);
}
async function push() {
  if (!st.user) return;
  clearTimeout(st.timer);
  const { fs, db } = st.fb;
  try {
    await fs.setDoc(fs.doc(db, 'saves', st.user.uid), { app: 'english', data: JSON.stringify(st.hooks!.get()), updated: fs.serverTimestamp() });
  } catch (e) { console.warn('Cloud push', e); }
}

export interface BoardEntry { uid: string; name: string; photo: string; words: number; xp: number; band: string; streak: number; card?: string; sk?: Record<string, number>; best?: number; days?: number }
/** Đăng thành tích của mình lên bảng xếp hạng (chỉ khi đã đăng nhập) */
async function publishBoard(e: Omit<BoardEntry, 'uid'>) {
  if (!st.user) return;
  const { fs, db } = st.fb;
  try { await fs.setDoc(fs.doc(db, 'board', st.user.uid), { ...e, updated: fs.serverTimestamp() }); }
  catch {
    // Quy tắc Firestore cũ chưa nhận thông tin thẻ profile (card, sk, best, days) → lưu phần cơ bản
    const { name, photo, words, xp, band, streak } = e;
    await fs.setDoc(fs.doc(db, 'board', st.user.uid), { name, photo, words, xp, band, streak, updated: fs.serverTimestamp() });
  }
}
/** Top người học nhiều từ nhất */
async function readBoard(): Promise<BoardEntry[]> {
  if (!st.ok) throw new Error('offline');
  const { fs, db } = st.fb;
  const snap = await fs.getDocs(fs.query(fs.collection(db, 'board'), fs.orderBy('words', 'desc'), fs.limit(30)));
  return snap.docs.map((d: any) => ({ uid: d.id, ...d.data() }));
}

export const Cloud = {
  publishBoard, readBoard,
  start, init, signIn, signOut, schedulePush, push,
  get user() { return st.user; },
  /** Firebase đã trả lời trạng thái đăng nhập (đã đăng nhập hoặc chắc chắn chưa) */
  get resolved() { return resolved; },
  /** Chờ Firebase xác nhận đăng nhập (tối đa ms mili-giây) */
  ready(ms = 8000): Promise<void> { return Promise.race([readyP, new Promise<void>((r) => setTimeout(r, ms))]); },
  /** Vé đăng nhập (Firebase ID token) gửi kèm khi gọi AI để máy chủ đếm lượt theo người */
  async token(): Promise<string | null> { try { return st.ok && st.fb.au.currentUser ? await st.fb.au.currentUser.getIdToken() : null; } catch { return null; } },
  get configured() { return !!C.firebase; },
};
