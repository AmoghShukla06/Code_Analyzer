#include "third_party/httplib.h"
#include "third_party/json.hpp"
#include "compiler.hpp"
#include "ollama_client.hpp"
#include "tracer.hpp"
#include <algorithm>
#include <cmath>
#include <cctype>
#include <iostream>
#include <string>
#include <vector>

using json = nlohmann::json;

static void cors(httplib::Response& res) {
    res.set_header("Access-Control-Allow-Origin",  "*");
    res.set_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS");
    res.set_header("Access-Control-Allow-Headers", "Content-Type, Accept");
}

static std::string lowercase(std::string value) {
    for (char& c : value) c = static_cast<char>(std::tolower(static_cast<unsigned char>(c)));
    return value;
}

static std::string estimate_time_complexity_from_measurements(const json& timing) {
    std::vector<std::pair<double, double>> points;
    for (const auto& row : timing) {
        double n = row.value("n", 0.0);
        double t = row.value("time_ms", 0.0);
        if (n >= 2.0 && t > 0.0) points.push_back({n, t});
    }
    if (points.size() < 2) return "O(1)";

    std::sort(points.begin(), points.end());
    double first_n = points.front().first;
    double first_t = points.front().second;
    double last_n = points.back().first;
    double last_t = points.back().second;
    if (last_n <= first_n || last_t <= 0.0 || first_t <= 0.0) return "O(1)";

    double slope = std::log(last_t / first_t) / std::log(last_n / first_n);
    if (slope < 0.25) return "O(1)";
    if (slope < 0.75) return "O(log n)";
    if (slope < 1.25) return "O(n)";
    if (slope < 1.75) return "O(n log n)";
    if (slope < 2.5) return "O(n^2)";
    if (slope < 3.5) return "O(n^3)";
    return "O(2^n) or worse";
}

static std::string estimate_time_complexity(const std::string& code, const json& timing) {
    std::string src = lowercase(code);
    bool has_sort = src.find("sort(") != std::string::npos || src.find("stable_sort(") != std::string::npos;
    bool has_priority_queue = src.find("priority_queue") != std::string::npos;
    bool has_log_struct = src.find("set<") != std::string::npos || src.find("map<") != std::string::npos ||
                          src.find("multiset<") != std::string::npos || src.find("multimap<") != std::string::npos;

    size_t loop_count = 0;
    size_t pos = 0;
    while ((pos = src.find("for", pos)) != std::string::npos) { ++loop_count; pos += 3; }
    pos = 0;
    while ((pos = src.find("while", pos)) != std::string::npos) { ++loop_count; pos += 5; }

    if (has_sort || has_priority_queue) return "O(n log n)";
    if (loop_count >= 2) return "O(n^2)";
    if (has_log_struct && loop_count >= 1) return "O(n log n)";
    if (loop_count == 1) return "O(n)";
    return estimate_time_complexity_from_measurements(timing);
}

static std::string estimate_space_complexity(const std::string& code, const json& timing) {
    std::string src = lowercase(code);
    bool has_dynamic_array = src.find("vector<") != std::string::npos || src.find("deque<") != std::string::npos ||
                             src.find("string ") != std::string::npos || src.find("set<") != std::string::npos ||
                             src.find("map<") != std::string::npos || src.find("unordered_") != std::string::npos;
    if (has_dynamic_array) return "O(n)";

    std::vector<std::pair<double, double>> points;
    for (const auto& row : timing) {
        double n = row.value("n", 0.0);
        double m = row.value("memory_kb", 0.0);
        if (n >= 2.0 && m > 0.0) points.push_back({n, m});
    }
    if (points.size() < 2) return "O(1)";

    std::sort(points.begin(), points.end());
    double min_mem = points.front().second;
    double max_mem = points.front().second;
    for (const auto& p : points) {
        min_mem = std::min(min_mem, p.second);
        max_mem = std::max(max_mem, p.second);
    }

    if (max_mem - min_mem < 512.0 || max_mem / std::max(1.0, min_mem) < 1.2) return "O(1)";

    double first_n = points.front().first;
    double last_n = points.back().first;
    double slope = std::log(max_mem / std::max(1.0, min_mem)) / std::log(last_n / first_n);
    if (slope < 0.75) return "O(log n)";
    if (slope < 1.5) return "O(n)";
    if (slope < 2.5) return "O(n^2)";
    return "O(n^3) or worse";
}

int main() {
    httplib::Server svr;

    svr.Options(".*", [](const httplib::Request&, httplib::Response& res) {
        cors(res); res.status = 204;
    });

    // GET /health
    svr.Get("/health", [](const httplib::Request&, httplib::Response& res) {
        cors(res);
        res.set_content(json{{"status","ok"},{"version","1.0"}}.dump(), "application/json");
    });

    // POST /analyze
    svr.Post("/analyze", [](const httplib::Request& req, httplib::Response& res) {
        cors(res);
        try {
            auto body    = json::parse(req.body);
            std::string code    = body.value("code",    "");
            std::string problem = body.value("problem", "");
            if (code.empty()) {
                res.status = 400;
                res.set_content(json{{"success",false},{"error","No code provided"}}.dump(),"application/json");
                return;
            }
            CompileResult compiled = compile_code(code, false);
            if (!compiled.success) {
                res.set_content(json{
                    {"success",false},{"compile_error",compiled.error_message},
                    {"test_results",json::array()},{"timing_data",json::array()}
                }.dump(), "application/json");
                return;
            }
            auto test_cases = generate_test_cases(problem, code);
            json results = json::array(), timing = json::array();
            for (auto& tc : test_cases) {
                RunResult run = run_code(compiled.binary_path, tc.input, 5);
                bool completed = !run.timed_out && run.exit_code == 0;
                bool passed = completed && (tc.expected_output.empty() ||
                              trim(run.stdout_out) == trim(tc.expected_output));
                results.push_back({
                    {"input",tc.input},{"expected",tc.expected_output},
                    {"actual",run.stdout_out},{"passed",passed},
                    {"time_ms",run.time_ms},{"memory_kb",run.memory_kb},
                    {"timed_out",run.timed_out},{"stderr",run.stderr_out},
                    {"exit_code",run.exit_code},
                    {"description",tc.description}
                });
                timing.push_back({{"n",tc.input_size},{"time_ms",run.time_ms},{"memory_kb",run.memory_kb}});
            }
            std::remove(compiled.binary_path.c_str());
            if (!compiled.src_path.empty()) std::remove(compiled.src_path.c_str());
            res.set_content(json{
                {"success",true},{"compile_error",nullptr},
                {"test_results",results},{"timing_data",timing},
                {"complexity", {
                    {"time_complexity", estimate_time_complexity(code, timing)},
                    {"space_complexity", estimate_space_complexity(code, timing)},
                    {"source", "static and empirical estimate"}
                }}
            }.dump(), "application/json");
        } catch (const std::exception& e) {
            res.status = 500;
            res.set_content(json{{"success",false},{"error",std::string(e.what())}}.dump(),"application/json");
        }
    });

    // POST /trace
    svr.Post("/trace", [](const httplib::Request& req, httplib::Response& res) {
        cors(res);
        try {
            auto body = json::parse(req.body);
            std::string code  = body.value("code",  "");
            std::string input = body.value("input", "");
            json frames = trace_execution(code, input);
            res.set_content(json{{"success",true},{"frames",frames}}.dump(),"application/json");
        } catch (const std::exception& e) {
            res.status = 500;
            res.set_content(json{{"success",false},{"error",std::string(e.what())}}.dump(),"application/json");
        }
    });

    // POST /suggest
    svr.Post("/suggest", [](const httplib::Request& req, httplib::Response& res) {
        cors(res);
        try {
            auto body = json::parse(req.body);
            std::string code        = body.value("code", "");
            std::string problem     = body.value("problem", "");
            std::string timing_json = "[]";
            if (body.contains("timing_data")) {
                timing_json = body["timing_data"].is_string()
                    ? body["timing_data"].get<std::string>()
                    : body["timing_data"].dump();
            }
            json suggestions = get_suggestions(code, problem, timing_json);
            res.set_content(json{{"success",true},{"suggestions",suggestions}}.dump(),"application/json");
        } catch (const std::exception& e) {
            res.status = 500;
            res.set_content(json{{"success",false},{"error",std::string(e.what())}}.dump(),"application/json");
        }
    });

    std::cout << "[CP Analyzer] Backend running on http://localhost:8080\n";
    svr.listen("0.0.0.0", 8080);
    return 0;
}
