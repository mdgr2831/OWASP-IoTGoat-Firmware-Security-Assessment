# Executive Summary
## OWASP IoTGoat Firmware Security Assessment

**Assessment Scope:** Embedded Firmware Security Assessment  
**Target:** OWASP IoTGoat `IoTGoat-x86.vmdk`
**Overall Risk Rating:** **CRITICAL**

---

## Assessment Scope

A full-scope firmware security assessment was conducted against the **OWASP IoTGoat** virtual appliance `IoTGoat-x86.vmdk`. The assessment covered seven technical phases: firmware identification, root filesystem extraction, security configuration review, binary reverse engineering, boot & update security analysis, formal vulnerability hypothesis testing, and live dynamic validation inside an isolated VMware Workstation hypervisor.

---

## Key Findings

| ID | Vulnerability | Severity | CVSS |
|:---|:---|:---|:---|
| FIND-01 | Persistent Unauthenticated Root TCP Backdoor (Port 5515) | **CRITICAL** | 10.0 |
| FIND-02 | OS Command Injection in LuCI Web Interface | **CRITICAL** | 9.8 |
| FIND-03 | Hardcoded Default Root Credentials & MD5-crypt Hashes | **CRITICAL** | 9.8 |
| FIND-04 | SSH Root Password Authentication Enabled | **HIGH** | 8.8 |
| FIND-05 | Unsigned Firmware Update Pipeline (No Anti-Rollback) | **HIGH** | 8.1 |
| FIND-06 | Outdated Linux Kernel 4.14.95 (TCP SACK Panic) | **HIGH** | 7.5 |
| FIND-07 | Cleartext Storage of Sensitive Citizen PII in SQLite | **HIGH** | 7.5 |
| FIND-08 | Insecure UPnP Daemon Enabled by Default | **MEDIUM** | 6.5 |
| FIND-09 | Development Backup Config Files Left in Production | **MEDIUM** | 5.3 |

---

## Attack Surface Summary

The device is **remotely and completely compromisable** via three independent unauthenticated attack vectors:

**1. TCP Backdoor (Port 5515)**

Connecting to port 5515 from any LAN/WAN host immediately yields an interactive root shell with no credentials required. The backdoor binary `/usr/bin/shellback` is auto-started on every boot via `/etc/rc.d/S95shellback`.

**2. Web Command Injection**

The LuCI management interface at `/cgi-bin/luci/admin/iotgoat/webcmd` passes unsanitized HTTP POST parameters directly to `io.popen()`, executing arbitrary OS commands as root.

**3. Known Default Credentials**

Factory root password `iotgoathardcodedpassword` and secondary user password `7ujMko0vizxv` are publicly known. Combined with enabled SSH root password authentication, full remote access is achievable in seconds.

---

## Live Validation

All three critical vectors were **dynamically verified** against the live IoTGoat VM `192.168.116.129`:

- Root shell obtained via TCP 5515 (`uid=0(root)` confirmed).
- `/etc/shadow` contents exfiltrated via LuCI web injection.
- Full LuCI administrative session established with hardcoded credentials.

---

## Remediation Priorities

| Priority | Action |
|:---|:---|
| **Immediate** | Delete `/usr/bin/shellback` and its init scripts |
| **Immediate** | Remove LuCI `webcmd` endpoint and `cmd.htm` view |
| **Immediate** | Disable Dropbear root password authentication |
| **Short-term** | Migrate password hashes from MD5-crypt to SHA-512 |
| **Short-term** | Enforce cryptographic firmware update signatures `usign` |
| **Long-term** | Rebase to current OpenWrt LTS + Kernel 6.x |

---
**Document Reference:** IOTGOAT-EXEC-SUMMARY  
**Classification:** Public Security Research Report