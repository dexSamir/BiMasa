import {Crown, LogOut, RotateCcw} from 'lucide-react'
import {Button, Tabs, Face, games, names} from './cast'

const outcomes = ['Bireysel','Takım','Berabere','Eşit puan','Hikâye'] as const
const scores = [
  {title:'Defne kazandı!', game:0, rows:[[0],[1],[2],[3]], points:[84,68,54,42]},
  {title:'Zeytinler kazandı!', game:1, rows:[[0,2],[1,3]], points:[12,8]},
  {title:'Berabere', game:0, rows:[[0],[1]], points:[42,42]},
  {title:'İki birinci!', game:2, rows:[[0],[1],[2],[3]], points:[7,7,5,2]},
  {title:'Dört hikâye hazır', game:3, rows:[[0],[1],[2],[3]], points:[]},
]

export function Score({index}:{index:number}) {
  const {title,game,rows,points}=scores[index]
  return <section className="score">
    <div className="seal">
      <small>{games[game][0]} &nbsp; · &nbsp; 18 dk</small>
      <img src={games[game][1]} alt=""/>
      <h1>{title}</h1>
    </div>
    <div className="standings">
      {rows.map((row,i)=><div className="line" key={i}>
        {points.length>0 && <i>{points.indexOf(points[i])+1}</i>}
        {row.map(id=><Face id={id} key={id} size={34}/>)}
        <b>{row.map(id=>names[id]).join(' & ')}{i===2 && row.length===1 && ' (sen)'}</b>
        {points[i]===points[0] && index!==2 && index!==4 && <Crown aria-label="Birinci"/>}
        <strong>{points[i]??'4 katkı'}</strong>
      </div>)}
    </div>
    <div className="line end-actions"><Button tone="primary" disabled><RotateCcw/>Tekrar oyna</Button>
      <Button disabled><LogOut/>Çık</Button></div>
  </section>
}

export function Results() {
  return <div className="results">
    <Tabs options={outcomes} label="Sonuç türü">
      {mode=><Score index={outcomes.indexOf(mode)}/>}
    </Tabs>
  </div>
}
