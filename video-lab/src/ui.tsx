// საერთო ვიზუალური ნაწილები: ბრენდის ფერები, შრიფტები, ტელეფონის ჩარჩო, საიტის კადრი კურსორით და ზუმით, სუბტიტრი.
import React from 'react';
import { AbsoluteFill, Img, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig, Easing, continueRender, delayRender } from 'remotion';
import { SHOTS, VIEW, s, type Rect } from './timeline';

export const C = {
  forest: '#28463D', forestDeep: '#1F3730', tint: '#E3ECE6', cream: '#F8F6F1', cream2: '#EFE9DD',
  text: '#252A27', muted: '#626B65', gold: '#C9A15A', goldTint: '#F3EBDC', terracotta: '#B4542F', white: '#FFFFFF',
};
export const FONT_HEAD = "'FiraGO', 'Noto Sans Georgian', sans-serif";
export const FONT_BODY = "'Noto Sans Georgian', sans-serif";

// შრიფტები ჩაიტვირთოს პირველ კადრამდე (ქართული ასოები სწორად რომ გამოჩნდეს)
let fontsLoaded = false;
export const Fonts: React.FC = () => {
  const [handle] = React.useState(() => (fontsLoaded ? null : delayRender('fonts')));
  React.useEffect(() => {
    if (!handle) return;
    const faces = [
      new FontFace('FiraGO', `url(${staticFile('fonts/firago-600.woff2')})`, { weight: '600' }),
      new FontFace('Noto Sans Georgian', `url(${staticFile('fonts/noto-georgian-400.woff2')})`, { weight: '400' }),
      new FontFace('Noto Sans Georgian', `url(${staticFile('fonts/noto-georgian-600.woff2')})`, { weight: '600' }),
    ];
    Promise.all(faces.map((f) => f.load().then((l) => document.fonts.add(l)))).then(() => { fontsLoaded = true; continueRender(handle); });
  }, [handle]);
  return null;
};

// ფონი: კრემისფერი, რბილი ფოთლოვანი ჩრდილებით (ჰეროს ფოტოს სტილში)
export const Backdrop: React.FC<{ tone?: 'cream' | 'forest' }> = ({ tone = 'cream' }) => {
  const f = useCurrentFrame();
  const bg = tone === 'forest' ? `radial-gradient(120% 80% at 30% 10%, #2F5247 0%, ${C.forestDeep} 70%)` : `radial-gradient(130% 90% at 20% 0%, #FFFDF8 0%, ${C.cream} 45%, ${C.cream2} 100%)`;
  return (
    <AbsoluteFill style={{ background: bg }}>
      {tone === 'cream' && (
        <AbsoluteFill style={{ opacity: 0.55 }}>
          <div style={{ position: 'absolute', left: -220, top: -160 + Math.sin(f / 70) * 18, width: 760, height: 760, borderRadius: '50%', background: 'radial-gradient(circle, rgba(201,161,90,.18), rgba(201,161,90,0) 65%)' }} />
          <div style={{ position: 'absolute', right: -260, bottom: -200 + Math.cos(f / 80) * 18, width: 880, height: 880, borderRadius: '50%', background: 'radial-gradient(circle, rgba(40,70,61,.14), rgba(40,70,61,0) 65%)' }} />
        </AbsoluteFill>
      )}
    </AbsoluteFill>
  );
};

// ტელეფონის ეკრანის ზომა/ადგილი ვიდეოში (საიტის კადრი 432 × 768 CSS px)
export const PHONE = { w: 700, x: (1080 - 700) / 2, y: 320 };
export const PHONE_H = Math.round(PHONE.w * (VIEW.height / VIEW.width));
export const K = PHONE.w / VIEW.width; // CSS px → ვიდეოს px

export const PhoneFrame: React.FC<{ children: React.ReactNode; scale?: number; y?: number; opacity?: number }> = ({ children, scale = 1, y = 0, opacity = 1 }) => (
  <div style={{ position: 'absolute', left: PHONE.x - 18, top: PHONE.y - 18 + y, width: PHONE.w + 36, height: PHONE_H + 36, borderRadius: 78, background: '#151917', boxShadow: '0 40px 90px -30px rgba(20,30,25,.55), 0 0 0 2px #2b302d inset', transform: `scale(${scale})`, transformOrigin: '50% 40%', opacity }}>
    <div style={{ position: 'absolute', left: 18, top: 18, width: PHONE.w, height: PHONE_H, borderRadius: 60, overflow: 'hidden', background: '#fff' }}>{children}</div>
  </div>
);

export type Beat = {
  shot: string;           // captures/<name>.png
  from: number; to: number; // წამებში (აბსოლუტური დრო)
  cursor?: { from?: { x: number; y: number }; to: Rect | { x: number; y: number }; arrive: number; click?: boolean };
  zoom?: { focus: Rect | { x: number; y: number }; scale: number; at: number; dur?: number };
  pan?: { y0: number; y1: number }; // CSS px ვერტიკალური გადაადგილება (მაღალი სურათებისთვის)
  overlay?: React.ReactNode;
};
const center = (r: Rect | { x: number; y: number }) => ('w' in r ? { x: r.x + r.w / 2, y: r.y + r.h / 2 } : r);

// ერთი საიტის კადრი ტელეფონში: ზუმი, კურსორი, კლიკის ტალღა. ყველაფერი CSS კოორდინატებით.
export const SiteBeat: React.FC<{ b: Beat; prevCursor?: { x: number; y: number } }> = ({ b, prevCursor }) => {
  const frame = useCurrentFrame();
  const t = frame / 30 + b.from; // აბსოლუტური წამი
  const fadeIn = interpolate(t, [b.from, b.from + 0.22], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  let z = 1, ox = VIEW.width / 2, oy = VIEW.height / 2;
  if (b.zoom) {
    const c = center(b.zoom.focus); ox = c.x; oy = c.y;
    z = interpolate(t, [b.zoom.at, b.zoom.at + (b.zoom.dur ?? 0.7)], [1, b.zoom.scale], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.bezier(0.33, 0, 0.2, 1) });
  }
  const panY = b.pan ? interpolate(t, [b.from, b.to], [b.pan.y0, b.pan.y1], { easing: Easing.inOut(Easing.cubic) }) : 0;
  let cursor: React.ReactNode = null;
  if (b.cursor) {
    const target = center(b.cursor.to);
    const start = b.cursor.from ?? prevCursor ?? { x: VIEW.width * 0.75, y: VIEW.height * 0.85 };
    const p = interpolate(t, [b.from + 0.1, b.cursor.arrive], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.bezier(0.45, 0, 0.2, 1) });
    // მცირე რკალი, რომ მოძრაობა ბუნებრივი იყოს
    const cx = start.x + (target.x - start.x) * p + Math.sin(p * Math.PI) * 14;
    const cy = start.y + (target.y - start.y) * p - Math.sin(p * Math.PI) * 22;
    const press = b.cursor.click ? interpolate(t, [b.cursor.arrive, b.cursor.arrive + 0.08, b.cursor.arrive + 0.2], [1, 0.82, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }) : 1;
    const rip = b.cursor.click ? interpolate(t, [b.cursor.arrive, b.cursor.arrive + 0.5], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }) : 0;
    cursor = (
      <>
        {b.cursor.click && t >= b.cursor.arrive && rip < 1 && (
          <div style={{ position: 'absolute', left: target.x - 28, top: target.y - 28, width: 56, height: 56, borderRadius: '50%', border: `3px solid ${C.gold}`, background: 'rgba(201,161,90,.18)', transform: `scale(${0.4 + rip * 1.4})`, opacity: 1 - rip }} />
        )}
        <svg width="30" height="38" viewBox="0 0 24 30" style={{ position: 'absolute', left: cx - 4, top: cy - 2, transform: `scale(${press})`, transformOrigin: '4px 2px', filter: 'drop-shadow(0 3px 4px rgba(0,0,0,.35))' }}>
          <path d="M3 2 L3 24 L9 18.5 L13 27 L17 25.2 L13 16.8 L21 16.8 Z" fill="#fff" stroke="#1d2420" strokeWidth="1.8" strokeLinejoin="round" />
        </svg>
      </>
    );
  }
  return (
    <AbsoluteFill style={{ opacity: fadeIn }}>
      <div style={{ position: 'absolute', left: 0, top: 0, width: VIEW.width, height: VIEW.height, transform: `scale(${K})`, transformOrigin: '0 0' }}>
        <div style={{ position: 'absolute', inset: 0, transform: `scale(${z})`, transformOrigin: `${ox}px ${oy}px` }}>
          <Img src={staticFile(SHOTS[b.shot]?.file ?? b.shot)} style={{ position: 'absolute', left: 0, top: -panY, width: VIEW.width, height: 'auto' }} />
          {b.overlay}
          {cursor}
        </div>
      </div>
    </AbsoluteFill>
  );
};

// სუბტიტრი/სათაური — ზედა უსაფრთხო ზონაში (Reels/TikTok-ის ინტერფეისი ქვემოთ და მარჯვნივაა)
export const Caption: React.FC<{ text: string; from: number; to: number; y?: number; size?: number; tone?: 'light' | 'dark' | 'gold'; sub?: string }> = ({ text, from, to, y = 150, size = 64, tone = 'dark', sub }) => {
  const frame = useCurrentFrame();
  const { fps } = useVideoConfig();
  const t = frame / fps;
  if (t < from - 0.05 || t > to + 0.05) return null;
  const inS = spring({ frame: frame - s(from), fps, config: { damping: 16, mass: 0.6 } });
  const out = interpolate(t, [to - 0.25, to], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const colors = tone === 'light' ? { bg: 'rgba(255,255,255,.94)', fg: C.text } : tone === 'gold' ? { bg: C.gold, fg: '#1f1a10' } : { bg: C.forest, fg: '#fff' };
  return (
    <div style={{ position: 'absolute', left: 60, right: 60, top: y, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 14, opacity: out, transform: `translateY(${(1 - inS) * 40}px) scale(${0.92 + inS * 0.08})` }}>
      <div style={{ background: colors.bg, color: colors.fg, fontFamily: FONT_HEAD, fontWeight: 600, fontSize: size, lineHeight: 1.18, padding: '22px 38px', borderRadius: 30, textAlign: 'center', boxShadow: '0 18px 40px -18px rgba(20,30,25,.45)', maxWidth: 960 }}>{text}</div>
      {sub && <div style={{ background: 'rgba(255,255,255,.95)', color: C.forest, fontFamily: FONT_BODY, fontWeight: 600, fontSize: 40, padding: '12px 26px', borderRadius: 999 }}>{sub}</div>}
    </div>
  );
};

export const posterStyle = (w: number): React.CSSProperties => ({ width: w, height: w * (2251 / 1600), objectFit: 'cover', borderRadius: 6, boxShadow: '0 24px 50px -18px rgba(20,25,22,.5), 0 2px 6px rgba(0,0,0,.15)', background: '#fff' });
