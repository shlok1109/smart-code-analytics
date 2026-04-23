import React, { useState, useRef, useEffect } from 'react';

const SAMPLES = {
  simple: `#include <iostream>
#include <vector>
using namespace std;

int linearSearch(vector<int>& arr, int target) {
    for (int i = 0; i < arr.size(); i++) {
        if (arr[i] == target) return i;
    }
    return -1;
}

int main() {
    vector<int> data = {5, 2, 8, 1, 9};
    cout << linearSearch(data, 8) << endl;
    return 0;
}`,

  nested: `#include <iostream>
#include <vector>
#include <map>
using namespace std;

void bubbleSort(vector<int>& arr) {
    int n = arr.size();
    for (int i = 0; i < n - 1; i++) {
        for (int j = 0; j < n - i - 1; j++) {
            if (arr[j] > arr[j+1]) {
                swap(arr[j], arr[j+1]);
            }
        }
    }
}

int main() {
    vector<int> data = {64, 34, 25, 12, 22};
    bubbleSort(data);
    for (int x : data) cout << x << " ";
    return 0;
}`,

  leak: `#include <iostream>
#include <stack>
using namespace std;

int main() {
    int* ptr = new int[100];
    int* single = new int(42);
    
    stack<int> s;
    for (int i = 0; i < 100; i++) {
        ptr[i] = i * 2;
        s.push(ptr[i]);
    }
    
    // Forgot to delete ptr[] — memory leak!
    delete single;
    
    cout << "Top: " << s.top() << endl;
    return 0;
}`
};

function calcOps(complexity, n) {
  if (complexity === 'O(1)') return 1;
  if (complexity === 'O(log n)') return Math.round(Math.log2(n));
  if (complexity === 'O(n)') return n;
  if (complexity === 'O(n log n)') return Math.round(n * Math.log2(n));
  if (['O(n²)', 'O(n^2)'].includes(complexity)) return n * n;
  if (['O(n³)', 'O(n^3)'].includes(complexity)) return n * n * n;
  return n;
}

function getEfficiency(ops) {
  if (ops <= 100) return 'Excellent';
  if (ops <= 10000) return 'Good';
  if (ops <= 1000000) return 'Fair';
  return 'Poor';
}

export default function App() {
  const [code, setCode] = useState('');
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [simN, setSimN] = useState(1000);
  const [simResult, setSimResult] = useState(null);
  const [activePage, setActivePage] = useState('analyzer');

  const analyzeCode = async () => {
    if (!code.trim()) { setError('Please paste some C++ code to analyze.'); return; }
    setError('');
    setLoading(true);

    try {
      const resp = await fetch('/analyze', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, n: simN })
      });
      const data = await resp.json();
      if (!resp.ok) throw new Error(data.error || 'Analysis failed');
      setResult(data);
      setSimResult(data.simulation);
    } catch (err) {
      setError('Backend not running. Please start the backend server on port 3001.\n\nSee README.md for setup instructions.');
    } finally {
      setLoading(false);
    }
  };

  const loadSample = (key) => {
    setCode(SAMPLES[key]);
    setResult(null);
  };

  const recalcSim = () => {
    if (!result) return;
    const ops = calcOps(result.complexity, simN);
    setSimResult({ operations: ops, efficiency: getEfficiency(ops) });
  };

  const scoreColor = (s) => s >= 80 ? '#18b870' : s >= 60 ? '#e88c00' : '#e84444';

  const ScoreRing = ({ score }) => {
    const circ = 2 * Math.PI * 26;
    const offset = circ - (circ * score / 100);
    return (
      <div style={{ position: 'relative', width: 64, height: 64, flexShrink: 0 }}>
        <svg width="64" height="64" viewBox="0 0 64 64" style={{ transform: 'rotate(-90deg)' }}>
          <circle cx="32" cy="32" r="26" fill="none" stroke="#eeeef5" strokeWidth="7" />
          <circle cx="32" cy="32" r="26" fill="none" stroke={scoreColor(score)}
            strokeWidth="7" strokeDasharray={circ} strokeDashoffset={offset}
            strokeLinecap="round" style={{ transition: 'stroke-dashoffset 0.6s ease' }} />
        </svg>
        <div style={{ position: 'absolute', inset: 0, display: 'flex', alignItems: 'center',
          justifyContent: 'center', fontSize: 15, fontWeight: 700, fontFamily: 'monospace' }}>
          {score}
        </div>
      </div>
    );
  };

  const Tag = ({ label, color = 'purple' }) => {
    const colors = {
      green: { bg: '#e6faf2', color: '#0a7a47' },
      blue: { bg: '#e8f0ff', color: '#1455aa' },
      amber: { bg: '#fff8e6', color: '#8a5000' },
      red: { bg: '#fff0f0', color: '#b02020' },
      purple: { bg: '#e8e5ff', color: '#5b47e0' }
    };
    const c = colors[color] || colors.purple;
    return (
      <span style={{ fontSize: 12, padding: '4px 10px', borderRadius: 20, fontWeight: 500,
        background: c.bg, color: c.color }}>
        {label}
      </span>
    );
  };

  const IssueRow = ({ text, type = 'warning' }) => {
    const dotColor = type === 'error' ? '#e84444' : type === 'ok' ? '#18b870' : '#e88c00';
    return (
      <div style={{ display: 'flex', gap: 10, padding: '9px 0', borderBottom: '1px solid #eeeef5',
        fontSize: 13, color: '#4a4a6a', alignItems: 'flex-start' }}>
        <div style={{ width: 6, height: 6, borderRadius: '50%', background: dotColor,
          flexShrink: 0, marginTop: 5 }} />
        {text}
      </div>
    );
  };

  const Card = ({ children, style = {} }) => (
    <div style={{ background: '#fff', border: '1px solid #e4e4ed', borderRadius: 12,
      padding: '16px 18px', ...style }}>
      {children}
    </div>
  );

  const CardLabel = ({ children }) => (
    <div style={{ fontSize: 11, color: '#8888aa', fontWeight: 600, letterSpacing: '0.8px',
      textTransform: 'uppercase', marginBottom: 8 }}>
      {children}
    </div>
  );

  return (
    <div style={{ display: 'grid', gridTemplateColumns: '220px 1fr', minHeight: '100vh',
      fontFamily: "'Segoe UI', system-ui, sans-serif", background: '#f4f4f8', color: '#1a1a2e' }}>

      {/* Sidebar */}
      <aside style={{ background: '#1a1a2e', display: 'flex', flexDirection: 'column', padding: '28px 0' }}>
        <div style={{ padding: '0 20px 24px', borderBottom: '1px solid rgba(255,255,255,0.08)', marginBottom: 12 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
            <div style={{ width: 32, height: 32, background: '#5b47e0', borderRadius: 8,
              display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <span style={{ color: 'white', fontSize: 16 }}>{'</>'}</span>
            </div>
            <div>
              <div style={{ fontSize: 14, fontWeight: 700, color: 'white' }}>CodeSense AI</div>
              <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.4)' }}>C++ Analysis Engine</div>
            </div>
          </div>
        </div>

        {[
          { id: 'dashboard', icon: '▦', label: 'Dashboard' },
          { id: 'analyzer', icon: '⌨', label: 'Code Analyzer' },
          { id: 'reports', icon: '≡', label: 'Reports' }
        ].map(item => (
          <div key={item.id} onClick={() => setActivePage(item.id)}
            style={{ margin: '2px 12px', padding: '9px 12px', borderRadius: 8, cursor: 'pointer',
              display: 'flex', alignItems: 'center', gap: 10, fontSize: 13, fontWeight: 500,
              background: activePage === item.id ? 'rgba(91,71,224,0.35)' : 'transparent',
              color: activePage === item.id ? 'white' : 'rgba(255,255,255,0.5)' }}>
            <span style={{ fontSize: 14 }}>{item.icon}</span>
            {item.label}
          </div>
        ))}

        <div style={{ padding: '0 12px 4px', fontSize: 10, fontWeight: 600, color: 'rgba(255,255,255,0.25)',
          letterSpacing: '1.5px', textTransform: 'uppercase', marginTop: 20 }}>Samples</div>

        {[
          { key: 'simple', label: 'O(n) Example' },
          { key: 'nested', label: 'O(n²) Example' },
          { key: 'leak', label: 'Memory Leak' }
        ].map(s => (
          <div key={s.key} onClick={() => loadSample(s.key)}
            style={{ margin: '2px 12px', padding: '8px 12px', borderRadius: 8, cursor: 'pointer',
              fontSize: 12, color: 'rgba(255,255,255,0.5)', display: 'flex', alignItems: 'center', gap: 8 }}>
            <span>▷</span>{s.label}
          </div>
        ))}

        <div style={{ marginTop: 'auto', padding: '16px 20px', borderTop: '1px solid rgba(255,255,255,0.06)' }}>
          {result?.meta?.aiActive ? (
            <div style={{ background: 'rgba(255,160,0,0.2)', border: '1px solid rgba(255,160,0,0.5)',
              borderRadius: 8, padding: '10px 12px' }}>
              <div style={{ fontSize: 12, color: '#ffcc00', fontWeight: 700, marginBottom: 3, display: 'flex', alignItems: 'center', gap: 6 }}>
                <span>🔥</span> AI Mathematical Engine
              </div>
              <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.6)', lineHeight: 1.5 }}>
                Fully mathematical true code context analysis powered by LLM.
              </div>
            </div>
          ) : (
            <div style={{ background: 'rgba(91,71,224,0.2)', border: '1px solid rgba(91,71,224,0.4)',
              borderRadius: 8, padding: '10px 12px' }}>
              <div style={{ fontSize: 12, color: 'rgba(255,255,255,0.85)', fontWeight: 600, marginBottom: 3 }}>
                Local C++ Engine
              </div>
              <div style={{ fontSize: 11, color: 'rgba(255,255,255,0.5)', lineHeight: 1.5 }}>
                g++ fast static syntax analysis<br />Missing AI configuration
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* Main content */}
      <main style={{ overflow: 'auto', padding: '32px 28px' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 28 }}>
          <div>
            <div style={{ fontSize: 22, fontWeight: 700, letterSpacing: '-0.5px' }}>Code Analyzer</div>
            <div style={{ fontSize: 13, color: '#8888aa', marginTop: 3 }}>
              Static analysis powered by compiled C++ engine
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, color: '#8888aa' }}>
            <div style={{ width: 8, height: 8, borderRadius: '50%', background: '#18b870',
              boxShadow: '0 0 0 3px #e6faf2' }} />
            Engine Online
          </div>
        </div>

        {/* Code Input */}
        <Card style={{ marginBottom: 24, padding: 0, overflow: 'hidden' }}>
          <div style={{ padding: '16px 20px', borderBottom: '1px solid #e4e4ed',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <div style={{ fontSize: 14, fontWeight: 600, display: 'flex', alignItems: 'center', gap: 8 }}>
              ⌨ Code Input
              <span style={{ background: '#e8e5ff', color: '#5b47e0', fontSize: 11, fontWeight: 600,
                padding: '3px 8px', borderRadius: 5 }}>C++</span>
            </div>
            <button onClick={analyzeCode} disabled={loading}
              style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '10px 20px',
                background: '#5b47e0', color: 'white', border: 'none', borderRadius: 9,
                fontSize: 14, fontWeight: 600, cursor: loading ? 'not-allowed' : 'pointer',
                opacity: loading ? 0.6 : 1 }}>
              ▷ {loading ? 'Analyzing…' : 'Analyze Code'}
            </button>
          </div>
          <textarea value={code} onChange={e => setCode(e.target.value)}
            placeholder="// Paste your C++ code here..."
            style={{ width: '100%', minHeight: 200, padding: '16px 20px', fontFamily: 'monospace',
              fontSize: 13, color: '#1a1a2e', background: 'white', border: 'none', resize: 'vertical',
              outline: 'none', lineHeight: 1.7 }} />
          {loading && (
            <div style={{ padding: '14px 20px', background: 'linear-gradient(90deg,#e8e5ff,#e8f0ff)',
              borderTop: '1px solid #e4e4ed', display: 'flex', alignItems: 'center', gap: 12 }}>
              <div style={{ width: 18, height: 18, border: '2px solid #e8e5ff',
                borderTopColor: '#5b47e0', borderRadius: '50%', animation: 'spin 0.7s linear infinite' }} />
              <span style={{ fontSize: 13, color: '#5b47e0', fontWeight: 500 }}>
                Analyzing with C++ Engine…
              </span>
            </div>
          )}
          <div style={{ padding: '12px 20px', background: '#f4f4f8', borderTop: '1px solid #e4e4ed',
            display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 12, color: '#8888aa' }}>{code.length} characters</span>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span style={{ fontSize: 12, color: '#8888aa' }}>Simulate for n =</span>
              <input type="number" value={simN} onChange={e => setSimN(parseInt(e.target.value)||1000)}
                style={{ width: 80, padding: '5px 10px', border: '1px solid #e4e4ed', borderRadius: 7,
                  fontSize: 12, fontFamily: 'monospace', outline: 'none' }} />
            </div>
          </div>
        </Card>

        {error && (
          <div style={{ background: '#fff0f0', border: '1px solid #ffcccc', borderRadius: 12,
            padding: '12px 16px', marginBottom: 16, fontSize: 13, color: '#e84444', whiteSpace: 'pre-wrap' }}>
            {error}
          </div>
        )}

        {result && (
          <>
            {/* Top stats row */}
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 16, marginBottom: 16 }}>
              <Card>
                <CardLabel>Time Complexity</CardLabel>
                <div style={{ display: 'inline-flex', alignItems: 'center', background: '#e8e5ff',
                  border: '1px solid rgba(91,71,224,0.2)', borderRadius: 10, padding: '10px 16px', marginTop: 6 }}>
                  <span style={{ fontFamily: 'monospace', fontSize: 22, fontWeight: 700, color: '#5b47e0' }}>
                    {result.complexity}
                  </span>
                </div>
                <div style={{ fontSize: 12, color: '#8888aa', marginTop: 10 }}>{result.loopCount} loop(s) detected</div>
              </Card>
              <Card>
                <CardLabel>Nesting Depth</CardLabel>
                <div style={{ fontSize: 28, fontWeight: 700, fontFamily: 'monospace' }}>{result.maxNestingDepth}</div>
                <div style={{ fontSize: 12, color: result.maxNestingDepth >= 2 ? '#e88c00' : '#8888aa', marginTop: 4 }}>
                  {result.maxNestingDepth >= 2 ? '⚠ Nested loops' : 'No nesting issues'}
                </div>
              </Card>
              <Card>
                <CardLabel>Lines of Code</CardLabel>
                <div style={{ fontSize: 28, fontWeight: 700, fontFamily: 'monospace' }}>{result.lineCount}</div>
                <div style={{ fontSize: 12, color: '#8888aa', marginTop: 4 }}>analyzed by engine</div>
              </Card>
            </div>

            {/* Breakdown + Score */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>
              <Card>
                <CardLabel>Analysis Breakdown</CardLabel>
                {result.breakdown.map((t, i) => (
                  <div key={i} style={{ display: 'flex', gap: 10, padding: '8px 0',
                    borderBottom: '1px solid #eeeef5', fontSize: 13, color: '#4a4a6a', alignItems: 'center' }}>
                    <div style={{ width: 22, height: 22, borderRadius: '50%', background: '#e8e5ff',
                      color: '#5b47e0', fontSize: 11, fontWeight: 700, display: 'flex',
                      alignItems: 'center', justifyContent: 'center', flexShrink: 0, fontFamily: 'monospace' }}>
                      {i + 1}
                    </div>
                    {t}
                  </div>
                ))}
              </Card>
              <Card>
                <CardLabel>Code Quality Score</CardLabel>
                <div style={{ display: 'flex', alignItems: 'center', gap: 16, marginTop: 10 }}>
                  <ScoreRing score={result.score} />
                  <div>
                    <div style={{ fontSize: 24, fontWeight: 700, fontFamily: 'monospace', color: '#1a1a2e' }}>
                      {result.score}
                    </div>
                    <div style={{ fontSize: 12, color: '#8888aa', marginTop: 2 }}>out of 100</div>
                    <div style={{ fontSize: 12, color: '#4a4a6a', marginTop: 8 }}>
                      {result.score >= 80 ? 'Excellent — production ready' :
                       result.score >= 60 ? 'Good — minor improvements needed' :
                       result.score >= 40 ? 'Fair — refactoring recommended' :
                       'Poor — significant issues found'}
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 12 }}>
                  <Tag label={`${result.loopCount} loops`} color="purple" />
                  <Tag label={`depth ${result.maxNestingDepth}`} color={result.maxNestingDepth >= 2 ? 'red' : 'green'} />
                  <Tag label={result.memory.leak ? 'leak' : 'no leak'} color={result.memory.leak ? 'red' : 'green'} />
                </div>
              </Card>
            </div>

            {/* Issues + Suggestions */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>
              <Card>
                <CardLabel>Detected Issues</CardLabel>
                {result.issues.map((t, i) => (
                  <IssueRow key={i} text={t}
                    type={t.includes('No critical') ? 'ok' : t.includes('Triple') || t.includes('leak') ? 'error' : 'warning'} />
                ))}
              </Card>
              <Card>
                <CardLabel>Optimization Suggestions</CardLabel>
                {result.suggestions.map((t, i) => (
                  <IssueRow key={i} text={t} type="warning" />
                ))}
              </Card>
            </div>

            {/* AST Line-By-Line Engine Output */}
            {result.lineMarks && result.lineMarks.length > 0 && (
              <Card style={{ marginBottom: 16 }}>
                <CardLabel>Deep Engine AST Analysis (Line-By-Line)</CardLabel>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 10 }}>
                  {result.lineMarks.map((mark, i) => (
                    <div key={i} style={{ background: '#f4f4f8', borderRadius: 8, padding: 12, border: '1px solid #e4e4ed' }}>
                      <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 8, flexWrap: 'wrap' }}>
                        <span style={{ background: '#1a1a2e', color: 'white', fontSize: 11, fontWeight: 700, padding: '3px 8px', borderRadius: 5 }}>
                          Line {mark.line}
                        </span>
                        <code style={{ background: '#e8e5ff', padding: '3px 8px', borderRadius: 5, fontFamily: 'monospace', fontSize: 13, color: '#5b47e0', fontWeight: 600 }}>
                          {mark.codeSnippet.trim() || "<block>"}
                        </code>
                      </div>
                      <div style={{ fontSize: 13, color: '#4a4a6a', lineHeight: 1.5, display: 'flex', gap: 8, alignItems: 'flex-start' }}>
                        <span style={{ color: '#e88c00', fontSize: 14 }}>💡</span> 
                        <span><strong style={{ color: '#1a1a2e' }}>Engine Suggestion:</strong> {mark.suggestion}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </Card>
            )}

            {/* Memory + Concepts */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>
              <Card>
                <CardLabel>Memory Simulation</CardLabel>
                <div style={{ display: 'flex', gap: 20, marginTop: 8 }}>
                  {[
                    { label: 'Stack Vars', val: result.memory.stack },
                    { label: 'Heap Allocs', val: result.memory.heap },
                  ].map(m => (
                    <div key={m.label}>
                      <div style={{ fontSize: 11, color: '#8888aa', marginBottom: 2 }}>{m.label}</div>
                      <div style={{ fontSize: 20, fontWeight: 700, fontFamily: 'monospace' }}>{m.val}</div>
                    </div>
                  ))}
                  <div>
                    <div style={{ fontSize: 11, color: '#8888aa', marginBottom: 2 }}>Memory Leak</div>
                    <div style={{ fontSize: 14, fontWeight: 700, color: result.memory.leak ? '#e84444' : '#18b870' }}>
                      {result.memory.leak ? 'Yes ⚠' : 'No ✓'}
                    </div>
                  </div>
                </div>
                <div style={{ marginTop: 14 }}>
                  {[
                    { label: 'Stack', val: result.memory.stack, color: '#5b47e0' },
                    { label: 'Heap', val: result.memory.heap, color: result.memory.leak ? '#e84444' : '#18b870' }
                  ].map(b => {
                    const max = Math.max(result.memory.stack, result.memory.heap, 1);
                    return (
                      <div key={b.label} style={{ marginBottom: 12 }}>
                        <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 12, color: '#4a4a6a', marginBottom: 5 }}>
                          <span>{b.label}</span><span>{b.val}</span>
                        </div>
                        <div style={{ background: '#eeeef5', borderRadius: 4, height: 8, overflow: 'hidden' }}>
                          <div style={{ height: '100%', borderRadius: 4, background: b.color,
                            width: `${b.val / max * 100}%`, transition: 'width 0.6s ease' }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </Card>
              <Card>
                <CardLabel>Concept Detection</CardLabel>
                <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 }}>
                  {result.concepts.map((c, i) => (
                    <Tag key={i} label={`✔ ${c}`} color={['green','blue','purple','amber'][i % 4]} />
                  ))}
                </div>
              </Card>
            </div>

            {/* Simulator + Before/After */}
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginBottom: 16 }}>
              <Card>
                <CardLabel>Test Case Simulator</CardLabel>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 14 }}>
                  <span style={{ fontSize: 13, color: '#4a4a6a', fontWeight: 500 }}>n =</span>
                  <input type="number" value={simN} onChange={e => setSimN(parseInt(e.target.value)||1000)}
                    style={{ width: 100, padding: '6px 12px', border: '1px solid #e4e4ed', borderRadius: 8,
                      fontFamily: 'monospace', fontSize: 13, outline: 'none' }} />
                  <button onClick={recalcSim}
                    style={{ padding: '6px 14px', background: '#1a1a2e', color: 'white',
                      border: 'none', borderRadius: 8, fontSize: 12, cursor: 'pointer', fontWeight: 600 }}>
                    Run
                  </button>
                </div>
                {simResult && (
                  <div style={{ background: '#f4f4f8', borderRadius: 10, padding: '14px 16px',
                    display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <div style={{ fontSize: 11, color: '#8888aa', textTransform: 'uppercase',
                        letterSpacing: '0.8px', fontWeight: 600, marginBottom: 4 }}>Estimated Ops</div>
                      <div style={{ fontFamily: 'monospace', fontSize: 22, fontWeight: 700 }}>
                        {simResult.operations.toLocaleString()}
                      </div>
                    </div>
                    <span style={{ fontSize: 13, padding: '5px 12px', borderRadius: 20, fontWeight: 600,
                      ...(simResult.efficiency === 'Excellent' ? { background: '#e6faf2', color: '#0a7a47' } :
                         simResult.efficiency === 'Good' ? { background: '#e8f0ff', color: '#1455aa' } :
                         simResult.efficiency === 'Fair' ? { background: '#fff8e6', color: '#8a5000' } :
                         { background: '#fff0f0', color: '#b02020' }) }}>
                      {simResult.efficiency}
                    </span>
                  </div>
                )}
              </Card>
              <Card>
                <CardLabel>Before vs After Optimization</CardLabel>
                <div style={{ display: 'flex', alignItems: 'center', gap: 12, marginTop: 10 }}>
                  <div style={{ flex: 1, background: '#fff3f3', border: '1px solid #ffd0d0',
                    borderRadius: 9, padding: 14, textAlign: 'center' }}>
                    <div style={{ fontSize: 11, fontWeight: 600, color: '#8888aa', textTransform: 'uppercase',
                      letterSpacing: '0.8px', marginBottom: 6 }}>Original</div>
                    <div style={{ fontSize: 20, fontWeight: 700, fontFamily: 'monospace', color: '#e84444' }}>
                      {result.complexity}
                    </div>
                  </div>
                  <span style={{ fontSize: 18, color: '#8888aa' }}>→</span>
                  <div style={{ flex: 1, background: '#e6faf2', border: '1px solid #b2e8d2',
                    borderRadius: 9, padding: 14, textAlign: 'center' }}>
                    <div style={{ fontSize: 11, fontWeight: 600, color: '#8888aa', textTransform: 'uppercase',
                      letterSpacing: '0.8px', marginBottom: 6 }}>Optimized</div>
                    <div style={{ fontSize: 20, fontWeight: 700, fontFamily: 'monospace', color: '#18b870' }}>
                      {result.optimizedComplexity}
                    </div>
                  </div>
                </div>
                <div style={{ fontSize: 12, color: '#8888aa', marginTop: 12 }}>
                  {result.complexity === result.optimizedComplexity
                    ? 'Already at optimal complexity'
                    : 'Estimated improvement with algorithmic refactoring'}
                </div>
              </Card>
            </div>

            {/* Engine Info */}
            <div style={{ background: 'linear-gradient(135deg,#1a1a2e,#2a2050)', borderRadius: 12, padding: 20, color: 'white' }}>
              <div style={{ fontSize: 13, fontWeight: 600, color: 'rgba(255,255,255,0.5)', letterSpacing: '1.2px',
                textTransform: 'uppercase' }}>Engine Information</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 16, marginTop: 14 }}>
                {[
                  { label: 'Engine', val: result.meta?.engine || 'C++ Static Analyzer v1.0' },
                  { label: 'STL Used', val: 'vector · map · stack' },
                  { label: 'Analyzed At', val: result.meta?.analyzedAt ? new Date(result.meta.analyzedAt).toLocaleTimeString() : '—' },
                  { label: 'Code Size', val: `${result.meta?.codeLength || code.length} chars` }
                ].map(cell => (
                  <div key={cell.label} style={{ background: 'rgba(255,255,255,0.07)',
                    border: '1px solid rgba(255,255,255,0.1)', borderRadius: 9, padding: 12 }}>
                    <div style={{ fontSize: 10, color: 'rgba(255,255,255,0.4)', fontWeight: 600,
                      letterSpacing: '1px', textTransform: 'uppercase', marginBottom: 5 }}>{cell.label}</div>
                    <div style={{ fontSize: 13, fontWeight: 500, color: 'rgba(255,255,255,0.9)',
                      fontFamily: 'monospace' }}>{cell.val}</div>
                  </div>
                ))}
              </div>
            </div>
          </>
        )}
      </main>

      <style>{`
        @keyframes spin { to { transform: rotate(360deg); } }
        textarea { font-family: 'JetBrains Mono', 'Courier New', monospace !important; }
        input:focus { border-color: #5b47e0 !important; box-shadow: 0 0 0 3px rgba(91,71,224,0.1); }
      `}</style>
    </div>
  );
}
