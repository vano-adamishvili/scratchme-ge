import React from 'react';
import { Composition, Still } from 'remotion';
import { Promo, type PromoProps } from './Promo';
import { Cover } from './Cover';
import { DURATION, FPS, W, H } from './timeline';

// Promo — მთავარი ვიდეო. props: music/voice/sfx (ჩართვა/გამორთვა; ფაილები public/assets-ში — კოდის შეცვლა არ სჭირდება)
export const Root: React.FC = () => (
  <>
    <Composition id="Promo" component={Promo} durationInFrames={DURATION} fps={FPS} width={W} height={H} defaultProps={{ music: true, voice: true, sfx: true } as PromoProps} />
    <Still id="Cover" component={Cover} width={W} height={H} />
  </>
);
