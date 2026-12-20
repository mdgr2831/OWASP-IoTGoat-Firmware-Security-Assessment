# OWASP IoTGoat Firmware Security Assessment

An end-to-end **static and dynamic firmware security assessment** of the **OWASP IoTGoat** (`IoTGoat-x86.vmdk`, OpenWrt 18.06.2 / Linux 4.14.95 x86) embedded virtual appliance.

This repository provides a reproducible, seven-phase security evaluation—from disk container carving and Shannon entropy analysis to SquashFS unpacking, configuration auditing, Ghidra/Capstone binary reverse engineering, bootloader/update verification, hypothesis testing, and isolated live hypervisor validation—paired with a **bilingual (English / Persian) interactive assessment portal**.

---

## Key Deliverables & Quick Navigation

| Document | English | فارسی (Persian) |
| :--- | :--- | :--- |
| **Interactive Web Portal (Live)** | [Open English Portal](https://mdgr2831.github.io/OWASP-IoTGoat-Firmware-Security-Assessment/?lang=en) | [مشاهده پورتال فارسی](https://mdgr2831.github.io/OWASP-IoTGoat-Firmware-Security-Assessment/?lang=fa) |
| **Final Assessment Report (12 Sections)** | [Final Report](Final-Report-Deliverables/Final_Firmware_Security_Assessment_Report.md) | [گزارش جامع نهایی](Final-Report-Deliverables/Final_Firmware_Security_Assessment_Report.fa.md) |
| **Executive Summary** | [Executive Summary](Final-Report-Deliverables/Executive_Summary_Bilingual.md) | [خلاصه اجرایی](Final-Report-Deliverables/Executive_Summary_Bilingual.fa.md) |
| **Consolidated Finding Register** | [Finding Register](Final-Report-Deliverables/Finding_Register.md) | [دفترچه ثبت یافته‌ها](Final-Report-Deliverables/Finding_Register.fa.md) |
| **Tooling & Environment Matrix** | [Tooling Documentation](Final-Report-Deliverables/Tooling_Documentation.md) | [مستندات ابزارها](Final-Report-Deliverables/Tooling_Documentation.fa.md) |
| **Portal Guide & Architecture** | [Introduction Guide](Final-Report-Deliverables/Introduction_Guide.md) | [مقدمه و راهنمای پرتال](Final-Report-Deliverables/Introduction_Guide.fa.md) |

---

## Executive Summary & Findings Register

The assessment identified **9 confirmed security vulnerabilities** (3 Critical, 4 High, 2 Medium) and **1 formally refuted hypothesis** (valid negative finding):

| ID | Vulnerability / Finding | Component / Path | CWE | CVSS v3.1 | Severity | Status |
| :--- | :--- | :--- | :--- | :---: | :--- | :--- |
| **FIND-01** | Unauthenticated Persistent TCP Root Backdoor (Port 5515) | `/usr/bin/shellback` | CWE-912 | **10.0** | **CRITICAL** | Confirmed (Live Validated) |
| **FIND-02** | OS Command Injection in LuCI Web Controller | `/usr/lib/lua/luci/controller/iotgoat/iotgoat.lua` | CWE-78 | **9.8** | **CRITICAL** | Confirmed (Live Validated) |
| **FIND-03** | Hardcoded Factory Credentials & MD5-crypt Hashes | `/etc/shadow`, `/etc/config/dropbear` | CWE-259 | **9.8** | **CRITICAL** | Confirmed (Live Validated) |
| **FIND-04** | SSH Root Password Authentication Enabled | `/etc/config/dropbear` | CWE-287 | **8.8** | **HIGH** | Confirmed (Live Validated) |
| **FIND-05** | Unsigned Firmware Update Pipeline (No Anti-Rollback) | `/sbin/sysupgrade`, `lib/upgrade/fwtool.sh` | CWE-347 | **8.1** | **HIGH** | Confirmed (Static Audit) |
| **FIND-06** | Outdated Linux Kernel 4.14.95 (TCP SACK Panic CVE-2019-11477) | `/boot/vmlinuz`, `/etc/sysctl.d/10-default.conf` | CWE-937 | **7.5** | **HIGH** | Confirmed (CVE & Sysctl Audit) |
| **FIND-07** | Cleartext Storage of Citizen PII in SQLite (`0777` packaging) | `/usr/lib/lua/luci/controller/iotgoat/sensordata.db` | CWE-312 / CWE-732 | **7.5** | **HIGH** | Confirmed (DB Dump & Metadata) |
| **FIND-08** | Insecure UPnP Daemon Enabled by Default | `/etc/config/upnpd` | CWE-284 / CWE-1188 | **6.5** | **MEDIUM** | Confirmed (Config Audit) |
| **FIND-09** | Residual Build Backup Configuration Files in Rootfs | `/etc/config/network.bak`, `network.og` | CWE-530 | **5.3** | **MEDIUM** | Confirmed (Filesystem Audit) |
| **FIND-10 (NEG-01)** | SUID/SGID Privilege Escalation Vector Audit | Filesystem-wide (`find -perm -4000`) | CWE-250 | **0.0** | **Informational** | **Refuted** (0 SUID files found) |

---

## Seven-Phase Assessment Methodology

```mermaid
flowchart LR
    A["Task A<br>Firmware Identification"] --> B["Task B<br>Filesystem Extraction"]
    B --> C["Task C<br>Security Config Review"]
    B --> D["Task D<br>Binary Reverse Eng"]
    B --> E["Task E<br>Boot & Update Security"]
    C & D & E --> F["Task F<br>Vulnerability Testing"]
    F --> G["Task G<br>Dynamic Validation"]
```

| Phase | Folder | Focus & Key Artifacts |
| :--- | :--- | :--- |
| **Task A** | [`Task-A_Firmware-Identification`](Task-A_Firmware-Identification/reports/Firmware_Identification_Report.md) | Cryptographic hashing, `qemu-img` VMDK→raw conversion, MBR partition offsets, Shannon entropy plot (`entropy_analysis.py`) |
| **Task B** | [`Task-B_Filesystem-Extraction`](Task-B_Filesystem-Extraction/reports/Filesystem_Extraction_Report.md) | Ext2 boot & SquashFS 4.0 XZ carving/unpacking, init script & service audit, SQLite PII dump (`dump_db.py`) |
| **Task C** | [`Task-C_Security-Configuration-Review`](Task-C_Security-Configuration-Review/reports/Security_Configuration_Review_Report.md) | Account/shadow audit (`crack_shadow.py`, `verify_passwords.py`), Dropbear SSH, UPnP, LuCI Lua controller, kernel & sysctl audit |
| **Task D** | [`Task-D_Binary-Reverse-Engineering`](Task-D_Binary-Reverse-Engineering/reports/Binary_Analysis_Report.md) | ELF inspection, Ghidra 11.2 decompilation, Capstone x86 disassembly (`disasm_main.py`, `disasm_shellback.py`) of `/usr/bin/shellback` |
| **Task E** | [`Task-E_Boot-Firmware-Update-Security`](Task-E_Boot-Firmware-Update-Security/reports/Boot_Update_Security_Report.md) | GRUB configuration, `sysupgrade`/`fwtool.sh` signature bypass review, `opkg` keys, Secure Boot (`Unknown`) & anti-rollback review |
| **Task F** | [`Task-F_Vulnerability-Assessment`](Task-F_Vulnerability-Assessment/reports/Vulnerability_Assessment_Report.md) | Formal evaluation of 8 security hypotheses (H-01 to H-08) including refutation of SUID privilege escalation (H-06) |
| **Task G** | [`Task-G_Dynamic-Validation`](Task-G_Dynamic-Validation/reports/Dynamic_Validation_Report.md) | Isolated VMware Host-Only (`192.168.116.0/24`) live PoCs: TCP 5515 backdoor (`test_live_backdoor.py`), LuCI RCE (`test_live_webcmd.py`), SSH root login |

---

## Interactive Web Portal (Bilingual EN / FA)

**Live GitHub Pages Portal:** [English (`?lang=en`)](https://mdgr2831.github.io/OWASP-IoTGoat-Firmware-Security-Assessment/?lang=en) | [فارسی (`?lang=fa`)](https://mdgr2831.github.io/OWASP-IoTGoat-Firmware-Security-Assessment/?lang=fa)

This repository includes a self-contained static documentation dashboard (`index.html` + `.viewer/`) supporting:
- Instant **English (LTR) / Persian (RTL)** toggling (or direct URL selection via `?lang=en` / `?lang=fa`)
- Interactive **Raw Log & Python Script Modal Viewers** with syntax highlighting
- Requirements Traceability anchor scrolling and Mermaid.js architecture diagrams
- GitHub Pages ready (includes `.nojekyll` so `.viewer/` assets load cleanly)

### Running the Portal Locally

```bash
# From the repository root
python3 -m http.server 8000
# Open http://localhost:8000/?lang=en (or ?lang=fa)
```

---

## Repository Structure

```text
.
├── index.html                               # Interactive bilingual portal entry point
├── .viewer/                                 # Portal CSS, JS, Mermaid, KaTeX, Highlight.js, Vazirmatn
├── .nojekyll                                # Enables GitHub Pages serving of .viewer/
├── .gitignore
├── LICENSE
├── requirements.txt                         # Python dependencies (matplotlib, capstone)
├── Final-Report-Deliverables/               # Master bilingual reports, executive summary, finding register
├── Sources/                                 # Firmware partitions, VM files, and baseline artifacts
└── Task-A_* .. Task-G_*/                    # Per-phase task-definition, reports, documentation, scripts, logs, evidence
```

---

## Prerequisites & Reproducing Static / Dynamic Checks

### 1. Target Baseline
- **Official Release:** [OWASP/IoTGoat Releases](https://github.com/OWASP/IoTGoat/releases)
- **Pre-Assessment SHA-256 (`IoTGoat-x86.vmdk`):** `9f407cf4630dd9673b6e8da61509e61be7062f76fddacdaa98520de7d4d5018a`

> **Note:** The unpacked `Task-B_Filesystem-Extraction/extracted_fs/` directory (214 UNIX symlinks and target binaries) and the 272.5 MiB flat raw disk image (`Sources/IoTGoat-x86.raw`) are omitted to keep the repository cross-platform and clean. Both are reproducible from `Sources/`:
> ```bash
> qemu-img convert -p -f vmdk -O raw Sources/IoTGoat-x86.vmdk Sources/IoTGoat-x86.raw
> unsquashfs -f -d Task-B_Filesystem-Extraction/extracted_fs Sources/rootfs.squashfs
> ```

### 2. Python & System Tooling

```bash
pip install -r requirements.txt
```

- **System / RE Tools:** `qemu-img`, `fdisk`, `binwalk`, `unsquashfs` (`squashfs-tools`), `7z`, `readelf`/`objdump` (`binutils`), **Ghidra 11.2**, and **VMware Workstation Pro** (for isolated dynamic validation).
- Each script under `Task-*/scripts/` accepts CLI flags (run with `--help` for usage) while defaulting to the standard assessment paths and isolated lab IP (`192.168.116.129`).

---

## Disclaimer

All security testing, reverse engineering, and proof-of-concept validation in this repository were conducted strictly within an isolated virtualized laboratory environment (VMware Host-Only network) against **OWASP IoTGoat**, an intentionally vulnerable open-source IoT training firmware. This material is published solely for defensive security research, education, and portfolio demonstration.
