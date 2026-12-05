// Reel-ის ყდა (1080 × 1920): სამი რეალური პოსტერი, ლოგო, სათაური — ტექსტი ზედა/შუა უსაფრთხო ზონაში
import React from 'react';
import { AbsoluteFill, Img, staticFile } from 'remotion';
import { Backdrop, C, FONT_HEAD, FONT_BODY, Fonts, posterStyle } from './ui';
import { config, T } from './timeline';
import products from '../public/products.json';
const PR = products as any;
export const Cover: React.FC = () => {
  const picks = config.picks.map((p) => PR[p.slug]);
  return (
    <AbsoluteFill>
      <Fonts />
      <Backdrop />
      <div style={{ position: 'absolute', left: 0, right: 0, top: 170, display: 'flex', justifyContent: 'center' }}><Img src={staticFile('logo.webp')} style={{ height: 96, width: 'auto' }} /></div>
      <div style={{ position: 'absolute', left: 70, right: 70, top: 330, textAlign: 'center', fontFamily: FONT_HEAD, fontWeight: 600, fontSize: 96, lineHeight: 1.08, color: C.text }}>{T.s1b}</div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 590, display: 'flex', justifyContent: 'center' }}>
        <div style={{ background: C.forest, color: '#fff', fontFamily: FONT_BODY, fontWeight: 600, fontSize: 42, padding: '14px 32px', borderRadius: 999 }}>
          {config.bundles.map((b) => `${b.size} — ${b.price} ₾`).join('  ·  ')}
        </div>
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 760, height: 700 }}>
        {picks.map((p: any, i: number) => (
          <div key={p.slug} style={{ position: 'absolute', left: 540 - 185 + (i - 1) * 290, top: Math.abs(i - 1) * 50, transform: `rotate(${(i - 1) * 8}deg) scale(${i === 1 ? 1.08 : 0.94})`, zIndex: i === 1 ? 2 : 1 }}>
            <Img src={staticFile(p.images[1] ?? p.images[0])} style={posterStyle(370)} />
          </div>
        ))}
      </div>
      <div style={{ position: 'absolute', left: 0, right: 0, top: 1420, display: 'flex', justifyContent: 'center' }}>
        <div style={{ background: C.gold, color: '#1f1a10', fontFamily: FONT_HEAD, fontWeight: 600, fontSize: 48, padding: '16px 36px', borderRadius: 999 }}>{T.free} · 3 პოსტერიდან</div>
      </div>
    </AbsoluteFill>
  );
};
