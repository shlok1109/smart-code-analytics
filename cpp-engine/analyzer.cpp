#include <iostream>
#include <fstream>
#include <sstream>
#include <string>
#include <vector>
#include <map>
#include <stack>
#include <algorithm>
#include <regex>
#include <set>
#include <cmath>

// ============================================================
//  SmartCodeAnalyzer — C++ Static Analysis Engine
//  Uses: vector, map, stack (all three required STL containers)
// ============================================================

struct LoopInfo {
    std::string type;   // "for", "while", "do-while"
    int line;
    int depth;
    std::string originalCode;
    std::string incrementType; // "linear", "logarithmic", "constant", "unknown"
};

struct LineMark {
    int line;
    std::string codeSnippet;
    std::string suggestion;
};

struct MemoryEvent {
    std::string kind;   // "stack_var", "heap_alloc", "heap_free"
    std::string name;
    int line;
};

struct AnalysisResult {
    std::string complexity;
    std::vector<std::string> breakdown;
    std::vector<std::string> issues;
    std::vector<std::string> suggestions;
    int score;
    int stackVars;
    int heapAllocs;
    bool memoryLeak;
    std::vector<std::string> concepts;
    long long estimatedOps;
    std::string efficiency;
    std::string optimizedComplexity;
    std::vector<LineMark> lineMarks;
};

// ============================================================
//  Token Scanner  (uses vector + stack for brace tracking)
// ============================================================
class TokenScanner {
public:
    std::vector<std::string> lines;
    std::vector<LoopInfo>    loops;
    std::vector<MemoryEvent> memEvents;
    std::map<std::string, int> keywordCount;
    std::map<std::string, int> stlUsage;
    std::stack<int>           braceDepthStack;   // track nesting

    void load(const std::string& code) {
        std::istringstream ss(code);
        std::string line;
        while (std::getline(ss, line)) {
            lines.push_back(line);
        }
    }

    void scan() {
        int currentDepth = 0;

        // STL containers to detect
        std::vector<std::string> stlTokens = {
            "vector","map","set","stack","queue","unordered_map",
            "list","deque","priority_queue","pair","tuple","array"
        };

        // Keywords to count
        std::vector<std::string> keywords = {
            "if","else","return","class","struct","template",
            "namespace","using","typedef","auto","const","static",
            "virtual","override","nullptr","new","delete"
        };

        for (int i = 0; i < (int)lines.size(); i++) {
            const std::string& ln = lines[i];
            std::string trimmed = ln;
            // strip leading whitespace for pattern matching
            size_t first = trimmed.find_first_not_of(" \t");
            if (first != std::string::npos) trimmed = trimmed.substr(first);

            // ---- Brace depth tracking via stack ----
            for (char c : ln) {
                if (c == '{') {
                    braceDepthStack.push(currentDepth);
                    currentDepth++;
                } else if (c == '}') {
                    if (!braceDepthStack.empty()) {
                        currentDepth = braceDepthStack.top();
                        braceDepthStack.pop();
                    }
                }
            }

            // ---- Loop detection ----
            bool isForLoop    = std::regex_search(ln, std::regex(R"(\bfor\s*\()"));
            bool isWhileLoop  = std::regex_search(ln, std::regex(R"(\bwhile\s*\()"));
            bool isDoLoop     = std::regex_search(ln, std::regex(R"(\bdo\s*\{)"));

            if (isForLoop) {
                std::string incType = "linear";
                if (ln.find("*=") != std::string::npos || ln.find("/=") != std::string::npos || 
                    ln.find(">>") != std::string::npos || ln.find("<<") != std::string::npos) {
                    incType = "logarithmic";
                }
                LoopInfo li{"for", i + 1, currentDepth, trimmed, incType};
                loops.push_back(li);
            }
            if (isWhileLoop && !std::regex_search(ln, std::regex(R"(\bdo\b)"))) {
                LoopInfo li{"while", i + 1, currentDepth, trimmed, "unknown"};
                loops.push_back(li);
            }
            if (isDoLoop) {
                LoopInfo li{"do-while", i + 1, currentDepth, trimmed, "unknown"};
                loops.push_back(li);
            }

            // ---- Memory events ----
            if (std::regex_search(ln, std::regex(R"(\bnew\b)"))) {
                MemoryEvent me{"heap_alloc", "dynamic", i + 1};
                memEvents.push_back(me);
            }
            if (std::regex_search(ln, std::regex(R"(\bdelete\b)"))) {
                MemoryEvent me{"heap_free", "dynamic", i + 1};
                memEvents.push_back(me);
            }
            // Count typed variable declarations on stack (int/float/double/char/bool/string + name)
            if (std::regex_search(ln, std::regex(
                R"(\b(int|float|double|char|bool|long|short|unsigned)\s+\w+\s*[=;,\)])"))) {
                MemoryEvent me{"stack_var", "primitive", i + 1};
                memEvents.push_back(me);
            }

            // ---- STL usage ----
            for (const auto& stl : stlTokens) {
                if (ln.find(stl) != std::string::npos) {
                    stlUsage[stl]++;
                }
            }

            // ---- General keyword count ----
            for (const auto& kw : keywords) {
                std::regex kwRe("\\b" + kw + "\\b");
                if (std::regex_search(ln, kwRe)) {
                    keywordCount[kw]++;
                }
            }
        }
    }
};

// ============================================================
//  Complexity Estimator  (uses map for complexity rules)
// ============================================================
class ComplexityEstimator {
public:
    std::map<int, std::string> depthToComplexity = {
        {0, "O(1)"},
        {1, "O(n)"},
        {2, "O(n^2)"},
        {3, "O(n^3)"},
        {4, "O(n^4)"}
    };

    struct ComplexityResult {
        std::string complexity;
        int maxDepth;
        std::vector<std::string> breakdown;
        std::vector<LineMark> lineMarks;
    };

    ComplexityResult estimate(const std::vector<LoopInfo>& loops,
                              const std::vector<std::string>& lines) {
        ComplexityResult cr;
        cr.maxDepth = 0;

        if (loops.empty()) {
            // Check for recursion
            bool hasRecursion = false;
            std::string funcName;
            std::regex funcDef(R"((\w+)\s*\([^)]*\)\s*\{)");
            for (const auto& ln : lines) {
                std::smatch m;
                if (std::regex_search(ln, m, funcDef)) {
                    funcName = m[1].str();
                }
                if (!funcName.empty() && ln.find(funcName + "(") != std::string::npos
                    && ln.find("return") != std::string::npos) {
                    hasRecursion = true;
                }
            }
            if (hasRecursion) {
                cr.complexity = "O(2^n) or O(n log n)";
                cr.breakdown.push_back("Recursive function detected — complexity depends on recurrence");
                cr.maxDepth = 1;
            } else {
                cr.complexity = "O(1)";
                cr.breakdown.push_back("No loops detected — constant time execution");
                cr.maxDepth = 0;
            }
            return cr;
        }

        // Find max nesting depth across loops and generate LineMarks based on real-time ast data
        bool hasLogarithmic = false;
        for (const auto& lp : loops) {
            if (lp.depth > cr.maxDepth) cr.maxDepth = lp.depth;
            
            LineMark lm;
            lm.line = lp.line;
            lm.codeSnippet = lp.originalCode;
            
            if (lp.incrementType == "logarithmic") {
                hasLogarithmic = true;
                lm.suggestion = "This loop leverages a multiplicative/divisive step, achieving efficient O(log n) real-time sub-iteration.";
            } else if (lp.depth >= 2) {
                lm.suggestion = "Nested linear loop! This pushes complexity to O(n^" + std::to_string(lp.depth) + "). To reduce this, replace the inner loop array search with a fast lookup via std::unordered_map or pre-sort data to use binary search.";
            } else if (lp.incrementType == "linear") {
                lm.suggestion = "Linear O(n) loop structure. If you are doing lookups inside, ensure you cache repeated calculations. Can be parallelized easily if array disjoint.";
            } else {
                lm.suggestion = "Check loop termination properly to avoid infinite locking in this iteration space.";
            }
            cr.lineMarks.push_back(lm);
        }

        // Count loops at each depth
        std::map<int,int> loopsPerDepth;
        for (const auto& lp : loops) {
            loopsPerDepth[lp.depth]++;
        }

        // Build breakdown
        cr.breakdown.push_back(std::to_string(loops.size()) +
            " loop(s) detected total");

        for (auto& pair : loopsPerDepth) {
            int depth = pair.first;
            int cnt = pair.second;
            cr.breakdown.push_back("Depth " + std::to_string(depth) +
                ": " + std::to_string(cnt) + " loop(s)");
        }

        if (cr.maxDepth >= (int)depthToComplexity.size()) {
            cr.complexity = "O(n^" + std::to_string(cr.maxDepth) + ")";
        } else {
            cr.complexity = depthToComplexity[cr.maxDepth];
        }

        if (hasLogarithmic) {
            if (cr.maxDepth == 1) cr.complexity = "O(log n)";
            else if (cr.maxDepth == 2) cr.complexity = "O(n log n)";
        }

        if (cr.maxDepth >= 2) {
            cr.breakdown.push_back("Nested loops found — multiplicative complexity growth");
        }
        if (cr.maxDepth >= 3) {
            cr.breakdown.push_back("Triple-nested loops detected — severe performance risk");
        }

        // Log-n check: binary search / divide patterns
        bool hasDivide = false;
        for (const auto& ln : lines) {
            if (ln.find("/ 2") != std::string::npos ||
                ln.find("/2")  != std::string::npos ||
                ln.find(">> 1") != std::string::npos ||
                ln.find("mid")  != std::string::npos) {
                hasDivide = true;
            }
        }
        if (hasDivide && !loops.empty() && cr.maxDepth == 1) {
            cr.complexity = "O(log n)";
            cr.breakdown.push_back("Divide-by-2 pattern detected — likely logarithmic");
        }

        return cr;
    }
};

// ============================================================
//  Score Calculator
// ============================================================
class ScoreCalculator {
public:
    int calculate(const std::vector<LoopInfo>& loops,
                  int maxDepth,
                  const std::map<std::string,int>& keywords,
                  bool hasLeak,
                  int heapAllocs,
                  int lines) {
        int score = 100;

        // Nesting penalties
        if (maxDepth >= 2) score -= 20;
        if (maxDepth >= 3) score -= 15;
        if (maxDepth >= 4) score -= 10;

        // Loop count penalty (excessive loops)
        if ((int)loops.size() > 5) score -= 10;
        if ((int)loops.size() > 10) score -= 5;

        // Memory penalties
        if (hasLeak) score -= 20;
        if (heapAllocs > 5) score -= 5;

        // Code structure bonuses
        auto it = keywords.find("const");
        if (it != keywords.end() && it->second > 0) score += 3;

        auto it2 = keywords.find("auto");
        if (it2 != keywords.end() && it2->second > 0) score += 2;

        // Very short code penalty (too trivial)
        if (lines < 3) score -= 10;

        // Clamp
        if (score < 0)   score = 0;
        if (score > 100) score = 100;

        return score;
    }
};

// ============================================================
//  Issue + Suggestion Engine  (results stored in vector)
// ============================================================
class IssueEngine {
public:
    std::vector<std::string> detectIssues(
        const std::vector<LoopInfo>& loops,
        int maxDepth,
        bool hasLeak,
        const std::map<std::string,int>& keywords,
        const std::vector<std::string>& lines) {

        std::vector<std::string> issues;

        if (maxDepth >= 2)
            issues.push_back("Nested loops detected — O(n^2) or worse complexity");
        if (maxDepth >= 3)
            issues.push_back("Triple (or deeper) nesting — serious performance bottleneck");
        if (hasLeak)
            issues.push_back("Memory leak detected — 'new' without matching 'delete'");

        // Magic numbers check
        for (const auto& ln : lines) {
            if (std::regex_search(ln, std::regex(R"(\b[2-9][0-9]+\b)"))) {
                issues.push_back("Magic numbers found — consider using named constants");
                break;
            }
        }

        // Global variables
        bool inFunc = false;
        for (const auto& ln : lines) {
            if (std::regex_search(ln, std::regex(R"(\w+\s*\([^)]*\)\s*\{)")))
                inFunc = true;
            if (!inFunc && std::regex_search(ln,
                std::regex(R"(\b(int|float|double|char|bool)\s+\w+\s*=)"))) {
                issues.push_back("Possible global variable — reduces encapsulation");
                break;
            }
        }

        // Missing return type or void main
        for (const auto& ln : lines) {
            if (std::regex_search(ln, std::regex(R"(\bvoid\s+main\b)"))) {
                issues.push_back("'void main()' is non-standard — use 'int main()'");
                break;
            }
        }

        if (issues.empty())
            issues.push_back("No critical issues detected");

        return issues;
    }

    std::vector<std::string> generateSuggestions(
        int maxDepth,
        const std::string& complexity,
        bool hasLeak,
        const std::map<std::string,int>& stlUsage) {

        std::vector<std::string> suggestions;

        if (maxDepth >= 2) {
            suggestions.push_back("Refactor nested loops using hash maps to reduce to O(n)");
            suggestions.push_back("Consider divide-and-conquer algorithms (merge sort, etc.)");
        }
        if (maxDepth >= 3) {
            suggestions.push_back("Evaluate dynamic programming to cache sub-problem results");
        }
        if (hasLeak) {
            suggestions.push_back("Replace raw pointers with std::unique_ptr or std::shared_ptr");
            suggestions.push_back("Use RAII idiom — acquire resources in constructor, release in destructor");
        }
        if (stlUsage.empty()) {
            suggestions.push_back("Leverage STL containers (vector, map, set) for safer memory management");
        }
        if (complexity == "O(n^2)") {
            suggestions.push_back("For sorted data, binary search reduces inner loop to O(log n)");
        }

        suggestions.push_back("Add 'const' qualifiers to read-only variables");
        suggestions.push_back("Use range-based for loops for cleaner iteration");

        return suggestions;
    }
};

// ============================================================
//  Concept Detector
// ============================================================
class ConceptDetector {
public:
    std::vector<std::string> detect(
        const std::vector<LoopInfo>& loops,
        const std::map<std::string,int>& stlUsage,
        const std::map<std::string,int>& keywords,
        const std::vector<std::string>& lines) {

        std::set<std::string> found;

        if (!loops.empty()) found.insert("Loops");

        bool maxDepth = false;
        for (const auto& lp : loops) {
            if (lp.depth >= 2) { maxDepth = true; break; }
        }
        if (maxDepth) found.insert("Nested Loops");

        if (!stlUsage.empty()) {
            found.insert("STL Usage");
            for (const auto& pair : stlUsage) {
                const std::string& k = pair.first;
                if (k == "vector") found.insert("std::vector");
                if (k == "map")    found.insert("std::map");
                if (k == "stack")  found.insert("std::stack");
                if (k == "set")    found.insert("std::set");
                if (k == "queue")  found.insert("std::queue");
            }
        }

        auto kw = [&](const std::string& k) {
            auto it = keywords.find(k);
            return it != keywords.end() && it->second > 0;
        };

        if (kw("class") || kw("struct"))    found.insert("Classes / Structs");
        if (kw("virtual") || kw("override")) found.insert("Polymorphism");
        if (kw("template"))                  found.insert("Templates");
        if (kw("namespace"))                 found.insert("Namespaces");
        if (kw("nullptr") || kw("new"))      found.insert("Pointers / Dynamic Memory");
        if (kw("return"))                    found.insert("Functions");
        if (kw("const"))                     found.insert("Const Correctness");

        // Recursion
        for (const auto& ln : lines) {
            if (std::regex_search(ln, std::regex(R"(return\s+\w+\s*\()"))) {
                found.insert("Recursion");
                break;
            }
        }

        // I/O
        for (const auto& ln : lines) {
            if (ln.find("cout") != std::string::npos || ln.find("cin") != std::string::npos) {
                found.insert("I/O Streams");
                break;
            }
        }

        return std::vector<std::string>(found.begin(), found.end());
    }
};

// ============================================================
//  Memory Analyzer
// ============================================================
class MemoryAnalyzer {
public:
    struct MemResult {
        int stackVars;
        int heapAllocs;
        int heapFrees;
        bool leak;
    };

    MemResult analyze(const std::vector<MemoryEvent>& events) {
        MemResult r{0, 0, 0, false};
        for (const auto& e : events) {
            if (e.kind == "stack_var")  r.stackVars++;
            if (e.kind == "heap_alloc") r.heapAllocs++;
            if (e.kind == "heap_free")  r.heapFrees++;
        }
        r.leak = (r.heapAllocs > r.heapFrees);
        return r;
    }
};

// ============================================================
//  Simulation Engine
// ============================================================
class SimulationEngine {
public:
    struct SimResult {
        long long ops;
        std::string efficiency;
    };

    SimResult simulate(const std::string& complexity, long long n) {
        SimResult sr;

        if (complexity == "O(1)")       sr.ops = 1;
        else if (complexity == "O(log n)")  sr.ops = (long long)(log2(n) + 0.5);
        else if (complexity == "O(n)")      sr.ops = n;
        else if (complexity == "O(n log n)") sr.ops = (long long)(n * log2(n));
        else if (complexity == "O(n^2)")    sr.ops = n * n;
        else if (complexity == "O(n^3)")    sr.ops = n * n * n;
        else                               sr.ops = n;

        if (sr.ops <= 100)          sr.efficiency = "Excellent";
        else if (sr.ops <= 10000)   sr.efficiency = "Good";
        else if (sr.ops <= 1000000) sr.efficiency = "Fair";
        else                        sr.efficiency = "Poor";

        return sr;
    }
};

// ============================================================
//  JSON Emitter  (simple, no external deps)
// ============================================================
std::string escapeJson(const std::string& s) {
    std::string out;
    for (char c : s) {
        if      (c == '"')  out += "\\\"";
        else if (c == '\\') out += "\\\\";
        else if (c == '\n') out += "\\n";
        else if (c == '\r') out += "\\r";
        else if (c == '\t') out += "\\t";
        else                out += c;
    }
    return out;
}

std::string vecToJsonArray(const std::vector<std::string>& v) {
    std::string out = "[";
    for (size_t i = 0; i < v.size(); i++) {
        out += "\"" + escapeJson(v[i]) + "\"";
        if (i + 1 < v.size()) out += ",";
    }
    out += "]";
    return out;
}

std::string lineMarksToJsonArray(const std::vector<LineMark>& marks) {
    std::string out = "[";
    for (size_t i = 0; i < marks.size(); i++) {
        out += "{";
        out += "\"line\":" + std::to_string(marks[i].line) + ",";
        out += "\"codeSnippet\":\"" + escapeJson(marks[i].codeSnippet) + "\",";
        out += "\"suggestion\":\"" + escapeJson(marks[i].suggestion) + "\"";
        out += "}";
        if (i + 1 < marks.size()) out += ",";
    }
    out += "]";
    return out;
}

// ============================================================
//  Main
// ============================================================
int main(int argc, char* argv[]) {
    // Read code from file path passed as argument (or stdin)
    std::string code;

    if (argc >= 2) {
        std::ifstream f(argv[1]);
        if (!f.is_open()) {
            std::cerr << "{\"error\":\"Cannot open file\"}" << std::endl;
            return 1;
        }
        std::ostringstream buf;
        buf << f.rdbuf();
        code = buf.str();
    } else {
        std::ostringstream buf;
        buf << std::cin.rdbuf();
        code = buf.str();
    }

    // ---- Run analysis pipeline ----
    TokenScanner scanner;
    scanner.load(code);
    scanner.scan();

    ComplexityEstimator estimator;
    auto complexityResult = estimator.estimate(scanner.loops, scanner.lines);

    MemoryAnalyzer memAnalyzer;
    auto memResult = memAnalyzer.analyze(scanner.memEvents);

    IssueEngine issueEngine;
    auto issues      = issueEngine.detectIssues(
        scanner.loops, complexityResult.maxDepth,
        memResult.leak, scanner.keywordCount, scanner.lines);
    auto suggestions = issueEngine.generateSuggestions(
        complexityResult.maxDepth, complexityResult.complexity,
        memResult.leak, scanner.stlUsage);

    ScoreCalculator scorer;
    int score = scorer.calculate(
        scanner.loops, complexityResult.maxDepth,
        scanner.keywordCount, memResult.leak,
        memResult.heapAllocs, (int)scanner.lines.size());

    ConceptDetector conceptDetector;
    auto concepts = conceptDetector.detect(
        scanner.loops, scanner.stlUsage,
        scanner.keywordCount, scanner.lines);

    // Simulation for n=1000
    SimulationEngine simEngine;
    auto simResult = simEngine.simulate(complexityResult.complexity, 1000);

    // Optimized complexity guess
    std::string optimized = complexityResult.complexity;
    if (complexityResult.complexity == "O(n^2)")  optimized = "O(n log n)";
    if (complexityResult.complexity == "O(n^3)")  optimized = "O(n^2)";
    if (complexityResult.complexity == "O(2^n) or O(n log n)") optimized = "O(n log n)";

    // ---- Emit JSON ----
    std::ostringstream json;
    json << "{\n";
    json << "  \"complexity\": \"" << escapeJson(complexityResult.complexity) << "\",\n";
    json << "  \"breakdown\": " << vecToJsonArray(complexityResult.breakdown) << ",\n";
    json << "  \"issues\": " << vecToJsonArray(issues) << ",\n";
    json << "  \"suggestions\": " << vecToJsonArray(suggestions) << ",\n";
    json << "  \"score\": " << score << ",\n";
    json << "  \"memory\": {\n";
    json << "    \"stack\": " << memResult.stackVars << ",\n";
    json << "    \"heap\": "  << memResult.heapAllocs << ",\n";
    json << "    \"leak\": "  << (memResult.leak ? "true" : "false") << "\n";
    json << "  },\n";
    json << "  \"concepts\": " << vecToJsonArray(concepts) << ",\n";
    json << "  \"simulation\": {\n";
    json << "    \"operations\": " << simResult.ops << ",\n";
    json << "    \"efficiency\": \"" << escapeJson(simResult.efficiency) << "\"\n";
    json << "  },\n";
    json << "  \"optimizedComplexity\": \"" << escapeJson(optimized) << "\",\n";
    json << "  \"loopCount\": " << scanner.loops.size() << ",\n";
    json << "  \"maxNestingDepth\": " << complexityResult.maxDepth << ",\n";
    json << "  \"lineCount\": " << scanner.lines.size() << ",\n";
    json << "  \"lineMarks\": " << lineMarksToJsonArray(complexityResult.lineMarks) << "\n";
    json << "}";

    std::cout << json.str() << std::endl;
    return 0;
}
