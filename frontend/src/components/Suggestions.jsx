import React from 'react';
import { motion } from 'framer-motion';
import { AlertTriangle, CheckCircle2, Circle, Rocket, Sparkles, TrendingUp } from 'lucide-react';

function SeverityIcon({ s }) {
  if (s === 'high')   return <Circle size={12} fill="var(--error)" color="var(--error)" />;
  if (s === 'medium') return <Circle size={12} fill="var(--warning)" color="var(--warning)" />;
  return <Circle size={12} fill="var(--success)" color="var(--success)" />;
}

export default function Suggestions({ suggestions, loading }) {
  if (loading) return (
    <div className="empty-state">
      <div className="spinner" style={{ width:32, height:32 }} />
      <p>Asking AI for suggestions... this may take 30-60 seconds.</p>
    </div>
  );

  if (!suggestions) return (
    <div className="empty-state">
      <Sparkles className="empty-icon" size={48} />
      <p>Click <strong>AI Suggestions</strong> in the top bar to get AI-powered complexity analysis and code review.</p>
      <p style={{ fontSize:11, marginTop:8, color:'var(--text-3)' }}>Powered by Ollama (llama3.1:8b by default). Requires Ollama to be running locally.</p>
    </div>
  );

  return (
    <div>
      {/* Complexity overview */}
      <div className="complexity-boxes">
        <div className="complexity-box">
          <div className="label">Time Complexity</div>
          <div className="value">{suggestions.time_complexity || '-'}</div>
        </div>
        <div className="complexity-box">
          <div className="label">Space Complexity</div>
          <div className="value">{suggestions.space_complexity || '-'}</div>
        </div>
      </div>

      {/* Issues */}
      {suggestions.issues?.length > 0 && (
        <div style={{ marginBottom:16 }}>
          <div className="section-label"><AlertTriangle size={13} /> Issues Found</div>
          {suggestions.issues.map((issue, i) => (
            <motion.div key={i} className="sug-card" initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} transition={{delay:i*0.06}}>
              <h4><SeverityIcon s={issue.severity} /> {issue.title} <span className={`badge badge-${issue.severity==='high'?'error':issue.severity==='medium'?'warning':'info'}`}>{issue.severity}</span></h4>
              <p>{issue.description}</p>
              {issue.fix && <div className="sug-fix">Fix: {issue.fix}</div>}
            </motion.div>
          ))}
        </div>
      )}

      {/* Optimizations */}
      {suggestions.optimizations?.length > 0 && (
        <div style={{ marginBottom:16 }}>
          <div className="section-label"><Rocket size={13} /> Optimizations</div>
          {suggestions.optimizations.map((opt, i) => (
            <motion.div key={i} className="sug-card" initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} transition={{delay:i*0.06}}>
              <h4 style={{color:'var(--primary)'}}>{opt.title}</h4>
              <p>{opt.description}</p>
              {opt.expected_improvement && <div className="sug-fix"><TrendingUp size={13} /> {opt.expected_improvement}</div>}
            </motion.div>
          ))}
        </div>
      )}

      {/* Best practices */}
      {suggestions.best_practices?.length > 0 && (
        <div>
          <div className="section-label"><CheckCircle2 size={13} /> Best Practices</div>
          {suggestions.best_practices.map((bp, i) => (
            <motion.div key={i} className="sug-card" initial={{opacity:0,y:8}} animate={{opacity:1,y:0}} transition={{delay:i*0.06}}>
              <h4 style={{color:'var(--success)'}}>{bp.title}</h4>
              <p>{bp.description}</p>
            </motion.div>
          ))}
        </div>
      )}

      {suggestions.raw_response && (
        <div style={{ marginTop:12 }}>
          <div className="code-label">Raw AI Response</div>
          <pre style={{ fontFamily:'JetBrains Mono', fontSize:11, color:'var(--text-2)', background:'var(--surface)', borderRadius:'var(--radius)', padding:12, whiteSpace:'pre-wrap', wordBreak:'break-all', maxHeight:200, overflowY:'auto' }}>
            {suggestions.raw_response}
          </pre>
        </div>
      )}
    </div>
  );
}
