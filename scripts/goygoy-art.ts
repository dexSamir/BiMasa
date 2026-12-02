import {mkdirSync, writeFileSync} from 'node:fs'
import {resolve} from 'node:path'
import {memeScenes} from '../packages/game-goygoy/src/meme-scenes'
import {globalMemeProps} from '../packages/game-goygoy/src/global-meme-scenes'
import {turkeyMemeProps} from '../packages/game-goygoy/src/turkey-meme-scenes'

const ink = '#172b28'
const outline = 'stroke="#172b28" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"'
const path = (d: string, fill = 'none') => `<path d="${d}" fill="${fill}" ${outline}/>`
const ellipse = (cx: number, cy: number, rx: number, ry: number, fill: string) =>
  `<ellipse cx="${cx}" cy="${cy}" rx="${rx}" ry="${ry}" fill="${fill}" ${outline}/>`
const rect = (x: number, y: number, w: number, h: number, fill: string, radius = 5) =>
  `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${radius}" fill="${fill}" ${outline}/>`
const shape = {
  owl: ['#bf8751', path('M49 53L46 20 69 38 100 36 123 17 124 61Q118 108 88 112 50 106 49 53Z','#bf8751'), ellipse(71,62,17,19,'#fce9b6')+ellipse(105,62,17,19,'#fce9b6')],
  fox: ['#e29061', path('M47 56L42 12 77 32 98 32 133 12 127 59 121 89 87 111 54 90Z','#e29061'), path('M49 74L88 94 124 74 117 95 88 111 60 97Z','#f9e8ce')],
  bear: ['#ab765b', ellipse(52,38,20,20,'#ab765b')+ellipse(124,38,20,20,'#ab765b')+ellipse(88,69,49,42,'#ab765b'), ellipse(88,83,23,16,'#f0c399')],
  cat: ['#c5a6d1', path('M41 63L40 18 73 36H103L132 18 133 68Q128 110 88 111 47 108 41 63Z','#c5a6d1'), path('M39 77l20 5m-22 7 20 1m60-7 19-6m-18 14 21-1')],
  gull: ['#f8ecdb', path('M58 105 48 93Q32 65 56 39l20-6 15-13 22 9 15 17 34 14-30 13Q114 116 58 105Z','#f8ecdb'),path('M111 60l50 1-40 19Z','#efb65e')],
  mouse: ['#9aa5ba', ellipse(49,42,22,25,'#9aa5ba')+ellipse(128,42,22,25,'#9aa5ba')+ellipse(49,42,11,14,'#e9acbc')+ellipse(128,42,11,14,'#e9acbc')+path('M46 69Q53 34 88 34t43 35Q129 91 88 115 48 96 46 69Z','#9aa5ba'),''],
  rabbit: ['#edcfb8', path('M54 57Q35-7 52-5 68-4 77 41H98Q103-7 121-6q17 2-1 62 28 25 2 48-31 23-65 0-27-20-3-47Z','#edcfb8'),path('M53 12l10 32m56-32-9 31','#dda4a3')],
  frog: ['#9fb965', path('M39 74Q32 48 52 46 56 22 73 25q12 0 15 18 5-20 21-18 16 4 19 23 20 8 11 35-9 24-51 25-44 0-49-34Z','#9fb965'),ellipse(88,84,28,16,'#cdd99c')],
  dragon: ['#87af92', path('M41 63l-8-28 28 1 10-26 15 24 30-19 1 24 26 4-15 16 8 30-19 6-9 21-22-12-20 14-10-23-26-10Z','#87af92'),path('M62 84Q87 75 114 85l-7 14-19 8-20-9Z','#e5cd9a')],
  octopus: ['#d998a7', path('M46 70Q46 32 88 28q43 3 44 42 1 18 22 31-11 16-37-3-4 29-29 18-8-4-8-17-11 29-29 15-8-7 2-19-18 12-31 4 16-10 24-29Z','#d998a7'),path('M54 102l-3 10m79-11 5 5')],
  turtle: ['#8ab19b', path('M32 91q5-45 56-49 52 5 55 49-42 32-111 0Z','#6b9373')+ellipse(88,63,33,38,'#8ab19b')+ellipse(39,96,14,9,'#8ab19b')+ellipse(137,96,14,9,'#8ab19b'),''],
  ostrich: ['#c99a72', path('M72 108V76Q45 76 48 52q4-30 41-29 37 1 38 28l25 17-25 14-21-5v34Z','#c99a72'),path('M108 68l42 0-24 15Z','#e9bc5f')],
  robot: ['#8ca6bc', path('M88 35V12m-6 0h12')+rect(40,40,97,68,'#8ca6bc',15)+rect(34,60,13,27,'#e4a451')+rect(131,60,13,27,'#e4a451'),rect(53,51,72,37,'#cae3d4',10)],
  penguin: ['#56677b', ellipse(88,72,49,45,'#56677b'), path('M47 84Q40 47 62 48q21-2 26 18 8-23 27-18 21 0 15 36-8 25-42 25-35-2-41-25Z','#f9ebd5')],
  alien: ['#bdc27b', path('M46 61 32 31m99 30 13-29')+ellipse(31,27,8,8,'#cce1a2')+ellipse(145,27,8,8,'#cce1a2')+path('M41 64Q40 29 88 28t47 36Q128 96 88 113 48 104 41 64Z','#bdc27b'),path('M83 39l5-4 6 4-6 5Z','#f2e0a5')],
} as const

const faces = {
  squint: path('m64 62 13 3m20 0 14-4m-30 21q8-5 15 0'),
  joy: path('M59 67q9-12 18 0m22 0q9-12 18 0M71 78q17 31 35 0Z','#f8e9d4'),
  dazed: path('M60 65h17m23 0h17m-33 21 10 1')+ellipse(70,65,2,3,ink)+ellipse(109,65,2,3,ink),
  shock: ellipse(69,62,9,11,'#fff3db')+ellipse(108,62,9,11,'#fff3db')+ellipse(88,85,9,10,ink),
  stern: path('m61 55 16 5m23 0 16-5M78 83h20')+ellipse(71,67,2,3,ink)+ellipse(106,67,2,3,ink),
  sneak: path('M61 65q7-7 17 0m22 0q9-7 17 0m-36 17q12 3 19-5')+ellipse(76,67,2,2,ink)+ellipse(113,67,2,2,ink),
  sad: path('M60 63q8 8 17 0m24 0q8 8 16 0m-38 21q9-9 19 0')+ellipse(111,79,3,5,'#91c3d7'),
  sweat: path('m61 60 16 5m23-1 15-4m-35 23q8-4 17 0M142 43q11-14 8-21 14 17 8 23-7 8-16-2Z','#95c7d4'),
  panic: path('m60 64 10-10 9 12m18 0 11-12 10 12')+ellipse(88,85,13,11,ink),
  smug: path('M59 64h18m23 0h17m-36 16q13 9 24-1')+ellipse(70,66,3,3,ink)+ellipse(109,66,3,3,ink),
}
const props = {
  ...turkeyMemeProps,
  ...globalMemeProps,
  tea: path('M14 17h38l-6 16-1 10 7 20H14l7-20-1-10Z','#f3bb87')+path('m18 40 30 0-4 17H22Z','#ad5a3b')+ellipse(33,65,29,5,'#e6d297'),
  kettle: path('M12 61q-2-32 22-33 31 0 28 33Zm39-27 12-14 12 2-12 19M12 50Q-3 45 3 30q4-8 17 4M20 27h25l-5-8H25Z','#91b4ad'),
  tray: ellipse(33,64,35,6,'#c59567')+path('M7 59l13-32 19 8 14-18 11 42Z','#e0a961')+path('M23 46l9-9m17 12 4-14'),
  cup: path('M11 28h44v17q-2 18-23 18T11 45Zm44 5h10q15 13-12 16','#e9ddd0')+ellipse(32,29,21,5,'#9a674e'),
  simit: ellipse(34,42,29,24,'#d89451')+ellipse(34,42,13,9,'#f5deb2')+path('M16 34l2-2m30 22 3-3m-18-28h4m-16 32 3 2m27-25 2 3'),
  pepper: path('M58 21q-18 40-46 43 16-13 19-33 4-19 27-10Z','#d87058')+path('M50 21l8-13'),
  plate: ellipse(35,53,33,14,'#e7e3c0')+ellipse(35,51,22,8,'#bd9475')+path('M26 48q-8-21 8-23 16-4 19 18Z','#b6ba7d'),
  door: rect(15,6,43,61,'#aa775a')+path('M20 67V10l32 7v43Z','#e0ac6f')+ellipse(42,39,3,3,ink),
  slippers: path('M3 58q0-14 12-25 10 2 10 12l2 17Zm33 4q-4-17 9-27 12-4 16 9l4 17Z','#cf8195')+path('M6 53l16-7m20 7 17-7'),
  clock: ellipse(35,38,28,28,'#f2de9f')+path('M35 19v20l12 3m-31-4h2m34 0h2m-19 16v2'),
  bus: rect(4,21,63,37,'#daba63',8)+rect(10,26,46,13,'#afd7d3')+path('M31 26v13m13-13v13')+ellipse(16,59,7,7,ink)+ellipse(56,59,7,7,ink),
  wallet: rect(5,22,62,42,'#b67c61')+path('M9 22l40-16 7 16')+rect(41,39,29,13,'#e9ac74')+ellipse(48,45,2,2,ink),
  coins: ellipse(18,56,14,9,'#e5af67')+ellipse(49,48,13,17,'#ecd381')+ellipse(28,30,11,14,'#ecd381')+path('M48 40v14m-21-29v9'),
  boat: path('M5 50h64L55 64H21Z','#d89765')+path('M31 49V9l25 35H31Zm-5-15L11 45h15Z','#f1e5bc'),
  umbrella: path('M1 34q8-28 34-28 25 0 34 28-13-7-24 0-11-8-22 0-11-7-22 0Z','#b5a6d7')+path('M35 9v49q0 14 12 6m-28-30q3-14 16-25 11 11 14 25'),
  microphone: rect(22,6,26,43,'#c7bfc1',13)+path('M12 33q0 24 23 24t23-24M35 57v12m-12 0h24m-20-49h16m-16 8h16'),
  ball: ellipse(36,39,27,27,'#edeee0')+path('m36 28 9 6-4 12H30l-4-12Zm-10 6L13 30m32 4 14-5m-18 17 6 15m-17-15-6 15m12-33V13',ink),
  speaker: rect(12,9,47,58,'#8f97a3')+ellipse(35,47,13,13,'#c8dad2')+ellipse(35,22,5,5,'#e5bb82'),
  notebook: path('M5 20q19-8 30 4 13-11 30-4v40q-15-7-30 4-15-9-30-4Z','#f2e8ce')+path('M35 24v40m-22-30 14 1m-14 9 14 1m16-10 14-1m-14 11 14-1'),
  pen: path('M7 63l6-22L51 5l14 14-37 37Z','#e9ab4f')+path('m13 41 15 15m16-45 15 15M7 63l11-5-7-6Z',ink),
  trophy: path('M22 11h29l-4 22q-2 13-11 15-10-2-13-15Zm0 7H7q3 22 16 22m27-22h15q-2 21-16 22M36 48v13m-16 0h32v9H20Z','#eac065'),
  phone: rect(16,4,39,63,'#8ca6bc',8)+rect(21,13,29,41,'#c8e1d0',2)+path('M32 60h8m-13-35h17m-17 9h11'),
  board: rect(4,12,63,46,'#578778')+path('M15 25h20m-20 9h41m-41 9h30M16 58v9m40-9v9'),
  briefcase: rect(4,23,63,42,'#a87e67')+path('M23 23V12h25v11M5 43h61')+rect(30,38,11,11,'#dfb77b'),
  envelope: rect(4,19,62,44,'#f2d0a0')+path('m5 21 30 25 30-25M5 62l20-22m41 22L45 40'),
  laptop: rect(9,9,53,44,'#91afb8')+rect(15,15,41,32,'#bfdac8')+path('M9 54h53l7 10H2Z','#d0c9bf'),
  key: ellipse(20,29,13,13,'#e4c36c')+path('m30 37 30 24 7-8-7-7-7 5-6-9-7 2-6-12Z','#e4c36c')+ellipse(18,27,4,4,ink),
  receipt: path('M14 9h42v59l-7-5-7 5-7-5-7 5-7-5-7 5Z','#f7e9c5')+path('M22 21h26m-26 11h26m-26 10h12m5 11h9'),
  parcel: path('m5 22 30-14 32 14v33L35 68 5 55Z','#c69361')+path('m5 22 30 15 32-15M35 37v31M19 15l31 15v15'),
  basket: path('M5 29h61l-7 36H12Z','#cfab6d')+path('m18 29 16-18 19 18M23 41l3 15m9-15v15m11-15-3 15'),
  oven: rect(7,7,57,61,'#bb9bab')+rect(13,27,45,32,'#485a61')+path('M14 18h42m-32 27h22'),
  fish: path('M9 23l14 10q19-22 43 6-22 27-43 8L9 58Z','#99c1bb')+ellipse(51,39,3,3,ink)+path('M32 37q11 5 0 10'),
  nut: path('M16 34q9-27 29-19 26 7 18 28-9 22-29 17-25-1-18-26Z','#b88559')+path('M31 18q19 15 2 41m-10-23 9 7m9-16 13 4'),
  remote: path('M18 48 44 7q5-7 13-1l8 5q6 4 0 12L35 64q-4 6-11 1l-7-5q-6-4 1-12Z','#798593')+ellipse(51,18,4,4,'#d78073')+path('m43 29 8 5m-14 4 8 5m-14 3 8 5'),
  bulb: path('M22 53v-6q-21-18-6-35 16-17 34-1 15 17-3 34l-2 8Z','#f1ce75')+rect(23,53,21,14,'#a9a9a5')+path('m29 52-6-22 9 7 10-7-5 22'),
  battery: rect(6,19,54,41,'#b7c6af')+path('M60 31h7v16h-7m-43-18v20','#d57362')+rect(13,27,9,25,'#db7d65',1),
  antenna: path('M35 42v25m-15 0h30M22 34q-10-10 0-21m26 21q10-10 0-21M10 43q-17-19 0-38m50 0q18 19 0 38')+ellipse(35,25,6,6,'#e7be6b'),
  star: path('m35 5 9 22 24 2-18 15 6 23-21-12-21 12 6-23L3 29l24-2Z','#efd389'),
  flag: path('M15 66V7m3 6q16-9 40 2v27q-18-12-40-2Z','#d78988'),
  map: path('M4 17l21-9 20 9 21-8v49l-21 9-20-9-21 8Z','#e5d5a6')+path('M25 8v50m20-41v50M13 48l13-10 14 10 15-20m-7 0 8 8m0-8-8 8'),
  chair: path('M14 10h34v35l16 12H22l-8-12Zm8 47v12m41-12v12m-44-24h29','#be9877'),
  bell: path('M16 49q5-8 6-21 1-18 14-18 14 0 15 18 1 13 6 21l7 8H7Zm12 9q1 10 8 10t8-10','#dfb867'),
  plant: path('M35 47V17m0 14Q13 34 10 15q18-5 25 16Zm0-2q3-19 22-22 6 20-22 22Z','#9ab980')+path('M14 43h42l-8 25H22Z','#ba8a70'),
  alarm: ellipse(35,39,25,25,'#edc88e')+path('m20 59-8 10m40-10 8 10M16 20l-7-8 15-8 5 8m16 0 6-8 15 8-7 8M35 22v17l10 6'),
} as const

const scenes = {
  squint: {paper:'#dbe2bd',detail:'#83936e', marks:path('M42 23h21M35 34h19M263 43h21')},
  joy: {paper:'#f0d5a9',detail:'#d3a667',marks:path('m45 25 12 13m17-27 3 13m163-5-8 13m22-6-12 11')},
  dazed: {paper:'#d3e1df',detail:'#98b7ad',marks:path('M35 33q9-13 20 0t20 0M247 123q7 15 20 0')},
  shock: {paper:'#efd1c2',detail:'#d7a493',marks:path('M63 14 49 10 44 36m225-18 11 16-9 17')},
  stern: {paper:'#dbdfbb',detail:'#aeae80',marks:path('M46 27h22m-11-11v22m207-4h18m-9-9v18')},
  sneak: {paper:'#cdd8d1',detail:'#9ab9a4',marks:path('m35 90 11-9m12 28 11-9m197-60 10-9')},
  sad: {paper:'#d6dce4',detail:'#adbacb',marks:path('M51 25l-6 14m19-8-6 14m20-9-6 14m194 61-6 14')},
  sweat: {paper:'#dce1bd',detail:'#adb483',marks:path('M53 36q-8 8-9 1l5-15Zm209 4 8-16 8 14')},
  panic: {paper:'#ead2b7',detail:'#c7a07f',marks:path('m32 29 19 11-8 5 15 6m204-3 17-10-7-5 11-9')},
  smug: {paper:'#e3d4df',detail:'#b09cac',marks:path('M49 23v18m-9-9h18m216 67v12m-6-6h12')},
}

// Face and prop placement follow the emotion. A close-up, an inspection and a
// startled jump leave different space for the object and the expression.
const staging = {
  squint:{figure:'translate(121 23) rotate(5 88 75)', prop:'translate(43 86) scale(1.18)'},
  joy:{figure:'translate(50 5) scale(1.16)', prop:'translate(239 97) scale(.97)'},
  dazed:{figure:'translate(120 43) scale(.91)', prop:'translate(45 92) scale(.94)'},
  shock:{figure:'translate(54 18) rotate(-9 88 75)', prop:'translate(217 69) rotate(13 36 36) scale(1.08)'},
  stern:{figure:'translate(76 19)', prop:'translate(227 97) scale(.96)'},
  sneak:{figure:'translate(11 25) rotate(-7 88 75)', prop:'translate(178 77) scale(1.24)'},
  sad:{figure:'translate(108 47) rotate(-5 88 75) scale(.86)', prop:'translate(24 89) scale(1.04)'},
  sweat:{figure:'translate(49 24) rotate(6 88 75)', prop:'translate(211 100) rotate(-8 36 36) scale(1.04)'},
  panic:{figure:'translate(84 18) rotate(-12 88 75)', prop:'translate(27 65) rotate(16 36 36)'},
  smug:{figure:'translate(45 13) rotate(8 88 75) scale(1.06)', prop:'translate(219 89) scale(1.06)'},
} as const

const target = resolve('apps/web/public/goygoy/v1')
mkdirSync(target,{recursive:true})
for (const [id, character, reaction, prop] of Object.values(memeScenes).flat()) {
  const [coat, figure, detail] = shape[character]
  const {paper, detail:floor, marks} = scenes[reaction]
  const scene = staging[reaction]
  const art = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 192" width="320" height="192">
<rect width="320" height="192" rx="18" fill="${paper}"/>
<path d="M0 158q80-20 160 0t160-7v41H0Z" fill="${floor}"/>
${marks}
<g transform="${scene.figure}">
${path('M34 144q4-55 54-54t54 54q-49 22-108 0Z',coat)}
${figure}${detail}${faces[reaction]}
</g>
<g transform="${scene.prop}">${props[prop]}</g>
</svg>
`
  writeFileSync(resolve(target,`${id}.svg`),art)
}
