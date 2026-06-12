/**
 * extract-frames.mjs
 * Extracts 300 evenly-spaced frames from the hero video → public/hero-video-frames/
 */
import ffmpeg from 'fluent-ffmpeg';
import ffmpegPath from '@ffmpeg-installer/ffmpeg';
import ffprobePath from 'ffprobe-static';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

ffmpeg.setFfmpegPath(ffmpegPath.path);
ffmpeg.setFfprobePath(ffprobePath.path);

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const root = path.resolve(__dirname, '..');

const INPUT_VIDEO = path.join(root, 'public/hero-video/Phone_scanning_QR_code_gallery_202606121939.mp4');
const OUTPUT_DIR  = path.join(root, 'public/hero-video-frames');
const TARGET_FRAMES = 300;

// Create / clear output directory
if (!fs.existsSync(OUTPUT_DIR)) {
  fs.mkdirSync(OUTPUT_DIR, { recursive: true });
  console.log(`✓ Created: ${OUTPUT_DIR}`);
} else {
  const old = fs.readdirSync(OUTPUT_DIR).filter(f => f.endsWith('.jpg'));
  old.forEach(f => fs.unlinkSync(path.join(OUTPUT_DIR, f)));
  console.log(`✓ Cleared ${old.length} old frames`);
}

console.log(`⏳ Probing video duration…`);

ffmpeg.ffprobe(INPUT_VIDEO, (err, metadata) => {
  if (err) { console.error('❌ ffprobe error:', err.message); process.exit(1); }

  const duration = metadata.format.duration;
  const fps = TARGET_FRAMES / duration;
  console.log(`✓ Duration: ${duration.toFixed(2)}s  →  extracting at ${fps.toFixed(3)} fps to get ${TARGET_FRAMES} frames`);

  ffmpeg(INPUT_VIDEO)
    .outputOptions([
      `-vf fps=${fps.toFixed(6)}`,
      `-q:v 2`,
      `-vframes ${TARGET_FRAMES}`,
    ])
    .output(path.join(OUTPUT_DIR, 'frame-%03d.jpg'))
    .on('start', cmd => console.log('▶ ffmpeg started'))
    .on('progress', p => {
      const pct = Math.min(Math.round(((p.frames || 0) / TARGET_FRAMES) * 100), 100);
      process.stdout.write(`\r  Progress: ${pct}% (${p.frames || 0}/${TARGET_FRAMES} frames)   `);
    })
    .on('end', () => {
      const written = fs.readdirSync(OUTPUT_DIR).filter(f => f.endsWith('.jpg')).length;
      console.log(`\n✅ Done! ${written} frames written to public/hero-video-frames/`);
    })
    .on('error', err => {
      console.error('\n❌ ffmpeg error:', err.message);
      process.exit(1);
    })
    .run();
});
