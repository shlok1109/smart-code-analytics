const express = require('express');
const cors = require('cors');
const { exec } = require('child_process');
const fs = require('fs');
const path = require('path');
const os = require('os');
const crypto = require('crypto');
require('dotenv').config();

const app = express();
const PORT = process.env.PORT || 3001;

// AI Initialization
let ai = null;
try {
  const { GoogleGenAI } = require('@google/genai');
  if (process.env.GEMINI_API_KEY) {
    ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
    console.log("✅ AI Mode Context Engine Initialized");
  } else {
    console.log("⚠ No GEMINI_API_KEY found in .env, falling back to pure C++ Local Engine.");
  }
} catch (e) {
  console.log("⚠ @google/genai not installed or error initializing AI.", e.message);
}

async function getTrueAIComplexity(code) {
  if (!ai) return null;
  const prompt = `You are an expert, strict code complexity mathematical analyzer. 
Analyze the mathematical time complexity of this C++ code perfectly. Do not be confused by simple loop configurations, look at the underlying mathematical algorithm.

Return ONLY pure JSON matching EXACTLY this structure:
{
  "complexity": "O(...)",
  "breakdown": ["Explanation point 1", "Explanation point 2"],
  "suggestions": ["Specific algorithmic logic optimization"],
  "lineMarks": [
      {
          "line": 10,
          "codeSnippet": "while(low < high)",
          "suggestion": "This is a mathematically proven logarithmic binary search step."
      }
  ]
}

Code to analyze:
${code}`;

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: prompt,
      config: {
        responseMimeType: "application/json",
      }
    });
    return JSON.parse(response.text);
  } catch (err) {
    console.error("AI Analysis failed:", err);
    return null;
  }
}

// Path to compiled C++ analyzer
const ANALYZER_PATH = path.resolve(__dirname, '../cpp-engine/analyzer');

app.use(cors());
app.use(express.json({ limit: '1mb' }));

// Simple global cache to store identical analysis requests
const analysisCache = new Map();

// ──────────────────────────────────────────────
//  POST /analyze  — main analysis endpoint
// ──────────────────────────────────────────────
app.post('/analyze', async (req, res) => {
  const { code, n = 1000 } = req.body;

  if (!code || typeof code !== 'string') {
    return res.status(400).json({ error: 'Missing or invalid "code" field' });
  }
  if (code.trim().length === 0) {
    return res.status(400).json({ error: 'Code cannot be empty' });
  }

  // Cache lookup for zero-latency responses
  const codeHash = crypto.createHash('sha256').update(code).digest('hex');
  const cacheKey = `${codeHash}_n${n}_ai${!!ai}`;
  if (analysisCache.has(cacheKey)) {
    console.log("⚡ Serving zero-latency response from cache.");
    return res.json(analysisCache.get(cacheKey));
  }

  // Write code to a temp file
  const tmpId   = crypto.randomBytes(8).toString('hex');
  const tmpFile = path.join(os.tmpdir(), `sca_${tmpId}.cpp`);

  try {
    fs.writeFileSync(tmpFile, code, 'utf8');
  } catch (err) {
    return res.status(500).json({ error: 'Failed to write temp file' });
  }

  // Launch the AI mathematical engine CONCURRENTLY so we aren't waiting sequentially
  let aiPromise = null;
  if (ai) {
    console.log("⚡ Starting AI conceptual parsing concurrently...");
    aiPromise = getTrueAIComplexity(code);
  }

  // Execute C++ engine (as a fallback or syntactic/memory layer)
  const cmd = `"${ANALYZER_PATH}" "${tmpFile}"`;

  exec(cmd, { timeout: 10000 }, async (error, stdout, stderr) => {
    // Cleanup temp file
    try { fs.unlinkSync(tmpFile); } catch (_) {}

    if (error) {
      console.error('Engine error:', stderr);
      return res.status(500).json({
        error: 'Analysis engine failed',
        detail: stderr.substring(0, 200)
      });
    }

    let result;
    try {
      result = JSON.parse(stdout.trim());
    } catch (parseErr) {
      console.error('JSON parse error:', stdout);
      return res.status(500).json({ error: 'Invalid engine output', raw: stdout });
    }

    // Optionally re-simulate for custom n
    if (n && n !== 1000) {
      result.simulation = recalcSimulation(result.complexity, parseInt(n, 10));
    }

    // Enrich result with engine metadata
    result.meta = {
      engine: 'C++ Static Analyzer v1.0',
      dataStructures: ['std::vector', 'std::map', 'std::stack'],
      analyzedAt: new Date().toISOString(),
      codeLength: code.length,
      enginePath: ANALYZER_PATH,
      aiActive: false
    };

    // Override with True Mathematical AI if configured
    if (aiPromise) {
        const aiResult = await aiPromise;
        if (aiResult) {
            result.complexity = aiResult.complexity;
            result.breakdown = ["🔥 AI True Mathematics Active: " + (aiResult.breakdown[0] || ""), ...(aiResult.breakdown.slice(1) || [])];
            result.suggestions = [...(aiResult.suggestions || []), ...result.suggestions];
            
            // Merge AI lineMarks or fall back to C++ lineMarks
            if (aiResult.lineMarks && aiResult.lineMarks.length > 0) {
              result.lineMarks = aiResult.lineMarks;
            }
            
            result.meta.engine = 'Gemini AI Conceptual Engine';
            result.meta.aiActive = true;
            
            // Optionally recalculate the simulator using the new AI true complexity 
            if (n && n !== 1000) {
              result.simulation = recalcSimulation(result.complexity, parseInt(n, 10));
            } else {
              result.simulation = recalcSimulation(result.complexity, 1000);
            }
        }
    }

    // Save to cache to ensure O(1) instantaneous lookup next time
    analysisCache.set(cacheKey, result);
    if (analysisCache.size > 200) { // Keep memory perfectly safe
      const first = analysisCache.keys().next().value;
      analysisCache.delete(first);
    }

    return res.json(result);
  });
});

// ──────────────────────────────────────────────
//  GET /health
// ──────────────────────────────────────────────
app.get('/health', (req, res) => {
  const engineExists = fs.existsSync(ANALYZER_PATH);
  res.json({
    status: 'ok',
    engine: engineExists ? 'ready' : 'NOT FOUND — compile cpp-engine/analyzer.cpp',
    timestamp: new Date().toISOString()
  });
});

// ──────────────────────────────────────────────
//  Helper: recalculate simulation for given n
// ──────────────────────────────────────────────
function recalcSimulation(complexity, n) {
  let ops;
  switch (complexity) {
    case 'O(1)':          ops = 1; break;
    case 'O(log n)':      ops = Math.round(Math.log2(n)); break;
    case 'O(n)':          ops = n; break;
    case 'O(n log n)':    ops = Math.round(n * Math.log2(n)); break;
    case 'O(n^2)':        ops = n * n; break;
    case 'O(n^3)':        ops = n * n * n; break;
    default:              ops = n;
  }
  let efficiency;
  if (ops <= 100)           efficiency = 'Excellent';
  else if (ops <= 10000)    efficiency = 'Good';
  else if (ops <= 1000000)  efficiency = 'Fair';
  else                      efficiency = 'Poor';
  return { operations: ops, efficiency };
}

app.listen(PORT, () => {
  console.log(`\n🚀 Smart Code Analytics Backend running on http://localhost:${PORT}`);
  console.log(`   C++ Engine: ${ANALYZER_PATH}`);
  console.log(`   POST /analyze  — analyze C++ code`);
  console.log(`   GET  /health   — engine health check\n`);
});
