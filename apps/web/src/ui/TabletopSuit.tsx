// Four printed suits keep the artwork distinguishable without colour.
export function TabletopSuit({suit, label}:{suit:number; label?:string}) {
  return <svg className="tabletop-suit" viewBox="0 0 60 60" role={label ? "img" : undefined} aria-label={label} aria-hidden={label ? undefined : true} fill="currentColor">
    {suit===0 && <>
      <path d="M26 14 20 6l8 3 3-7 3 7 8-4-5 10C61 19 56 55 30 55S-1 18 26 14"/>
      <path d="M15 31Q20 14 40 20M29 25l-3 19m6-17 4 18" fill="none" stroke="#f2bd84" strokeWidth="2"/>
      {[21,30,39].map(x=><circle key={x} cx={x} cy="35" r="3" fill="#ffda9b"/>)}
    </>}
    {suit===1 && <>
      <path d="M29 3 9 35h20zm4 6v26h16Q37 25 33 9M4 38h52L43 48H15Z"/>
      <path d="M5 53q6-4 12 0t12 0 12 0 12 0" stroke="currentColor" fill="none" strokeWidth="3"/>
    </>}
    {suit===2 && <>
      <path d="M18 18Q26 1 44 6q-4 14-26 12"/>
      <path d="M6 29q6-1 10-5 13-11 31 4l8 3-3 7Q37 66 12 40Z" fill="#e4ae40" stroke="currentColor" strokeWidth="2"/>
      <path d="M17 31q12-8 20-3" fill="none" stroke="#fff3b8" strokeWidth="4"/>
    </>}
    {suit===3 && <>
      <path d="M13 55 44 6m-18 29Q5 31 9 11q14 4 17 24m6-6q7-15 24-10-6 11-24 10"/>
      <path d="M13 55 44 6" stroke="currentColor" strokeWidth="3"/>
      <ellipse cx="37" cy="41" rx="8" ry="12" fill="#788440"/>
      <path d="M33 40q0-6 4-6" stroke="#fff2d9" strokeWidth="2" fill="none"/>
    </>}
  </svg>
}
