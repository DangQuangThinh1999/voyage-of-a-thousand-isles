/** Bảng quy đổi điểm thô /40 → band chính thức (IELTS): Listening và Academic Reading KHÁC nhau. Dưới band 4 IELTS không công bố → ước lượng. */
export const BAND_L: [number, number][] = [[39, 9], [37, 8.5], [35, 8], [32, 7.5], [30, 7], [26, 6.5], [23, 6], [18, 5.5], [16, 5], [13, 4.5], [10, 4], [8, 3.5], [6, 3], [4, 2.5], [3, 2], [2, 1.5], [1, 1], [0, 0]];
export const BAND_R: [number, number][] = [[39, 9], [37, 8.5], [35, 8], [33, 7.5], [30, 7], [27, 6.5], [23, 6], [19, 5.5], [15, 5], [13, 4.5], [10, 4], [8, 3.5], [6, 3], [4, 2.5], [3, 2], [2, 1.5], [1, 1], [0, 0]];
/** sk = 'L' (Listening) | 'R' (Academic Reading) */
export const bandOf = (ok: number, n: number, sk: string = 'L') => { const raw = Math.round((ok / Math.max(1, n)) * 40); return (sk[0] === 'R' ? BAND_R : BAND_L).find(([r]) => raw >= r)![1]; };
