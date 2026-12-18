export function normalizeAnswer(text: string) {
  return text.normalize('NFKC').replace(/[ıİI]/g, 'i').toLowerCase()
    .normalize('NFD').replace(/\p{M}/gu, '').replace(/ç/g,'c').replace(/ğ/g,'g')
    .replace(/ş/g,'s').trim().replace(/\s+/g,' ');
}
