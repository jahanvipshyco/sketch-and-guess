import { useEffect, useRef, useState } from 'react';
import { Send, MessageCircle } from 'lucide-react';
export default function ChatPanel({ messages, onSend, disabled, players }) {
  const [value,setValue]=useState('');
  const end=useRef(null);
  useEffect(()=>end.current?.scrollIntoView({behavior:'smooth'}),[messages]);
  function submit(e){e.preventDefault();if(!value.trim()||disabled)return;onSend(value.trim());setValue('');}
  return <aside className="chat-panel panel">
    <div className="panel-heading"><div><MessageCircle size={17}/> <b>Live chat</b></div><span className="online-dot">{players} online</span></div>
    <div className="chat-messages">
      {messages.length===0 && <div className="chat-empty"><span>💬</span><b>It's quiet in here...</b><small>Say hello or guess the word!</small></div>}
      {messages.map((m,i)=><div key={m.id||i} className={`chat-line ${m.type||''}`}>
        {m.type==='system' ? <span className="system-message">{m.text}</span> :
          <><b className="chat-name" style={{color:m.color||'#6875f5'}}>{m.name}</b><span>{m.text}</span></>}
      </div>)}<div ref={end}/>
    </div>
    <form className="chat-form" onSubmit={submit}>
      <input value={value} onChange={e=>setValue(e.target.value)} placeholder={disabled?'Wait for the next round...':'Type a guess or message'} maxLength={100} disabled={disabled}/>
      <button disabled={!value.trim()||disabled} aria-label="Send"><Send size={17}/></button>
    </form>
  </aside>;
}