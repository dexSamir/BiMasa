import {renderToStaticMarkup} from 'react-dom/server'
import {expect, it} from 'vitest'
import {Choices, Notice, Timestamp} from '../../apps/web/src/ui/Reading'

it('formats a fixed time independently of the viewer’s timezone',()=>{
  const date=new Date('2026-12-12T21:15:00Z')
  const html=renderToStaticMarkup(<Timestamp date={date} locale="tr-TR" timeZone="Europe/Istanbul"/>)
  expect(html).toContain(date.toISOString())
  expect(html).toContain('>00:15</time>')
})

it('exposes a single selected choice and distinguishes urgent notices',()=>{
  const html=renderToStaticMarkup(<Choices label="Dil" options={['Türkçe','English']} value="Türkçe" onChange={()=>{}}/>)
  expect(html).toContain('aria-label="Dil"')
  expect(html.match(/aria-pressed="true"/g)).toHaveLength(1)
  expect(renderToStaticMarkup(<Notice tone="error">Hata</Notice>)).toContain('role="alert"')
  expect(renderToStaticMarkup(<Notice>Bilgi</Notice>)).toContain('role="status"')
})
