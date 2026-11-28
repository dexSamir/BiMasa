import type { Avatar as AvatarId } from '@bimasa/shared'

const palettes: Record<AvatarId, [string, string, string]> = {
  fox: ['#65483a', '#da9064', '#ffe2b5'],
  panda: ['#3c5646', '#e0dbbb', '#354138'],
  owl: ['#4e5040', '#af8c60', '#f1d69f'],
  cat: ['#664740', '#e3b375', '#f9dec0'],
  bear: ['#573e34', '#bd8557', '#efc69b'],
  rabbit: ['#455a4c', '#d7d1af', '#d89382'],
}

export function Avatar({ animal, size = 40 }: { animal: AvatarId; size?: number }) {
  const [background, fur, detail] = palettes[animal]
  return (
    <svg width={size} height={size} viewBox="0 0 52 52" aria-hidden="true" className="avatar">
      <circle cx="26" cy="26" r="26" fill={background} />
      {animal === 'rabbit' && <path d="M17 27C12 17 13 5 18 4c5-1 8 12 8 20 0-8 4-20 9-19 5 2 3 15-1 22" fill={fur}/>}
      {(animal === 'fox' || animal === 'cat') && <path d="m10 25 1-16 12 11m17 5-1-16-12 11" fill={fur} stroke={fur} strokeWidth="2" strokeLinejoin="round"/>}
      {(animal === 'panda' || animal === 'bear') && <path d="M21 18a8 8 0 1 1-16 0 8 8 0 0 1 16 0Zm26 0a8 8 0 1 1-16 0 8 8 0 0 1 16 0Z" fill={animal === 'panda' ? detail : fur}/>}
      <path d={animal === 'owl' ? 'M8 19V10l8 4c4-3 16-3 20 0l8-4v13c0 12-7 20-18 20S8 35 8 23Z' : 'M8 28c0-9 8-15 18-15s18 6 18 15-8 15-18 15S8 37 8 28Z'} fill={fur}/>
      {(animal === 'panda' || animal === 'owl') && <path d="M23 26a5.5 6 0 1 1-11 0 5.5 6 0 0 1 11 0Zm17 0a5.5 6 0 1 1-11 0 5.5 6 0 0 1 11 0Z" fill={detail}/>}
      {animal === 'fox' && <path d="M11 30c6 0 10 2 15 8 5-6 9-8 15-8-2 7-8 12-15 13-7-1-13-6-15-13Z" fill={detail}/>}
      {animal === 'bear' && <ellipse cx="26" cy="34" rx="9" ry="6" fill={detail}/>}
      <path d="M17.7 27h.1m16.4 0h.1" stroke={animal === 'panda' ? '#f9eaca' : '#2b342b'} strokeWidth="3.5" strokeLinecap="round"/>
      <path d="M24 33h4l-2 2Z" fill="#49372f" stroke="#49372f" strokeLinejoin="round"/>
      {animal === 'rabbit' && <path d="M12 33h4m20 0h4" stroke={detail} strokeWidth="3" strokeLinecap="round"/>}
    </svg>
  )
}
