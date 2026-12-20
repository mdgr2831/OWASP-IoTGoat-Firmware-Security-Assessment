# Task B — Task Definition: Filesystem Extraction & Inspection

**Security Assessment Phase:** Phase 2 — Secure Decompression, Extraction & Filesystem Inventory  
**Target Artifact:** Extracted SquashFS Rootfs & Boot Partitions  
**Operational Status:** Completed & Fully Verified

---

## 1. Task Overview & Mandate

The objective of Task B is to safely extract the complete root filesystem from the firmware container within an isolated, sandboxed environment, followed by a comprehensive structured audit of all operating system directories, configuration repositories, user accounts, and binaries.

> [!CAUTION]
> **Safety Enforcement:**  
> Direct execution of unknown or untrusted firmware binaries on the host system is strictly prohibited. All extraction and inspection operations must execute inside an isolated virtual sandbox.

---

## 2. Core Filesystem Inspection Checkpoints

In **Task B**, the extraction review covers verified file paths and forensic evidence for the following eight functional areas:

1. **Directory Structure:**
   * **Inspection Scope:** Examine top-level Unix hierarchy (`/`), core system mount points (`/etc`, `/bin`, `/usr`, `/var`, `/tmp`), and writable OverlayFS volatility partitions.

2. **Startup Scripts:**
   * **Inspection Scope:** Inspect initialization scripts in `/etc/init.d/`, runlevel symlink priorities in `/etc/rc.d/`, and early system startup hooks.

3. **System Configuration:**
   * **Inspection Scope:** Audit Unified Configuration Interface files in `/etc/config/`, system release manifests (`/etc/openwrt_release`), login banners (`/etc/banner`), and kernel parameters.

4. **User / Account Configuration:**
   * **Inspection Scope:** Analyze user account definitions (`/etc/passwd`), encrypted shadow password hashes (`/etc/shadow`), group allocations (`/etc/group`), and assigned default shells.

5. **Installed Services:**
   * **Inspection Scope:** Catalog running network and system daemons including `uHTTPd` web server, `Dropbear SSH`, `miniupnpd`, `dnsmasq`, and custom `shellback` daemon.

6. **Network Configuration:**
   * **Inspection Scope:** Review network interface setups (LAN/WAN bridge) in `/etc/config/network`, local firewall packet filtering rules in `/etc/config/firewall`, and port redirects.

7. **Web Interface Files:**
   * **Inspection Scope:** Inspect LuCI web application controllers (`/usr/lib/lua/luci/controller/`), HTML presentation templates, and backend command execution handlers (`iotgoat.lua`).

8. **Executable Binaries:**
   * **Inspection Scope:** Inventory compiled ELF binaries across `/bin`, `/sbin`, `/usr/bin`, `/usr/sbin`, and shared runtime libraries (`libuClibc.so.0`).

---

### Task B Requirements Traceability & Compliance Table

| # | Inspection Domain | Technical Assessment Focus | Target Section in "Technical Findings Report" |
|:---:|:---|:---|:---|
| 1 | Directory Structure | Unix root hierarchy, mount points & OverlayFS storage | [Section 3.1 (Findings Report)](../reports/Filesystem_Extraction_Report.md#3.1) |
| 2 | Startup Scripts | Init scripts in /etc/init.d/ & boot symlinks in /etc/rc.d/ | [Section 3.2 (Findings Report)](../reports/Filesystem_Extraction_Report.md#3.2) |
| 3 | System Configuration | UCI configuration tree in /etc/config/ & release manifests | [Section 3.3 (Findings Report)](../reports/Filesystem_Extraction_Report.md#3.3) |
| 4 | User / Account Configuration | User definitions (passwd), password hashes (shadow) | [Section 3.4 (Findings Report)](../reports/Filesystem_Extraction_Report.md#3.4) |
| 5 | Installed Services | Active daemons (uHTTPd, dropbear, shellback, upnpd) | [Section 3.5 (Findings Report)](../reports/Filesystem_Extraction_Report.md#3.5) |
| 6 | Network Configuration | LAN/WAN interfaces, routing, firewall rules & port forwards | [Section 3.6 (Findings Report)](../reports/Filesystem_Extraction_Report.md#3.6) |
| 7 | Web Interface Files | LuCI web framework files, Lua controllers & CGI handlers | [Section 3.7 (Findings Report)](../reports/Filesystem_Extraction_Report.md#3.7) |
| 8 | Executable Binaries | Compiled ELF binaries, shared libraries & libc runtime | [Section 3.8 (Findings Report)](../reports/Filesystem_Extraction_Report.md#3.8) |

---

## 3. Evaluation Rules & Acceptance Criteria

* **Concrete Evidence:** For every significant finding or security observation, exact filesystem paths and concrete terminal evidence must be cataloged.
* **Extraction Fidelity:** Decompression of SquashFS images must preserve original POSIX timestamps, UID/GID attributes, and symlink integrity.

---

## 4. Associated Workspace Deliverables

* **Technical Findings Report:** [Filesystem Extraction Report](../reports/Filesystem_Extraction_Report.md)
* **Execution Methodology & Terminal Logs:** [Methodology & Command Logs](../documentation/methodology.md)
