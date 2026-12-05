// SCRATCHME.GE — 45 წამიანი Reel (1080 × 1920, 30 fps).
// საიტის კადრები რეალურია (scripts/capture.mjs), პროდუქტის ფოტოები — საიტის ფოტოები; ტექსტები video.config.json-შია.
import React from 'react';
import { AbsoluteFill, Audio, Img, OffthreadVideo, Sequence, getStaticFiles, interpolate, spring, staticFile, useCurrentFrame, useVideoConfig, Easing } from 'remotion';
import { CAPTIONS, SFX, SHOTS, SCENES, T, config, s } from './timeline';
import { Backdrop, Beat, C, Caption, FONT_BODY, FONT_HEAD, Fonts, K, PHONE, PHONE_H, PhoneFrame, SiteBeat, posterStyle } from './ui';
import products from '../public/products.json';

type P = Record<string, { slug: string; title: string; price: number; images: string[] }>;
const PR = products as unknown as P;
const picks = config.picks.map((p) => PR[p.slug]);
const tray = SHOTS['04c-watch-picked']?.slots ?? [];
const slot = (i: number) => tray[Math.min(i, tray.length - 1)] ?? { x: 140 + i * 48, y: 703, w: 40, h: 46 };

export type PromoProps = { music: boolean; voice: boolean; sfx: boolean };
const has = (name: string) => getStaticFiles().some((f) => f.name === name);

// ───────── ხმა ─────────
const Sound: React.FC<PromoProps> = ({ music, voice, sfx }) => {
  const sfxFile = (n: string) => (has(`assets/sfx-${n}.mp3`) ? `assets/sfx-${n}.mp3` : `audio/placeholder/${n}.wav`);
  const musicFile = has('assets/background-music.mp3') ? 'assets/background-music.mp3' : has('audio/placeholder/music.wav') ? 'audio/placeholder/music.wav' : null;
  const knock = has('assets/door-knock.mp3') ? 'assets/door-knock.mp3' : has('assets/doorbell.mp3') ? 'assets/doorbell.mp3' : null;
  const voiceOn = voice && has('assets/voiceover-ka.mp3');
  return (
    <>
      {music && musicFile && (
        <Audio src={staticFile(musicFile)} volume={(f) => {
          const t = f / 30;
          const base = voiceOn ? 0.22 : 0.5;
          // მიწოდების სცენაზე მუსიკა ჩუმდება (კაკუნი რომ გაისმას), ბოლოს ისევ მატულობს
          const duck = interpolate(t, [33.6, 34.3, 36.6, 37.6], [1, 0.15, 0.15, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
          const fade = interpolate(t, [0, 0.6, 43.8, 45], [0, 1, 1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
          return base * duck * fade;
        }} />
      )}
      {voiceOn && <Audio src={staticFile('assets/voiceover-ka.mp3')} volume={1} />}
      {sfx && SFX.map((e, i) => (
        <Sequence key={i} from={s(e.at)} durationInFrames={s(3)}>
          <Audio src={staticFile(e.sound === 'knock' && knock ? knock : sfxFile(e.sound))} volume={e.volume} />
        </Sequence>
      ))}
    </>
  );
};

// ───────── 1. შესავალი: რეალური პოსტერების მონტაჟი → მთავარი გვერდი ─────────
const POS = [
  { x: 70, y: 380, r: -9, w: 330 }, { x: 660, y: 330, r: 7, w: 340 }, { x: 380, y: 250, r: -2, w: 320 },
  { x: 40, y: 930, r: 6, w: 320 }, { x: 700, y: 900, r: -6, w: 330 }, { x: 360, y: 760, r: 3, w: 380 }, { x: 330, y: 1290, r: -4, w: 350 },
];
const Intro: React.FC = () => {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig(); const t = frame / fps;
  const out = interpolate(t, [2.2, 2.8], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.in(Easing.cubic) });
  const phoneIn = spring({ frame: frame - s(2.35), fps, config: { damping: 18, mass: 0.8 } });
  return (
    <AbsoluteFill>
      <Backdrop />
      <AbsoluteFill style={{ perspective: 1600 }}>
        {config.intro.map((slug, i) => {
          const p = PR[slug]; const pos = POS[i % POS.length];
          const sp = spring({ frame: frame - i * 4, fps, config: { damping: 14, mass: 0.7 } });
          const drift = t * (i % 2 ? 10 : -10);
          return (
            <div key={slug} style={{ position: 'absolute', left: pos.x, top: pos.y + drift, opacity: sp * (1 - out), transform: `translateZ(${(1 - sp) * -600 + out * 500}px) rotate(${pos.r * sp}deg) scale(${0.7 + sp * 0.3 + out * 0.4})`, filter: `blur(${out * 6}px)` }}>
              <Img src={staticFile(p.images[0])} style={posterStyle(pos.w)} />
            </div>
          );
        })}
      </AbsoluteFill>
      {t > 2.2 && (
        <div style={{ position: 'absolute', inset: 0, transform: `translateY(${(1 - phoneIn) * 900}px)` }}>
          <PhoneFrame>
            <SiteBeat b={{ shot: '01-home', from: 0, to: 2 }} />
          </PhoneFrame>
        </div>
      )}
    </AbsoluteFill>
  );
};

// ───────── საიტის სცენები (ნაკრები, კატეგორიები, კალათა) ─────────
const card3 = SHOTS['02-bundles'].click!; // 3-პოსტერიანის ბარათი
const btn3 = { x: card3.x + card3.w / 2, y: card3.y + card3.h - 40 };
const pickBeats = (i: number, t0: number): Beat[] => {
  const cat = config.picks[i].category; const n = `0${3 + i}`;
  const list = SHOTS[`${n}b-${cat}-list`]; const sl = slot(i);
  const img = PR[config.picks[i].slug].images[0];
  return [
    { shot: `${n}a-${cat}-before`, from: t0, to: t0 + 1.6, cursor: { to: SHOTS[`${n}a-${cat}-before`].click!, arrive: t0 + 1.1, click: true } },
    { shot: `${n}b-${cat}-list`, from: t0 + 1.6, to: t0 + 3.6, zoom: { focus: list.card!, scale: 1.16, at: t0 + 1.7, dur: 0.8 }, cursor: { from: { x: 300, y: 120 }, to: list.click!, arrive: t0 + 3.0, click: true } },
    { shot: `${n}c-${cat}-picked`, from: t0 + 3.6, to: t0 + 5, overlay: <FlyThumb img={img} from={list.card!} to={sl} t0={t0 + 3.6} /> },
  ];
};
// არჩეული პოსტერის მინიატურა ბარათიდან ქვედა ზოლის უჯრამდე მიფრინავს
const FlyThumb: React.FC<{ img: string; from: { x: number; y: number; w: number; h: number }; to: { x: number; y: number; w: number; h: number }; t0: number }> = ({ img, from, to, t0 }) => {
  const frame = useCurrentFrame(); const t = frame / 30 + t0;
  const p = interpolate(t, [t0, t0 + 0.65], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.bezier(0.5, 0, 0.2, 1) });
  const sx = from.x + 14, sy = from.y + 14, sw = from.w - 28;
  const x = sx + (to.x - sx) * p, y = sy + (to.y - sy) * p - Math.sin(p * Math.PI) * 120, w = sw + (to.w - sw) * p;
  const ring = interpolate(t, [t0 + 0.6, t0 + 1.1], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <>
      {p < 1 && <Img src={staticFile(img)} style={{ position: 'absolute', left: x, top: y, width: w, height: w * 1.41, objectFit: 'cover', borderRadius: 4, boxShadow: '0 10px 24px rgba(0,0,0,.35)' }} />}
      {ring > 0 && ring < 1 && <div style={{ position: 'absolute', left: to.x - 8, top: to.y - 8, width: to.w + 16, height: to.h + 16, borderRadius: 10, border: `3px solid ${C.gold}`, opacity: 1 - ring, transform: `scale(${1 + ring * 0.5})` }} />}
    </>
  );
};

// ნაკრებები: სამივე ბარათი რიგრიგობით, შემდეგ 3-პოსტერიანის არჩევა
const BundleCards: React.FC<{ t0: number }> = ({ t0 }) => {
  const frame = useCurrentFrame(); const t = frame / 30 + t0;
  const box = SHOTS['02-bundle-cards'].box!; const cards = SHOTS['02-bundle-cards'].cards!;
  // ბარათების სურათი (392 CSS px სიგანე) ტელეფონში მოძრაობს ზემოდან ქვემოთ
  const imgH = (box.h / box.w) * 392;
  const pan = interpolate(t, [t0 + 0.2, t0 + 2.4], [0, Math.max(0, imgH - 720)], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.cubic) });
  const order = [...cards].sort((a, b) => a.y - b.y);
  const active = Math.min(2, Math.floor(interpolate(t, [t0 + 0.2, t0 + 2.4], [0, 3], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' })));
  return (
    <div style={{ position: 'absolute', inset: 0, background: C.cream }}>
      <div style={{ position: 'absolute', left: 0, top: 0, width: 432, height: 768, transform: `scale(${K})`, transformOrigin: '0 0' }}>
      <div style={{ position: 'absolute', left: 20, top: 24 - pan, width: 392 }}>
        <Img src={staticFile('captures/02-bundle-cards.png')} style={{ width: 392, height: 'auto', display: 'block' }} />
        {order.map((c, i) => i === active && (
          <div key={i} style={{ position: 'absolute', left: -6, top: c.y - box.y - 6, width: c.w + 12, height: c.h + 12, borderRadius: 24, border: `4px solid ${C.gold}`, boxShadow: '0 0 0 6px rgba(201,161,90,.25)' }} />
        ))}
      </div>
      </div>
    </div>
  );
};

// კალათის ფორმის „ჩაწერა“: შევსებული კადრი ველ-ველ იხსნება (მარცხნიდან მარჯვნივ, როგორც ტექსტის აკრეფა)
const Typing: React.FC<{ t0: number }> = ({ t0 }) => {
  const frame = useCurrentFrame(); const t = frame / 30 + t0;
  const fields = SHOTS['06c-form-filled'].fields!;
  return (
    <>
      {fields.map((f, i) => {
        const p = interpolate(t, [t0 + 0.55 + i * 0.75, t0 + 1.05 + i * 0.75], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
        return (
          <div key={i} style={{ position: 'absolute', left: f.x, top: f.y, width: f.w * p, height: f.h, overflow: 'hidden' }}>
            <Img src={staticFile('captures/06c-form-filled.png')} style={{ position: 'absolute', left: -f.x, top: -f.y, width: 432, height: 'auto' }} />
          </div>
        );
      })}
    </>
  );
};
const TypingCursor: React.FC<{ t0: number }> = ({ t0 }) => {
  const frame = useCurrentFrame(); const t = frame / 30 + t0;
  const fields = SHOTS['06c-form-filled'].fields!;
  const i = Math.max(0, Math.min(fields.length - 1, Math.floor((t - t0 - 0.3) / 0.75)));
  const f = fields[i]; const prev = fields[Math.max(0, i - 1)];
  const p = interpolate(t - t0 - 0.3 - i * 0.75, [0, 0.25], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const x = prev.x + 60 + (f.x + 60 - prev.x - 60) * p, y = prev.y + f.h / 2 + (f.y - prev.y) * p;
  return (
    <svg width="30" height="38" viewBox="0 0 24 30" style={{ position: 'absolute', left: x, top: y, filter: 'drop-shadow(0 3px 4px rgba(0,0,0,.35))' }}>
      <path d="M3 2 L3 24 L9 18.5 L13 27 L17 25.2 L13 16.8 L21 16.8 Z" fill="#fff" stroke="#1d2420" strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  );
};

// „შეკვეთა მიღებულია“ — ✓ ნიშანი
const Success: React.FC<{ t0: number }> = ({ t0 }) => {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig();
  const sp = spring({ frame: frame - s(0.15), fps, config: { damping: 11, mass: 0.6 } });
  const ring = interpolate(frame / fps, [0.15, 0.9], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <div style={{ position: 'absolute', left: 216 - 70, top: 520, width: 140, height: 140 }}>
      <div style={{ position: 'absolute', inset: 0, borderRadius: '50%', border: `4px solid ${C.forest}`, transform: `scale(${1 + ring * 0.9})`, opacity: 1 - ring }} />
      <div style={{ position: 'absolute', inset: 0, borderRadius: '50%', background: C.forest, transform: `scale(${sp})`, display: 'grid', placeItems: 'center', boxShadow: '0 12px 30px rgba(40,70,61,.4)' }}>
        <svg width="70" height="70" viewBox="0 0 24 24"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="#fff" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="24" strokeDashoffset={24 * (1 - Math.min(1, sp))} /></svg>
      </div>
    </div>
  );
};

const siteBeats = (): Beat[] => [
  // 2. ნაკრები (4–9)
  { shot: '02-bundle-cards', from: 4.0, to: 6.6 },
  { shot: '02-bundles', from: 6.6, to: 9.0, zoom: { focus: card3, scale: 1.1, at: 6.7, dur: 0.6 }, cursor: { from: { x: 330, y: 700 }, to: btn3, arrive: 7.35, click: true } },
  // 3–4. მოგზაურობა (9–14), ფილმები (14–19)
  ...pickBeats(0, 9),
  ...pickBeats(1, 14),
  // 5. სხვა კატეგორიები (19–24): წიგნები → ბავშვები → არჩევა
  { shot: '05a-kids-before', from: 19.0, to: 20.0, cursor: { from: { x: 300, y: 300 }, to: SHOTS['05r-read-browse'].click!, arrive: 19.9, click: true } },
  { shot: '05r-read-browse', from: 20.0, to: 21.0, cursor: { from: center(SHOTS['05r-read-browse'].click!), to: SHOTS['05a2-kids-before'].click!, arrive: 20.9, click: true } },
  { shot: '05b-kids-list', from: 21.0, to: 22.1, cursor: { from: center(SHOTS['05a2-kids-before'].click!), to: SHOTS['05b-kids-list'].click!, arrive: 21.9, click: true } },
  { shot: '05c-kids-picked', from: 22.1, to: 24.0, overlay: <FlyThumb img={PR[config.picks[2].slug].images[0]} from={SHOTS['05b-kids-list'].card!} to={slot(2)} t0={22.1} /> },
  // 6. კალათა და შეკვეთა (24–34)
  { shot: '06a-cart', from: 24.0, to: 26.6, zoom: { focus: SHOTS['06a-cart'].sum!, scale: 1.08, at: 24.3, dur: 0.8 }, overlay: <FreeRing t0={24.0} /> },
  { shot: '06b-form-empty', from: 26.6, to: 30.3, overlay: <><Typing t0={26.6} /><TypingCursor t0={26.6} /></> },
  { shot: '06d-submit', from: 30.3, to: 31.5, cursor: { from: { x: 300, y: 600 }, to: SHOTS['06d-submit'].click!, arrive: 30.9, click: true } },
  { shot: '06e-done', from: 31.5, to: 34.0, overlay: <Success t0={31.5} /> },
];
function center(r: { x: number; y: number; w: number; h: number }) { return { x: r.x + r.w / 2, y: r.y + r.h / 2 }; }

// კალათაში „მიწოდება — უფასო“ ხაზის გამოკვეთა
const FreeRing: React.FC<{ t0: number }> = ({ t0 }) => {
  const frame = useCurrentFrame(); const t = frame / 30 + t0;
  const sum = SHOTS['06a-cart'].sum!;
  const p = interpolate(t, [t0 + 1.0, t0 + 1.4], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  // ჯამის ბლოკში მეორე ხაზი — მიტანა (ფოტოზე ~ sum.y + 116)
  return <div style={{ position: 'absolute', left: sum.x + 12, top: sum.y + 102, width: sum.w - 24, height: 46, borderRadius: 12, border: `3px solid ${C.gold}`, opacity: p, boxShadow: '0 0 0 5px rgba(201,161,90,.22)' }} />;
};

const SiteScenes: React.FC = () => {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig(); const t = frame / fps;
  // შესავლის ტელეფონი იგივე ადგილზე რჩება; მიწოდების სცენამდე ოდნავ პატარავდება და ქრება
  const out = interpolate(t, [33.6, 34.1], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  const pop = interpolate(t, [7.3, 7.5, 7.8], [1, 1.02, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <AbsoluteFill style={{ opacity: out }}>
      <Backdrop />
      <PhoneFrame scale={pop}>
        <SiteBeat b={{ shot: '01-home', from: 3.9, to: 4.2 }} />
        {siteBeats().map((b, i) => (
          <Sequence key={i} from={s(b.from)} durationInFrames={s(b.to - b.from) + 6}>
            {b.shot === '02-bundle-cards' ? <BundleCards t0={b.from} /> : <SiteBeat b={b} />}
          </Sequence>
        ))}
      </PhoneFrame>
      <ThreeReady />
    </AbsoluteFill>
  );
};

// „3/3 — ნაკრები მზადაა!“ — სამი არჩეული პოსტერი ერთად, რეალური სახელებით
const ThreeReady: React.FC = () => {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig(); const t = frame / fps;
  if (t < 22.5 || t > 24.1) return null;
  const sp = spring({ frame: frame - s(22.5), fps, config: { damping: 15 } });
  const out = interpolate(t, [23.8, 24.1], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
  return (
    <div style={{ position: 'absolute', left: 70, right: 70, top: 640, padding: '34px 26px 30px', background: 'rgba(255,255,255,.97)', borderRadius: 36, boxShadow: '0 30px 70px -25px rgba(20,30,25,.55)', opacity: out * sp, transform: `translateY(${(1 - sp) * 80}px)`, display: 'flex', justifyContent: 'space-between', gap: 16 }}>
      {picks.map((p, i) => (
        <div key={p.slug} style={{ width: 280, textAlign: 'center', transform: `translateY(${(1 - spring({ frame: frame - s(22.6) - i * 3, fps })) * 40}px)` }}>
          <Img src={staticFile(p.images[0])} style={{ ...posterStyle(250), margin: '0 auto' }} />
          <div style={{ marginTop: 16, fontFamily: FONT_BODY, fontWeight: 600, fontSize: 28, lineHeight: 1.25, color: C.text }}>{p.title}</div>
        </div>
      ))}
    </div>
  );
};

// ───────── 7. მიწოდება: 2D ანიმაცია (კარი, კაკუნი, თეთრი პაკეტი) ან assets/delivery.mp4 ─────────
const Delivery: React.FC = () => {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig(); const t = frame / fps + 34;
  const local = frame / fps;
  const appear = interpolate(local, [0, 0.4], [0, 1], { extrapolateRight: 'clamp' });
  if (has('assets/delivery.mp4')) {
    return (
      <AbsoluteFill style={{ background: '#000', opacity: appear }}>
        <OffthreadVideo src={staticFile('assets/delivery.mp4')} muted style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
      </AbsoluteFill>
    );
  }
  const knocks = [34.5, 34.85, 35.2];
  const shake = knocks.reduce((a, k) => a + (t >= k && t < k + 0.18 ? Math.sin((t - k) * 90) * 6 * (1 - (t - k) / 0.18) : 0), 0);
  const open = interpolate(t, [36.3, 37.1], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp', easing: Easing.inOut(Easing.cubic) });
  const bag = spring({ frame: frame - s(36.9 - 34), fps, config: { damping: 16, mass: 0.9 } });
  const posters = spring({ frame: frame - s(38.0 - 34), fps, config: { damping: 14 } });
  const doorW = 600, doorH = 1080, dx = (1080 - doorW) / 2, dy = 420;
  return (
    <AbsoluteFill style={{ opacity: appear }}>
      <AbsoluteFill style={{ background: 'linear-gradient(#EFE7DA, #E4D9C7)' }} />
      {/* იატაკი */}
      <div style={{ position: 'absolute', left: 0, right: 0, top: dy + doorH, bottom: 0, background: 'linear-gradient(#B98E62, #9C7350)' }} />
      {/* კარის ჩარჩო და გარეთა სინათლე */}
      <div style={{ position: 'absolute', left: dx - 30, top: dy - 30, width: doorW + 60, height: doorH + 30, background: '#F7F2EA', borderRadius: '10px 10px 0 0', boxShadow: 'inset 0 0 0 6px #E6DCCB' }} />
      <div style={{ position: 'absolute', left: dx, top: dy, width: doorW, height: doorH, background: 'linear-gradient(#FFF7E6, #FFE7B8)', overflow: 'hidden' }}>
        <div style={{ position: 'absolute', inset: 0, background: 'radial-gradient(60% 50% at 50% 30%, rgba(255,255,255,.9), rgba(255,255,255,0))', opacity: open }} />
      </div>
      {/* კარი */}
      <div style={{ position: 'absolute', left: dx, top: dy, width: doorW, height: doorH, perspective: 2000, zIndex: 1, opacity: interpolate(t, [36.85, 37.15], [1, 0], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' }) }}>
        <div style={{ position: 'absolute', inset: 0, transformOrigin: '0% 50%', transform: `translateX(${shake}px) rotateY(${-open * 78}deg)`, background: 'linear-gradient(90deg, #7A4E33, #8C5B3C 50%, #7A4E33)', borderRadius: 6, boxShadow: '0 20px 40px rgba(60,35,20,.35)' }}>
          {[[60, 80, 480, 400], [60, 560, 480, 440]].map(([x, y, w, h], i) => (
            <div key={i} style={{ position: 'absolute', left: x, top: y, width: w, height: h, borderRadius: 8, boxShadow: 'inset 0 0 0 10px rgba(0,0,0,.12), inset 0 0 0 12px rgba(255,255,255,.06)' }} />
          ))}
          <div style={{ position: 'absolute', right: 50, top: 540, width: 26, height: 26, borderRadius: '50%', background: 'radial-gradient(circle at 35% 35%, #F6E3A8, #B98B32)' }} />
        </div>
      </div>
      {/* კაკუნის ტალღები */}
      {knocks.map((k, i) => {
        const p = interpolate(t, [k, k + 0.45], [0, 1], { extrapolateLeft: 'clamp', extrapolateRight: 'clamp' });
        return p > 0 && p < 1 ? <div key={i} style={{ position: 'absolute', left: 540 - 60 + (i - 1) * 90, top: 900 - 60, width: 120, height: 120, borderRadius: '50%', border: '5px solid rgba(255,255,255,.85)', transform: `scale(${0.5 + p})`, opacity: 1 - p }} /> : null;
      })}
      {/* თეთრი გაუმჭვირვალე პაკეტი (პოსტერები ბრტყლად) */}
      {t > 36.9 && (
        <div style={{ position: 'absolute', zIndex: 5, left: 540 - 300, top: 760, width: 600, height: 780, transform: `translateY(${(1 - bag) * 420}px) scale(${0.55 + bag * 0.45}) rotate(${(1 - bag) * -6}deg)`, transformOrigin: '50% 100%' }}>
          {picks.map((p, i) => (
            <Img key={p.slug} src={staticFile(p.images[0])} style={{ position: 'absolute', left: 120 + (i - 1) * 120, top: 60 - posters * 330, width: 360, height: 507, objectFit: 'cover', borderRadius: 4, transform: `rotate(${(i - 1) * 9 * posters}deg)`, boxShadow: '0 16px 30px rgba(0,0,0,.3)', opacity: posters > 0.02 ? 1 : 0 }} />
          ))}
          <div style={{ position: 'absolute', inset: 0, background: 'linear-gradient(160deg, #FFFFFF, #F1F1EE)', borderRadius: 18, boxShadow: '0 40px 70px -20px rgba(40,30,20,.45), inset 0 0 0 2px rgba(0,0,0,.04)' }}>
            <div style={{ position: 'absolute', left: 0, right: 0, top: 70, height: 2, background: 'rgba(0,0,0,.06)' }} />
          </div>
        </div>
      )}
    </AbsoluteFill>
  );
};

// ───────── 8. ბრენდის ფინალი ─────────
const Reveal: React.FC = () => {
  const frame = useCurrentFrame(); const { fps } = useVideoConfig(); const t = frame / fps + 40;
  const sp = (d: number) => spring({ frame: frame - s(d), fps, config: { damping: 15, mass: 0.7 } });
  return (
    <AbsoluteFill>
      <Backdrop tone="forest" />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 150, display: 'flex', justifyContent: 'center', transform: `scale(${sp(0.1)})` }}>
        <div style={{ background: '#fff', borderRadius: 26, padding: '22px 36px' }}><Img src={staticFile('logo.webp')} style={{ height: 92, width: 'auto' }} /></div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 380, height: 640 }}>
        {picks.map((p, i) => {
          const k = sp(0.25 + i * 0.12);
          return (
            <div key={p.slug} style={{ position: 'absolute', left: 540 - 175 + (i - 1) * 300 * k, top: 40 + Math.abs(i - 1) * 40, transform: `rotate(${(i - 1) * 8 * k}deg) translateY(${(1 - k) * 300}px) scale(${i === 1 ? 1.08 : 0.94})`, opacity: k, zIndex: i === 1 ? 2 : 1 }}>
              <Img src={staticFile(p.images[1] ?? p.images[0])} style={posterStyle(350)} />
            </div>
          );
        })}
      </div>
      <div style={{ position: 'absolute', left: 60, right: 60, top: 1130, textAlign: 'center', fontFamily: FONT_HEAD, fontWeight: 600, color: '#fff', fontSize: 82, lineHeight: 1.1, opacity: sp(0.7), transform: `translateY(${(1 - sp(0.7)) * 40}px)` }}>{T.s8main}</div>
      {config.bundle.freeShipping && (
        <div style={{ position: 'absolute', left: 0, right: 0, top: 1255, display: 'flex', justifyContent: 'center', opacity: sp(1.0) }}>
          <div style={{ background: C.gold, color: '#1f1a10', fontFamily: FONT_HEAD, fontWeight: 600, fontSize: 46, padding: '14px 34px', borderRadius: 999 }}>{T.free} <span style={{ fontFamily: FONT_BODY, fontSize: 32 }}>· {config.bundle.size} პოსტერიდან</span></div>
        </div>
      )}
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1380, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 24, opacity: sp(1.4), transform: `scale(${0.9 + sp(1.4) * 0.1})` }}>
        <div style={{ background: '#fff', color: C.forest, fontFamily: FONT_HEAD, fontWeight: 600, fontSize: 50, padding: '24px 44px', borderRadius: 22, boxShadow: '0 18px 40px -12px rgba(0,0,0,.4)' }}>{T.cta}</div>
        <div style={{ color: '#fff', fontFamily: FONT_HEAD, fontWeight: 600, fontSize: 64, letterSpacing: 1 }}>{T.url}</div>
      </div>
    </AbsoluteFill>
  );
};

// ───────── მთლიანი ვიდეო ─────────
export const Promo: React.FC<PromoProps> = (props) => {
  const sec = (k: keyof typeof SCENES) => ({ from: s(SCENES[k][0]), durationInFrames: s(SCENES[k][1] - SCENES[k][0]) });
  return (
    <AbsoluteFill style={{ background: C.cream }}>
      <Fonts />
      <Sequence {...sec('intro')} durationInFrames={s(4.3)}><Intro /></Sequence>
      <Sequence from={s(4)} durationInFrames={s(30.2)}><AbsoluteFill><SiteScenesShifted /></AbsoluteFill></Sequence>
      <Sequence {...sec('delivery')}><Delivery /></Sequence>
      <Sequence {...sec('reveal')}><Reveal /></Sequence>
      {CAPTIONS.map((c, i) => (
        <Caption key={i} text={c.text} from={c.from} to={c.to}
          y={c.scene === 'reveal' ? -999 : c.text.includes('/3') ? 1180 : c.scene === 'delivery' ? 200 : 140}
          tone={c.text.includes('/3') || c.text === T.s6b ? 'gold' : 'dark'} size={c.text.length > 26 ? 56 : 64} />
      ))}
      {/* მიწოდების სცენაზე „მიწოდება უფასოა!“ — მხოლოდ თუ არჩეულ ნაკრებს მართლა აქვს */}
      <Caption text={config.bundle.freeShipping ? T.free : 'მიწოდება 5 ₾'} from={38.3} to={40} y={380} tone="gold" size={60} />
      <Sound {...props} />
    </AbsoluteFill>
  );
};
// SiteScenes აბსოლუტურ დროს ითვლის — Sequence-ის 4 წამის წანაცვლება ვაბრუნებთ
const SiteScenesShifted: React.FC = () => <Sequence from={-s(4)} layout="none"><SiteScenes /></Sequence>;
