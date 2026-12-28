// Gera os PNGs da extensão a partir dos SVGs de assets/.
import { mkdir } from 'node:fs/promises';
import sharp from 'sharp';

await mkdir('public/icon', { recursive: true });
for (const size of [16, 32, 48, 128]) {
  const source = size <= 32 ? 'assets/icon-small.svg' : 'assets/icon.svg';
  await sharp(source, { density: 600 }).resize(size, size).png().toFile(`public/icon/${size}.png`);
}
