import {useRef,useState} from 'react';
import {Ellipsis,Flag,Ban} from 'lucide-react';
import {useTranslation} from 'react-i18next';
import {Dialog} from './Dialog';
import {ReportDialog} from './Conversation';
export function PublicProfileMenu({username,name,canBlock,onBlocked,onNotice}:{username:string;name:string;canBlock:boolean;onBlocked:()=>void;onNotice:(text:string)=>void}) {
 const {t}=useTranslation(),menu=useRef<HTMLDetailsElement>(null);
 const [dialog,setDialog]=useState<'report'|'block'>(),[error,setError]=useState(''),[busy,setBusy]=useState(false);
 function open(next:'report'|'block'){menu.current?.removeAttribute('open');setError('');setDialog(next);}
 async function send(action:'report'|'block',reason?:string){
  setError('');setBusy(true);
  try {
   const response=await fetch(`/api/public-profiles/${encodeURIComponent(username)}/${action}`,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(reason?{reason}:{})});
   const result=await response.json() as {error?:string};
   if(!response.ok)throw Error(result.error??'error');
   if(action==='block')onBlocked();else onNotice(t('reported'));
   setDialog(undefined);return true;
  }catch(e){setError(t(e instanceof Error?e.message:'error',{defaultValue:t('error')}));return false;}
  finally{setBusy(false);}
 }
 return <><details ref={menu} className="public-profile-menu"><summary className="icon-button" aria-label={t('publicProfileActions')}><Ellipsis size={20}/></summary><div><button className="quiet-button" onClick={()=>open('report')}><Flag size={16}/>{t('publicReportProfile')}</button>{canBlock&&<button className="quiet-button" onClick={()=>open('block')}><Ban size={16}/>{t('block')}</button>}</div></details>
 {dialog==='report'&&<ReportDialog error={error} hint={t('publicReportEvidence')} onClose={()=>{if(!busy)setDialog(undefined)}} onReport={reason=>send('report',reason)}/>}
 {dialog==='block'&&<Dialog title={t('blockConfirmTitle')} onClose={()=>{if(!busy)setDialog(undefined)}}><p>{t('blockConfirmDescription',{name})}</p><p className="muted">{t('publicVisibilityNotice')}</p>{error&&<p role="alert">{error}</p>}<button className="button primary" disabled={busy} onClick={()=>void send('block')}>{t('block')}</button></Dialog>}</>;
}
