// Gera favicons, ícones de app e o manifesto da página a partir de assets/.
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import sharp from 'sharp';

const { name, short, color } = JSON.parse(await readFile('assets/brand.json', 'utf8'));
const out = 'site/public';
await mkdir(out, { recursive: true });

const png = (source, size) => sharp(source, { density: 900 }).resize(size, size, { fit: 'contain', background: '#0000' }).png();
/** Fundo cheio até a borda: cada sistema recorta do seu jeito. */
const full = async (size, art) =>
  sharp({ create: { width: size, height: size, channels: 4, background: color } })
    .composite([{ input: await png('assets/icon-small.svg', Math.round(size * art)).toBuffer() }])
    .png({ compressionLevel: 9 });

await writeFile(`${out}/favicon.svg`, await readFile('assets/icon-small.svg'));
await (await full(180, 0.86)).toFile(`${out}/apple-touch-icon.png`);
await png('assets/icon-small.svg', 192).toFile(`${out}/icon-192.png`);
await png('assets/icon-small.svg', 512).toFile(`${out}/icon-512.png`);
await (await full(512, 0.72)).toFile(`${out}/icon-maskable-512.png`);

// .ico é só um índice seguido dos PNGs.
const sizes = [16, 32, 48];
const images = await Promise.all(sizes.map((s) => png('assets/icon-small.svg', s).toBuffer()));
const header = Buffer.alloc(6 + sizes.length * 16);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(sizes.length, 4);
let offset = header.length;
images.forEach((image, i) => {
  const at = 6 + i * 16;
  header.writeUInt8(sizes[i], at);
  header.writeUInt8(sizes[i], at + 1);
  header.writeUInt16LE(1, at + 4);
  header.writeUInt16LE(32, at + 6);
  header.writeUInt32LE(image.length, at + 8);
  header.writeUInt32LE(offset, at + 12);
  offset += image.length;
});
await writeFile(`${out}/favicon.ico`, Buffer.concat([header, ...images]));

await writeFile(
  `${out}/site.webmanifest`,
  JSON.stringify(
    {
      name,
      short_name: short,
      lang: 'pt-BR',
      start_url: './',
      display: 'browser',
      theme_color: color,
      background_color: color,
      icons: [
        { src: 'icon-192.png', sizes: '192x192', type: 'image/png' },
        { src: 'icon-512.png', sizes: '512x512', type: 'image/png' },
        { src: 'icon-maskable-512.png', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
      ],
    },
    null,
    2,
  ) + '\n',
);
await writeFile(`${out}/robots.txt`, 'User-agent: *\nAllow: /\n');
