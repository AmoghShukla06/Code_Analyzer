import React, { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Beaker, CheckCircle2, ChevronDown, ChevronUp, Clock, HardDrive, XCircle } from 'lucide-react';

function IOBlock({ label, value }) {
  return (
    <div style={{ marginBottom:6 }}>
      <div style={{ fontSize:10, color:'var(--text-3)', textTransform:'uppercase', letterSpacing:0, marginBottom:3 }}>{label}</div>
      <pre className="tc-io" style={{ background:'var(--surface)', borderRadius:6, padding:'6px 10px', fontSize:11, whiteSpace:'pre-wrap', wordBreak:'break-all', maxHeight:80, overflowY:'auto' }}>
        {value || <span style={{color:'var(--text-3)'}}>(empty)</span>}
      </pre>
    </div>
  );
}

function TestCard({ tc, idx }) {
  const [open, setOpen] = useState(false);
  const status = tc.timed_out ? 'timeout' : tc.passed ? 'pass' : 'fail';
  const badge  = tc.timed_out
    ? <span className="badge badge-warning"><Clock size={12} /> TLE</span>
    : tc.passed
      ? <span className="badge badge-success"><CheckCircle2 size={12} /> Passed</span>
      : <span className="badge badge-error"><XCircle size={12} /> Failed</span>;

  return (
    <motion.div
      className={`tc-card ${status}`}
      initial={{ opacity:0, y:8 }}
      animate={{ opacity:1, y:0 }}
      transition={{ delay: idx * 0.05 }}
    >
      <div className="tc-meta" style={{ cursor:'pointer' }} onClick={() => setOpen(!open)}>
        <span style={{ fontSize:12, color:'var(--text-3)', fontFamily:'JetBrains Mono', minWidth:28 }}>#{idx+1}</span>
        {badge}
        {tc.description && <span style={{ fontSize:11, color:'var(--text-3)' }}>{tc.description}</span>}
        <span style={{ marginLeft:'auto', fontSize:11, color:'var(--text-2)' }}>
          <Clock size={12} style={{verticalAlign:'-2px'}} /> {tc.time_ms?.toFixed(1)} ms &nbsp;|&nbsp; <HardDrive size={12} style={{verticalAlign:'-2px'}} /> {tc.memory_kb} KB
        </span>
        <span style={{ color:'var(--text-3)', display:'inline-flex' }}>{open ? <ChevronUp size={14} /> : <ChevronDown size={14} />}</span>
      </div>

      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ height:0, opacity:0 }}
            animate={{ height:'auto', opacity:1 }}
            exit={{ height:0, opacity:0 }}
            style={{ overflow:'hidden' }}
          >
            <IOBlock label="Input"    value={tc.input}    />
            <IOBlock label="Expected" value={tc.expected || '(any)'} />
            <IOBlock label="Actual"   value={tc.actual}   />
            {tc.stderr && <IOBlock label="Stderr" value={tc.stderr} />}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

export default function TestCasePanel({ results, loading }) {
  if (loading) return (
    <div className="empty-state">
      <div className="spinner" style={{ width:32, height:32 }} />
      <p>Running test cases... this may take a moment while Ollama generates them.</p>
    </div>
  );

  if (!results) return (
    <div className="empty-state">
      <Beaker className="empty-icon" size={48} />
      <p>Press <strong>Analyze</strong> to auto-generate test cases and run your solution.</p>
    </div>
  );

  const tcs = results.test_results || [];
  if (tcs.length === 0) return (
    <div className="empty-state">
      <Beaker className="empty-icon" size={48} />
      <p>No test cases were generated. Check that the backend and Ollama are running.</p>
    </div>
  );

  return (
    <div>
      {tcs.map((tc, i) => <TestCard key={i} tc={tc} idx={i} />)}
    </div>
  );
}
