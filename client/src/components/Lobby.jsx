import { Copy, Play, Lock, Globe, Users, Settings2 } from 'lucide-react';
export default function Lobby({room,players,meId,onStart,onCopy}) {
 const host=room?.hostId===meId;
 return <main className="lobby-screen">
  <div className="lobby-card panel">
   <div className="lobby-top"><div><span className="eyebrow">ROOM LOBBY</span><h2>Ready to sketch?</h2><p>Invite your friends and get the creative chaos started.</p></div><div className="room-code"><small>ROOM CODE</small><b>{room.code}</b><button onClick={onCopy}><Copy size={14}/> Copy</button></div></div>
   <div className="lobby-meta"><span>{room.isPrivate?<Lock size={15}/>:<Globe size={15}/>} {room.isPrivate?'Private room':'Public room'}</span><span><Users size={15}/>{players.length} / 8 players</span><span><Settings2 size={15}/>{room.rounds} rounds · {room.roundTime}s</span></div>
   <div className="lobby-player-grid">{players.map((p,i)=><div className="lobby-player" key={p.id}><div className={`lobby-avatar avatar-${i%6}`}>{p.name.slice(0,1).toUpperCase()}</div><b>{p.name}</b><small>{p.id===room.hostId?'HOST':p.id===meId?'YOU':'READY'}</small></div>)}
    {Array.from({length:Math.max(0,4-players.length)}).map((_,i)=><div className="lobby-player waiting" key={i}><div className="lobby-avatar">+</div><b>Waiting...</b><small>OPEN SLOT</small></div>)}
   </div>
   <div className="lobby-bottom"><div className="waiting-note"><span className="pulse-dot"/> {players.length<2?'Waiting for at least one more player...':'Everyone here? Let the doodling begin.'}</div>
    {host?<button className="primary-btn" disabled={players.length<2} onClick={onStart}><Play size={17} fill="currentColor"/> Start game</button>:<span className="host-note">Waiting for the host to start...</span>}
   </div>
  </div>
 </main>;
}