# Task D — Task Definition: Binary Reverse Engineering

**Security Assessment Phase:** Phase 4 — Deep Static Disassembly & Decompilation Analysis  
**Target Artifact:** Dedicated Device Executable Binary (`/usr/bin/shellback`)  
**Operational Status:** Completed & Fully Verified

---

## 1. Task Overview & Mandate

Task D focuses on selecting at least one executable binary integral to the target device's specialized operations and performing comprehensive reverse engineering. The primary objective is to analyze program execution paths, imported system APIs, security protections, control-flow logic, and potential input processing vulnerabilities.

> [!IMPORTANT]
> **Depth of Analysis Requirement:**  
> The use of Ghidra, IDA Pro, or equivalent disassembly suites is fully authorized. The deliverable must encompass a detailed analytical breakdown of an important function or execution path supported by concrete reverse engineering evidence. Merely capturing tool output or raw disassembly without architectural interpretation is insufficient.

---

## 2. Core Binary Inspection Checkpoints

In **Task D**, the selected binary is evaluated across seven specific technical parameters:

1. **File Type:**
   * **Inspection Scope:** ELF header structure, class (32-bit LSB), data encoding, ABI compliance, and stripped/non-stripped symbol tables.

2. **CPU Architecture:**
   * **Inspection Scope:** Target processor instruction set (Intel i386 / x86), calling conventions, and register allocation.

3. **Linked Libraries:**
   * **Inspection Scope:** Dynamic loader interpretation (`/lib/ld-musl-i386.so.1`), uClibc shared runtime, and library dependency chains.

4. **Strings & Data References:**
   * **Inspection Scope:** Static hardcoded strings, greeting banners (`Successfully Connected...`), internal command paths, and format specifiers.

5. **Imported / Referenced Functions:**
   * **Inspection Scope:** Socket primitives (`socket`, `bind`, `listen`, `accept`), file descriptor redirection (`dup2`), and process execution (`execve`).

6. **Overall Program Behavior:**
   * **Inspection Scope:** High-level operational logic, daemon listener loop, process fork mechanics, and unauthenticated root shell spawning.

7. **Potential Input or Configuration Processing:**
   * **Inspection Scope:** Command-line argument ingestion (duration parameter), socket input processing buffers, and shell argument parsing.

---

### Task D Requirements Traceability & Compliance Table

| # | Inspection Parameter | Technical Assessment Focus | Target Section in "Technical Findings Report" |
|:---:|:---|:---|:---|
| 1 | File Type | ELF 32-bit LSB binary format & symbol table analysis | [Section 2 (Findings Report)](../reports/Binary_Analysis_Report.md#2) |
| 2 | CPU Architecture | Intel i386 / x86 architecture & calling conventions | [Section 2 (Findings Report)](../reports/Binary_Analysis_Report.md#2) |
| 3 | Linked Libraries | Dynamic loader ld-musl & uClibc shared object links | [Section 3.2 (Findings Report)](../reports/Binary_Analysis_Report.md#3.2) |
| 4 | Strings & References | Static strings extraction, backdoor banners & paths | [Section 3.1 (Findings Report)](../reports/Binary_Analysis_Report.md#3.1) |
| 5 | Imported Functions | Socket APIs, descriptor dup2 & execve invocation | [Sections 3.2 & 8.3 (Findings)](../reports/Binary_Analysis_Report.md#3.2) |
| 6 | Overall Program Behavior | C decompilation, parent/child fork & root shell loop | [Sections 4 & 5 (Findings Report)](../reports/Binary_Analysis_Report.md#4) |
| 7 | Potential Input Processing | CLI parameter (duration) & raw TCP stream processing | [Section 7 (Findings Report)](../reports/Binary_Analysis_Report.md#7) |

---

## 3. Evaluation Rules & Acceptance Criteria

* **Binary Hardening Check:** Compilation mitigations must be audited (Canaries, NX/DEP, PIE, ASLR compatibility, RELRO).
* **Decompilation Artifacts:** Clean C pseudocode decompilation with annotated function prototypes must accompany the analysis.

---

## 4. Associated Workspace Deliverables

* **Technical Findings Report:** [Binary Analysis Report](../reports/Binary_Analysis_Report.md)
* **Execution Methodology & Terminal Logs:** [Methodology & Command Logs](../documentation/methodology.md)
