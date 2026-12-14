import { expect, type Browser, type BrowserContext, type BrowserContextOptions, type Page, type TestInfo } from '@playwright/test';
import { io, type Socket } from 'socket.io-client';
import type { Ack, Command, GameAction, RenkView, RoomView, SessionView } from '@bimasa/shared';

export async function english(page: Page) {
  await page.getByRole('combobox', { name: 'Dil', exact: true }).selectOption('en');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
}

let guestRequests = 0;

export async function confirmAge(page: Page) {
  const age = page.getByRole('dialog', { name: 'Welcome to the table' });
  await expect(age).toBeVisible();
  await expect(age.getByRole('button', { name: 'Continue' })).toBeDisabled();
  await age.getByRole('checkbox', { name: 'I am 18 years of age or older.' }).check();
  // Each emulated visitor has its own address at the loopback test proxy.
  // The server still runs the same rate limiter used by hosted deployments.
  const address = `198.18.${process.pid % 256}.${++guestRequests % 256}`;
  await page.route('**/api/guest', route => route.continue({
    headers: {...route.request().headers(), 'x-forwarded-for':address},
  }), {times:1});
  const response = page.waitForResponse(value => new URL(value.url()).pathname === '/api/guest' && value.request().method() === 'POST');
  await age.getByRole('button', { name: 'Continue' }).click();
  expect((await response).status(), 'guest registration succeeds after confirming age').toBe(200);
}

export function setup(page: Page) {
  return page.getByRole('dialog', { name: 'Take a seat' });
}

export async function screenshot(page: Page, info: TestInfo, name: string) {
  // Full-page captures otherwise render off-screen fixed controls at the current scroll offset.
  await page.evaluate(() => window.scrollTo({ top: 0, left: 0, behavior: 'instant' }));
  await page.screenshot({ path: info.outputPath(`${name}.png`), animations: 'disabled', fullPage: true });
}

export async function fitsViewport(page: Page) {
  await expect.poll(() => page.evaluate(() =>
    document.documentElement.scrollWidth - document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
}

type ServerEvents = { session: (value: SessionView) => void };
type ClientEvents = { command: (command: Command, ack: (result: Ack) => void) => void };

class WireSession {
  private current?: SessionView;

  constructor(private readonly socket: Socket<ServerEvents, ClientEvents>) {
    socket.on('session', (value) => { this.current = value; });
  }

  static async connect(page: Page): Promise<WireSession> {
    const origin = new URL(page.url()).origin;
    const cookie = (await page.context().cookies(origin)).find(({ name }) => name === 'bimasa_session');
    expect(cookie, 'guest cookie set by the age gate').toBeDefined();
    const socket: Socket<ServerEvents, ClientEvents> = io(origin, {
      autoConnect: false,
      transports: ['websocket'],
      forceNew: true,
      reconnection: false,
      extraHeaders: { cookie: `bimasa_session=${cookie!.value}` },
    });
    const session = new WireSession(socket);
    socket.connect();
    try {
      await session.wait(() => true);
      return session;
    } catch (error) {
      socket.disconnect();
      throw error;
    }
  }

  get view() {
    if (!this.current) throw new Error('No server session received');
    return this.current;
  }

  wait(predicate: (view: SessionView) => boolean): Promise<SessionView> {
    if (this.current && predicate(this.current)) return Promise.resolve(this.current);
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        cleanup();
        reject(new Error(`No matching session event (room: ${this.current?.room?.status ?? 'none'}, version: ${this.current?.room?.board?.version ?? 'none'})`));
      }, 8_000);
      const handle = (view: SessionView) => {
        if (!predicate(view)) return;
        cleanup();
        resolve(view);
      };
      const handleError = (error: Error) => { cleanup(); reject(error); };
      const cleanup = () => {
        clearTimeout(timer);
        this.socket.off('session', handle);
        this.socket.off('connect_error', handleError);
      };
      this.socket.on('session', handle);
      this.socket.on('connect_error', handleError);
    });
  }

  command(command: Command): Promise<Ack> {
    return this.socket.timeout(5_000).emitWithAck('command', command);
  }

  close() { this.socket.disconnect(); }
}

export type Player = { context: BrowserContext; page: Page; wire: WireSession };

export async function addRenkPlayer(browser: Browser, baseURL: string, nickname: string, recordVideo?: BrowserContextOptions['recordVideo']): Promise<Player> {
  const context = await browser.newContext({ baseURL, viewport: { width: 1280, height: 900 }, recordVideo });
  const page = await context.newPage();
  try {
    await page.goto('/');
    await english(page);
    await page.getByRole('button', { name: /· Profile$/ }).click();
    await confirmAge(page);
    const profile = page.locator('.full-profile');
    await profile.getByRole('button', {name:'Edit profile'}).click();
    const editor = page.getByRole('dialog', {name:'Edit profile'});
    await editor.getByRole('textbox', {name:'Nickname'}).fill(nickname);
    await editor.getByRole('button', {name:'Save', exact:true}).click();
    await expect(editor).toBeHidden();
    await page.getByRole('link', {name:'BiMasa · Home'}).click();

    await page.getByRole('button', { name: 'UNO · Take a seat' }).click();
    const gameSetup = setup(page);
    await gameSetup.getByText('4 players', { exact: true }).click();
    await expect(gameSetup.getByRole('radio', { name: '4 players', exact: true })).toBeChecked();
    const wire = await WireSession.connect(page);
    return { context, page, wire };
  } catch (error) {
    await context.close();
    throw error;
  }
}

export function room(view: SessionView): RoomView {
  if (!view.room) throw new Error('Player is not seated');
  return view.room;
}

export function renkBoard(view: SessionView): RenkView {
  const board = room(view).board;
  if (board?.kind !== 'renk') throw new Error('Expected a Renk board');
  return board;
}

export function planMove(board: RenkView): GameAction {
  if (board.legal.includes('declare')) return {type:'declare'};
  const colors = ['red', 'yellow', 'green', 'blue'] as const;
  const color = colors.reduce((most, candidate) =>
    board.hand.filter((card) => card.color === candidate).length >
    board.hand.filter((card) => card.color === most).length ? candidate : most);
  if (board.legal.includes('chooseColor')) return { type: 'chooseColor', color };
  if (board.legal.includes('accept')) return { type: 'accept' };
  const playable = board.hand.filter(({ id }) => board.playable.includes(id));
  const picked = playable.find((card) => card.color === board.color && card.kind !== 'number') ??
    playable.find((card) => card.color === color) ??
    playable.find((card) => card.color !== null) ?? playable[0];
  if (picked) return {
    type: 'play',
    id: picked.id,
    ...(picked.color === null ? { color } : {}),
  };
  if (board.legal.includes('pass')) return { type: 'pass' };
  if (board.legal.includes('draw')) return { type: 'draw' };
  throw new Error(`No playable turn action in board version ${board.version}`);
}

export { WireSession };
