import { useEffect, useRef, useState } from 'react'
import { Download, ExternalLink, Link2, Share2 } from 'lucide-react'
import { useTranslation } from 'react-i18next'
import type { PlayerIdentity, RoomView } from '@bimasa/shared'
import { roomResultPlayers } from '@bimasa/shared'
import { Avatar } from './Avatar'
import { Dialog } from './Dialog'
import './result-share.css'

const filename = 'bimasa-result.png'

export function ResultShare({ room, title }: { room: RoomView; title: string }) {
  const { t, i18n } = useTranslation()
  const [open, setOpen] = useState(false)
  if (!room.board?.result) return null
  const result = room.board.result
  const roster = roomResultPlayers(room)
  const winner = roster.find(seat => result.winners.includes(seat.id))
  const scores = result.winners.flatMap(id => result.scores[id] === undefined ? [] : [result.scores[id]])
  const formatted = new Intl.NumberFormat(i18n.language, {maximumFractionDigits:2})
  const detail = (room.length === 'standard' || room.game === 'goygoy' || room.board.kind==='kelime'&&room.board.party) && scores.length
    ? t('shareWinningScore', { score: scores.map(score => formatted.format(score)).join(' · ') }) : t('lobbyCapacity', { count: roster.length })
  const practice = room.practice || room.casualRestart || room.game === 'goygoy' && room.players.some(seat => seat.bot)
  const game = practice ? `${t(room.game)} · ${t('practice')}` : t(room.game)
  return <>
    <button type="button" className="quiet-button" onClick={() => setOpen(true)}><Share2 size={17}/>{t('shareResult')}</button>
    {open && <SharePanel key={room.rackKey ?? room.id} title={title} game={game} detail={detail} winner={winner} close={() => setOpen(false)}/>}
  </>
}

function SharePanel({ title, game, detail, winner, close }: {
  title: string; game: string; detail: string; winner?: PlayerIdentity; close: () => void
}) {
  const { t } = useTranslation()
  const canvas = useRef<HTMLCanvasElement>(null)
  const avatar = useRef<HTMLSpanElement>(null)
  const [image, setImage] = useState<{ file: File; url: string }>()
  const [renderFailed, setRenderFailed] = useState(false)
  const [feedback, setFeedback] = useState<'copied' | 'clipboard' | 'share'>()
  const site = new URL('/', window.location.origin)
  const invitation = t('shareResultInvite')
  const shareText = `${game} · ${title}\n${invitation}`
  const x = new URL('https://x.com/intent/tweet')
  x.searchParams.set('text', shareText)
  x.searchParams.set('url', site.href)

  useEffect(() => {
    const node = canvas.current
    const ctx = node?.getContext('2d')
    if (!node || !ctx) { setRenderFailed(true); return }
    const preview = node
    let active = true
    let fileUrl: string | undefined
    let avatarUrl: string | undefined
    function finish() {
      preview.toBlob(blob => {
        if (!active) return
        if (!blob) { setRenderFailed(true); return }
        fileUrl = URL.createObjectURL(blob)
        setImage({ url:fileUrl, file:new File([blob], filename, { type:'image/png' }) })
      }, 'image/png')
    }

    ctx.fillStyle = '#16251d'
    ctx.fillRect(0, 0, node.width, node.height)
    ctx.fillStyle = '#24392c'
    ctx.beginPath()
    ctx.roundRect(904, 52, 244, 526, 48)
    ctx.fill()
    ctx.fillStyle = '#c2ec9b'
    ctx.font = '800 34px system-ui'
    ctx.fillText('BiMasa', 64, 104)
    ctx.font = '700 28px system-ui'
    ctx.fillText(game, 64, 211)
    ctx.fillStyle = '#f8efdc'
    ctx.font = '800 70px system-ui'
    ctx.fillText(title, 60, 304, 780)
    ctx.fillStyle = '#bcccb9'
    ctx.font = '32px system-ui'
    ctx.fillText(detail, 64, 371, 780)
    ctx.fillStyle = '#c2ec9b'
    ctx.font = '700 28px system-ui'
    ctx.fillText(invitation, 64, 503, 780)
    ctx.fillStyle = '#bcccb9'
    ctx.font = '25px system-ui'
    ctx.fillText(site.host, 64, 547, 780)

    const svg = avatar.current?.querySelector('svg')
    if (svg) {
      const picture = new Image()
      avatarUrl = URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(svg)], { type:'image/svg+xml;charset=utf-8' }))
      picture.onload = () => {
        if (!active) return
        ctx.drawImage(picture, 930, 219, 192, 192)
        finish()
      }
      picture.onerror = () => { if (active) finish() }
      picture.src = avatarUrl
    } else finish()
    return () => {
      active = false
      if (avatarUrl) URL.revokeObjectURL(avatarUrl)
      if (fileUrl) URL.revokeObjectURL(fileUrl)
    }
  }, [detail, game, invitation, site.host, title, winner])

  async function share() {
    if (!image) return
    const withImage = { files:[image.file], title:'BiMasa', text:shareText, url:site.href }
    try {
      await navigator.share(navigator.canShare?.(withImage) ? withImage : { title:'BiMasa', text:shareText, url:site.href })
    } catch (failure) {
      if (!(failure instanceof DOMException && failure.name === 'AbortError')) setFeedback('share')
    }
  }

  return <Dialog title={t('shareResult')} onClose={close} className="result-share-dialog" animated>
    <div className="form-stack">
      <canvas ref={canvas} className="result-share-preview" width={1200} height={630} role="img"
        aria-label={`BiMasa · ${game} · ${title} · ${detail}`}/>
      {winner && <span ref={avatar} hidden><Avatar animal={winner.avatar} appearance={winner.avatarStyle} size={192} square/></span>}
      {renderFailed && <p role="alert" className="muted">{t('shareImageFailed')}</p>}
      <div className="result-share-actions">
        {image && <a className="button primary" href={image.url} download={filename}><Download size={16}/>{t('shareDownloadImage')}</a>}
        {typeof navigator.share === 'function' && <button type="button" className="button secondary" disabled={!image} onClick={() => void share()}><Share2 size={16}/>{t('shareNative')}</button>}
        <button type="button" className="quiet-button" onClick={async () => {
          try { await navigator.clipboard.writeText(site.href); setFeedback('copied') }
          catch { setFeedback('clipboard') }
        }}><Link2 size={16}/>{t('shareCopySite')}</button>
        <a className="quiet-button" href={x.href} target="_blank" rel="noopener noreferrer"><ExternalLink size={16}/>{t('shareToX')}</a>
      </div>
      {feedback === 'clipboard' && <input className="result-share-link" aria-label={t('shareCopySite')} value={site.href} readOnly onFocus={event => event.currentTarget.select()}/>}
      {feedback === 'copied' && <p role="status" className="muted">{t('inviteLinkCopied')}</p>}
      {feedback === 'share' && <p role="status" className="muted">{t('shareNativeFailed')}</p>}
      <p className="muted">{t('shareXAttachment')}</p>
    </div>
  </Dialog>
}
