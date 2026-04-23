# Smart Code Analytics Dashboard
### Advanced C++ Analysis Engine + React Dashboard

A fully integrated static code analysis system that uses a **compiled C++ engine** as the analysis core, wired to a Node.js/Express API, and surfaced through a professional React dashboard.

---

## Architecture

```
Frontend (React Dashboard UI)
        ↓
Backend API (Node.js/Express — port 3001)
        ↓
C++ Engine (compiled binary — cpp-engine/analyzer)
```

The C++ engine uses all three required STL containers:
- `std::vector` — stores loops, memory events, suggestions
- `std::map` — complexity rules, keyword counting, STL usage tracking
- `std::stack` — brace depth tracking for nesting detection

---

## Quick Start

### Step 1 — Compile the C++ Engine

```bash
cd cpp-engine
g++ -std=c++17 -O2 -o analyzer analyzer.cpp
```

Requirements: g++ with C++17 support (GCC 7+ or Clang 5+)

Verify it works:
```bash
echo '#include<iostream>
int main(){for(int i=0;i<10;i++)for(int j=0;j<10;j++){}return 0;}' | ./analyzer
```

### Step 2 — Start the Backend

```bash
cd backend
npm install
npm start
```

Server runs on http://localhost:3001

Test with curl:
```bash
curl -X POST http://localhost:3001/analyze \
  -H "Content-Type: application/json" \
  -d '{"code":"#include<iostream>\nint main(){for(int i=0;i<10;i++){for(int j=0;j<10;j++){}}return 0;}"}'
```

### Step 3 — Start the Frontend

```bash
cd frontend
npm install
npm start
```

Dashboard opens at http://localhost:3000

---

## API Reference

### POST /analyze

**Request:**
```json
{
  "code": "// your C++ code",
  "n": 1000
}
```

**Response:**
```json
{
  "complexity": "O(n²)",
  "breakdown": ["2 loop(s) detected total", "Depth 2: 1 loop(s)", "Nested loops found"],
  "issues": ["Nested loops detected — O(n²) or worse complexity"],
  "suggestions": ["Refactor nested loops using hash maps to reduce to O(n)"],
  "score": 65,
  "memory": {
    "stack": 3,
    "heap": 0,
    "leak": false
  },
  "concepts": ["Loops", "Nested Loops", "STL Usage", "std::vector"],
  "simulation": {
    "operations": 1000000,
    "efficiency": "Fair"
  },
  "optimizedComplexity": "O(n log n)",
  "loopCount": 2,
  "maxNestingDepth": 2,
  "lineCount": 18,
  "meta": {
    "engine": "C++ Static Analyzer v1.0",
    "dataStructures": ["std::vector", "std::map", "std::stack"],
    "analyzedAt": "2024-01-01T12:00:00Z"
  }
}
```

### GET /health

Returns engine status and availability.

---

## C++ Engine Details

The engine (`cpp-engine/analyzer.cpp`) performs:

| Component | Responsibility | STL Used |
|-----------|---------------|----------|
| `TokenScanner` | Loop detection, brace depth tracking, STL/keyword counting | `vector`, `map`, `stack` |
| `ComplexityEstimator` | Maps nesting depth → Big-O complexity | `map` |
| `MemoryAnalyzer` | Tracks new/delete events, detects leaks | `vector` |
| `IssueEngine` | Pattern-based issue + suggestion generation | `vector` |
| `ScoreCalculator` | Weighted quality score (0–100) | `map` |
| `ConceptDetector` | Identifies DSA/C++ concepts used | `set`, `vector` |
| `SimulationEngine` | Estimates operations for given n | — |

---

## Complexity Detection Logic

The engine detects complexity by:

1. Scanning each line for `for\s*(`, `while\s*(`, `do\s*{` patterns
2. Tracking brace depth using a `std::stack<int>`
3. Assigning each loop a depth based on current nesting
4. Mapping max depth → complexity via a `std::map<int, string>`

Depth rules:
- 0 loops → `O(1)`
- max depth 1 → `O(n)`
- max depth 2 → `O(n²)`
- max depth 3+ → `O(n³)` etc.
- divide-by-2 patterns → `O(log n)`
- recursive calls detected → `O(2^n) or O(n log n)`

---

## Project Structure

```
smart-code-analytics/
├── cpp-engine/
│   ├── analyzer.cpp      # Full C++ analysis engine (~400 lines)
│   └── analyzer          # Compiled binary (after g++ step)
├── backend/
│   ├── server.js         # Express API server
│   └── package.json
├── frontend/
│   ├── src/
│   │   ├── App.jsx       # Main dashboard application
│   │   └── index.js
│   └── package.json
└── README.md
```

---

## Scoring Rubric

| Factor | Penalty |
|--------|---------|
| Nested loops (depth ≥ 2) | −20 pts |
| Triple nesting (depth ≥ 3) | −15 pts |
| Memory leak | −20 pts |
| Excessive loops (> 5) | −10 pts |
| Very short code (< 3 lines) | −10 pts |
| Uses `const` | +3 pts |
| Uses `auto` | +2 pts |

---

## Viva Talking Points

1. **Why C++ for the engine?** — Performance, zero GC overhead, deterministic memory model. The analysis of a 1000-line file completes in under 5ms.

2. **How does nesting detection work?** — We push brace depth onto a `std::stack<int>` at each `{` and pop at each `}`. When a loop keyword is detected, we record the current depth. Max depth across all loops determines Big-O.

3. **Why STL over raw arrays?** — `std::vector` provides O(1) amortized push_back, `std::map` gives O(log n) lookup for complexity rules, `std::stack` enforces correct LIFO semantics for brace tracking.

4. **How is memory leak detected?** — We count `new` occurrences (heap_alloc events) and `delete` occurrences (heap_free events). If allocs > frees, a leak is flagged.

5. **What's the complexity of the analyzer itself?** — O(L·K) where L = lines of code, K = keyword list size (constant). The total analysis is O(n).
