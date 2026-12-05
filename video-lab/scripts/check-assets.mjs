// რომელი გარე ფაილია ჩადებული public/assets-ში და რომელი აკლია
import { existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
const A = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'assets');
const dur = (f) => { try { return (+execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=duration', '-of', 'csv=p=0', f]).toString()).toFixed(1) + ' წმ'; } catch { return 'ვერ წავიკითხე'; } };
for (const [f, why] of [['delivery.mp4', 'მიწოდების რეალური ვიდეო (34–40 წმ)'], ['voiceover-ka.mp3', 'ქართული ხმა (45 წმ)'], ['background-music.mp3', 'ფონური მუსიკა (≥45 წმ)'], ['door-knock.mp3', 'კაკუნი'], ['doorbell.mp3', 'ზარი']]) {
  const p = join(A, f);
  console.log(existsSync(p) ? `✓ ${f.padEnd(22)} ${dur(p)}` : `· ${f.padEnd(22)} არ არის — ${why}: გამოიყენება placeholder`);
}
