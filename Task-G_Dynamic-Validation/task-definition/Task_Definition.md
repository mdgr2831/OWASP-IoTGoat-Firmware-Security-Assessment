# Task G — Task Definition: Dynamic Validation

**Security Assessment Phase:** Phase 7 — Dynamic Verification & Non-Destructive Exploit Validation  
**Target Artifact:** Live Emulated / Virtual Machine Instance of OWASP IoTGoat  
**Operational Status:** Completed & Fully Verified

---

## 1. Task Overview & Mandate

Task G serves as an extended verification phase wherein findings uncovered during static analysis are dynamically validated against the live, running IoTGoat virtual machine instance. The objective is to conclusively prove exploitability, capture live service responses, and establish runtime proof-of-concept evidence.

> [!NOTE]
> **Scope & Environmental Conditions:**  
> This task is optional; lack of virtualization infrastructure must not impede completion of static assessment tasks. All dynamic operations must be non-destructive and confined strictly to an isolated laboratory network.

---

## 2. Core Dynamic Verification Checkpoints

In **Task G**, dynamic verification focuses on live non-destructive validation of key static findings:

1. **Live Network Daemon Verification:**
   * **Inspection Scope:** Confirm active listening sockets inside the virtual machine (`netstat -tlpn`), specifically port 5515/tcp (`shellback`), port 80/tcp (`uhttpd`), port 22/tcp (`dropbear`), and port 53 (`dnsmasq`).

2. **Interactive Remote Root Backdoor Exploitation:**
   * **Inspection Scope:** Verify unauthenticated remote shell acquisition via TCP connection to port 5515 (`shellback` daemon), validating root privilege (`uid=0(root)`).

3. **Web Application Attack Vector Validation:**
   * **Inspection Scope:** Validate unauthenticated command injection vulnerabilities in web CGI scripts (`/cgi-bin/luci/admin/iotgoat/webcmd`) and authentication bypass.

4. **Runtime Evidence & Packet/Terminal Capture:**
   * **Inspection Scope:** Log dynamic execution transcripts, network socket interaction banners, and command execution proof into verifiable audit records.

---

### Task G Requirements Traceability & Compliance Table

| # | Dynamic Assessment Target | Technical Assessment Focus | Target Section in "Technical Findings Report" |
|:---:|:---|:---|:---|
| 1 | Live TCP Backdoor Root Access (Port 5515) | Live interactive connection without credentials (uid=0) | [Test Scenario 1 (Findings Report)](../reports/Dynamic_Validation_Report.md#test-scenario-1) |
| 2 | Live Web Command Injection (webcmd) | HTTP parameter injection & root shell command execution | [Test Scenario 2 (Findings Report)](../reports/Dynamic_Validation_Report.md#test-scenario-2) |
| 3 | Live Web Authentication with Embedded Credentials | Login verification using hardcoded iotgoatuser credentials | [Test Scenario 3 (Findings Report)](../reports/Dynamic_Validation_Report.md#test-scenario-3) |
| 4 | Port Scanning & Listening Socket Inspection | Runtime socket audit confirming active listening daemons | [Test Scenario 4 (Findings Report)](../reports/Dynamic_Validation_Report.md#test-scenario-4) |

---

## 3. Evaluation Rules & Acceptance Criteria

* **Non-Destructive Testing:** No actions may corrupt filesystem integrity or render the test target permanently inoperable.
* **Forensic Transcripts:** All interactive sessions must generate reproducible console logs with precise timestamps.

---

## 4. Associated Workspace Deliverables

* **Technical Findings Report:** [Dynamic Validation Report](../reports/Dynamic_Validation_Report.md)
* **Execution Methodology & Terminal Logs:** [Methodology & Command Logs](../documentation/methodology.md)
