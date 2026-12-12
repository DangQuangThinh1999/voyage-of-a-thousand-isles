// Phiên bản app: mã commit + giờ build (giờ Việt Nam) — so với lần cập nhật mới nhất để biết web đã lên bản mới chưa
const vn = new Date(new Date(__APP_BUILT__).getTime() + 7 * 3600e3), z = (n: number) => String(n).padStart(2, '0');
const built = `${z(vn.getUTCHours())}:${z(vn.getUTCMinutes())} ${z(vn.getUTCDate())}/${z(vn.getUTCMonth() + 1)}`;
export const APP_VERSION = `${__APP_VER__} · ${built}`;
export function AppVersion({ className = 'app-ver' }: { className?: string }) {
  return <small className={className} title="Mã phiên bản · thời điểm cập nhật">v {APP_VERSION}</small>;
}
