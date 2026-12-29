import type { CDPSession, Page } from '@playwright/test';
import { spawn } from 'node:child_process';
import { readdir } from 'node:fs/promises';
import { join } from 'node:path';
import sharp from 'sharp';

const FPS = 30;
const POINTER = `<svg xmlns="http://www.w3.org/2000/svg" width="26" height="32" viewBox="0 0 26 32"><path d="M3 2v23l6-5.500 4 9 4.500-2-4-8.700h8z" fill="#111318" stroke="#fff" stroke-width="2" stroke-linejoin="round"/></svg>`;

interface Move {
  from: number;
  to: number;
  x0: number;
  y0: number;
  x1: number;
  y1: number;
}

/**
 * Filma a aba de verdade, quadro a quadro, no ritmo em que ela roda. O navegador
 * sem janela não desenha o ponteiro, então ele entra na montagem, no mesmo lugar
 * e no mesmo instante em que o mouse estava.
 */
export class Film {
  readonly #frames: { at: number; data: string }[] = [];
  readonly #moves: Move[] = [];
  readonly #clicks: { at: number; x: number; y: number }[] = [];
  #x = 640;
  #y = 470;

  private constructor(
    private readonly page: Page,
    private readonly session: CDPSession,
  ) {}

  static async start(page: Page): Promise<Film> {
    const session = await page.context().newCDPSession(page);
    const film = new Film(page, session);
    session.on('Page.screencastFrame', ({ data, metadata, sessionId }) => {
      film.#frames.push({ at: (metadata.timestamp ?? 0) * 1000, data });
      void session.send('Page.screencastFrameAck', { sessionId }).catch(() => undefined);
    });
    await page.mouse.move(film.#x, film.#y);
    await session.send('Page.startScreencast', { format: 'jpeg', quality: 95 });
    return film;
  }

  async click(x: number, y: number, ms = 650): Promise<void> {
    await this.move(x, y, ms);
    await this.page.waitForTimeout(160);
    this.#clicks.push({ at: Date.now(), x, y });
    await this.page.mouse.click(x, y);
  }

  async move(x: number, y: number, ms: number): Promise<void> {
    const [x0, y0, from] = [this.#x, this.#y, Date.now()];
    this.#moves.push({ from, to: from + ms, x0, y0, x1: x, y1: y });
    for (let now = 0; now < ms; now = Date.now() - from) {
      const e = ease(now / ms);
      await this.page.mouse.move(x0 + (x - x0) * e, y0 + (y - y0) * e);
      await this.page.waitForTimeout(16);
    }
    await this.page.mouse.move(x, y);
    [this.#x, this.#y] = [x, y];
  }

  /** Instante atual do filme, em segundos. */
  now(): number {
    return (Date.now() - (this.#frames[0]?.at ?? Date.now())) / 1000;
  }

  async stop(): Promise<void> {
    await this.session.send('Page.stopScreencast');
  }

  /** Maior ritmo sustentado por um segundo: diz se as animações saíram fluidas. */
  get rate(): number {
    return Math.max(0, ...this.#frames.map(({ at }) => this.#frames.filter((f) => f.at >= at && f.at < at + 1000).length));
  }

  /** Quadros em ritmo constante, já com o ponteiro. */
  async *render(width: number, fps = FPS): AsyncGenerator<Buffer> {
    const [first, last] = [this.#frames[0], this.#frames.at(-1)];
    if (!first || !last) throw new Error('nada foi filmado');
    const height = Math.round((width * 800) / 1280);
    const k = width / 1280;
    const pointer = await sharp(Buffer.from(POINTER), { density: 72 * k * 2 }).resize(Math.round(20 * k)).png().toBuffer();
    let index = 0;
    for (let at = first.at; at <= last.at; at += 1000 / fps) {
      while ((this.#frames[index + 1]?.at ?? Infinity) <= at) index++;
      const [x, y] = this.#at(at);
      const tap = this.#clicks.find((c) => at >= c.at && at < c.at + 420);
      const layers: { input: Buffer; left: number; top: number }[] = [{ input: pointer, left: Math.round((x - 2) * k), top: Math.round((y - 1) * k) }];
      if (tap) layers.unshift({ input: await ring((at - tap.at) / 420, k), left: Math.round((tap.x - 30) * k), top: Math.round((tap.y - 30) * k) });
      yield await sharp(Buffer.from(this.#frames[index]?.data ?? '', 'base64')).resize(width, height).composite(layers.filter((l) => l.left >= 0 && l.top >= 0)).jpeg({ quality: 96, chromaSubsampling: '4:4:4' }).toBuffer();
    }
  }

  async webm(file: string, width: number): Promise<void> {
    const root = process.env.PLAYWRIGHT_BROWSERS_PATH ?? '';
    const folder = (await readdir(root)).find((name) => name.startsWith('ffmpeg'));
    if (!folder) throw new Error('falta o ffmpeg do Playwright: npx playwright install ffmpeg');
    const binary = join(root, folder, (await readdir(join(root, folder))).find((name) => name.startsWith('ffmpeg')) ?? '');
    const encoder = spawn(binary, ['-y', '-loglevel', 'error', '-f', 'image2pipe', '-c:v', 'mjpeg', '-framerate', String(FPS), '-i', 'pipe:0', '-c:v', 'libvpx-vp9', '-b:v', '0', '-crf', '30', '-deadline', 'good', '-cpu-used', '3', '-row-mt', '1', '-tile-columns', '2', '-threads', '6', '-g', '90', '-pix_fmt', 'yuv420p', file], { stdio: ['pipe', 'inherit', 'inherit'] });
    const done = new Promise<void>((resolve, reject) => encoder.on('exit', (code) => (code === 0 ? resolve() : reject(new Error(`ffmpeg saiu com ${code}`)))));
    for await (const frame of this.render(width)) if (!encoder.stdin.write(frame)) await new Promise((resolve) => encoder.stdin.once('drain', resolve));
    encoder.stdin.end();
    await done;
  }

  async gif(file: string, width: number, fps = 8): Promise<void> {
    const frames: Buffer[] = [];
    for await (const frame of this.render(width, fps)) frames.push(frame);
    await sharp(frames, { join: { animated: true } }).gif({ delay: 1000 / fps, loop: 0, colours: 128, effort: 7, interFrameMaxError: 6 }).toFile(file);
  }

  #at(time: number): [number, number] {
    const move = this.#moves.findLast((m) => m.from <= time) ?? this.#moves[0];
    if (!move) return [this.#x, this.#y];
    const e = ease(Math.min(1, Math.max(0, (time - move.from) / (move.to - move.from))));
    return [move.x0 + (move.x1 - move.x0) * e, move.y0 + (move.y1 - move.y0) * e];
  }
}

const ease = (t: number) => (t < 0.5 ? 4 * t ** 3 : 1 - (-2 * t + 2) ** 3 / 2);

function ring(progress: number, k: number): Promise<Buffer> {
  const size = Math.round(60 * k);
  return sharp(Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 60 60"><circle cx="30" cy="30" r="${8 + progress * 18}" fill="none" stroke="#006CFF" stroke-width="2.500" opacity="${1 - progress}"/></svg>`)).png().toBuffer();
}
