import { Crown, Pencil, Check, Trophy } from 'lucide-react';
const COLORS=['#f97373','#8b7cf6','#38bdf8','#f59e0b','#34d399','#ec4899','#a78bfa','#fb923c'];
export default function PlayerList({players,drawerId,guessedIds,meId}) {
 return <section className="players-card panel">
  <div className="panel-heading"><div><Trophy size={17}/><b>Players</b></div><span className="count-pill">{players.length}/8</span></div>
  <div className="player-list">{players.slice().sort((a,b)=>b.score-a.score).map((p,i)=><div className={`player-row ${p.id===meId?'is-me':''}`} key={p.id}>
    <div className="rank">{i===0&&p.score>0?<Crown size={14}/>:i+1}</div>
    <div className="avatar" style={{background:COLORS[players.findIndex(x=>x.id===p.id)%COLORS.length]}}>{p.name.slice(0,1).toUpperCase()}</div>
    <div className="player-info"><b>{p.name}{p.id===meId?' (you)':''}</b><small>{p.id===drawerId?'Drawing now':guessedIds.includes(p.id)?'Guessed correctly':'Playing'}</small></div>
    {p.id===drawerId?<Pencil className="player-status" size={16}/>:guessedIds.includes(p.id)?<Check className="player-status success" size={17}/>:<b className="player-score">{p.score}</b>}
  </div>)}</div>
 </section>;
}