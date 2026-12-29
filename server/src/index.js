import 'dotenv/config';
import express from 'express';
import http from 'http';
import cors from 'cors';
import { Server } from 'socket.io';
import mongoose from 'mongoose';
import path from 'path';
import { fileURLToPath } from 'url';
import GameHistory from '../models/GameHistory.js';
import { WORDS, makeCode, pick, sample, hintFor, scoreForGuess, makeGame } from './game.js';

const app=express(); const server=http.createServer(app);
const allowed=(process.env.CLIENT_ORIGIN||'http://localhost:5173').split(',').map(x=>x.trim());
app.use(cors({origin:allowed,credentials:true})); app.use(express.json());
app.get('/api/health',(_,res)=>res.json({ok:true,service:'sketch-and-guess',database:mongoose.connection.readyState===1?'connected':'memory-mode'}));
const io=new Server(server,{cors:{origin:allowed,methods:['GET','POST']}});
const rooms=new Map(); const socketPlayers=new Map();
const publicRoomSummary=room=>({code:room.code,hostId:room.hostId,rounds:room.rounds,roundTime:room.roundTime,category:room.category,isPrivate:room.isPrivate});
function publicGame(g,viewerId){if(!g)return null;return {phase:g.phase,round:g.round,totalRounds:g.totalRounds,drawerId:g.drawerId,guessedIds:g.guessedIds,timeLeft:g.timeLeft,duration:g.duration,category:g.category,word:viewerId===g.drawerId?g.word:null};}
function emitState(room){for(const p of room.players){const s=io.sockets.sockets.get(p.socketId);if(s)s.emit('room:state',{room:publicRoomSummary(room),players:room.players.map(({socketId,...x})=>x),game:publicGame(room.game,p.id)});}}
function emitError(socket,message){socket.emit('room:error',{message});}
function system(room,text){io.to(room.code).emit('chat:message',{id:Date.now()+Math.random(),type:'system',text});}
function clearTimers(g){if(g?.roundTimer)clearInterval(g.roundTimer);if(g?.nextTimer)clearTimeout(g.nextTimer);}
function startChoosing(room){
 const g=room.game;if(!g)return;clearTimers(g);g.phase='choosing';g.word=null;g.strokes=[];g.guessedIds=[];g.roundGuessed=0;g.timeLeft=g.duration;
 const active=room.players.filter(p=>p.connected);if(active.length<2){g.phase='waiting';emitState(room);return;}
 g.drawerIndex=g.drawerIndex%active.length;g.drawerId=active[g.drawerIndex].id;
 const drawer=active[g.drawerIndex];io.to(room.code).emit('draw:clear');
 const sock=io.sockets.sockets.get(drawer.socketId);
 if(sock)sock.emit('round:words',sample((g.category==='All'?Object.values(WORDS).flat():WORDS[g.category]||WORDS.General),3));
 emitState(room);
}
function beginRound(room,word){
 const g=room.game;if(!g||g.phase!=='choosing')return;
 if(!WORDS[g.category]&&!Object.values(WORDS).flat().includes(word))return;
 g.word=word;g.phase='drawing';g.startedAt=Date.now();g.timeLeft=g.duration;g.strokes=[];
 io.to(room.code).emit('draw:clear');
 for(const p of room.players){const s=io.sockets.sockets.get(p.socketId);if(!s)continue;
  s.emit('round:started',{round:g.round,drawerId:g.drawerId,word:p.id===g.drawerId?word:null,hint:p.id===g.drawerId?word:hintFor(word,0,g.duration),duration:g.duration});}
 emitState(room);
 g.roundTimer=setInterval(()=>{
  if(g.phase!=='drawing')return;
  const elapsed=Math.floor((Date.now()-g.startedAt)/1000);g.timeLeft=Math.max(0,g.duration-elapsed);
  const hint=hintFor(g.word,elapsed,g.duration);
  io.to(room.code).emit('round:tick',{timeLeft:g.timeLeft,hint});
  if(g.timeLeft<=0)endRound(room,'time');
 },1000);
}
function endRound(room,reason){
 const g=room.game;if(!g||g.phase!=='drawing')return;
 clearTimers(g);g.phase='between';const word=g.word;
 const eligible=room.players.filter(p=>p.id!==g.drawerId);
 const drawer=room.players.find(p=>p.id===g.drawerId);
 if(drawer)drawer.score+=g.roundGuessed*25;
 io.to(room.code).emit('round:ended',{word,reason,summary:`${g.roundGuessed} player(s) guessed correctly.`});
 emitState(room);
 g.nextTimer=setTimeout(()=>{
  if(g.round>=g.totalRounds){finishGame(room);return;}
  g.round++;const active=room.players.filter(p=>p.connected);const current=active.findIndex(p=>p.id===g.drawerId);
  const originalIndex=room.players.findIndex(p=>p.id===g.drawerId);
  g.drawerIndex=(originalIndex+1)%Math.max(1,room.players.length);
  startChoosing(room);
 },4500);
}
async function finishGame(room){
 const g=room.game;clearTimers(g);g.phase='ended';
 const sorted=[...room.players].sort((a,b)=>b.score-a.score);const winner=sorted[0]||null;
 const payload={winner:winner?{id:winner.id,name:winner.name,score:winner.score}:null,players:sorted.map(({socketId,...p})=>p),game:publicGame(g,null)};
 io.to(room.code).emit('game:ended',payload);
 if(mongoose.connection.readyState===1){try{await GameHistory.create({roomCode:room.code,winner:winner?.name,players:sorted.map(p=>({name:p.name,score:p.score})),rounds:g.totalRounds,category:g.category});}catch(e){console.error('Game history save failed:',e.message)}}
 emitState(room);
}
function findRoom(code){return rooms.get(String(code||'').toUpperCase());}
io.on('connection',socket=>{
 socket.on('room:create',({playerId,name,rounds=3,roundTime=80,category='All',isPrivate=false}={})=>{
  if(!playerId||!name?.trim())return emitError(socket,'A player ID and display name are required.');
  if([...rooms.values()].some(r=>r.players.some(p=>p.id===playerId)))return emitError(socket,'You are already in a room.');
  let code=makeCode();while(rooms.has(code))code=makeCode();
  const room={code,hostId:playerId,rounds:Math.min(10,Math.max(2,Number(rounds)||3)),roundTime:Math.min(120,Math.max(45,Number(roundTime)||80)),category,isPrivate:!!isPrivate,players:[],game:null};
  room.players.push({id:playerId,name:name.trim().slice(0,18),score:0,socketId:socket.id,connected:true});
  rooms.set(code,room);socket.join(code);socketPlayers.set(socket.id,{roomCode:code,playerId});
  socket.emit('room:created',{room:publicRoomSummary(room),players:room.players.map(({socketId,...p})=>p)});emitState(room);
 });
 socket.on('room:join',({playerId,name,roomCode}={})=>{
  const room=findRoom(roomCode);if(!room)return emitError(socket,'Room not found. Check the code and try again.');
  if(!playerId||!name?.trim())return emitError(socket,'Enter a display name.');
  let player=room.players.find(p=>p.id===playerId);
  if(!player&&room.players.length>=8)return emitError(socket,'This room is full (8 players maximum).');
  if(player){player.socketId=socket.id;player.connected=true;player.name=name.trim().slice(0,18);}
  else{player={id:playerId,name:name.trim().slice(0,18),score:0,socketId:socket.id,connected:true};room.players.push(player);}
  socket.join(room.code);socketPlayers.set(socket.id,{roomCode:room.code,playerId});
  if(room.game?.phase==='drawing'){socket.emit('round:started',{round:room.game.round,drawerId:room.game.drawerId,word:playerId===room.game.drawerId?room.game.word:null,hint:hintFor(room.game.word,Math.floor((Date.now()-room.game.startedAt)/1000),room.game.duration),duration:room.game.duration});socket.emit('draw:sync',room.game.strokes);}
  emitState(room);system(room,`${player.name} joined the room.`);
 });
 socket.on('room:start',({roomCode}={})=>{
  const room=findRoom(roomCode);if(!room)return emitError(socket,'Room no longer exists.');
  if(room.hostId!==socketPlayers.get(socket.id)?.playerId)return emitError(socket,'Only the host can start the game.');
  if(room.players.filter(p=>p.connected).length<2)return emitError(socket,'At least 2 players are required.');
  if(room.game&&room.game.phase!=='ended')return emitError(socket,'A game is already running.');
  room.players.forEach(p=>p.score=0);room.game=makeGame(room);startChoosing(room);system(room,'Game started. Good luck!');
 });
 socket.on('word:choose',({roomCode,word}={})=>{
  const room=findRoom(roomCode),g=room?.game;
  if(!g||g.phase!=='choosing'||g.drawerId!==socketPlayers.get(socket.id)?.playerId)return emitError(socket,'You cannot choose a word right now.');
  const choices=WORDS[g.category]==null?Object.values(WORDS).flat():WORDS[g.category];
  if(!choices.includes(word))return emitError(socket,'That word is not a valid option.');
  beginRound(room,word);
 });
 socket.on('draw:stroke',({roomCode,stroke}={})=>{
  const room=findRoom(roomCode),g=room?.game;
  if(!g||g.phase!=='drawing'||g.drawerId!==socketPlayers.get(socket.id)?.playerId)return;
  if(!stroke||!Array.isArray(stroke.points)||stroke.points.length>100||stroke.points.some(p=>!Number.isFinite(p.x)||!Number.isFinite(p.y)||p.x<0||p.x>1||p.y<0||p.y>1))return;
  const clean={color:/^#[0-9a-f]{6}$/i.test(stroke.color)?stroke.color:'#172033',size:Math.max(1,Math.min(35,Number(stroke.size)||4)),erase:!!stroke.erase,points:stroke.points.slice(0,100)};
  g.strokes.push(clean);if(g.strokes.length>5000)g.strokes.shift();
  socket.to(room.code).emit('draw:stroke',clean);
 });
 socket.on('draw:undo',({roomCode}={})=>{const room=findRoom(roomCode),g=room?.game;if(!g||g.phase!=='drawing'||g.drawerId!==socketPlayers.get(socket.id)?.playerId)return;g.strokes.pop();io.to(room.code).emit('draw:undo');});
 socket.on('draw:clear',({roomCode}={})=>{const room=findRoom(roomCode),g=room?.game;if(!g||g.phase!=='drawing'||g.drawerId!==socketPlayers.get(socket.id)?.playerId)return;g.strokes=[];io.to(room.code).emit('draw:clear');});
 socket.on('chat:send',({roomCode,text}={})=>{
  const room=findRoom(roomCode),meta=socketPlayers.get(socket.id),g=room?.game;
  const p=room?.players.find(x=>x.id===meta?.playerId);if(!room||!p||typeof text!=='string')return;
  const message=text.trim().slice(0,100);if(!message)return;
  if(g?.phase==='drawing'&&g.drawerId!==p.id){
   if(g.guessedIds.includes(p.id))return socket.emit('guess:rejected',{message:'You already guessed correctly!'});
   if(message.toLowerCase()===g.word.toLowerCase()){
    const points=scoreForGuess(g.timeLeft,g.duration,g.guessedIds.includes(p.id));p.score+=points;g.guessedIds.push(p.id);g.roundGuessed++;
    socket.emit('guess:correct',{playerId:p.id,points});io.to(room.code).emit('guess:correct',{playerId:p.id,name:p.name,points});
    socket.emit('chat:message',{type:'system',text:`Correct! You earned ${points} points.`});
    if(g.guessedIds.length>=room.players.filter(x=>x.connected&&x.id!==g.drawerId).length)endRound(room,'all-guessed');
    emitState(room);return;
   }
   // The exact secret word is never broadcast as chat text.
   if(message.toLowerCase()===g.word.toLowerCase().replace(/[^a-z0-9 ]/g,''))return socket.emit('guess:rejected',{message:'That guess did not register. Try again!'});
  }
  if(g?.phase==='drawing'&&p.id===g.drawerId&&message.toLowerCase().includes(g.word.toLowerCase()))return socket.emit('guess:rejected',{message:'Keep the secret word out of chat!'});
  io.to(room.code).emit('chat:message',{id:Date.now()+Math.random(),name:p.name,text:message,color:'#a99aff'});
 });
 socket.on('room:rematch',({roomCode}={})=>{
  const room=findRoom(roomCode);if(!room||room.hostId!==socketPlayers.get(socket.id)?.playerId)return;
  room.players.forEach(p=>p.score=0);room.game=makeGame(room);startChoosing(room);
 });
 socket.on('room:leave',({roomCode}={})=>{const room=findRoom(roomCode),meta=socketPlayers.get(socket.id);if(!room||!meta)return;const p=room.players.find(x=>x.id===meta.playerId);if(p){p.connected=false;p.socketId=null;}socket.leave(room.code);socketPlayers.delete(socket.id);if(room.hostId===meta.playerId){const next=room.players.find(x=>x.connected);if(next)room.hostId=next.id;}if(room.players.every(x=>!x.connected)){clearTimers(room.game);rooms.delete(room.code);}else emitState(room);});
 socket.on('disconnect',()=>{
  const meta=socketPlayers.get(socket.id);if(!meta)return;const room=findRoom(meta.roomCode);socketPlayers.delete(socket.id);if(!room)return;
  const p=room.players.find(x=>x.id===meta.playerId);if(p){p.connected=false;p.socketId=null;}
  if(room.hostId===meta.playerId){const next=room.players.find(x=>x.connected);if(next)room.hostId=next.id;}
  if(room.players.every(x=>!x.connected)){clearTimers(room.game);rooms.delete(room.code);}else emitState(room);
 });
});
const __dirname=path.dirname(fileURLToPath(import.meta.url));
const dist=path.resolve(__dirname,'../../client/dist');
app.use(express.static(dist));app.get('*',(req,res)=>{if(req.path.startsWith('/api/'))return res.status(404).json({error:'Not found'});res.sendFile(path.join(dist,'index.html'),err=>{if(err)res.status(404).send('Frontend not built. Run npm run build.');});});
const PORT=process.env.PORT||4000;
if(process.env.MONGODB_URI){mongoose.connect(process.env.MONGODB_URI).then(()=>console.log('MongoDB connected')).catch(e=>console.error('MongoDB unavailable; running in memory mode:',e.message));}
server.listen(PORT,()=>console.log(`Sketch & Guess server listening on ${PORT}`));