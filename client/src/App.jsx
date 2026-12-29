import { useEffect, useMemo, useRef, useState } from 'react';
import { io } from 'socket.io-client';
import { Palette, Sparkles, Plus, LogIn, Sun, Moon, Volume2, VolumeX, Users, Clock3, Lightbulb, Copy, Trophy, Home, ArrowRight, PencilLine } from 'lucide-react';
import DrawCanvas from './components/DrawCanvas.jsx';
import ChatPanel from './components/ChatPanel.jsx';
import PlayerList from './components/PlayerList.jsx';
import Lobby from './components/Lobby.jsx';

const SERVER = import.meta.env.VITE_SERVER_URL || 'http://localhost:4000';
const getId=()=>{let id=localStorage.getItem('sg-player-id');if(!id){id=crypto.randomUUID();localStorage.setItem('sg-player-id',id)}return id};
const meId=getId();
const socket=io(SERVER,{autoConnect:true,reconnection:true});
const categories=['All','Animals','Movies','Food','Technology','Sports','General'];
export default function App(){
 const [screen,setScreen]=useState('home'),[room,setRoom]=useState(null),[players,setPlayers]=useState([]),[game,setGame]=useState(null);
 const [messages,setMessages]=useState([]),[strokes,setStrokes]=useState([]),[wordOptions,setWordOptions]=useState([]);
 const [myWord,setMyWord]=useState(''),[guessState,setGuessState]=useState(''),[timeLeft,setTimeLeft]=useState(0);
 const [name,setName]=useState(localStorage.getItem('sg-name')||''),[roomCode,setRoomCode]=useState(''),[rounds,setRounds]=useState(3),[roundTime,setRoundTime]=useState(80),[category,setCategory]=useState('All'),[isPrivate,setIsPrivate]=useState(false);
 const [modal,setModal]=useState(''),[error,setError]=useState(''),[dark,setDark]=useState(localStorage.getItem('sg-theme')!=='light'),[muted,setMuted]=useState(true);
 const [winner,setWinner]=useState(null),[hint,setHint]=useState(''),[copied,setCopied]=useState(false);
 const chatEnd=useRef(null);
 const me=players.find(p=>p.id===meId);
 const isDrawer=game?.drawerId===meId;
 const guessed=game?.guessedIds?.includes(meId);
 const canGuess=game?.phase==='drawing'&&!isDrawer&&!guessed;
 useEffect(()=>{document.documentElement.dataset.theme=dark?'dark':'light';localStorage.setItem('sg-theme',dark?'dark':'light')},[dark]);
 useEffect(()=>{
  socket.on('room:state',s=>{setRoom(s.room);setPlayers(s.players);setGame(s.game);setScreen(s.game?.phase==='ended'?'result':s.game?'game':'lobby');if(s.game?.phase==='drawing')setTimeLeft(s.game.timeLeft||0)});
  socket.on('room:error',e=>{setError(e.message||'Something went wrong');setModal('error')});
  socket.on('room:created',s=>{setRoom(s.room);setPlayers(s.players);setScreen('lobby')});
  socket.on('round:words',w=>{setWordOptions(w);setModal('choose-word')});
  socket.on('round:started',s=>{setModal('');setWordOptions([]);setMyWord(s.word||'');setHint(s.hint||'');setStrokes([]);setMessages(m=>[...m,{type:'system',text:`Round ${s.round} has started!`}]);setScreen('game')});
  socket.on('round:tick',s=>{setTimeLeft(s.timeLeft);if(s.hint!==undefined)setHint(s.hint)});
  socket.on('round:ended',s=>{setMyWord('');setModal('round-ended');setMessages(m=>[...m,{type:'system',text:`The word was ${s.word}. ${s.summary||''}`}])});
  socket.on('game:ended',s=>{setWinner(s.winner);setPlayers(s.players);setGame(s.game);setScreen('result');setModal('')});
  socket.on('chat:message',m=>setMessages(old=>[...old,m].slice(-120)));
  socket.on('draw:stroke',s=>setStrokes(old=>[...old,s]));
  socket.on('draw:undo',()=>setStrokes(old=>old.slice(0,-1)));
  socket.on('draw:clear',()=>setStrokes([]));
  socket.on('guess:correct',s=>{setMessages(m=>[...m,{type:'system',text:`${s.name} guessed it!`}]);if(s.playerId===meId)setGuessState('correct')});
  socket.on('guess:rejected',s=>setGuessState(s.message||'Not quite, try again!'));
  socket.on('round:next',()=>{setModal('');setGuessState('');setHint('');setStrokes([])});
  socket.on('disconnect',()=>setError('Connection lost. Reconnecting...'));
  return()=>{['room:state','room:error','room:created','round:words','round:started','round:tick','round:ended','game:ended','chat:message','draw:stroke','draw:undo','draw:clear','guess:correct','guess:rejected','round:next','disconnect'].forEach(e=>socket.off(e))};
 },[]);
 function createRoom(e){e?.preventDefault();if(!name.trim())return setError('Enter a display name first.');localStorage.setItem('sg-name',name.trim());socket.emit('room:create',{playerId:meId,name:name.trim(),rounds,roundTime,category,isPrivate});}
 function joinRoom(e){e?.preventDefault();if(!name.trim()||!roomCode.trim())return setError('Enter your name and room code.');localStorage.setItem('sg-name',name.trim());socket.emit('room:join',{playerId:meId,name:name.trim(),roomCode:roomCode.trim().toUpperCase()});}
 function sendChat(text){setGuessState('');socket.emit('chat:send',{roomCode:room?.code,text})}
 function stroke(stroke,isStart){if(isStart){setStrokes(s=>[...s,stroke]);socket.emit('draw:stroke',{roomCode:room.code,stroke})}else{setStrokes(s=>{const copy=[...s];if(copy.length)copy[copy.length-1]={...copy[copy.length-1],points:[...copy[copy.length-1].points,stroke.points[1]]};return copy});socket.emit('draw:stroke',{roomCode:room.code,stroke})}}
 function copyCode(){navigator.clipboard?.writeText(room?.code||'');setCopied(true);setTimeout(()=>setCopied(false),1400)}
 function leave(){socket.emit('room:leave',{roomCode:room?.code});setRoom(null);setGame(null);setPlayers([]);setMessages([]);setScreen('home');setModal('')}
 const sorted=useMemo(()=>players.slice().sort((a,b)=>b.score-a.score),[players]);
 return <div className="app-shell">
  <header className="topbar"><button className="brand" onClick={()=>screen==='home'?null:leave()}><span className="brand-mark"><Palette size={21}/></span><span>sketch<span className="brand-amp">&</span>guess</span></button>
   <div className="topbar-right">{room&&<div className="top-room"><span className="online-dot"/>{room.code}</div>}<button className="icon-btn" onClick={()=>setMuted(!muted)} title={muted?'Unmute':'Mute'}>{muted?<VolumeX size={18}/>:<Volume2 size={18}/>}</button><button className="icon-btn" onClick={()=>setDark(!dark)} title="Toggle theme">{dark?<Sun size={18}/>:<Moon size={18}/>}</button><div className="profile-chip"><div className="mini-avatar">{(name||'G').slice(0,1).toUpperCase()}</div><span>{name||'Guest'}</span></div></div>
  </header>
  {screen==='home'&&<main className="home-screen"><div className="hero-copy"><div className="hero-pill"><Sparkles size={14}/> THE PARTY GAME FOR CREATIVE MINDS</div><h1>Draw it.<br/><span>Guess it.</span><br/>Own the leaderboard.</h1><p className="hero-sub">A little imagination, a lot of terrible drawings, and your friends trying to figure out what on earth you're sketching.</p>
   <div className="hero-actions"><button className="primary-btn large" onClick={()=>setModal('create')}><Plus size={19}/> Create a room</button><button className="secondary-btn large" onClick={()=>setModal('join')}><LogIn size={19}/> Join a room</button></div>
   <div className="hero-stats"><div><Users size={17}/><b>2–8</b><small>Players</small></div><div><Clock3 size={17}/><b>80 sec</b><small>Per round</small></div><div><Trophy size={17}/><b>∞</b><small>Bragging rights</small></div></div>
  </div><div className="hero-art"><div className="art-glow"/><div className="doodle-card doodle-back"><span>✦</span><span>?</span></div><div className="doodle-card doodle-main"><div className="doodle-top"><span/><span/><span/><small>YOUR MASTERPIECE</small></div><svg viewBox="0 0 330 240" className="sample-doodle"><path d="M72 162 Q70 128 100 119 Q114 72 159 92 Q195 52 226 103 Q268 110 255 157 Q283 181 246 195 L99 195 Q62 192 72 162Z" fill="#ffcf70" stroke="#20243b" strokeWidth="5" strokeLinejoin="round"/><circle cx="139" cy="139" r="5" fill="#20243b"/><circle cx="202" cy="139" r="5" fill="#20243b"/><path d="M155 161 Q171 177 189 160" fill="none" stroke="#20243b" strokeWidth="5" strokeLinecap="round"/><path d="M91 94 Q75 71 97 56 M237 80 Q263 58 275 80" fill="none" stroke="#ff7b8b" strokeWidth="6" strokeLinecap="round"/><path d="M123 198 L111 215 M215 198 L228 215" stroke="#20243b" strokeWidth="5" strokeLinecap="round"/></svg><div className="doodle-caption"><b>Is it a potato?</b><span>3 guesses later...</span></div></div><div className="float-tag tag-one">🎨 <b>Draw!</b></div><div className="float-tag tag-two">💡 <b>Guess!</b></div><div className="float-tag tag-three">+120 pts</div></div>
  <section className="how-section"><div className="section-kicker">HOW TO PLAY</div><h2>Three steps. Endless fun.</h2><div className="how-grid"><div className="how-card"><span className="how-icon purple">✏️</span><b>01. Pick a word</b><p>Get three secret word options. Choose one and get sketching.</p></div><div className="how-card"><span className="how-icon orange">👀</span><b>02. Guess fast</b><p>Watch the drawing unfold and type your best guess in chat.</p></div><div className="how-card"><span className="how-icon green">🏆</span><b>03. Score points</b><p>Be quick, climb the leaderboard, and claim your crown.</p></div></div></section>
  </main>}
  {screen==='lobby'&&room&&<Lobby room={room} players={players} meId={meId} onStart={()=>socket.emit('room:start',{roomCode:room.code})} onCopy={copyCode}/>}
  {screen==='game'&&room&&<main className="game-layout"><div className="game-topline"><div className="round-label"><span className="live-dot"/> ROUND {game?.round||1} <span className="muted">/ {game?.totalRounds||room.rounds}</span></div><div className="word-display">{isDrawer?<><small>YOUR WORD</small><b>{myWord||'Choose a word...'}</b></>:<><small>GUESS THE WORD</small><b className="word-hint">{hint||' _ _ _ _ _ '}</b></>}</div><div className={`timer ${timeLeft<=15?'urgent':''}`}><Clock3 size={18}/><b>{timeLeft}s</b></div></div>
   <div className="game-columns"><div className="game-main"><div className="canvas-card panel"><div className="canvas-heading"><div><span className="canvas-live-dot"/><b>{isDrawer?'Your turn to draw':`${players.find(p=>p.id===game?.drawerId)?.name||'Player'} is drawing`}</b></div><span>{isDrawer?'Make it recognizable (or not).':'Put those detective skills to work.'}</span></div><DrawCanvas isDrawer={isDrawer} canDraw={game?.phase==='drawing'} socket={socket} roomCode={room.code} strokes={strokes} onLocalStroke={stroke}/></div>
    <div className="game-tip"><Lightbulb size={16}/>{isDrawer?'Tip: Keep it simple. The clock is not your friend.':guessed?'Nice one! Sit back and enjoy the art.':`Hint: ${hint||'Watch the drawing carefully...'}`}</div>
   </div><div className="game-sidebar"><PlayerList players={players} drawerId={game?.drawerId} guessedIds={game?.guessedIds||[]} meId={meId}/><ChatPanel messages={messages} onSend={sendChat} disabled={!isDrawer&&!canGuess} players={players.length}/>{guessState&&<div className={`guess-feedback ${guessState==='correct'?'good':''}`}>{guessState==='correct'?'✓ Correct guess!':guessState}</div>}</div></div>
  </main>}
  {screen==='result'&&<main className="result-screen"><div className="result-card panel"><div className="confetti">✦　✧　✦</div><div className="winner-cup">🏆</div><span className="eyebrow">GAME COMPLETE</span><h1>{winner?.name||sorted[0]?.name||'Everyone'} <span>wins!</span></h1><p>That was a masterpiece of questionable artistic talent.</p><div className="final-ranking">{sorted.map((p,i)=><div className="final-row" key={p.id}><b className="final-rank">#{i+1}</b><div className="avatar avatar-final">{p.name.slice(0,1)}</div><b>{p.name}</b><strong>{p.score} pts</strong></div>)}</div><div className="result-actions"><button className="primary-btn" onClick={()=>{setScreen('lobby');setGame(null);setMessages([]);socket.emit('room:rematch',{roomCode:room.code})}}>Play again <ArrowRight size={17}/></button><button className="secondary-btn" onClick={leave}><Home size={17}/> Home</button></div></div></main>}
  {modal&&<div className="modal-backdrop" onClick={()=>modal==='round-ended'?null:setModal('')}><div className="modal-card panel" onClick={e=>e.stopPropagation()}>
   <button className="modal-close" onClick={()=>setModal('')}>×</button>
   {modal==='create'&&<><span className="eyebrow">START A GAME</span><h2>Create your room</h2><form onSubmit={createRoom}><label>Display name<input value={name} onChange={e=>setName(e.target.value)} placeholder="What should we call you?" maxLength={18}/></label><div className="form-row"><label>Rounds<select value={rounds} onChange={e=>setRounds(+e.target.value)}>{[2,3,4,5,6,8,10].map(n=><option key={n}>{n}</option>)}</select></label><label>Draw time<select value={roundTime} onChange={e=>setRoundTime(+e.target.value)}>{[45,60,80,100,120].map(n=><option key={n} value={n}>{n} sec</option>)}</select></label></div><label>Word category<select value={category} onChange={e=>setCategory(e.target.value)}>{categories.map(c=><option key={c}>{c}</option>)}</select></label><label className="toggle-label"><input type="checkbox" checked={isPrivate} onChange={e=>setIsPrivate(e.target.checked)}/> Private room (invite with code)</label><button className="primary-btn full-btn" type="submit">Create room <ArrowRight size={17}/></button></form></>}
   {modal==='join'&&<><span className="eyebrow">JOIN THE FUN</span><h2>Enter a room</h2><form onSubmit={joinRoom}><label>Display name<input value={name} onChange={e=>setName(e.target.value)} placeholder="Your player name" maxLength={18}/></label><label>Room code<input className="code-input" value={roomCode} onChange={e=>setRoomCode(e.target.value.toUpperCase())} placeholder="E.G. A7K9Q2" maxLength={6}/></label><button className="primary-btn full-btn" type="submit">Join room <ArrowRight size={17}/></button></form></>}
   {modal==='choose-word'&&<><span className="eyebrow">YOUR TURN TO DRAW</span><h2>Pick your secret word</h2><p className="modal-sub">Choose wisely. Your friends are counting on your artistic skills.</p><div className="word-options">{wordOptions.map(w=><button key={w} onClick={()=>socket.emit('word:choose',{roomCode:room.code,word:w})}>{w}<ArrowRight size={16}/></button>)}</div></>}
   {modal==='round-ended'&&<><span className="eyebrow">ROUND COMPLETE</span><h2>Time's up!</h2><p className="modal-sub">The answer was <b>{messages.filter(m=>m.type==='system').slice(-1)[0]?.text?.match(/word was (.*)\./)?.[1]||'revealed'}</b>. Next round starting soon...</p><button className="primary-btn full-btn" onClick={()=>setModal('')}>Continue</button></>}
   {modal==='error'&&<><span className="eyebrow">OOPS</span><h2>Something went wrong</h2><p className="modal-sub">{error}</p><button className="primary-btn full-btn" onClick={()=>setModal('')}>Got it</button></>}
  </div></div>}
  {error&&screen!=='home'&&<div className="toast" onClick={()=>setError('')}>{error} <span>×</span></div>}
  <footer className="footer"><span>© 2026 Sketch & Guess</span><span>Made for doodlers, guessers & chaos enthusiasts <span className="footer-heart">♥</span></span></footer>
 </div>;
}