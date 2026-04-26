#pragma once
#include "third_party/json.hpp"
#include "compiler.hpp"
#include <string>
#include <fstream>
#include <cstdlib>
#include <iostream>

using json = nlohmann::json;

// GDB Python script written to /tmp at runtime
static const char* GDB_TRACE_SCRIPT = R"(
import gdb, json, sys

frames_data = []
MAX_STEPS = 300

def get_locals():
    result = {}
    try:
        frame = gdb.selected_frame()
        block = frame.block()
        while block:
            for sym in block:
                if sym.is_variable or sym.is_argument:
                    try:
                        val = frame.read_var(sym)
                        vstr = str(val)
                        if len(vstr) < 200:
                            result[sym.name] = vstr
                    except:
                        pass
            if block.is_static or block.is_global:
                break
            block = block.superblock
    except:
        pass
    return result

gdb.execute("set pagination off", to_string=True)
gdb.execute("set print pretty off", to_string=True)
gdb.execute("break main", to_string=True)
gdb.execute("run", to_string=True)

for step in range(MAX_STEPS):
    try:
        frame = gdb.selected_frame()
        sal = frame.find_sal()
        if not sal.symtab:
            r = gdb.execute("finish", to_string=True)
            if "Program exited" in r:
                break
            continue
        line_no = sal.line
        fname = sal.symtab.filename if sal.symtab else "?"
        if "usr" in fname or "bits" in fname:
            gdb.execute("finish", to_string=True)
            continue
        loc = get_locals()
        frames_data.append({"step": step, "line": line_no, "file": fname, "variables": loc})
        result = gdb.execute("next", to_string=True)
        if "Program exited" in result or "exited normally" in result:
            break
        if "No line" in result or "Cannot find" in result:
            break
    except Exception as e:
        break

print("TRACE_FRAMES:" + json.dumps(frames_data))
gdb.execute("quit", to_string=True)
)";

inline json trace_execution(const std::string& code, const std::string& input) {
    // Compile with debug symbols
    CompileResult compiled = compile_code(code, true);
    if (!compiled.success) {
        return json{{"error", "Compile failed: " + compiled.error_message}};
    }

    std::string tag    = make_tag();
    std::string script = "/tmp/cp_trace_" + tag + ".py";
    std::string inp    = "/tmp/cp_trace_in_" + tag + ".txt";
    std::string out    = "/tmp/cp_trace_out_" + tag + ".txt";

    { std::ofstream f(script); f << GDB_TRACE_SCRIPT; }
    { std::ofstream f(inp);    f << input; }

    // Run GDB in batch mode
    std::string cmd = "gdb -batch -q -x " + shell_quote(script) + " --args " +
                      shell_quote(compiled.binary_path) + " < " + shell_quote(inp) +
                      " > " + shell_quote(out) + " 2>&1";
    int trace_ret = system(cmd.c_str());

    std::string raw = read_file(out);
    json frames = json::array();

    // Find TRACE_FRAMES: marker
    auto pos = raw.find("TRACE_FRAMES:");
    if (pos != std::string::npos) {
        std::string json_str = raw.substr(pos + 13);
        auto end = json_str.find('\n');
        if (end != std::string::npos) json_str = json_str.substr(0, end);
        try { frames = json::parse(json_str); }
        catch (...) { frames = json{{"error", "Failed to parse trace"}}; }
    } else {
        frames = json::array();
        // Return at least a note
        json note;
        note["step"] = 0;
        note["line"] = 1;
        note["variables"] = json::object();
        note["note"] = trace_ret == 0
            ? "GDB trace unavailable. Ensure gdb is installed."
            : "GDB trace command failed. Ensure gdb is installed and permitted to run.";
        frames.push_back(note);
    }

    // Cleanup
    for (auto& p : {script, inp, out}) std::remove(p.c_str());
    std::remove(compiled.binary_path.c_str());
    if (!compiled.src_path.empty()) std::remove(compiled.src_path.c_str());

    return frames;
}
