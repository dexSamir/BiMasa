const access = document.querySelector('#access')
const status = document.querySelector('#status')
const results = document.querySelector('#results')
const logout = document.querySelector('#logout')
const more = document.querySelector('#more')
const sessions = document.querySelector('#sessions')
const sessionList = document.querySelector('#session-list')
let cursor = null

const variants = {
  tr: {
    open:'Açık', escalated:'Üst incelemede', resolved:'Çözüldü', standard:'Standart', high:'Yüksek', urgent:'Acil',
    assign:'Üstlen', escalate:'Yükselt', resolve:'Çöz', suspend:'Geçici uzaklaştır', ban:'Kalıcı uzaklaştır', restore:'Uzaklaştırmayı kaldır',
    heading:'Moderasyon', logout:'Çıkış yap', identity:'Moderatör kimliği', password:'Parola', login:'Oturum aç', more:'Daha fazla bildirim', sessions:'Moderatör oturumları',
    queue:'Bildirimler', empty:'Yeni bildirim yok', denied:'Oturum açılamadı veya süresi doldu.', error:'İşlem tamamlanamadı',
    report:'Bildirim', minutes:'dk', owner:'Sorumlu', unassigned:'Atanmamış', suspension:'Uzaklaştırma', permanent:'Kalıcı', openEvidence:'Kısıtlı kanıtı aç', evidence:'Olay kanıtı',
    note:'Karar notu', severity:'Öncelik', hours:'Geçici uzaklaştırma süresi (saat)', noteRequired:'Önce karar notu yazın.', confirmBan:'Kalıcı uzaklaştırma onaylansın mı?', revoke:'Oturumu kapat',
  },
  az: {
    open:'Açıq', escalated:'Yuxarı baxışda', resolved:'Həll edilib', standard:'Standart', high:'Yüksək', urgent:'Təcili',
    assign:'Üzərinə götür', escalate:'Yönləndir', resolve:'Həll et', suspend:'Müvəqqəti uzaqlaşdır', ban:'Həmişəlik uzaqlaşdır', restore:'Uzaqlaşdırmanı ləğv et',
    heading:'Moderasiya', logout:'Çıxış et', identity:'Moderator identifikatoru', password:'Parol', login:'Daxil ol', more:'Daha çox şikayət', sessions:'Moderator sessiyaları',
    queue:'Şikayətlər', empty:'Yeni şikayət yoxdur', denied:'Sessiya açılmadı və ya vaxtı bitib.', error:'Əməliyyat tamamlanmadı',
    report:'Şikayət', minutes:'dəq', owner:'Məsul şəxs', unassigned:'Təyin edilməyib', suspension:'Uzaqlaşdırma', permanent:'Həmişəlik', openEvidence:'Məhdud sübutu aç', evidence:'Hadisəyə dair sübut',
    note:'Qərar qeydi', severity:'Prioritet', hours:'Müvəqqəti uzaqlaşdırma müddəti (saat)', noteRequired:'Əvvəlcə qərar qeydini yazın.', confirmBan:'Həmişəlik uzaqlaşdırma təsdiqlənsin?', revoke:'Sessiyanı bağla',
  },
  en: {
    open:'Open', escalated:'Escalated', resolved:'Resolved', standard:'Standard', high:'High', urgent:'Urgent',
    assign:'Assign to me', escalate:'Escalate', resolve:'Resolve', suspend:'Suspend temporarily', ban:'Ban', restore:'Restore access',
    heading:'Moderation', logout:'Sign out', identity:'Moderator ID', password:'Password', login:'Sign in', more:'More reports', sessions:'Moderator sessions',
    queue:'Reports', empty:'No new reports', denied:'Sign-in failed or the session expired.', error:'The request could not be completed',
    report:'Report', minutes:'min', owner:'Assigned to', unassigned:'Unassigned', suspension:'Suspension', permanent:'Permanent', openEvidence:'Open restricted evidence', evidence:'Incident evidence',
    note:'Decision note', severity:'Severity', hours:'Temporary suspension length (hours)', noteRequired:'Write a decision note first.', confirmBan:'Permanently suspend this account?', revoke:'Revoke session',
  },
}
const requested = localStorage.getItem('bimasa.language')
const language = requested === 'az' || requested === 'en' ? requested : 'tr'
const labels = variants[language]
document.documentElement.lang = language
document.title = 'BiMasa · ' + labels.heading
for (const [selector,key] of [
  ['h1','heading'],['#logout','logout'],['label[for=identity]','identity'],
  ['label[for=password]','password'],['#access button','login'],['#more','more'],
  ['#sessions summary','sessions'],
]) document.querySelector(selector).textContent = labels[key]
results.setAttribute('aria-label',labels.queue)

const node = (tag, text) => {
  const item = document.createElement(tag)
  if (text !== undefined) item.textContent = text
  return item
}
const action = (label, handler) => {
  const button = node('button', label)
  button.type = 'button'
  button.addEventListener('click', async () => {
    button.disabled = true
    try { await handler() } catch (error) { status.textContent = error.message }
    finally { button.disabled = false }
  })
  return button
}
async function request(path, value) {
  const response = await fetch('/api/mod/' + path, value === undefined ? {} : {
    method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify(value),
  })
  if (!response.ok) throw new Error(response.status === 401 ? labels.denied : labels.error + ' (' + response.status + ').')
  return response.json()
}
const timestamp = date => new Date(date).toLocaleString(language)
// Only called after the existing restricted evidence request and its audit entry.
export async function drawingEvidence(text) {
 try {
  const entry=JSON.parse(text);
  if(entry?.kind!=='drawing'||!Array.isArray(entry.drawing?.strokes)||entry.drawing.strokes.length>120)return null;
  const {renderDrawing}=await import('/drawing-renderer.js');
  const canvas=document.createElement('canvas');canvas.width=1000;canvas.height=625;
  canvas.setAttribute('role','img');canvas.setAttribute('aria-label',labels.evidence);canvas.style.cssText='display:block;width:100%;height:auto;border-radius:12px';
  renderDrawing(canvas.getContext('2d'),entry.drawing,1000,625);return canvas;
 }catch{return null}
}
function renderReport(report, operator) {
  const card = node('article')
  const ageMinutes = Math.floor(report.ageMs / 60000)
  card.append(node('h2', report.nickname),
    node('p', [report.reason, labels[report.status], labels[report.severity]].join(' · ')),
    node('p', labels.report + ': ' + timestamp(report.created) + ' · ' + ageMinutes + ' ' + labels.minutes + ' · ' + labels.owner + ': ' + (report.assigned ?? labels.unassigned)))
  if (report.suspension) card.append(node('p', labels.suspension + ': ' + (report.suspension.until ? timestamp(report.suspension.until) : labels.permanent)))
  if (operator.role !== 'triage') {
    const evidence = node('section')
    card.append(action(labels.openEvidence, async () => {
      const detail = await request('reports/' + report.id)
      evidence.replaceChildren(node('h3',labels.evidence))
      if (detail.evidence) evidence.append(report.reason==='cizgi_content' ? (await drawingEvidence(detail.evidence.text)) ?? node('blockquote',detail.evidence.text) : node('blockquote',detail.evidence.text))
      for (const context of detail.context) evidence.append(node('blockquote',timestamp(context.time) + ' · ' + context.text))
      for (const item of detail.previous) evidence.append(node('p',[timestamp(item.time),item.operator ?? '—',labels[item.action] ?? item.action,item.note].filter(Boolean).join(' · ')))
    }), evidence)
  }
  const form = node('form')
  const note = node('textarea')
  note.placeholder = labels.note
  note.setAttribute('aria-label',labels.note)
  note.maxLength = 500
  const severity = node('select')
  severity.setAttribute('aria-label',labels.severity)
  for (const key of ['standard','high','urgent']) {
    const option = node('option',labels[key])
    option.value = key
    severity.append(option)
  }
  severity.value = report.severity
  const hours = node('input')
  hours.type = 'number'
  hours.min = '1'
  hours.max = '720'
  hours.value = '24'
  hours.setAttribute('aria-label',labels.hours)
  const controls = node('div')
  controls.className = 'controls'
  const actions = ['assign','escalate']
  if (operator.role !== 'triage') actions.push('resolve')
  if (operator.role !== 'triage' && report.actionablePlayer) {
    actions.push('suspend')
    if (operator.role === 'admin') actions.push('ban','restore')
  }
  for (const kind of actions) controls.append(action(labels[kind], async () => {
    if (kind !== 'assign' && !note.value.trim()) throw new Error(labels.noteRequired)
    if (kind === 'ban' && !window.confirm(labels.confirmBan)) return
    if (kind === 'suspend' && !hours.reportValidity()) return
    await request('action',{report:report.id,action:kind,note:note.value,severity:severity.value,...(kind === 'suspend' ? {hours:Number(hours.value)} : {})})
    await load()
  }))
  form.addEventListener('submit', event => event.preventDefault())
  form.append(note,severity)
  if (actions.includes('suspend')) form.append(hours)
  card.append(form)
  form.append(controls)
  return card
}
async function load(append = false) {
  const page = await request('reports' + (append && cursor ? '?cursor=' + encodeURIComponent(cursor) : ''))
  access.hidden = true
  logout.hidden = false
  sessions.hidden = false
  cursor = page.nextCursor
  more.hidden = !cursor
  status.textContent = page.operator.name + ' · ' + (page.reports.length ? labels.queue : labels.empty)
  if (!append) results.replaceChildren()
  results.append(...page.reports.map(report => renderReport(report,page.operator)))
}
access.addEventListener('submit',async event => {
  event.preventDefault()
  const password = document.querySelector('#password')
  try {
    await request('login',{id:document.querySelector('#identity').value.trim(),password:password.value})
    await load()
  } catch (error) { status.textContent = error.message }
  finally { password.value = '' }
})
more.addEventListener('click',() => { void load(true).catch(error => { status.textContent = error.message }) })
logout.addEventListener('click',async () => {
  try { await request('logout',{}); window.location.reload() }
  catch (error) { status.textContent = error.message }
})
sessions.addEventListener('toggle',async () => {
  if (!sessions.open) return
  try {
    const data = await request('sessions')
    sessionList.replaceChildren(...data.sessions.map(session => {
      const row = node('p',session.operator + ' · ' + timestamp(session.created) + ' ')
      row.append(action(labels.revoke,async () => {
        await request('sessions/revoke',{id:session.id})
        if (session.current) window.location.reload()
        else row.remove()
      }))
      return row
    }))
  } catch (error) { status.textContent = error.message }
})
void load().catch(() => {})
