import React from 'react';
import Editor from '@monaco-editor/react';
import { ClipboardList, Keyboard } from 'lucide-react';

export default function CodeEditor({ code, setCode, problem, setProblem }) {
  return (
    <div style={{ display:'flex', flexDirection:'column', height:'100%', overflow:'hidden' }}>
      {/* Problem Statement */}
      <div style={{ flexShrink:0, padding:'12px 14px', borderBottom:'1px solid var(--border)' }}>
        <div className="code-label"><ClipboardList size={14} /> Problem Statement</div>
        <textarea
          className="problem-textarea"
          rows={5}
          value={problem}
          onChange={e => setProblem(e.target.value)}
          placeholder="Paste the problem statement here... (e.g. Given an array of N integers, sort them)"
        />
      </div>

      {/* Code Editor */}
      <div style={{ flexShrink:0, padding:'8px 14px 4px', background:'var(--surface)', borderBottom:'1px solid var(--border)' }}>
        <div className="code-label">
          <Keyboard size={14} color="var(--accent)" /> C++ Solution
        </div>
      </div>
      <div style={{ flex:1, overflow:'hidden' }}>
        <Editor
          height="100%"
          defaultLanguage="cpp"
          value={code}
          onChange={val => setCode(val || '')}
          theme="vs-dark"
          options={{
            fontSize: 13,
            fontFamily: "'JetBrains Mono', monospace",
            fontLigatures: true,
            minimap: { enabled: false },
            scrollBeyondLastLine: false,
            lineNumbers: 'on',
            renderLineHighlight: 'line',
            padding: { top: 12 },
            smoothScrolling: true,
            cursorBlinking: 'smooth',
            cursorSmoothCaretAnimation: 'on',
            tabSize: 4,
          }}
        />
      </div>
    </div>
  );
}
