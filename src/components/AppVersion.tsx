// Phiên bản app: mã commit + giờ build (giờ Việt Nam) — so với lần cập nhật mới nhất để biết web đã lên bản mới chưa
const vn = new Date(new Date(__APP_BUILT__).getTime() + 7 * 3600e3), z = (n: number) => String(n).padStart(2, '0');
const built = `${z(vn.getUTCHours())}:${z(vn.getUTCMinutes())} ${z(vn.getUTCDate())}/${z(vn.getUTCMonth() + 1)}`;
/** Số phiên bản dễ nhìn (v1.0 → v1.1 → v1.2…): tăng "version" trong package.json mỗi lần cập nhật lớn */
export const SEMVER = 'v' + __APP_SEMVER__.split('.').slice(0, 2).join('.');
export const APP_VERSION = `${SEMVER} · ${__APP_VER__} · ${built}`;
export function AppVersion({ className = 'app-ver' }: { className?: string }) {
  return <small className={className} title={APP_VERSION}>{APP_VERSION}</small>;
}

/** Nhãn nhỏ góc thẻ trình độ: chỉ số phiên bản (rê chuột xem mã + giờ cập nhật) */
export const VerTag = () => <small className="ver-tag" title={APP_VERSION}>{SEMVER}</small>;
