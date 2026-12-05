import {useState} from 'react';
import {useTranslation} from 'react-i18next';
const preferenceKey=(player:string)=>`bimasa.live-tables.enabled.${player}`;
export function liveTablesEnabled(player:string) {try{return localStorage.getItem(preferenceKey(player))!=='false';}catch{return true;}}
export function LiveTablePreference({player}:{player:string}) {
 const {t}=useTranslation();const [enabled,setEnabled]=useState(()=>liveTablesEnabled(player));
 return <label className="checkbox-row"><input type="checkbox" checked={enabled} onChange={event=>{
  const value=event.currentTarget.checked;setEnabled(value);
  try{localStorage.setItem(preferenceKey(player),String(value));}catch{/* Keep the preference in memory if browser storage is unavailable. */}
  window.dispatchEvent(new CustomEvent('bimasa:live-tables',{detail:{player,enabled:value}}));
 }}/>{t('liveTablePreference')}</label>;
}
