import {useState} from 'react';
import {useTranslation} from 'react-i18next';
import {forgetProviderSession} from './auth';

const copy = {
  tr: { title:'Hesap ve oturumlar', current:'Bu oturum', expires:'Bitiş', revoke:'Oturumu kapat', load:'Oturumları göster', signout:'Çıkış yap', all:'Tüm oturumlardan çık', delete:'Hesabı sil', warning:'Bağlanmamış bir misafir hesabına çıktıktan sonra tekrar erişemeyebilirsin.', confirm:'Profilin ve bağlantıların silinsin mi? Moderasyon kayıtları saklama süresi boyunca korunabilir.', fail:'İşlem tamamlanamadı.', provider:'BiMasa oturumu kapandı. Kimlik sağlayıcısındaki oturumun kapandığı doğrulanamadı.' },
  az: { title:'Hesab və sessiyalar', current:'Bu sessiya', expires:'Bitmə vaxtı', revoke:'Sessiyanı bağla', load:'Sessiyaları göstər', signout:'Çıxış et', all:'Bütün sessiyalardan çıx', delete:'Hesabı sil', warning:'Birləşdirilməmiş qonaq hesabından çıxdıqdan sonra ona yenidən daxil olmaya bilərsən.', confirm:'Profilin və əlaqələrin silinsin? Moderasiya qeydləri saxlanma müddətində qoruna bilər.', fail:'Əməliyyat tamamlanmadı.', provider:'BiMasa sessiyası bağlandı. Kimlik provayderində çıxış təsdiqlənmədi.' },
  en: { title:'Account and sessions', current:'This session', expires:'Expires', revoke:'Revoke session', load:'Show sessions', signout:'Sign out', all:'Sign out everywhere', delete:'Delete account', warning:'Signing out may permanently end access to an unlinked guest account.', confirm:'Delete your profile and connections? Moderation records may be kept for their retention period.', fail:'The request could not be completed.', provider:'BiMasa signed out. The identity provider sign-out could not be verified.' },
};

type Session = {id:string;expires:number;current:boolean};
export default function AccountControls({onSignedOut}:{onSignedOut:()=>void}) {
  const {i18n} = useTranslation();
  const locale = i18n.language.startsWith('az') ? 'az' : i18n.language.startsWith('en') ? 'en' : 'tr';
  const t = copy[locale];
  const [list,setList] = useState<Session[]>();
  const [busy,setBusy] = useState(false);
  const [status,setStatus] = useState('');
  async function load() {
    setBusy(true);
    try {
      const response = await fetch('/api/account/sessions');
      if (!response.ok) throw new Error();
      setList((await response.json() as {sessions:Session[]}).sessions);
    } catch { setStatus(t.fail); }
    finally { setBusy(false); }
  }
  async function send(path:string,body:object,endsHere:boolean) {
    setBusy(true);
    setStatus('');
    const adult = localStorage.getItem('bimasa.adult');
    try {
      if (endsHere) localStorage.removeItem('bimasa.adult');
      const response = await fetch('/api/account/' + path, {method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)});
      if (!response.ok) throw new Error();
      if (!endsHere) { await load(); return; }
      try { await forgetProviderSession(path === 'sign-out-all' || path === 'delete'); }
      catch { window.alert(t.provider); }
      onSignedOut();
    } catch {
      if (endsHere && adult) localStorage.setItem('bimasa.adult',adult);
      setStatus(t.fail);
    } finally { setBusy(false); }
  }
  return <details>
    <summary>{t.title}</summary>
    <p>{t.warning}</p>
    {list ? <ul>{list.map(item => <li key={item.id}>
      {item.current && <strong>{t.current} · </strong>}{t.expires}: {new Date(item.expires).toLocaleString(locale)}{' '}
      <button type="button" className="quiet-button" disabled={busy} onClick={() => {void send('sessions/revoke',{id:item.id},item.current);}}>{t.revoke}</button>
    </li>)}</ul> : <button type="button" className="quiet-button" disabled={busy} onClick={() => {void load();}}>{t.load}</button>}
    <div className="actions">
      <button type="button" className="quiet-button" disabled={busy} onClick={() => {if (window.confirm(t.warning)) void send('sign-out',{},true);}}>{t.signout}</button>
      <button type="button" className="quiet-button" disabled={busy} onClick={() => {if (window.confirm(t.warning)) void send('sign-out-all',{},true);}}>{t.all}</button>
      <button type="button" className="quiet-button" disabled={busy} onClick={() => {if (window.confirm(t.confirm)) void send('delete',{confirm:true},true);}}>{t.delete}</button>
    </div>
    {status && <p role="status">{status}</p>}
  </details>;
}
