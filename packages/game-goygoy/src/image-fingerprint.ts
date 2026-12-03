// A 64-bit difference hash survives resizing and re-encoding. Compare decoded pixels,
// never file names: two JPEG/WebP versions of one reaction must not become two cards.
export function imageDifferenceHash(rgba: readonly number[]): string {
  if (rgba.length !== 9 * 8 * 4) throw new Error('Expected a 9 × 8 RGBA image')
  const luminance = (index: number) => .299 * rgba[index * 4]! + .587 * rgba[index * 4 + 1]! + .114 * rgba[index * 4 + 2]!
  let hash = 0n
  for (let row = 0; row < 8; row++) for (let column = 0; column < 8; column++) {
    hash = (hash << 1n) | BigInt(luminance(row * 9 + column) > luminance(row * 9 + column + 1))
  }
  return hash.toString(16).padStart(16,'0')
}

export function imageHashDistance(first: string, second: string): number {
  let bits = BigInt(`0x${first}`) ^ BigInt(`0x${second}`)
  let count = 0
  while (bits) { bits &= bits - 1n; count++ }
  return count
}
