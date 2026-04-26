#pragma once
#include "third_party/json.hpp"
#include <string>
#include <vector>
#include <fstream>
#include <sstream>
#include <chrono>
#include <cstdlib>
#include <cstdio>
#include <unistd.h>
#include <sys/wait.h>

using json = nlohmann::json;

struct CompileResult {
    bool        success;
    std::string binary_path;
    std::string src_path;
    std::string error_message;
};

struct TestCase {
    std::string input;
    std::string expected_output;
    int         input_size  = 1;
    std::string description;
};

struct RunResult {
    std::string stdout_out;
    std::string stderr_out;
    double      time_ms   = 0.0;
    long        memory_kb = 0;
    bool        timed_out = false;
    int         exit_code = 0;
};

// ── helpers ──────────────────────────────────────────────────────────────────
static std::string read_file(const std::string& p) {
    std::ifstream f(p);
    return f ? std::string(std::istreambuf_iterator<char>(f),
                           std::istreambuf_iterator<char>()) : "";
}

inline std::string trim(std::string s) {
    while (!s.empty() && (s.back()=='\n'||s.back()=='\r'||s.back()==' ')) s.pop_back();
    auto st = s.find_first_not_of(" \t\r\n");
    return st == std::string::npos ? "" : s.substr(st);
}

static int s_compile_counter = 0;
static std::string make_tag() {
    return std::to_string(getpid()) + "_" + std::to_string(++s_compile_counter);
}

static std::string shell_quote(const std::string& value) {
    std::string quoted = "'";
    for (char c : value) {
        if (c == '\'') quoted += "'\\''";
        else quoted += c;
    }
    quoted += "'";
    return quoted;
}

static int system_exit_code(int ret) {
    if (ret == -1) return 127;
    if (WIFEXITED(ret)) return WEXITSTATUS(ret);
    if (WIFSIGNALED(ret)) return 128 + WTERMSIG(ret);
    return ret;
}

// ── compile ──────────────────────────────────────────────────────────────────
inline CompileResult compile_code(const std::string& code, bool dbg = false) {
    std::string tag  = make_tag();
    std::string src  = "/tmp/cp_src_" + tag + ".cpp";
    std::string bin  = "/tmp/cp_bin_" + tag;
    std::string err  = "/tmp/cp_err_" + tag + ".txt";
    { std::ofstream f(src); f << code; }
    std::string flags = dbg ? "-g -O0" : "-O2";
    int ret = system(("g++ " + flags + " -std=c++17 -o " + shell_quote(bin) + " " +
                      shell_quote(src) + " 2>" + shell_quote(err)).c_str());
    std::string emsg = read_file(err);
    std::remove(err.c_str());
    if (system_exit_code(ret) != 0) { std::remove(src.c_str()); return {false,"","",emsg}; }
    return {true, bin, src, ""};
}

// ── run ──────────────────────────────────────────────────────────────────────
inline RunResult run_code(const std::string& bin, const std::string& input, int timeout_sec = 5) {
    RunResult res;
    std::string tag  = make_tag();
    std::string inp  = "/tmp/cp_in_"  + tag + ".txt";
    std::string out  = "/tmp/cp_out_" + tag + ".txt";
    std::string err  = "/tmp/cp_err_" + tag + ".txt";
    std::string mem  = "/tmp/cp_mem_" + tag + ".txt";
    { std::ofstream f(inp); f << input; }
    auto t0 = std::chrono::high_resolution_clock::now();
    std::string cmd = "/usr/bin/time -f \"%M\" -o " + shell_quote(mem) +
                      " timeout " + std::to_string(timeout_sec) + " " + shell_quote(bin) +
                      " < " + shell_quote(inp) + " > " + shell_quote(out) +
                      " 2> " + shell_quote(err);
    int ret = system(cmd.c_str());
    res.time_ms   = std::chrono::duration<double,std::milli>(std::chrono::high_resolution_clock::now()-t0).count();
    res.exit_code = system_exit_code(ret);
    res.timed_out = (res.exit_code == 124);
    res.stdout_out = read_file(out);
    res.stderr_out = read_file(err);
    std::string ms = trim(read_file(mem));
    if (!ms.empty()) { try { res.memory_kb = std::stol(ms); } catch(...) {} }
    for (auto& p : {inp, out, err, mem}) std::remove(p.c_str());
    return res;
}
