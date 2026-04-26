#pragma once
#include "third_party/httplib.h"
#include "third_party/json.hpp"
#include "compiler.hpp"
#include <cstdlib>
#include <string>
#include <vector>
#include <iostream>

using json = nlohmann::json;

static std::string ollama_model() {
    const char* model = std::getenv("OLLAMA_MODEL");
    return model && *model ? std::string(model) : "llama3.1:8b";
}

// ── raw ollama call ───────────────────────────────────────────────────────────
static std::string ollama_generate(const std::string& model,
                                   const std::string& prompt,
                                   int timeout_sec = 60) {
    httplib::Client cli("localhost", 11434);
    cli.set_connection_timeout(5);
    cli.set_read_timeout(timeout_sec);
    json body = {{"model", model}, {"prompt", prompt}, {"stream", false}};
    auto r = cli.Post("/api/generate", body.dump(), "application/json");
    if (!r || r->status != 200) {
        std::cerr << "[Ollama] unreachable or error for model " << model << "\n";
        return "";
    }
    try {
        auto resp = json::parse(r->body);
        return resp.value("response", "");
    } catch (...) { return ""; }
}

// ── extract first JSON array from text ────────────────────────────────────────
static json extract_json_array(const std::string& text) {
    auto start = text.find('[');
    auto end   = text.rfind(']');
    if (start == std::string::npos || end == std::string::npos) return json::array();
    try { return json::parse(text.substr(start, end - start + 1)); }
    catch (...) { return json::array(); }
}

static json extract_json_object(const std::string& text) {
    auto start = text.find('{');
    auto end   = text.rfind('}');
    if (start == std::string::npos || end == std::string::npos) return json::object();
    try { return json::parse(text.substr(start, end - start + 1)); }
    catch (...) { return json::object(); }
}

// ── default test cases when Ollama is unavailable ────────────────────────────
static std::vector<TestCase> default_test_cases() {
    return {
        {"1\n1",          "1",          1,      "minimal"},
        {"5\n1 2 3 4 5",  "",           5,      "small"},
        {"5\n5 4 3 2 1",  "",           5,      "reverse-order"},
        {"6\n-3 0 -1 7 7 2", "",        6,      "duplicates-and-negatives"},
        {"10\n" + []{ std::string s; for(int i=1;i<=10;i++) s+=std::to_string(i)+" "; return s; }(), "", 10, "medium-small"},
        {"100\n" + []{ std::string s; for(int i=1;i<=100;i++) s+=std::to_string(i)+" "; return s; }(), "", 100, "medium"},
        {"1000\n" + []{ std::string s; for(int i=1;i<=1000;i++) s+=std::to_string(i)+" "; return s; }(), "", 1000, "large"},
        {"0\n",           "",           0,      "edge-zero"},
    };
}

// ── generate test cases via Ollama ───────────────────────────────────────────
inline std::vector<TestCase> generate_test_cases(const std::string& problem,
                                                  const std::string& code) {
    std::string model = ollama_model();
    std::string prompt =
        "You are a competitive programming judge. Generate 6 test cases for this problem.\n"
        "Problem: " + (problem.empty() ? "general C++ competitive programming" : problem) + "\n"
        "Code:\n" + code.substr(0, 1200) + "\n\n"
        "Return ONLY a valid JSON array (no markdown, no explanation):\n"
        "[{\"input\":\"5\\n1 2 3 4 5\",\"expected_output\":\"15\",\"input_size\":5,\"description\":\"small\"},...]\n"
        "Include: edge case, small (N~5), medium (N~50), large (N~500), larger (N~5000), stress.\n"
        "If you cannot determine expected_output, use empty string.";

    std::string raw = ollama_generate(model, prompt, 90);
    if (raw.empty()) {
        std::cerr << "[Ollama] Falling back to default test cases\n";
        return default_test_cases();
    }

    json arr = extract_json_array(raw);
    if (arr.empty() || !arr.is_array()) {
        std::cerr << "[Ollama] Could not parse test case JSON, using defaults\n";
        return default_test_cases();
    }

    std::vector<TestCase> cases;
    for (auto& item : arr) {
        TestCase tc;
        tc.input           = item.value("input", "");
        tc.expected_output = item.value("expected_output", "");
        tc.input_size      = item.value("input_size", 1);
        tc.description     = item.value("description", "");
        if (!tc.input.empty()) cases.push_back(tc);
    }
    return cases.empty() ? default_test_cases() : cases;
}

// ── get suggestions via Ollama ────────────────────────────────────────────────
inline json get_suggestions(const std::string& code,
                             const std::string& problem,
                             const std::string& timing_json) {
    std::string model = ollama_model();
    std::string prompt =
        "Analyze this C++ competitive programming solution and return ONLY valid JSON (no markdown).\n"
        "Problem: " + (problem.empty() ? "competitive programming" : problem) + "\n"
        "Timing data (ms per input size N): " + timing_json + "\n"
        "Code:\n" + code.substr(0, 1500) + "\n\n"
        "Return JSON exactly:\n"
        "{\"time_complexity\":\"O(n^2)\",\"space_complexity\":\"O(n)\","
        "\"issues\":[{\"severity\":\"high\",\"title\":\"...\",\"description\":\"...\",\"fix\":\"...\"}],"
        "\"optimizations\":[{\"title\":\"...\",\"description\":\"...\",\"expected_improvement\":\"...\"}],"
        "\"best_practices\":[{\"title\":\"...\",\"description\":\"...\"}]}";

    std::string raw = ollama_generate(model, prompt, 120);
    if (raw.empty()) {
        return json{
            {"time_complexity","N/A (Ollama unavailable)"},
            {"space_complexity","N/A"},
            {"issues", json::array()},
            {"optimizations", json::array()},
            {"best_practices", json::array()}
        };
    }
    json result = extract_json_object(raw);
    if (result.empty()) {
        result["time_complexity"]  = "Unable to parse";
        result["space_complexity"] = "Unable to parse";
        result["raw_response"]     = raw.substr(0, 500);
    }
    return result;
}
