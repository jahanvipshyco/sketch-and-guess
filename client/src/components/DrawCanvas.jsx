import { useEffect, useRef, useState } from 'react';
import { Eraser, Undo2, Trash2 } from 'lucide-react';

const COLORS = ['#172033','#ffffff','#ff5c72','#ff9f43','#ffd166','#63d6a5','#42b9ee','#6875f5','#b77bf3','#ff79c6'];

export default function DrawCanvas({ isDrawer, socket, roomCode, strokes = [], canDraw, onLocalStroke }) {
  const canvasRef = useRef(null);
  const drawing = useRef(false);
  const last = useRef(null);
  const [color, setColor] = useState('#172033');
  const [size, setSize] = useState(5);
  const [eraser, setEraser] = useState(false);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const rect = canvas.getBoundingClientRect();
    const dpr = window.devicePixelRatio || 1;
    const snapshot = strokes;
    canvas.width = Math.max(1, rect.width * dpr);
    canvas.height = Math.max(1, rect.height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    snapshot.forEach(s => paint(ctx, s, rect.width, rect.height));
  }, [strokes]);

  useEffect(() => {
    const resize = () => {
      const c = canvasRef.current;
      if (!c) return;
      const ctx = c.getContext('2d');
      const rect = c.getBoundingClientRect();
      const dpr = window.devicePixelRatio || 1;
      c.width = rect.width * dpr; c.height = rect.height * dpr;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      strokes.forEach(s => paint(ctx, s, rect.width, rect.height));
    };
    window.addEventListener('resize', resize);
    return () => window.removeEventListener('resize', resize);
  }, [strokes]);

  function paint(ctx, stroke, width, height) {
    if (!stroke.points?.length) return;
    ctx.save();
    ctx.globalCompositeOperation = stroke.erase ? 'destination-out' : 'source-over';
    ctx.strokeStyle = stroke.color || '#172033';
    ctx.lineWidth = stroke.size || 4;
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    ctx.beginPath();
    ctx.moveTo(stroke.points[0].x * width, stroke.points[0].y * height);
    stroke.points.slice(1).forEach(p => ctx.lineTo(p.x * width, p.y * height));
    if (stroke.points.length === 1) ctx.lineTo(stroke.points[0].x * width + .1, stroke.points[0].y * height + .1);
    ctx.stroke(); ctx.restore();
  }

  function point(e) {
    const r = canvasRef.current.getBoundingClientRect();
    return { x: Math.max(0, Math.min(1, (e.clientX-r.left)/r.width)), y: Math.max(0, Math.min(1, (e.clientY-r.top)/r.height)) };
  }
  function start(e) {
    if (!isDrawer || !canDraw) return;
    e.preventDefault(); canvasRef.current.setPointerCapture(e.pointerId);
    drawing.current = true; last.current = point(e);
    const stroke = { color: eraser ? '#ffffff' : color, size: eraser ? Math.max(size*3, 18) : size, erase: eraser, points: [last.current] };
    onLocalStroke(stroke, true);
  }
  function move(e) {
    if (!drawing.current || !last.current) return;
    const next = point(e);
    const canvas = canvasRef.current, ctx = canvas.getContext('2d');
    const r = canvas.getBoundingClientRect();
    ctx.save(); ctx.globalCompositeOperation = eraser ? 'destination-out' : 'source-over';
    ctx.strokeStyle = color; ctx.lineWidth = eraser ? Math.max(size*3,18) : size;
    ctx.lineCap='round'; ctx.lineJoin='round'; ctx.beginPath();
    ctx.moveTo(last.current.x*r.width,last.current.y*r.height);
    ctx.lineTo(next.x*r.width,next.y*r.height); ctx.stroke(); ctx.restore();
    // Send short segments for responsive remote rendering.
    onLocalStroke({ color, size: eraser ? Math.max(size*3,18) : size, erase: eraser, points: [last.current,next] }, false);
    last.current = next;
  }
  function end() { drawing.current = false; last.current = null; }
  return <div className="drawing-area">
    <canvas ref={canvasRef} className={`drawing-canvas ${isDrawer && canDraw ? 'is-drawable' : ''}`}
      onPointerDown={start} onPointerMove={move} onPointerUp={end} onPointerCancel={end} onPointerLeave={end}/>
    {isDrawer && <div className="canvas-toolbar">
      <div className="palette">{COLORS.map(c=><button key={c} title={c} className={`swatch ${color===c&&!eraser?'selected':''}`} style={{background:c}} onClick={()=>{setColor(c);setEraser(false)}} />)}</div>
      <div className="tool-divider"/>
      <label className="brush-size">Size <input type="range" min="2" max="18" value={size} onChange={e=>setSize(+e.target.value)}/><b>{size}px</b></label>
      <button className={`tool-btn ${eraser?'active':''}`} onClick={()=>setEraser(!eraser)} title="Eraser"><Eraser size={17}/></button>
      <button className="tool-btn" onClick={()=>socket.emit('draw:undo',{roomCode})} title="Undo"><Undo2 size={17}/></button>
      <button className="tool-btn danger-tool" onClick={()=>socket.emit('draw:clear',{roomCode})} title="Clear"><Trash2 size={17}/></button>
    </div>}
  </div>;
}