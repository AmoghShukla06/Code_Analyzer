import React, { useState, useEffect, useRef, useCallback } from 'react';
import { traceCode } from '../api/client';
import { motion, AnimatePresence } from 'framer-motion';
import { Activity, AlertTriangle, ChevronsLeft, ChevronsRight, Pause, Play, Search, SkipBack, SkipForward } from 'lucide-react';

export default function ExecutionTrace({ code }) {
  const [input,    setInput]    = useState('5\n3 1 4 1 5');
  const [frames,   setFrames]   = useState([]);
  const [loading,  setLoading]  = useState(false);
  const [error,    setError]    = useState(null);
  const [step,     setStep]     = useState(0);
  const [playing,  setPlaying]  = useState(false);
  const [speed,    setSpeed]    = useState(800);
  const intervalRef = useRef(null);

  const codeLines = code.split('\n');

  const fetchTrace = useCallback(async () => {
    setLoading(true); setError(null); setFrames([]); setStep(0); setPlaying(false);
    try {
      const { data } = await traceCode(code, input);
      if (data.success && Array.isArray(data.frames)) {
        setFrames(data.frames);
      } else {
        setError(data.error || 'Trace failed');
      }
    } catch (e) {
      setError(e.message || 'Backend unreachable');
    } finally {
      setLoading(false);
    }
  }, [code, input]);

  // Auto-play
  useEffect(() => {
    if (playing && frames.length > 0) {
      intervalRef.current = setInterval(() => {
        setStep(s => {
          if (s >= frames.length - 1) { setPlaying(false); return s; }
          return s + 1;
        });
      }, speed);
    }
    return () => clearInterval(intervalRef.current);
  }, [playing, frames, speed]);

  const currentFrame = frames[step];
  const activeLine   = currentFrame ? currentFrame.line - 1 : -1;
  const vars         = currentFrame?.variables || {};

  return (
    <div>
      {/* Controls */}
      <div style={{ display:'flex', gap:8, alignItems:'flex-end', marginBottom:12 }}>
        <div style={{ flex:1 }}>
          <div className="code-label" style={{ marginBottom:4 }}>Test Input for Trace</div>
          <textarea
            className="problem-textarea"
            rows={2} value={input}
            onChange={e => setInput(e.target.value)}
            style={{ fontFamily:'JetBrains Mono', fontSize:12 }}
          />
        </div>
        <button className="btn btn-primary" onClick={fetchTrace} disabled={loading}>
          {loading ? <><span className="spinner"/>Tracing...</> : <><Search size={15} /> Run Trace</>}
        </button>
      </div>

      {error && <div className="status-banner error"><AlertTriangle size={14} /> {error}</div>}

      {frames.length > 0 && (
        <>
          {/* Playback bar */}
          <div style={{ display:'flex', gap:8, alignItems:'center', marginBottom:12, background:'var(--surface)', padding:'8px 12px', borderRadius:'var(--radius)', border:'1px solid var(--border)' }}>
            <button className="btn btn-ghost btn-sm icon-btn" onClick={() => setStep(0)} title="First step"><SkipBack size={15} /></button>
            <button className="btn btn-ghost btn-sm icon-btn" onClick={() => setStep(s => Math.max(0, s-1))} title="Previous step"><ChevronsLeft size={15} /></button>
            <button className="btn btn-primary btn-sm" onClick={() => setPlaying(p => !p)}>
              {playing ? <><Pause size={14} fill="currentColor" /> Pause</> : <><Play size={14} fill="currentColor" /> Play</>}
            </button>
            <button className="btn btn-ghost btn-sm icon-btn" onClick={() => setStep(s => Math.min(frames.length-1, s+1))} title="Next step"><ChevronsRight size={15} /></button>
            <button className="btn btn-ghost btn-sm icon-btn" onClick={() => setStep(frames.length-1)} title="Last step"><SkipForward size={15} /></button>
            <input type="range" min={0} max={frames.length-1} value={step}
              onChange={e => { setStep(+e.target.value); setPlaying(false); }}
              style={{ flex:1, accentColor:'var(--primary)' }}
            />
            <span style={{ fontSize:11, color:'var(--text-2)', whiteSpace:'nowrap' }}>
              Step {step+1}/{frames.length}
            </span>
            <select value={speed} onChange={e=>setSpeed(+e.target.value)}
              style={{ background:'var(--surface)', color:'var(--text-1)', border:'1px solid var(--border)', borderRadius:6, padding:'3px 8px', fontSize:11 }}>
              <option value={1200}>0.5x</option>
              <option value={800}>1x</option>
              <option value={400}>2x</option>
              <option value={150}>5x</option>
            </select>
          </div>

          {/* Code view */}
          <div style={{ background:'var(--surface)', border:'1px solid var(--border)', borderRadius:'var(--radius)', padding:'8px 0', marginBottom:12, maxHeight:280, overflowY:'auto' }}>
            {codeLines.map((line, i) => (
              <motion.div
                key={i}
                className={`trace-code-line ${i === activeLine ? 'active' : ''}`}
                animate={{ backgroundColor: i === activeLine ? 'rgba(99,102,241,0.2)' : 'transparent' }}
                transition={{ duration:0.2 }}
              >
                <span className="ln">{i+1}</span>
                <span className="code" style={{ whiteSpace:'pre' }}>{line || ' '}</span>
              </motion.div>
            ))}
          </div>

          {/* Variables */}
          <AnimatePresence mode="wait">
            <motion.div
              key={step}
              className="vars-panel"
              initial={{ opacity:0, y:4 }}
              animate={{ opacity:1, y:0 }}
              exit={{ opacity:0 }}
              transition={{ duration:0.18 }}
            >
              <div style={{ fontSize:11, color:'var(--text-3)', marginBottom:8, textTransform:'uppercase', letterSpacing:0 }}>
                Variables at line {currentFrame?.line}
              </div>
              {Object.keys(vars).length === 0
                ? <div style={{ color:'var(--text-3)', fontSize:12 }}>No local variables</div>
                : Object.entries(vars).map(([k,v]) => (
                    <div key={k} className="var-row">
                      <span className="var-name">{k}</span>
                      <span style={{ color:'var(--text-3)', fontSize:11 }}>=</span>
                      <span className="var-val">{v}</span>
                    </div>
                  ))
              }
            </motion.div>
          </AnimatePresence>
        </>
      )}

      {!loading && frames.length === 0 && !error && (
        <div className="empty-state">
          <Activity className="empty-icon" size={48} />
          <p>Click <strong>Run Trace</strong> to see an animated step-by-step execution of your code with variable values at each line.</p>
          <p style={{ fontSize:11, marginTop:8 }}>Requires <code>gdb</code> to be installed.</p>
        </div>
      )}
    </div>
  );
}
