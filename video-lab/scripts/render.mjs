// ვიდეოს აწყობა: Remotion (სურათი) + FFmpeg (ხმა). ყველა შედეგი → output/
//   npm run render            — სრული: 3 MP4 + ყდა + SRT + ტექსტი + ხმის ცხრილი + storyboard + manifest
//   npm run preview           — სწრაფი 540×960 ვერსია (output/preview.mp4)
//   npm run cover             — მხოლოდ ყდა
import { bundle } from '@remotion/bundler';
import { renderMedia, renderStill, selectComposition } from '@remotion/renderer';
import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { dirname, join } from 'node:path';

const LAB = join(dirname(fileURLToPath(import.meta.url)), '..');
const OUT = join(LAB, 'output');
const PUB = join(LAB, 'public');
const args = new Set(process.argv.slice(2));
const PREVIEW = args.has('--preview'), COVER_ONLY = args.has('--cover-only');
const browserExecutable = process.env.CHROME_PATH || '/usr/bin/google-chrome';
const chromiumOptions = { gl: 'swangle' };
mkdirSync(OUT, { recursive: true });
const log = (...a) => console.log('▶', ...a);

// timeline.ts → JS (ტექსტების/დროის ერთადერთი წყარო)
await build({ entryPoints: [join(LAB, 'src/timeline.ts')], bundle: true, format: 'esm', platform: 'node', outfile: '/tmp/scratchme-timeline.mjs', loader: { '.json': 'json' }, logLevel: 'silent' });
const TL = await import(pathToFileURL('/tmp/scratchme-timeline.mjs').href + '?t=' + Date.now());
const cfg = TL.config;

if (!existsSync(join(PUB, 'captures/shots.json'))) throw new Error('ჯერ გაუშვი: npm run capture');
if (!existsSync(join(PUB, 'audio/placeholder/click.wav'))) execFileSync('node', [join(LAB, 'scripts/make-sfx.mjs')], { stdio: 'inherit' });

log('Remotion პროექტის აწყობა…');
const serveUrl = await bundle({ entryPoint: join(LAB, 'src/index.ts'), publicDir: PUB });
const comp = async (id, inputProps = {}) => selectComposition({ serveUrl, id, inputProps, browserExecutable, chromiumOptions });

// ყდა
log('ყდა → output/reel-cover.png');
await renderStill({ composition: await comp('Cover'), serveUrl, output: join(OUT, 'reel-cover.png'), browserExecutable, chromiumOptions });
if (COVER_ONLY) process.exit(0);

if (PREVIEW) {
  log('სწრაფი ვერსია (540×960) → output/preview.mp4');
  await renderMedia({ composition: await comp('Promo', { music: true, voice: true, sfx: true }), serveUrl, codec: 'h264', scale: 0.5, crf: 26, outputLocation: join(OUT, 'preview.mp4'), browserExecutable, chromiumOptions, onProgress: progress('preview') });
  process.exit(0);
}

// 1) სურათი ერთხელ (უხმო) — H.264, yuv420p, 30 fps
log('ვიდეო (უხმო) → output/scratchme-promo-silent.mp4');
// კადრები PNG-ად (JPEG-ის დანაკარგის გარეშე) → თითქმის უდანაკარგო შუალედური ფაილი (CRF 1) → ერთი საბოლოო კოდირება ქვემოთ
await renderMedia({ composition: await comp('Promo', { music: false, voice: false, sfx: false }), serveUrl, codec: 'h264', crf: 1, imageFormat: 'png', x264Preset: 'veryfast', muted: true, outputLocation: join(OUT, '.master.mp4'), browserExecutable, chromiumOptions, onProgress: progress('video') });

// სტანდარტული yuv420p (TV range) — Instagram/TikTok/Facebook-ის პლეერებისთვის ყველაზე უსაფრთხო
// საბოლოო ერთჯერადი კოდირება: H.264 High, CRF 14, yuv420p (TV range), დახვეწილი ტექსტისთვის მაღალი ბიტრეიტით
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', join(OUT, '.master.mp4'), '-vf', 'scale=out_range=tv:flags=lanczos,format=yuv420p', '-c:v', 'libx264', '-preset', 'slow', '-crf', '14', '-maxrate', '25M', '-bufsize', '50M', '-profile:v', 'high', '-level', '4.2', '-r', '30', '-g', '60', '-movflags', '+faststart', '-an', join(OUT, 'scratchme-promo-silent.mp4')]);
// (.master.mp4 რჩება output/-ში დამალულად — ხარისხის შესადარებლად)
// 2) ხმის ვარიანტები (მხოლოდ ხმა — სწრაფია)
const hasVoice = existsSync(join(PUB, 'assets/voiceover-ka.mp3'));
for (const [name, props] of [['no-voice', { music: true, voice: false, sfx: true }], ['final', { music: true, voice: true, sfx: true }]]) {
  log(`ხმა: ${name}`);
  await renderMedia({ composition: await comp('Promo', props), serveUrl, codec: 'wav', outputLocation: join(OUT, `.audio-${name}.wav`), browserExecutable, chromiumOptions });
}
// 3) FFmpeg: სურათი + ხმა (AAC 192k, faststart — სოც. ქსელებისთვის)
const mux = (audio, out) => execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-i', join(OUT, 'scratchme-promo-silent.mp4'), '-i', join(OUT, audio), '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '256k', '-shortest', '-movflags', '+faststart', join(OUT, out)]);
mux('.audio-no-voice.wav', 'scratchme-promo-no-voice.mp4');
mux('.audio-final.wav', 'scratchme-promo-final.mp4');
log('MP4-ები მზადაა');

// 4) სუბტიტრები (SRT) — ეკრანზე გამოჩენილი ტექსტები
const tc = (sec) => { const ms = Math.round(sec * 1000); const h = Math.floor(ms / 3600000), m = Math.floor(ms / 60000) % 60, s = Math.floor(ms / 1000) % 60, r = ms % 1000; return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')},${String(r).padStart(3, '0')}`; };
const subs = [...TL.CAPTIONS, { from: 38.3, to: 40, text: cfg.bundle.freeShipping ? cfg.texts.free : 'მიწოდება 5 ₾' }, { from: 41.4, to: 45, text: `${cfg.texts.cta} · ${cfg.texts.url}` }].sort((a, b) => a.from - b.from);
writeFileSync(join(OUT, 'subtitles-ka.srt'), subs.map((c, i) => `${i + 1}\n${tc(c.from)} --> ${tc(c.to)}\n${c.text}\n`).join('\n'));

// 5) ხმოვანი ტექსტი (ხმის ჩამწერისთვის) — დროებით
const vo = [
  [0.2, 4, 'შენი ინტერესები — შენი პოსტერები. შექმენი შენი ნაკრები!'],
  [4.2, 9, `აირჩიე ნაკრები: ორი, სამი ან ოთხი პოსტერი. სამი პოსტერი — ${cfg.bundles[1].price} ლარი.`],
  [9.2, 14, 'პირველი — მოგზაურობა.'],
  [14.2, 19, 'მეორე — ფილმები და სერიალები.'],
  [19.2, 24, 'ყველას თავისი ინტერესები აქვს. ნაკრები მზადაა!'],
  [24.2, 34, `კალათაში ${cfg.bundle.price} ლარი, მიწოდება უფასოა. აირჩიე, შეუკვეთე, მიიღე.`],
  [34.3, 40, 'კარზე აკაკუნებენ… შენი პოსტერები მოვიდა!'],
  [40.3, 45, 'შექმენი შენი ნაკრები — შეუკვეთე scratchme.ge-ზე.'],
];
writeFileSync(join(OUT, 'voiceover-ka.txt'), [
  'SCRATCHME.GE — ხმოვანი ტექსტი (45 წმ). ჩაწერე ერთ ფაილად, ტაიმინგით, და ჩადე: public/assets/voiceover-ka.mp3',
  'ტემპი: მშვიდი, თბილი. ფონური მუსიკა ხმის დროს ავტომატურად ჩუმდება.', '',
  ...vo.map(([a, b, t]) => `[${tc(a).slice(3, 8)} – ${tc(b).slice(3, 8)}]  ${t}`),
].join('\n') + '\n');

// 6) ხმის ცხრილი
const sfxFile = (n) => (existsSync(join(PUB, `assets/sfx-${n}.mp3`)) ? `assets/sfx-${n}.mp3` : `audio/placeholder/${n}.wav`);
const pick = (...f) => f.find((x) => existsSync(join(PUB, x))) ?? null;
writeFileSync(join(OUT, 'audio-timeline.json'), JSON.stringify({
  durationSec: 45, fps: 30,
  tracks: {
    music: { file: pick('assets/background-music.mp3', 'audio/placeholder/music.wav'), placeholder: !existsSync(join(PUB, 'assets/background-music.mp3')), volume: hasVoice ? 0.22 : 0.5, ducking: [{ from: 33.6, to: 37.6, level: 0.15, reason: 'კაკუნი/მიწოდება' }], fade: { in: 0.6, out: [43.8, 45] } },
    voiceover: { file: pick('assets/voiceover-ka.mp3'), missing: !hasVoice, script: 'output/voiceover-ka.txt' },
    sfx: TL.SFX.map((e) => ({ at: e.at, sound: e.sound, volume: e.volume, file: e.sound === 'knock' ? pick('assets/door-knock.mp3', 'assets/doorbell.mp3') ?? sfxFile('knock') : sfxFile(e.sound) })),
  },
}, null, 2));

// 7) storyboard — თითო სცენიდან ორი კადრი
log('storyboard…');
mkdirSync(join(OUT, 'storyboard'), { recursive: true });
const promo = await comp('Promo', {});
const boards = [];
for (const [k, [a, b]] of Object.entries(TL.SCENES)) {
  for (const t of [a + (b - a) * 0.3, a + (b - a) * 0.8]) {
    const f = Math.round(t * 30), file = `storyboard/${k}-${f}.jpg`;
    await renderStill({ composition: promo, serveUrl, frame: f, output: join(OUT, file), imageFormat: 'jpeg', jpegQuality: 70, scale: 0.4, browserExecutable, chromiumOptions });
    boards.push({ scene: k, t: t.toFixed(1), file });
  }
}
const captionsOf = (k) => subs.filter((c) => c.from >= TL.SCENES[k][0] - 0.01 && c.from < TL.SCENES[k][1]).map((c) => c.text);
writeFileSync(join(OUT, 'storyboard.html'), `<!doctype html><html lang="ka"><meta charset="utf-8"><title>SCRATCHME.GE — storyboard</title>
<style>body{font-family:system-ui,'Noto Sans Georgian',sans-serif;background:#F8F6F1;color:#252A27;margin:24px}h1{font-size:22px}.row{display:grid;grid-template-columns:220px 1fr;gap:20px;padding:18px 0;border-top:1px solid #E5E7E2}.imgs{display:flex;gap:10px}img{width:216px;border-radius:10px;box-shadow:0 6px 18px rgba(0,0,0,.12)}b{color:#28463D}.t{color:#626B65;font-size:14px}</style>
<h1>SCRATCHME.GE — 45 წმ Reel · storyboard</h1>
${Object.entries(TL.SCENES).map(([k, [a, b]]) => `<div class="row"><div><b>${k}</b><div class="t">${a}–${b} წმ</div><p>${captionsOf(k).map((x) => `„${x}“`).join('<br>')}</p></div><div class="imgs">${boards.filter((x) => x.scene === k).map((x) => `<figure><img src="${x.file}" alt=""><figcaption class="t">${x.t} წმ</figcaption></figure>`).join('')}</div></div>`).join('\n')}
</html>`);

// 8) ასეტების მანიფესტი + შემოწმება
const shots = JSON.parse(readFileSync(join(PUB, 'captures/shots.json'), 'utf8'));
const products = JSON.parse(readFileSync(join(PUB, 'products.json'), 'utf8'));
const probe = (f) => JSON.parse(execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration:stream=codec_name,width,height,r_frame_rate,pix_fmt', '-of', 'json', join(OUT, f)]).toString());
const outputs = ['scratchme-promo-final.mp4', 'scratchme-promo-no-voice.mp4', 'scratchme-promo-silent.mp4'].map((f) => {
  const p = probe(f); const v = p.streams.find((s) => s.width); const a = p.streams.find((s) => !s.width);
  return { file: `output/${f}`, durationSec: +(+p.format.duration).toFixed(2), video: `${v.codec_name} ${v.width}x${v.height} ${v.r_frame_rate} ${v.pix_fmt}`, audio: a ? a.codec_name : 'none', sizeMB: +(statSync(join(OUT, f)).size / 1e6).toFixed(1) };
});
const ext = ['delivery.mp4', 'voiceover-ka.mp3', 'background-music.mp3', 'door-knock.mp3', 'doorbell.mp3'].map((f) => ({ file: `public/assets/${f}`, present: existsSync(join(PUB, 'assets', f)) }));
writeFileSync(join(OUT, 'asset-manifest.json'), JSON.stringify({
  generated: new Date().toISOString(),
  source: { site: shots.site, capturedAt: shots.captured, viewportCss: `${shots.viewport.width}x${shots.viewport.height} @${shots.viewport.dpr}x`, captures: Object.values(shots.shots).map((s) => s.file) },
  products: Object.values(products).map((p) => ({ slug: p.slug, title: p.title, price: p.price, images: p.images })),
  bundle: { selected: cfg.bundle, all: cfg.bundles, cartTotalOnSite: shots.shots['06a-cart']?.total, shippingOnSite: shots.shots['06a-cart']?.shipping, picks: cfg.picks.map((p) => ({ ...p, title: products[p.slug]?.title })) },
  fonts: readdirSync(join(PUB, 'fonts')),
  externalAssets: ext,
  deliveryScene: existsSync(join(PUB, 'assets/delivery.mp4')) ? 'real footage (assets/delivery.mp4)' : '2D motion graphics (no real footage provided)',
  outputs,
  checks: {
    durationOk: outputs.every((o) => Math.abs(o.durationSec - 45) < 0.1),
    priceMatchesSite: shots.shots['06a-cart']?.total?.replace(/\s/g, '') === `${cfg.bundle.price}₾`,
    freeDeliveryVerifiedOnSite: shots.shots['06a-cart']?.shipping === 'უფასო',
    realOrderSubmitted: false,
    notes: 'შეკვეთა გაიგზავნა მხოლოდ ლოკალურ mock-ზე (Playwright route). IBAN და მიმღების სახელი ვიდეოში დაფარულია. Date Night Ideas პოსტერი განზრახ არ გამოიყენება.',
  },
}, null, 2));
log('✓ ყველაფერი მზადაა → output/');
console.table(outputs);

function progress(label) { let last = -1; return ({ progress }) => { const p = Math.floor(progress * 20); if (p !== last) { last = p; process.stdout.write(`\r  ${label} ${Math.round(progress * 100)}%   `); if (progress >= 1) process.stdout.write('\n'); } }; }
