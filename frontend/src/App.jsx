import React, { useState, useCallback } from 'react';
import { analyzeCode, getSuggestions } from './api/client';
import CodeEditor    from './components/CodeEditor';
import TestCasePanel from './components/TestCasePanel';
import ComplexityGraph from './components/ComplexityGraph';
import ExecutionTrace  from './components/ExecutionTrace';
import Suggestions     from './components/Suggestions';
import { Activity, AlertTriangle, Bot, FlaskConical, LineChart, Play, Sparkles, Zap } from 'lucide-react';

const TABS = [
  { id: 'tests',  label: 'Tests', icon: FlaskConical },
  { id: 'graph',  label: 'Graph', icon: LineChart },
  { id: 'trace',  label: 'Trace', icon: Activity },
  { id: 'ai',     label: 'AI Tips', icon: Bot },
];

const DEFAULT_CODE = `#include <bits/stdc++.h>
using namespace std;

int main() {
    ios_base::sync_with_stdio(false);
    cin.tie(NULL);
    
    int n;
    cin >> n;
    vector<int> a(n);
    for (int i = 0; i < n; i++) cin >> a[i];
    
    // Bubble sort - O(n^2)
    for (int i = 0; i < n - 1; i++)
        for (int j = 0; j < n - i - 1; j++)
            if (a[j] > a[j+1])
                swap(a[j], a[j+1]);
    
    for (int i = 0; i < n; i++)
        cout << a[i] << " \\n"[i == n-1];
    
    return 0;
}`;

const DEFAULT_PROBLEM = `Given an array of N integers, sort them in ascending order.

Input:
Line 1: N (number of elements)
Line 2: N space-separated integers

Output:
Space-separated sorted integers`;

export default function App() {
  const [code,        setCode]        = useState(DEFAULT_CODE);
  const [problem,     setProblem]     = useState(DEFAULT_PROBLEM);
  const [activeTab,   setActiveTab]   = useState('tests');
  const [loading,     setLoading]     = useState(false);
  const [error,       setError]       = useState(null);
  const [results,     setResults]     = useState(null);
  const [timingData,  setTimingData]  = useState([]);
  const [suggestions, setSuggestions] = useState(null);
  const [sugLoading,  setSugLoading]  = useState(false);
  const [backendOk,   setBackendOk]   = useState(null);

  // Check backend on mount
  React.useEffect(() => {
    import('./api/client').then(({ checkHealth }) => {
      checkHealth().then(() => setBackendOk(true)).catch(() => setBackendOk(false));
    });
  }, []);

  const handleAnalyze = useCallback(async () => {
    setLoading(true);
    setError(null);
    setResults(null);
    setSuggestions(null);
    try {
      const { data } = await analyzeCode(code, problem);
      setResults(data);
      if (data.timing_data) setTimingData(data.timing_data);
      setActiveTab('tests');
    } catch (e) {
      setError(e.response?.data?.error || e.message || 'Backend unreachable');
    } finally {
      setLoading(false);
    }
  }, [code, problem]);

  const handleSuggest = useCallback(async () => {
    setSugLoading(true);
    setSuggestions(null);
    try {
      const { data } = await getSuggestions(code, problem, timingData);
      setSuggestions(data.suggestions);
      setActiveTab('ai');
    } catch (e) {
      setError(e.response?.data?.error || e.message);
    } finally {
      setSugLoading(false);
    }
  }, [code, problem, timingData]);

  const passCount = results?.test_results?.filter(r => r.passed).length ?? 0;
  const totalCount = results?.test_results?.length ?? 0;

  return (
    <div style={{ display:'flex', flexDirection:'column', height:'100vh' }}>
      {/* ── Top Bar ── */}
      <div className="topbar">
        <div className="topbar-logo">
          <Zap size={22} color="var(--accent)" />
          <span>CP Analyzer</span>
          <span style={{color:'var(--text-3)', fontWeight:400, fontSize:12, marginLeft:4}}>by competitive programmers, for competitive programmers</span>
        </div>
        <div className="topbar-actions">
          {backendOk === false && (
            <span className="badge badge-error">Backend offline</span>
          )}
          {backendOk === true && (
            <span style={{display:'flex',alignItems:'center',gap:5,fontSize:12,color:'var(--success)'}}>
              <span className="pulse-dot"/> Backend online
            </span>
          )}
          <button className="btn btn-ghost btn-sm" onClick={handleSuggest} disabled={!code || sugLoading} title="Ask AI for complexity and review suggestions">
            {sugLoading ? <><span className="spinner"/>Analyzing...</> : <><Sparkles size={15} /> AI Suggestions</>}
          </button>
          <button className="btn btn-primary" onClick={handleAnalyze} disabled={loading || !code} title="Compile and run generated tests">
            {loading ? <><span className="spinner"/>Running...</> : <><Play size={16} fill="currentColor" /> Analyze</>}
          </button>
        </div>
      </div>

      {/* ── Body ── */}
      <div className="app-body">
        {/* LEFT: editor */}
        <div className="left-pane">
          <CodeEditor
            code={code} setCode={setCode}
            problem={problem} setProblem={setProblem}
            results={results}
            timingData={timingData}
            activeTab={activeTab}
            setActiveTab={setActiveTab}
          />
        </div>

        {/* RIGHT: results */}
        <div className="right-pane">
          {/* Tabs */}
          <div style={{padding:'10px 14px', borderBottom:'1px solid var(--border)', background:'var(--surface)', flexShrink:0}}>
            <div className="tabs">
              {TABS.map(t => (
                <button key={t.id} className={`tab ${activeTab===t.id?'active':''}`} onClick={()=>setActiveTab(t.id)} title={t.label}>
                  <t.icon size={14} />
                  {t.label}
                </button>
              ))}
            </div>
          </div>

          {/* Panel */}
          <div className="pane-body">
            {error && (
              <div className="status-banner error"><AlertTriangle size={14} /> {error}</div>
            )}
            {results?.compile_error && (
              <div className="status-banner error" style={{flexDirection:'column',alignItems:'flex-start'}}>
                <strong>Compile Error</strong>
                <pre style={{fontFamily:'JetBrains Mono',fontSize:11,marginTop:6,whiteSpace:'pre-wrap'}}>{results.compile_error}</pre>
              </div>
            )}
            {results?.success && (
              <div className="stats-row">
                <span className="stat-chip">
                  {passCount === totalCount
                    ? <span style={{color:'var(--success)'}}>{passCount}/{totalCount} passed</span>
                    : <span style={{color:'var(--error)'}}>{passCount}/{totalCount} passed</span>}
                </span>
                {timingData.length > 0 && (
                  <span className="stat-chip">{Math.round(timingData[timingData.length-1]?.time_ms ?? 0)} ms (largest)</span>
                )}
              </div>
            )}

            {activeTab === 'tests'  && <TestCasePanel  results={results} loading={loading} />}
            {activeTab === 'graph'  && <ComplexityGraph timingData={timingData} suggestions={suggestions} complexity={results?.complexity} />}
            {activeTab === 'trace'  && <ExecutionTrace  code={code} />}
            {activeTab === 'ai'     && <Suggestions     suggestions={suggestions} loading={sugLoading} />}
          </div>
        </div>
      </div>
    </div>
  );
}
