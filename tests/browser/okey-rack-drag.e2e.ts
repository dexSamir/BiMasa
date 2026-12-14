import { expect, test } from '@playwright/test';
import { confirmAge, english, fitsViewport, room, setup, WireSession } from './helpers';

test('Okey rack target remains stable through midpoint noise and commits without moving neighbors during drag', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/');
  await english(page);
  await page.goto('/#oyunlar');
  await page.getByRole('button', { name: /^Practice\b/ }).click();
  await page.getByRole('dialog', { name: 'Choose a game' }).getByRole('button', { name: /^Okey\b/ }).click();
  await confirmAge(page);
  await setup(page).getByRole('button', { name: 'Practice', exact: true }).click();
  const wire = await WireSession.connect(page);
  try {
    const view = await wire.wait(value => value.room?.board?.kind === 'okey');
    const board = room(view).board!;
    const slots: (string | null)[] = Array(32).fill(null);
    const occupied = [0, 1, 2, 3, 4, 5, 6, 7, 18, 20, 21, 22, 23, 24, 25, 26];
    board.hand.forEach((tile, index) => { slots[occupied[index]] = tile.id; });
    await page.evaluate(({ key, slots }) => sessionStorage.setItem('bimasa.okey-rack', JSON.stringify({ key, slots })),
      { key: `${view.profile.id}:${room(view).rackKey}`, slots });
    let gameCommands = 0;
    page.on('websocket', socket => socket.on('framesent', ({ payload }) => {
      if (String(payload).includes('"game.action"')) gameCommands++;
    }));
    await page.reload();
    const rack = page.locator('.rack-scroll');
    const from = rack.locator('[data-slot="18"] .rack-tile');
    const target = rack.locator('[data-slot="20"]');
    const neighbor = target.locator('.rack-tile');
    await expect(from).toHaveAttribute('data-piece-id', slots[18]!);
    await target.evaluate(node => node.scrollIntoView({ block: 'center', inline: 'nearest' }));
    const sourceBox = (await from.boundingBox())!;
    const targetBox = (await target.boundingBox())!;
    const x = targetBox.x + targetBox.width / 2;
    const y = targetBox.y + targetBox.height / 2;
    const sourceX = sourceBox.x + sourceBox.width / 2;
    await page.mouse.move(sourceX, y);
    await page.mouse.down();
    await page.mouse.move(sourceX + 8, y);
    await page.mouse.move(x - targetBox.width / 4, y);
    await expect(target).toHaveClass(/slot-over/);
    await expect(neighbor).toHaveCSS('transform', 'none');

    async function frames(count: number) {
      return neighbor.evaluate(async (node, count) => {
        const samples = [];
        for (let index = 0; index < count; index++) {
          const at = await new Promise<number>(requestAnimationFrame);
          const style = getComputedStyle(node);
          samples.push({ at, x: node.getBoundingClientRect().x, slotX: node.parentElement!.getBoundingClientRect().x,
            shift: style.getPropertyValue('--rack-shift').trim() });
        }
        return samples;
      }, count);
    }

    const stationary = await frames(16);
    const noise: typeof stationary = [];
    for (let index = 0; index < 12; index++) {
      await page.mouse.move(x + (index % 2 ? -1 : 1), y);
      noise.push(...await frames(2));
    }
    if (process.env.BIMASA_RACK_PROFILE === '1') {
      const frameTimes = stationary.slice(1).map((sample, index) => sample.at - stationary[index].at);
      const changes = noise.filter((sample, index) => index > 0 && sample.shift !== noise[index - 1].shift).length;
      console.info('Okey drag frames', JSON.stringify({ stationaryFrames: stationary.length, boundaryFrames: noise.length,
        changes, renderedMotionPx: Math.max(...noise.map(sample => sample.x)) - Math.min(...noise.map(sample => sample.x)),
        slotMotionPx: Math.max(...noise.map(sample => sample.slotX)) - Math.min(...noise.map(sample => sample.slotX)),
        frameIntervalsMs: frameTimes }));
    }
    expect(new Set(stationary.map(sample => sample.shift))).toEqual(new Set(['']));
    expect(Math.abs(stationary.at(-1)!.x - stationary.at(-2)!.x)).toBeLessThan(0.25);
    expect(new Set(noise.map(sample => sample.shift))).toEqual(new Set(['']));
    expect(Math.max(...noise.map(sample => sample.x)) - Math.min(...noise.map(sample => sample.x))).toBeLessThan(0.25);

    await page.mouse.move(x + targetBox.width / 4, y);
    expect((await frames(2)).at(-1)?.shift).toBe('');
    const seam = targetBox.x + targetBox.width;
    for (const offset of [-1, 1, -1, 1]) {
      await page.mouse.move(seam + offset, y);
      expect((await frames(2)).at(-1)?.shift).toBe('');
      await expect(target).toHaveClass(/slot-over/);
    }
    const settled = await frames(12);
    expect(Math.abs(settled.at(-1)!.x - settled.at(-2)!.x)).toBeLessThan(0.25);
    await page.mouse.up();
    await expect(target.locator('.rack-tile')).toHaveAttribute('data-piece-id', slots[18]!);
    const shifted = rack.locator('[data-slot="19"] .rack-tile');
    await expect(shifted).toHaveAttribute('data-piece-id', slots[20]!);
    await expect.poll(async () => Math.abs((await shifted.boundingBox())!.x - (await rack.locator('[data-slot="19"]').boundingBox())!.x)).toBeLessThan(1);

    const crossRow = rack.locator('[data-slot="8"]');
    const upper = (await crossRow.boundingBox())!;
    await page.mouse.move(x, y);
    await page.mouse.down();
    await page.mouse.move(x + 8, y);
    await page.mouse.move(upper.x + upper.width / 2, upper.y + upper.height / 2);
    await expect(crossRow).toHaveClass(/slot-over/);
    await page.mouse.up();
    await expect(crossRow.locator('.rack-tile')).toHaveAttribute('data-piece-id', slots[18]!);
    await expect(rack.locator('.rack-tile')).toHaveCount(board.hand.length);
    await expect(rack.locator('.slot-valid')).toHaveCount(0);
    expect(gameCommands).toBe(0);
  } finally {
    wire.close();
  }
});

test('practice guide and tap-to-place work on a narrow touchscreen', async ({ browser, baseURL }) => {
  const context = await browser.newContext({ baseURL, hasTouch: true, isMobile: true, viewport: { width: 320, height: 740 } })
  try {
    const page = await context.newPage()
    await page.goto('/')
    await english(page)
    await page.goto('/#oyunlar');
    await page.locator('.alternative').getByText('Practice', { exact: true }).tap()
    await page.getByRole('dialog', { name: 'Choose a game' }).getByRole('button', { name: /^Okey/ }).tap()
    await confirmAge(page)
    await setup(page).getByRole('button', { name: 'Practice', exact: true }).tap()
    const tutorial = page.getByRole('region', { name: 'Okey practice guide' })
    await expect(tutorial.getByText(/indicator sets the joker/i)).toBeVisible()
    await tutorial.getByRole('button', { name: 'Skip guide' }).tap()
    await expect(tutorial).toHaveCount(0)
    await page.getByRole('button', { name: 'Show guide' }).tap()
    await expect(tutorial).toBeVisible()
    await tutorial.getByRole('button', { name: 'Skip guide' }).tap()
    const rack = page.locator('.okey-rack')
    const tile = rack.locator('.rack-tile').first()
    const id = await tile.getAttribute('data-piece-id')
    const target = rack.locator('.rack-space').first()
    const slot = await target.locator('..').getAttribute('data-slot')
    await tile.tap()
    await expect(tile).toHaveAttribute('aria-pressed', 'true')
    await target.tap()
    await expect(rack.locator(`[data-slot="${slot}"] [data-piece-id="${id}"]`)).toBeVisible()
    const tiles = () => rack.locator('.rack-tile').evaluateAll(nodes => nodes.map(node => node.getAttribute('data-piece-id')).sort())
    const before = await tiles()
    await page.getByRole('button', { name: 'Auto arrange' }).tap()
    await expect.poll(tiles).toEqual(before)
    await page.getByRole('button', { name: 'Suggest groups' }).tap()
    await expect(page.getByText(/potential groups highlighted|no complete groups/i)).toBeVisible()
    await fitsViewport(page)
  } finally {
    await context.close()
  }
})
