import {motion,useReducedMotion} from 'motion/react';
import {useTranslation} from 'react-i18next';

export function CardTower({score,lives}:{score:number;lives:number}) {
  const reduce=useReducedMotion(),{t}=useTranslation();
  const height=Math.min(8,Math.ceil(score/50));
  return <div className="card-tower" data-out={lives===0 || undefined} aria-label={t('kelimeTowerScore',{count:score})}>
    <span className="tower-foundation" aria-hidden="true">{Array.from({length:height},(_,i)=><motion.i key={i} style={{bottom:i*3}} initial={reduce?false:{opacity:0,y:-8}} animate={{opacity:1,y:0}} transition={{duration:.2}}/>)}<motion.span className="tower-stability" key={lives} animate={!reduce?{x:lives?[0,-3,3,0]:[0,-4,4,0],opacity:lives?1:.25}:{opacity:lives?1:.25}} transition={{duration:.25}}>▱</motion.span></span>
    <strong>{score}</strong>
  </div>;
}
