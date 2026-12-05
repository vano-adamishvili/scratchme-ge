// დროებითი (placeholder) ხმები FFmpeg-ით სინთეზირებული — ლიცენზიის პრობლემა არ აქვს.
// რეალური ფაილები public/assets/-ში ჩაყარე (იხ. public/assets/README.md) — ვიდეო ავტომატურად მათ გამოიყენებს.
import { execFileSync } from 'node:child_process';
import { mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'audio', 'placeholder');
mkdirSync(OUT, { recursive: true });
const ff = (args, name) => { execFileSync('ffmpeg', ['-y', '-loglevel', 'error', ...args, '-ar', '48000', '-ac', '2', join(OUT, name)]); console.log('♪', name); };
const sine = (f, d, decay) => `sin(2*PI*${f}*t)*exp(-${decay}*t)`;

// მაუსის დაწკაპუნება: მოკლე „ტიკი“
ff(['-f', 'lavfi', '-i', `aevalsrc='0.6*(${sine(2400, 0.05, 90)})+0.35*(random(0)*2-1)*exp(-260*t)':d=0.08`], 'click.wav');
// არჩევა: ორი რბილი ნოტი
ff(['-f', 'lavfi', '-i', `aevalsrc='0.35*(${sine(880, 0.3, 14)})+0.35*if(gte(t,0.08),sin(2*PI*1318.5*(t-0.08))*exp(-12*(t-0.08)),0)':d=0.45`], 'select.wav');
// გადასვლის „ვუშ“: ფილტრირებული ხმაური
ff(['-f', 'lavfi', '-i', 'anoisesrc=d=0.7:c=pink:a=0.5', '-af', 'highpass=f=400,lowpass=f=5000,afade=t=in:d=0.3,afade=t=out:st=0.35:d=0.35,volume=0.7'], 'whoosh.wav');
// შეკვეთა მიღებულია: სამნოტიანი ზარი (C6–E6–G6)
ff(['-f', 'lavfi', '-i', `aevalsrc='0.3*(${sine(1046.5, 1, 6)})+0.3*if(gte(t,0.12),sin(2*PI*1318.5*(t-0.12))*exp(-6*(t-0.12)),0)+0.3*if(gte(t,0.24),sin(2*PI*1568*(t-0.24))*exp(-5*(t-0.24)),0)':d=1.3`], 'success.wav');
// კარზე კაკუნი: სამი ხის დარტყმა
const thump = (at) => `if(gte(t,${at}),(0.9*sin(2*PI*120*(t-${at}))+0.5*sin(2*PI*240*(t-${at}))+0.4*(random(0)*2-1))*exp(-38*(t-${at})),0)`;
ff(['-f', 'lavfi', '-i', `aevalsrc='0.5*(${thump(0)}+${thump(0.35)}+${thump(0.7)})':d=1.2`, '-af', 'lowpass=f=1800'], 'knock.wav');
// ბრენდის გამოჩენა: რბილი აკორდი
ff(['-f', 'lavfi', '-i', `aevalsrc='0.18*(sin(2*PI*523.25*t)+sin(2*PI*659.25*t)+sin(2*PI*783.99*t)+0.6*sin(2*PI*1046.5*t))*(1-exp(-8*t))*exp(-1.3*t)':d=2.5`], 'reveal.wav');
// ფონური მუსიკა (placeholder): თბილი, ნელი აკორდები C–Am–F–G, 46 წმ
const chords = [[261.63, 329.63, 392.0], [220.0, 261.63, 329.63], [174.61, 220.0, 261.63], [196.0, 246.94, 293.66]];
const seg = 2.875; // 8 ტაქტი × 4 აკორდი ≈ 46 წმ
const voice = (n) => chords.map((c, i) => `if(eq(mod(floor(t/${seg}),4),${i}),sin(2*PI*${c[n]}*t),0)`).join('+');
const env = `(0.6+0.4*sin(2*PI*t/${seg}-PI/2))`;
ff(['-f', 'lavfi', '-i', `aevalsrc='0.07*${env}*((${voice(0)})+(${voice(1)})+(${voice(2)})+0.5*sin(2*PI*65.41*t))':d=46`, '-af', 'lowpass=f=2200,afade=t=in:d=1,afade=t=out:st=44.5:d=1.5'], 'music.wav');
console.log('✓ placeholder ხმები მზადაა:', OUT);
