import type {GameView, TableMove} from '@bimasa/shared';

type Point = HTMLElement | DOMRect | null;
export type TableMotionFrame = {
  board: GameView;
  bounds: DOMRect;
  pieces: Map<string, DOMRect>;
  discard: Map<string, DOMRect>;
  opponents: Map<string, DOMRect>;
  stock?: DOMRect;
  central?: DOMRect;
};

export function readTableMotion(frame: HTMLElement, board: GameView): TableMotionFrame {
  const boxes = (attribute: 'data-piece-id' | 'data-discard-owner') => new Map(
    [...frame.querySelectorAll<HTMLElement>(`[${attribute}]`)].map(node =>
      [node.getAttribute(attribute)!, node.getBoundingClientRect()]),
  );
  return {
    board,
    bounds: frame.getBoundingClientRect(),
    pieces: boxes('data-piece-id'),
    discard: boxes('data-discard-owner'),
    opponents: new Map([...frame.querySelectorAll<HTMLElement>('[data-seat-id]')].flatMap(node => {
      const card = node.querySelector('.uno-opponent-card:last-child');
      return card ? [[node.dataset.seatId!, card.getBoundingClientRect()] as const] : [];
    })),
    stock: frame.querySelector('.stock-card, .stock-tile')?.getBoundingClientRect(),
    central: frame.querySelector('.target-pile')?.getBoundingClientRect(),
  };
}

function rect(point: Point) {
  return point instanceof HTMLElement ? point.getBoundingClientRect() : point;
}

export function animateTableMove(
  frame: HTMLElement,
  before: TableMotionFrame | null,
  board: GameView,
  move: TableMove,
  local: string,
  startDelay = 0,
  alreadyPresented = false,
) {
  if (board.kind === 'kelime' || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const animations: Animation[] = [];
  const ghosts: HTMLElement[] = [];
  const find = (selector: string) => frame.querySelector<HTMLElement>(selector);
  const seat = (id: string) => find(`[data-seat-id="${CSS.escape(id)}"]`);
  const discard = (id: string) => find(`[data-discard-owner="${CSS.escape(id)}"]`);
  const stock = find('.stock-card, .stock-tile');
  const pile = find('.target-pile');
  const hand = (id: string) => seat(id)?.querySelector<HTMLElement>('.uno-opponent-card:last-child') ?? seat(id);
  const row = find(board.kind === 'renk' ? '.card-hand' : '.okey-rack');
  const bounds = frame.getBoundingClientRect();
  const piece = (id: string) => find(`[data-piece-id="${CSS.escape(id)}"]`);
  const previous = (box?: DOMRect) => box && before ? new DOMRect(
    box.x + bounds.x - before.bounds.x, box.y + bounds.y - before.bounds.y, box.width, box.height,
  ) : null;
  const localAdditions = board.hand.filter(({id}) => !before?.pieces.has(id));
  const localRemovals = before?.board.hand.filter(({id}) => !board.hand.some(item => item.id === id)) ?? [];

  function fly(source: Point, destination: Point, delay = 0, face?: string, color?: string) {
    const from = rect(source);
    const to = rect(destination);
    if (!from?.width || !from.height || !to?.width || !to.height) return;
    const ghost = document.createElement('span');
    ghost.className = `table-flight table-flight-${board.kind}${face ? ' table-flight-face' : ''}`;
    ghost.dataset.flightKind = move.action;
    ghost.setAttribute('aria-hidden', 'true');
    if (color && /^[a-z]+$/.test(color)) ghost.dataset.color = color;
    if (board.kind === 'renk') {
      if (face) {
        ghost.classList.add('renk-card', `card-${color ?? 'wild'}`);
        const print = pile?.querySelector('.uno-face');
        const liveCard = board.top;
        if (print && move.card?.kind === liveCard.kind && move.card.color === liveCard.color && move.card.number === liveCard.number) {
          ghost.append(print.cloneNode(true));
        } else {
          const artwork = document.createElement('span');
          artwork.className = 'uno-face';
          const mark = document.createElement('span');
          mark.className = 'card-center';
          mark.textContent = face;
          artwork.append(mark);
          ghost.append(artwork);
        }
      } else ghost.classList.add('uno-back');
    } else {
      ghost.classList.add('okey-tile');
      if (face) {
        const print = document.createElement('span');
        print.className = `tile-print tile-${color ?? 'black'}`;
        const rank = document.createElement('b');
        rank.textContent = face;
        const mark = document.createElement('span');
        mark.className = 'tile-dot';
        print.append(rank);
        if (face !== '★') print.append(mark);
        ghost.append(print);
      }
    }
    const width = board.kind === 'renk' ? 42 : 33;
    const height = board.kind === 'renk' ? 59 : 43;
    const x = from.left + (from.width - width) / 2;
    const y = from.top + (from.height - height) / 2;
    const dx = to.left + (to.width - width) / 2 - x;
    const dy = to.top + (to.height - height) / 2 - y;
    Object.assign(ghost.style, {left: `${x}px`, top: `${y}px`, width: `${width}px`, height: `${height}px`});
    document.body.append(ghost);
    ghosts.push(ghost);
    const pace = board.kind === 'renk' ? move.action === 'deal' ? 190 : move.completed ? 205 : 225 : move.action === 'deal' ? 330 : 270;
    const animation = ghost.animate([
      {transform: 'translate3d(0, 0, 0) rotate(-6deg) scale(.9)', opacity: .35},
      {transform: `translate3d(${dx * .34}px, ${dy * .34 - 12}px, 0) rotate(3deg) scale(1.03)`, opacity: 1, offset: .3},
      {transform: `translate3d(${dx}px, ${dy}px, 0) scale(.91)`, opacity: .92},
    ], {duration: pace, delay: startDelay + delay, easing: 'cubic-bezier(.16,.65,.27,1)', fill: 'both'});
    animations.push(animation);
    animation.finished.then(() => ghost.remove(), () => ghost.remove());
  }

  function highlight(node: HTMLElement | null, emphasized = false) {
    if (!node) return;
    animations.push(node.animate([
      {filter: 'brightness(1)', scale: '1'},
      {filter: `brightness(${emphasized ? 1.45 : 1.25})`, scale: emphasized ? '1.055' : '1.02'},
      {filter: 'brightness(1)', scale: '1'},
    ], {duration: board.kind === 'renk' ? 380 : 350, delay: startDelay, easing: 'ease-out'}));
  }

  if (move.action === 'deal') {
    const players = Object.keys(board.counts);
    const largestHand = Math.max(0, ...Object.values(board.counts));
    for (let step = 0; step < largestHand; step++) {
      players.forEach((id, index) => {
        if (step >= board.counts[id]) return;
        if (board.kind === 'renk' && players.length > 4 && step > 2) return;
        fly(stock, id === local ? piece(board.hand[step]?.id ?? '') ?? row : hand(id), board.kind === 'renk' ? step * 8 + index * 5 : step * 22 + index * 8);
      });
    }
  }
  const actor = move.actor;
  if (actor && (move.action === 'play' || move.action === 'discard' || move.action === 'finish')) {
    const from = actor === local ? previous(before?.pieces.get(localRemovals[0]?.id ?? '')) ?? seat(actor) : previous(before?.opponents.get(actor)) ?? hand(actor);
    const to = (board.kind === 'okey' ? (move.action === 'finish' ? find('[data-okey-finish] .okey-piece-target, [data-okey-finish]') : null) ?? discard(actor) : pile?.querySelector<HTMLElement>('.renk-card') ?? pile) ?? pile ?? previous(before?.central) ?? seat(actor);
    const card = move.card;
    const tile = board.kind === 'okey' ? board.discards[actor]?.at(-1) ?? board.winningHand?.discard : undefined;
    const symbols = {skip: '⊘', reverse: '↔', draw2: '+2', wild: '✦', wild4: '+4', number: ''};
    const face = card ? card.kind === 'number' ? String(card.number ?? '') : symbols[card.kind] : tile ? String(tile.number ?? '★') : undefined;
    if (!alreadyPresented) fly(from, to, 0, face, card?.color ?? tile?.color ?? (tile && board.kind === 'okey' ? board.joker.color ?? undefined : undefined));
    if (move.skipped) highlight(seat(move.skipped), true);
    if (move.penaltyTarget && !move.draws?.some(draw => draw.player === move.penaltyTarget)) highlight(seat(move.penaltyTarget), true);
    if (card?.kind === 'reverse' && move.direction) {
      const arrow = find('.table-direction svg');
      if (arrow) animations.push(arrow.animate([
        {rotate: move.direction === 1 ? '-115deg' : '115deg', opacity: .4},
        {rotate: '0deg', opacity: 1},
      ], {duration: 280, delay: startDelay, easing: 'cubic-bezier(.2,.7,.3,1)'}));
      highlight(find('.table-direction'), true);
    }
    if (card?.kind === 'wild' || card?.kind === 'wild4') highlight(find('.active-color'), true);
  }
  if (board.kind === 'renk' && move.handTransfer) {
    const transfer = move.handTransfer;
    transfer.players.forEach((id, index) => {
      const destination = transfer.kind === 'swap' ? transfer.players[1 - index]
        : transfer.players[(index + transfer.direction + transfer.players.length) % transfer.players.length];
      const from = id === local ? row ?? seat(id) : previous(before?.opponents.get(id)) ?? hand(id);
      const to = destination === local ? row ?? seat(local) : hand(destination);
      // Only card backs travel between seats. New faces exist exclusively in the local hand.
      for (let card = 0; card < 3; card++) fly(from, to, 80 + card * 65);
      highlight(seat(id), true);
    });
  }
  if (move.action === 'chooseColor') highlight(find('.active-color'), true);
  for (const draw of move.draws ?? []) {
    if (alreadyPresented && draw.player === local && (move.action === 'draw' || move.action === 'take')) continue;
    const from = move.fromDiscard && draw.player === actor
      ? previous(before?.discard.get(move.fromDiscard)) ?? discard(move.fromDiscard) ?? previous(before?.central)
      : stock ?? previous(before?.stock);
    const count = Math.min(draw.count, 6);
    const pickedTile = move.fromDiscard && before?.board.kind === 'okey' && draw.player === actor
      ? before.board.discards[move.fromDiscard]?.at(-1)
      : undefined;
    for (let item = 0; item < count; item++) {
      const destination = draw.player === local ? piece(localAdditions[item]?.id ?? '') ?? row ?? seat(local) : hand(draw.player);
      fly(from, destination, board.kind === 'renk' ? item * 38 + (move.action === 'play' ? 55 : 0) : item * 35,
        pickedTile ? String(pickedTile.number ?? '★') : undefined, pickedTile?.color ?? (pickedTile && board.kind === 'okey' ? board.joker.color ?? undefined : undefined));
    }
    if (draw.count > 1) highlight(seat(draw.player), true);
  }
  if (move.declared && actor) highlight(seat(actor), true);
  if (move.completed) highlight(find('.result-emblem, .round-summary'), true);

  return () => {
    for (const animation of animations) animation.cancel();
    for (const ghost of ghosts) ghost.remove();
  };
}
