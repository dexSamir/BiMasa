import {useEffect,useState} from 'react';
import {useTranslation} from 'react-i18next';
import type {PushPreferences} from '@bimasa/shared';

export default function PushSettings() {
  const {t}=useTranslation();
  const [config,setConfig]=useState<{publicKey:string|null;preferences:PushPreferences}>();
  const [busy,setBusy]=useState(false),[notice,setNotice]=useState('');
  const supported='Notification' in window&&'PushManager' in window&&'serviceWorker' in navigator&&window.isSecureContext;
  useEffect(()=>{const controller=new AbortController();void fetch('/api/push',{signal:controller.signal}).then(async response=>{if(!response.ok)throw Error();return response.json() as Promise<NonNullable<typeof config>>}).then(setConfig).catch(()=>{if(!controller.signal.aborted)setNotice(t('error'))});return ()=>controller.abort()},[t]);
  async function save(enable:boolean) {
    if(!config||busy)return;setBusy(true);setNotice('');
    try {
      let subscription:PushSubscription|null=null;
      if(enable) {
        if(Notification.permission==='denied'){setNotice(t('pushDenied'));return;}
        const permission=Notification.permission==='granted'?'granted':await Notification.requestPermission();
        if(permission!=='granted'){setNotice(t('pushDenied'));return;}
        const registration=await navigator.serviceWorker.getRegistration()??await navigator.serviceWorker.register('/sw.js');
        await navigator.serviceWorker.ready;
        const raw=atob(config.publicKey!.replace(/-/g,'+').replace(/_/g,'/'));
        const key=Uint8Array.from(raw,char=>char.charCodeAt(0));
        subscription=await registration.pushManager.getSubscription()??await registration.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:key});
      } else {
        subscription=await (await navigator.serviceWorker.getRegistration())?.pushManager.getSubscription()??null;
      }
      const preferences={...config.preferences,enabled:enable};
      const response=await fetch('/api/push',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({preferences,...(enable&&subscription?{subscription:subscription.toJSON()}:{}),...(!enable&&subscription?{remove:subscription.endpoint}:{})})});
      if(!response.ok)throw Error();
      if(!enable)await subscription?.unsubscribe();
      setConfig({...config,preferences});setNotice(t('pushSaved'));
    }catch{setNotice(t('error'));}
    finally{setBusy(false);}
  }
  function update(fields:Partial<PushPreferences>) {if(config)setConfig({...config,preferences:{...config.preferences,...fields}});}
  return <details className="profile-details"><summary>{t('pushTitle')}</summary><p className="muted">{t('pushHint')}</p>{!supported?<p>{t('pushUnsupported')}</p>:!config?.publicKey?<p>{t('pushUnavailable')}</p>:<div className="form-stack">{(['follows','invites','activity'] as const).map(category=><label className="checkbox-row" key={category}><input type="checkbox" checked={config.preferences[category]} onChange={event=>update({[category]:event.target.checked})}/>{t(`push_${category}`)}</label>)}<fieldset><legend>{t('pushQuietHours')}</legend><div className="actions"><label>{t('pushQuietStart')}<input type="number" min={0} max={23} value={config.preferences.quietStart} onChange={event=>update({quietStart:Number(event.target.value)})}/></label><label>{t('pushQuietEnd')}<input type="number" min={0} max={23} value={config.preferences.quietEnd} onChange={event=>update({quietEnd:Number(event.target.value)})}/></label></div><small>{config.preferences.timeZone}</small></fieldset><div className="actions"><button type="button" className="button secondary" disabled={busy||Notification.permission==='denied'} onClick={()=>void save(true)}>{t(config.preferences.enabled?'save':'pushEnable')}</button><button type="button" className="quiet-button" disabled={busy} onClick={()=>void save(false)}>{t('pushDisable')}</button></div>{Notification.permission==='denied'&&<p>{t('pushDenied')}</p>}</div>}{notice&&<p role="status">{notice}</p>}</details>;
}
