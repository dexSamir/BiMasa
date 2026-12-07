import {useEffect,useState} from 'react';
import {useTranslation} from 'react-i18next';
import {motion,useReducedMotion} from 'motion/react';
import {Copy,Download,Share2} from 'lucide-react';
import type {DailyKelimeView,Profile} from '@bimasa/shared';
import {CardTower} from './CardTower';
import './kelime.css';
import './daily-kelime.css';

const skyline={common:'▂',uncommon:'▃',rare:'▅',legendary:'█'};
export default function DailyKelime({profile,signIn}:{profile:Profile|null;signIn:()=>void}) {
  const {t}=useTranslation(),reduce=useReducedMotion();
  const [view,setView]=useState<DailyKelimeView>();
  const [text,setText]=useState(''),[busy,setBusy]=useState(false),[error,setError]=useState(''),[notice,setNotice]=useState('');
  const [clock,setClock]=useState(Date.now()),[offset,setOffset]=useState(0);
  function update(next:DailyKelimeView) {const now=Date.now();setView(next);setClock(now);setOffset(next.serverNow-now);setText('');}
  useEffect(()=>{
    const controller=new AbortController();
    void fetch('/api/kelime-daily',{signal:controller.signal}).then(async response=>{if(!response.ok){const result=await response.json() as {error?:string};throw Error(result.error??'error')}return response.json() as Promise<DailyKelimeView>}).then(update).catch(error=>{if(!controller.signal.aborted)setError(t(error instanceof Error?error.message:'error',{defaultValue:t('error')}))});
    return ()=>controller.abort();
  },[profile?.id,t]);
  useEffect(()=>{const timer=setInterval(()=>setClock(Date.now()),250);return ()=>clearInterval(timer)},[]);
  const remaining=view?.deadline?Math.max(0,Math.ceil((view.deadline-clock-offset)/1000)):25;
  const expired=view?.started&&!view.complete&&remaining===0;
  async function send(type:'start'|'answer',answerText=text) {
    if(busy) return;
    setBusy(true);setError('');
    try {
      const response=await fetch('/api/kelime-daily',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(type==='start'?{type}:{type,index:view?.index,text:answerText})});
      if(!response.ok){const result=await response.json() as {error?:string};throw Error(result.error??'error')}
      update(await response.json() as DailyKelimeView);
    } catch(error) {setError(t(error instanceof Error?error.message:'error',{defaultValue:t('error')}));}
    finally {setBusy(false);}
  }
  const symbols=view?.results.map(result=>result.tier?skyline[result.tier]:'·').join('')??'';
  const shareText=`BiMasa · ${t('kelime')}\n${t('dailyKelime')} · ${view?.date}\n\n${symbols}\n\n${view?.total ?? 0} ${t('dailyPoints')}\n${new URL('/gunun-7si',location.origin).href}`;
  async function share(native=false) {
    try {
      if(native&&navigator.share) await navigator.share({text:shareText,url:new URL('/gunun-7si',location.origin).href});
      else {await navigator.clipboard.writeText(shareText);setNotice(t('dailyCopied'));}
    } catch {setNotice(shareText);}
  }
  function download() {
    const canvas=document.createElement('canvas');canvas.width=1000;canvas.height=800;
    const ctx=canvas.getContext('2d');if(!ctx) return;
    ctx.fillStyle='#132d23';ctx.fillRect(0,0,1000,800);ctx.fillStyle='#faf6e9';ctx.textAlign='center';ctx.font='bold 38px sans-serif';ctx.fillText('BiMasa · '+t('kelime'),500,140);
    ctx.font='56px sans-serif';ctx.fillText(t('dailyKelime'),500,235);ctx.font='26px sans-serif';ctx.fillText(view?.date??'',500,295);
        const tiers=['common','uncommon','rare','legendary'];
    for(const [index,result] of (view?.results??[]).entries()) {
      const rank=result.tier?tiers.indexOf(result.tier):-1;
      const height=rank<0?5:[30,50,80,110][rank]!;
      const x=500-7*66/2+index*66;
      ctx.fillStyle=rank===3?'#d4b15b':rank===2?'#b2a3cf':'#c8df9f';ctx.fillRect(x,450-height,50,height);
      ctx.fillStyle='#faf6e9';ctx.font='18px sans-serif';ctx.fillText(String(index+1),x+25,480);
    }
    ctx.fillStyle='#c8df9f';ctx.font='bold 56px sans-serif';ctx.fillText(`${view?.total ?? 0} ${t('dailyPoints')}`,500,560);
    ctx.font='24px sans-serif';ctx.fillText('Oyun bahane, sohbet şahane.',500,680);
    canvas.toBlob(blob=>{if(!blob)return;const url=URL.createObjectURL(blob);const link=document.createElement('a');link.href=url;link.download=`bimasa-gunun-7si-${view?.date}.png`;link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);});
  }
  return <main id="main" className="site-main daily-kelime"><header><p className="eyebrow">{t('kelime')} · {t('dailySolo')}</p><h1>{t('dailyKelime')}</h1><p>{t('dailyIntro')}</p></header>
    {!view?(!error&&<p role="status">{t('loading')}</p>):view.complete?<section className="daily-kelime-result"><h2>{view.total} {t('dailyPoints')}</h2><div className="daily-skyline" aria-label={t('dailySkyline')}>{view.results.map((result,i)=><motion.span key={i} data-tier={result.tier??'miss'} initial={reduce?false:{scaleY:0}} animate={{scaleY:1}} transition={{duration:.2,delay:reduce?0:i*.06}}><i style={{height:result.tier?`${[20,35,55,80][['common','uncommon','rare','legendary'].indexOf(result.tier)]}px`:'4px'}}/><small>{i+1}</small></motion.span>)}</div><p>{view.date}</p><div className="actions"><button className="button secondary" onClick={()=>void share()}><Copy size={16}/>{t('dailyCopy')}</button><button className="button secondary" onClick={()=>void share(true)}><Share2 size={16}/>{t('shareResult')}</button><button className="button secondary" onClick={download}><Download size={16}/>{t('dailyDownload')}</button></div><p className="muted">{t('dailyTomorrow')}</p></section>:!view.started?<section className="daily-kelime-start"><div className="daily-seven" aria-hidden="true">7</div><button className="button primary" disabled={busy} onClick={()=>profile?void send('start'):signIn()}>{t('dailyStart')}</button></section>:<section className="daily-kelime-play"><div className="daily-kelime-status"><span>{view.index+1} / 7</span><span role="timer" aria-label={t('kelimeTime')}>{remaining}s</span><CardTower score={view.total} lives={1}/></div><motion.h2 key={view.index} initial={reduce?false:{opacity:0,y:6}} animate={{opacity:1,y:0}}>{view.question?.text}</motion.h2><form className="field" onSubmit={event=>{event.preventDefault();void send('answer')}}><label htmlFor="daily-answer">{t('kelimeAnswer')}</label><div className="kelime-input-row"><input key={view.index} id="daily-answer" value={text} onChange={event=>setText(event.target.value)} maxLength={120} disabled={busy||expired} autoComplete="off" enterKeyHint="send"/><button className="button primary" disabled={busy||(!text.trim()&&!expired)}>{t(expired?'dailyContinue':'kelimeSubmit')}</button></div></form><button className="quiet-button" disabled={busy} onClick={()=>{void send('answer','')}}>{t('dailySkip')}</button><p className="muted">{t('dailyOneAttempt')}</p><div className="daily-progress" aria-label={t('dailySkyline')}>{view.results.map((r,i)=><span key={i}>{r.tier?skyline[r.tier]:'·'}</span>)}</div></section>}
    {error&&<p role="alert">{error}</p>}{notice&&<p className="daily-share-notice" role="status">{notice}</p>}
  </main>;
}
