import React from 'react';
import {
  LineChart, Line, XAxis, YAxis, CartesianGrid,
  Tooltip, Legend, ResponsiveContainer
} from 'recharts';
import { LineChart as LineChartIcon } from 'lucide-react';

const CustomTooltip = ({ active, payload, label }) => {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background:'var(--panel)', border:'1px solid var(--border)', borderRadius:8, padding:'10px 14px', fontSize:12 }}>
      <p style={{ color:'var(--text-2)', marginBottom:6 }}>Input size N = {label}</p>
      {payload.map(p => (
        <p key={p.dataKey} style={{ color: p.color, marginBottom:2 }}>
          {p.name}: <strong>{typeof p.value === 'number' ? p.value.toFixed(2) : p.value}</strong> {p.dataKey === 'time_ms' ? 'ms' : 'KB'}
        </p>
      ))}
    </div>
  );
};

export default function ComplexityGraph({ timingData, suggestions, complexity }) {
  if (!timingData || timingData.length === 0) return (
    <div className="empty-state">
      <LineChartIcon className="empty-icon" size={48} />
      <p>Run an analysis to see time and memory usage vs input size.</p>
    </div>
  );

  // Sort by input size
  const data = [...timingData].sort((a, b) => a.n - b.n);
  const displayedComplexity = {
    time_complexity: suggestions?.time_complexity || complexity?.time_complexity || 'O(?)',
    space_complexity: suggestions?.space_complexity || complexity?.space_complexity || 'O(?)',
    source: suggestions ? 'AI analysis' : complexity?.source || 'empirical estimate',
  };

  return (
    <div>
      <div className="complexity-boxes">
        <div className="complexity-box">
          <div className="label">Time Complexity</div>
          <div className="value">{displayedComplexity.time_complexity}</div>
        </div>
        <div className="complexity-box">
          <div className="label">Space Complexity</div>
          <div className="value">{displayedComplexity.space_complexity}</div>
        </div>
      </div>
      <div style={{ marginTop:-8, marginBottom:14, color:'var(--text-3)', fontSize:11 }}>
        Big O notation shown from {displayedComplexity.source}.
      </div>

      <div style={{ marginBottom:10, color:'var(--text-2)', fontSize:12 }}>Time (ms) vs Input Size</div>
      <ResponsiveContainer width="100%" height={200}>
        <LineChart data={data} margin={{ top:5, right:20, left:0, bottom:5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
          <XAxis dataKey="n" stroke="var(--text-3)" fontSize={11} />
          <YAxis stroke="var(--text-3)" fontSize={11} />
          <Tooltip content={<CustomTooltip />} />
          <Legend wrapperStyle={{ fontSize:12 }} />
          <Line type="monotone" dataKey="time_ms" name="Time (ms)" stroke="#6366f1" strokeWidth={2} dot={{ fill:'#6366f1', r:4 }} activeDot={{ r:6 }} />
        </LineChart>
      </ResponsiveContainer>

      <div style={{ marginTop:20, marginBottom:10, color:'var(--text-2)', fontSize:12 }}>Memory (KB) vs Input Size</div>
      <ResponsiveContainer width="100%" height={180}>
        <LineChart data={data} margin={{ top:5, right:20, left:0, bottom:5 }}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
          <XAxis dataKey="n" stroke="var(--text-3)" fontSize={11} />
          <YAxis stroke="var(--text-3)" fontSize={11} />
          <Tooltip content={<CustomTooltip />} />
          <Legend wrapperStyle={{ fontSize:12 }} />
          <Line type="monotone" dataKey="memory_kb" name="Memory (KB)" stroke="#22d3ee" strokeWidth={2} dot={{ fill:'#22d3ee', r:4 }} activeDot={{ r:6 }} />
        </LineChart>
      </ResponsiveContainer>

      <div style={{ marginTop:16 }}>
        <div style={{ fontSize:11, color:'var(--text-3)', marginBottom:8, textTransform:'uppercase', letterSpacing:0 }}>Raw Measurements</div>
        <table style={{ width:'100%', borderCollapse:'collapse', fontSize:12 }}>
          <thead>
            <tr style={{ borderBottom:'1px solid var(--border)' }}>
              {['N','Time (ms)','Memory (KB)'].map(h => (
                <th key={h} style={{ padding:'6px 10px', textAlign:'left', color:'var(--text-3)', fontWeight:500 }}>{h}</th>
              ))}
            </tr>
          </thead>
          <tbody>
            {data.map((row, i) => (
              <tr key={i} style={{ borderBottom:'1px solid var(--border)' }}>
                <td style={{ padding:'5px 10px', color:'var(--accent)', fontFamily:'JetBrains Mono' }}>{row.n}</td>
                <td style={{ padding:'5px 10px', color:'var(--text-1)', fontFamily:'JetBrains Mono' }}>{row.time_ms?.toFixed(2)}</td>
                <td style={{ padding:'5px 10px', color:'var(--text-1)', fontFamily:'JetBrains Mono' }}>{row.memory_kb}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
