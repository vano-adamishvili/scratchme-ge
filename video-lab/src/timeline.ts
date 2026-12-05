// ვიდეოს დროის ცხრილი (30 fps). ყველა ტექსტი/ხანგრძლივობა აქ და video.config.json-შია — კოდის შეცვლა არ სჭირდება.
import config from '../video.config.json';
import shots from '../public/captures/shots.json';

export const FPS = config.fps;
export const W = config.width;
export const H = config.height;
export const T = config.texts;
export const s = (sec: number) => Math.round(sec * FPS);

// სცენები [დასაწყისი, დასასრული] წამებში — prompt-ის მიხედვით, სულ 45 წმ
export const SCENES = {
  intro: [0, 4],
  bundle: [4, 9],
  travel: [9, 14],
  movies: [14, 19],
  others: [19, 24],
  checkout: [24, 34],
  delivery: [34, 40],
  reveal: [40, 45],
} as const;
export const DURATION = s(45);

export type Rect = { x: number; y: number; w: number; h: number };
export const SHOTS = (shots as any).shots as Record<string, { file: string; click?: Rect; card?: Rect; cards?: Rect[]; box?: Rect; total?: string; shipping?: string }>;
export const VIEW = (shots as any).viewport as { width: number; height: number; dpr: number };

// ეკრანზე გამოჩენის დრო თითოეული სუბტიტრისთვის (SRT-იც აქედან იწყობა)
export const CAPTIONS: { from: number; to: number; text: string; scene: keyof typeof SCENES }[] = [
  { from: 0.3, to: 2.4, text: T.s1a, scene: 'intro' },
  { from: 2.5, to: 4.0, text: T.s1b, scene: 'intro' },
  { from: 4.2, to: 9.0, text: T.s2, scene: 'bundle' },
  { from: 9.2, to: 14.0, text: config.picks[0].label, scene: 'travel' },
  { from: 12.2, to: 14.0, text: '1/3 შერჩეულია', scene: 'travel' },
  { from: 14.2, to: 19.0, text: config.picks[1].label, scene: 'movies' },
  { from: 17.2, to: 19.0, text: '2/3 შერჩეულია', scene: 'movies' },
  { from: 19.2, to: 22.3, text: T.s5a, scene: 'others' },
  { from: 22.3, to: 24.0, text: T.s5b, scene: 'others' },
  { from: 24.2, to: 31.3, text: T.s6a, scene: 'checkout' },
  { from: 31.6, to: 34.0, text: T.s6b, scene: 'checkout' },
  { from: 34.3, to: 36.6, text: T.s7a, scene: 'delivery' },
  { from: 36.8, to: 40.0, text: T.s7b, scene: 'delivery' },
  { from: 40.2, to: 45.0, text: T.s8main, scene: 'reveal' },
];

// ხმოვანი ეფექტების დრო (წამებში) — audio-timeline.json-იც აქედან იწყობა
export const SFX: { at: number; sound: 'whoosh' | 'click' | 'select' | 'success' | 'knock' | 'reveal'; volume: number }[] = [
  { at: 0.05, sound: 'whoosh', volume: 0.5 },
  { at: 2.45, sound: 'whoosh', volume: 0.45 },
  { at: 7.35, sound: 'click', volume: 0.9 },
  { at: 7.45, sound: 'select', volume: 0.6 },
  { at: 10.1, sound: 'click', volume: 0.9 },
  { at: 12.0, sound: 'click', volume: 0.9 },
  { at: 12.1, sound: 'select', volume: 0.6 },
  { at: 15.1, sound: 'click', volume: 0.9 },
  { at: 17.0, sound: 'click', volume: 0.9 },
  { at: 17.1, sound: 'select', volume: 0.6 },
  { at: 19.9, sound: 'click', volume: 0.9 },
  { at: 20.9, sound: 'click', volume: 0.9 },
  { at: 21.9, sound: 'click', volume: 0.9 },
  { at: 22.0, sound: 'select', volume: 0.6 },
  { at: 22.3, sound: 'success', volume: 0.5 },
  { at: 24.0, sound: 'whoosh', volume: 0.45 },
  { at: 30.9, sound: 'click', volume: 0.9 },
  { at: 31.6, sound: 'success', volume: 0.7 },
  { at: 34.0, sound: 'whoosh', volume: 0.4 },
  { at: 34.5, sound: 'knock', volume: 1 },
  { at: 40.0, sound: 'reveal', volume: 0.7 },
];

export const PRODUCTS_FILE = 'products.json';
export { config };
