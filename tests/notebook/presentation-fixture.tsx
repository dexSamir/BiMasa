import '../../apps/web/src/fonts.css'
import {changeLanguage} from '../../apps/web/src/i18n'
import '../../apps/web/src/styles.css'
import '../../apps/web/src/social-workspace.css'
import {Suspense, useState} from 'react'
import {createRoot} from 'react-dom/client'
import {MemoryRouter} from 'react-router-dom'
import type {Card, CizgiView, GameView, GoygoyView, OkeyView, PlayerIdentity, RenkView, RoomView, Seat, SessionView, Tile} from '@bimasa/shared'
import Table from '../../apps/web/src/Table'
import {GameSetup, Queue, WaitingRoom} from '../../apps/web/src/Lobby'
import {FriendsPanel} from '../../apps/web/src/FriendsPanel'
import DirectConversation from '../../apps/web/src/DirectConversation'
import {Dialog} from '../../apps/web/src/Dialog'
import {ProfilePreferences} from '../../apps/web/src/PlayerProfile'
import type {RunCommand} from '../../apps/web/src/Conversation'
import {messages, peer, player, time} from './presentation-data'

const query = new URLSearchParams(location.search)
const language = query.get('lang')
changeLanguage(language === 'tr' || language === 'az' ? language : 'en')
document.documentElement.dataset.theme = query.get('theme') === 'light' ? 'light' : 'dark'

const identities: PlayerIdentity[] = [player, peer, {id:'can', nickname:'Can', avatar:'rabbit'}, {id:'ege', nickname:'Ege', avatar:'panda'}]
const players: Seat[] = identities
  .map(seat => ({...seat, connected:true, ready:true, bot:false}))
const room: RoomView = {
  id:'component-room', code:null, host:player.id, game:'renk', chat:true, language:'en', mode:'classic', capacity:4,
  practice:false, status:'playing', players, board:null, messages, typing:[], deadline:null, rematch:[],
  prompt:null, promptKind:null, liked:[], awards:{}, rackKey:'component-rack',
}
const session: SessionView = {
  serverNow:time, profile:player, online:2, queue:null, room:null, friends:[peer], requests:[], recent:[],
  directPreviews:{[peer.id]:messages[0]}, unread:{},
}
const game = {version:1, turn:player.id, counts:{ada:7,deniz:7,can:7,ege:7}, stock:24, round:1, result:null, roundResult:null, legal:[], scores:{ada:84,deniz:68,can:54,ege:42}}
const cards: Card[] = (['red','blue','yellow','green'] as const).map((color,index)=>({id:'card-'+color, kind:'number', color, number:index+2}))
const tiles: Tile[] = Array.from({length:14},(_,index)=>({id:'tile-'+index, color:(['red','blue','yellow','black'] as const)[index%4], number:index%13+1}))
const renk: RenkView = {...game, kind:'renk', rule:'renk', hand:cards, top:cards[0], color:'red', direction:1, drawn:null, penalty:false, vulnerable:null, playable:[cards[0].id], legal:['play','draw']}
const okey: OkeyView = {...game, kind:'okey', rule:'okey', hand:tiles, indicator:tiles[0], joker:{color:'red',number:2}, discards:{deniz:[tiles[2]],can:[],ege:[],ada:[]}, takingFrom:'deniz', legal:['draw','take']}
const goygoy: GoygoyView = {...game, kind:'goygoy', rule:'goygoy-2', phase:'selection', rounds:3, completed:[], entries:[], eligible:[], history:[],
  situation:{id:'tea',text:{tr:'Çay yeni demlendi.',az:'Çay təzə dəmlənib.',en:'The tea has just brewed.'}},
  hand:[['monkey-selfie','Monkey selfie'],['grumpy-cat','Grumpy cat'],['honest-work','Honest work']]
    .map(([id,label])=>({id,asset:'/goygoy/memes/global/'+id+'.webp',caption:{tr:label,en:label}})),
}
const ballot = goygoy.hand.map(meme=>({id:meme.id,meme}))
const goygoyVoting: GoygoyView = {...goygoy, phase:'voting', hand:[], entries:ballot, eligible:ballot.slice(1).map(entry=>entry.id)}
const goygoyRecap: GoygoyView = {...goygoyVoting, phase:'results', history:[{situation:goygoy.situation,
  entries:ballot.map((entry,index)=>({...entry,owner:players[index].id,score:3-index,votes:3-index,qualified:true})),
}]}
const drawing: CizgiView = {...game, kind:'cizgi', rule:'cizgi', phase:'draw', hand:[], step:1, phases:3, roster:players.map(seat=>seat.id), submitted:[], submittedByYou:false, consent:[], readiness:[], reactions:{},
  previous:{player:peer.id,kind:'text',step:0,text:'A quiet evening by the window.'},
}
const stories: CizgiView = {...drawing, phase:'reveal', previous:undefined, chains:[{
  author:peer.id, entries:[drawing.previous!, {player:player.id,kind:'drawing',step:1,ref:{chain:0,step:1}}, {player:'can',kind:'text',step:2,text:'A cup of tea by the window.'}],
}]}
const noOp = () => {}
const command = async () => true

function gameTable(board: GameView, outcome?: 'solo' | 'team' | 'draw', runCommand:RunCommand=command) {
  if(outcome) board = {...board, result:{winners:outcome==='team'?[player.id,'can']:outcome==='solo'?[player.id]:[], reason:outcome==='draw'?'draw':'finish', scores:board.scores}}
  return <Table room={{...room, board, game:board.kind, ...(board.kind==='cizgi'&&board.scoreGame&&{cizgiMode:'score',cizgiTarget:board.scoreGame.target}), mode:outcome==='team'?'teams':'classic', status:outcome?'aftergame':'playing'}}
    player={player} friends={[peer]} requests={[]} language="en" command={runCommand} busy={false} findNew={noOp} goHome={noOp}
    openDirect={noOp} lobbyTransition={noOp} connection="good" rtt={0} mobileTools={null}/>
}

const score: CizgiView = {...drawing, previous:undefined, rule:'cizgi-2',step:0,phase:'write',
  legal:['cizgi.choose'], scores:{ada:0,deniz:0,can:0,ege:0},
  scoreGame:{phase:'choose',target:100,drawer:player.id,choices:['umbrella','kite'],correct:[]}}
function ScoreFixture({peerDrawing=false}:{peerDrawing?:boolean}) {
  const [board,setBoard]=useState<CizgiView>(peerDrawing?{...score,step:2,phase:'guess',legal:['cizgi.guess'],
    previous:{kind:'drawing',ref:{chain:0,step:1},step:1,player:peer.id},scoreGame:{phase:'guess',target:100,drawer:peer.id,correct:[]}}:score)
  const reply:RunCommand=async command=>{
    if(command.type!=='game.action')return true
    const {action}=command
    if(action.type==='cizgi.choose')setBoard({...board,phase:'draw',step:1,legal:['cizgi.drawing'],
      scoreGame:{...board.scoreGame!,phase:'draw',answer:board.scoreGame!.choices![action.choice],choices:undefined}})
    if(action.type==='cizgi.guess'&&action.text==='umbrella')setBoard({...board,legal:[],scores:{...board.scores,ada:12,deniz:3},
      scoreGame:{...board.scoreGame!,correct:[player.id]}})
    return true
  }
  return gameTable(board,undefined,reply)
}

function FriendsFixture() {
  const [thread,setThread]=useState(messages)
  const reply:RunCommand=async command=>{
    if(command.type==='dm.react')setThread(thread=>thread.map(message=>{
      if(message.id!==command.message)return message
      const previous=message.reactions[command.reaction]??[]
      const ids=previous.includes(player.id)?previous.filter(id=>id!==player.id):[...previous,player.id]
      return {...message,reactions:{...message.reactions,[command.reaction]:ids}}
    }))
    return true
  }
  return <Dialog title="Friends" className="social-workspace social-active-thread" onClose={noOp}>
    <div className="social-columns has-thread">
      <aside className="social-front"><FriendsPanel session={session} command={reply} openDirect={noOp} openProfile={noOp} selected={peer.id}/></aside>
      <section className="social-thread"><DirectConversation player={player} friend={peer} incoming={{player:peer.id,messages:thread,receipts:{delivered:messages[1].time,read:messages[1].time}}}
        receiptsEnabled connected busy={false} muted={false} unread={0} command={reply} onBack={noOp}/></section>
    </div>
  </Dialog>
}

function Fixture() {
  switch (query.get('view')) {
    case 'profile': return <main className="site-main full-profile-page"><ProfilePreferences full profile={player} onSave={command} busy={false}>{null}</ProfilePreferences></main>
    case 'friends': return <FriendsFixture/>
    case 'setup': return <main className="site-main isolated"><GameSetup game="renk" method="private" language="en" busy={false} onStart={noOp}/></main>
    case 'queue': return <Queue queue={{...room,since:Date.now()}} cancel={noOp} practice={noOp} standard={noOp} transition={noOp} clockOffset={0} busy={false}/>
    case 'waiting': return <WaitingRoom room={{...room,status:'waiting',players:players.slice(0,2)}} profile={player} command={command} busy={false}/>
    case 'aftergame': return gameTable(renk, 'solo')
    case 'team': return gameTable(renk, 'team')
    case 'draw': return gameTable(renk, 'draw')
    case 'okey': return gameTable(okey)
    case 'goygoy': return gameTable(goygoy)
    case 'goygoy-voting': return gameTable(goygoyVoting)
    case 'goygoy-recap': return gameTable(goygoyRecap)
    case 'drawing': return gameTable(drawing)
    case 'score-setup': return <main className="site-main isolated"><GameSetup game="cizgi" method="private" language="en" busy={false}
      onStart={options=>{document.documentElement.dataset.submission=JSON.stringify(options)}}/></main>
    case 'score-choose': return <ScoreFixture/>
    case 'score-guess': return <ScoreFixture peerDrawing/>
    case 'score-finished': return gameTable({...score,phase:'reveal',scores:{ada:100,deniz:52,can:37,ege:10},
      scoreGame:{phase:'finished',target:100,drawer:peer.id,answer:'umbrella',correct:[player.id]}},'solo')
    case 'stories': return gameTable(stories)
    default: return gameTable(renk)
  }
}

createRoot(document.getElementById('root')!).render(<MemoryRouter><Suspense fallback={null}><Fixture/></Suspense></MemoryRouter>)
