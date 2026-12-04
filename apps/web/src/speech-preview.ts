/** Visible graphemes, independent of UTF-16 length. Chat history remains untouched. */
export const speechPreviewLimit = 48
const graphemes = new Intl.Segmenter(undefined, { granularity: 'grapheme' })

export function speechPreview(text: string, limit = speechPreviewLimit): string {
  const parts = [...graphemes.segment(text)].map(part => part.segment)
  return parts.length <= limit ? text : parts.slice(0, limit).join('').trimEnd() + '…'
}
