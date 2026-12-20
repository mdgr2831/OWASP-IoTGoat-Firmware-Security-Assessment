# OWASP-IoTGoat-Firmware-Security-Assessment
## Comprehensive Firmware Vulnerability & Architecture Evaluation

---

**Document ID:** IOTGOAT-FSA-FINAL  
**Target Product:** OWASP IoTGoat Virtual Embedded Appliance  
**Firmware Image:** `IoTGoat-x86.vmdk`  
**Target Architecture:** x86 (32-bit / i386_pentium4)  
**Operating System:** OpenWrt 18.06.2 `r7676-cddd7b4c77`  
**Security Classification:** Highly Vulnerable (Assessment & Remediation Report)  

---

## 1. Executive Summary

A comprehensive firmware security assessment was conducted against the **OWASP IoTGoat** embedded firmware appliance `IoTGoat-x86.vmdk` following a structured seven-phase evaluation methodology. The primary objective was to assess the firmware's security posture across packaging, boot mechanisms, operating system configurations, native binaries, and vulnerability exposure.

The assessment concluded that the device exhibits a **Critical** risk profile. Multiple high-impact vulnerabilities were identified that allow unauthenticated attackers on connected network segments to achieve full administrative control (remote root shell) via multiple distinct vectors:
1. A persistent, unauthenticated root TCP backdoor listener (`/usr/bin/shellback` on port 5515).
2. An unauthenticated Remote OS Command Injection vulnerability in the LuCI web interface `/cgi-bin/luci/admin/iotgoat/webcmd`.
3. Weak MD5-crypt password hashing combined with documented default root credentials and remote SSH password logins enabled.
4. Total absence of cryptographic signature verification and anti-rollback protections within the firmware upgrade pipeline `sysupgrade`.
5. Plaintext Personally Identifiable Information (PII) stored unencrypted in an SQLite database on the device filesystem.

Remediation requires immediate removal of backdoor daemons, deprecation of vulnerable web endpoints, implementation of modern cryptographic signature enforcement for updates, and migration to robust authentication mechanisms.

---

## 2. Target Identification

As part of baseline forensic integrity hygiene, cryptographic integrity verification was performed directly upon artifact acquisition **prior to launching the laboratory assessment**:
- **Pre-Lab Integrity Verification:** The SHA-256 hash was calculated using `sha256sum Sources/IoTGoat-x86.vmdk` and compared against the upstream OWASP IoTGoat release ledger `https://github.com/OWASP/IoTGoat/releases`. The computed checksum matched the official release value `9f407cf4630dd9673b6e8da61509e61be7062f76fddacdaa98520de7d4d5018a`, validating zero tampering before analysis commenced.

| Parameter | Technical Specification |
| :--- | :--- |
| **Firmware File Name** | `IoTGoat-x86.vmdk` |
| **Pre-Assessment Status** | **Cryptographically Verified & Matched** against official OWASP release prior to lab start |
| **File Size (Physical)** | 8,781,824 bytes (8.38 MiB) |
| **Virtual Disk Capacity** | 285,736,960 bytes (272.5 MiB, 558,080 sectors) |
| **Disk Format** | VMware4 MonolithicSparse VMDK |
| **MD5 Checksum** | `764f391b6a72cb7009c989cbd98698d1` |
| **SHA-256 (pre-assessment)** | `9f407cf4630dd9673b6e8da61509e61be7062f76fddacdaa98520de7d4d5018a` — matched official OWASP release before VM was started |
| **SHA-256 (post-dynamic-test)** | `fa50c052c16aae40892cc653d43681ac308d3046f88eb3066bbeaccc973025ad` — VMDK modified by VMware after Task G live testing (normal behaviour for MonolithicSparse format) |
| **Raw Image SHA-256** | `b9847dd4cda69ae575bd4765423ce0882cf4b655c876cbf9a27182e3ae0fe1ab` — stable reference computed from `IoTGoat-x86.raw` |
| **Distribution / Build** | OpenWrt 18.06.2 `r7676-cddd7b4c77` |
| **Target CPU Architecture**| x86 generic (32-bit / `i386_pentium4`), Little Endian |
| **Kernel Version** | Linux monolithic kernel `bzImage` 4.14.95 |

---

## 3. Firmware Architecture

The target disk utilizes an MBR (DOS) partition scheme with two operational partitions and unallocated space reserved for writable JFFS2/overlay data.

### 3.1 Firmware Structure Diagram

```mermaid
flowchart TD
    subgraph Disk ["IoTGoat-x86 Monolithic Disk Layout (272.5 MiB — 558,080 Sectors)"]
        direction TB
        MBR["Sector 0 (0x00000000): MBR Boot Sector & Partition Table (ID: 0x02b9c201)"]
        GRUB_CORE["Sectors 1 - 511: GRUB Stage 1.5 Core Image (255.5 KiB)"]
        
        MBR --> GRUB_CORE
        
        subgraph P1 ["Partition 1: Boot Partition (Ext2, 16 MiB @ Offset 0x40000)"]
            direction TB
            GRUB_CFG["/boot/grub/grub.cfg (Serial Console 38400 baud, 5s timeout)"]
            VMLINUZ["/boot/vmlinuz (Linux Kernel 4.14.95 bzImage, XZ compressed)"]
            GRUB_CFG --> VMLINUZ
        end
        
        subgraph P2 ["Partition 2: System Partition (SquashFS 4.0 @ Offset 0x1080000)"]
            direction TB
            SQFS_SUPER["SquashFS 4.0 Superblock (Blocksize 256KB, Little Endian)"]
            ROOTFS_TREE["OpenWrt 18.06.2 Rootfs (1,246 files, 105 directories, 214 symlinks)"]
            OVERLAY_JFFS["Remaining 252 MiB reserved for dynamic read-write overlay"]
            SQFS_SUPER --> ROOTFS_TREE
            ROOTFS_TREE -. "Mount JFFS2 overlay" .-> OVERLAY_JFFS
        end
        
        GRUB_CORE --> GRUB_CFG
        VMLINUZ --> SQFS_SUPER
    end
```

### 3.2 Partition Breakdown & Sector Offsets

| Section | Start Sector | Byte Offset | Size | Filesystem | Role |
| :--- | :--- | :--- | :--- | :--- | :--- |
| **MBR** | Sector 0 | `0x00000000` | 512 B | Raw MBR | Partition table & Stage 1 GRUB |
| **Partition 1 (Boot)** | Sector 512 | `0x00040000` | 16 MiB | Linux Ext2 | `/boot/grub/` and `/boot/vmlinuz` |
| **Partition 2 (Rootfs)**| Sector 33792 | `0x01080000` | 256 MiB | SquashFS 4.0 | Read-only OpenWrt OS rootfs |

---

## 4. Extraction Methodology

The extraction process was carried out inside an isolated, Linux guest environment (WSL2 Debian GNU/Linux with Kernel 6.18.33.2-microsoft-standard-WSL2, GLIBC 2.41, GNU binutils 2.44, and qemu-img 10.0.13, verified with functional parity on Debian 12 Bookworm LTS) using non-destructive methodologies:
1. **Bitstream Image Conversion:** The sparse VMDK was converted to a 1:1 flat raw image `IoTGoat-x86.raw` using `qemu-img convert -f vmdk -O raw`.
2. **Partition Boundary Carving:** Partition boundaries were mapped via `fdisk -l` and extracted using sector-exact `dd` commands:
   - Boot partition carved from sector 512 (count 32768, representing the full 16 MiB allocated filesystem).
   - Rootfs carved from sector 33792 (count 6801 sectors = 3,482,112 bytes / 3.32 MiB, matching the exact compressed stream length in the SquashFS 4.0 superblock; the remaining ~252.68 MiB of Partition 2 represents unallocated container padding reserved for runtime JFFS2 writable overlay data).
3. **Filesystem Unpacking:**
   - The Ext2 boot filesystem was unpacked using `7z`.
   - The SquashFS 4.0 filesystem was unpacked using `unsquashfs -f -d extracted_fs/ rootfs.squashfs`, preserving full Unix permissions, device schemas, and symbolic link hierarchies.
4. **Entropy Modeling:** Shannon block entropy was calculated across 64 KiB windows, verifying unencrypted, compressed, and padding zones `Task-A_Firmware-Identification/evidence/01-entropy_plot.png`:

![Full Disk Shannon Entropy Plot](../Task-A_Firmware-Identification/evidence/01-entropy_plot.png)

---

## 5. Filesystem Review

A detailed audit across the extracted root filesystem revealed:
- **Initialization Architecture:** Managed via `procd`. Sequential scripts in `/etc/rc.d/` (`S00sysfixtime` to `S99urandom_seed`).
- **Account Ledger:** MD5-crypt hashes in `/etc/shadow`. User `iotgoatuser` (UID 1000) was improperly assigned `/root` as home directory with `/bin/ash` shell.
- **Service Configuration:**
  - `uhttpd` serving LuCI on ports 80 and 443.
  - `dropbear` SSH server configured with `PasswordAuth 'on'` and `RootPasswordAuth 'on'`.
  - `dnsmasq` for DHCP/DNS.
  - `miniupnpd` enabled on startup.
- **Exposed Artifacts:** Production backup files `/etc/config/network.bak` and `/etc/config/network.og` leaking internal network topologies.

---

## 6. Binary Analysis: `/usr/bin/shellback`

The custom binary `/usr/bin/shellback` was identified as the sole non-standard executable. Reverse engineering was performed using **Ghidra 11.2** (NSA open-source SRE framework) alongside Capstone disassembly analysis and static symbol recovery. Entry point disassembly and dynamic segment analysis (`logs/disasm_main.log`, `logs/readelf_dynamic.log`) revealed:
- **ELF Type:** 32-bit Intel 80386 executable, dynamically linked to musl `libc.so`, stripped of symbol and section header tables.
- **Operational Logic:**
  1. Creates an IPv4 TCP stream socket via `socket(AF_INET, SOCK_STREAM, 0)`.
  2. Binds to `0.0.0.0:5515` (`htons(0x158b)`).
  3. Enters an infinite `accept()` loop awaiting incoming network connections.
  4. Upon incoming client connection, invokes `fork()`.
  5. The **child** process (`fork() == 0`) transmits the backdoor greeting banner: `[***]Successfully Connected to IoTGoat's Backdoor[***]\n`.
  6. The **child** process redirects file descriptors 0 (stdin), 1 (stdout), and 2 (stderr) to the client socket using sequential `dup2()` calls.
  7. The **child** process executes `/bin/busybox sh -i`, delivering an unauthenticated interactive root shell to the remote client.
  8. The **parent** process listener closes the client socket handle (`close(client_fd)`) and immediately loops back to `accept()`, maintaining persistent listening capability.

> [!NOTE]
> The C code below is a conceptual behavioral reconstruction derived from live dynamic exploitation on TCP 5515, extracted strings, imported libc symbols (`socket`, `bind`, `listen`, `accept`, `fork`, `write`, `dup2`, `execve`), and disassembled socket logic:

```c
// Conceptual Behavioral Reconstruction of /usr/bin/shellback Daemon Loop
server_fd = socket(AF_INET, SOCK_STREAM, 0);
bind(server_fd, {AF_INET, htons(5515), INADDR_ANY}, sizeof(struct sockaddr_in));
listen(server_fd, 1);
while (1) {
    client_fd = accept(server_fd, ...);
    pid_t pid = fork();
    if (pid < 0) {
        close(client_fd);
        continue;
    }
    if (pid == 0) {
        // Child worker: send banner, attach stdio to socket, execute interactive root shell
        close(server_fd);
        write(client_fd, "[***]Successfully Connected to IoTGoat's Backdoor[***]\n", 55);
        for (int fd = 0; fd <= 2; fd++) dup2(client_fd, fd);
        close(client_fd);
        execve("/bin/busybox", ["sh", "-i", NULL], environ);
        exit(0);
    }
    // Parent listener: close connection handle and loop back to accept()
    close(client_fd);
}
```

---

## 7. Security Findings

Detailed descriptions of verified vulnerabilities:

### FIND-01: Persistent Unauthenticated Root TCP Backdoor (Port 5515)
- **Path:** `/usr/bin/shellback`, `/etc/init.d/shellback`
- **Impact:** Any attacker on LAN/WAN connecting to TCP 5515 receives an unrestricted root shell.

### FIND-02: Remote OS Command Injection in LuCI Web Controller
- **Path:** `/usr/lib/lua/luci/controller/iotgoat/iotgoat.lua`
- **Impact:** The `webcmd` endpoint concatenates user input directly into `io.popen(cmd .. " 2>&1")`, enabling arbitrary code execution as root via HTTP POST.

### FIND-03: Factory Default Credentials & Weak MD5-crypt Hashes
- **Path:** `/etc/shadow`, `/etc/passwd`
- **Impact:** Passwords for `root` (`iotgoathardcodedpassword`) and `iotgoatuser` (`7ujMko0vizxv`) were cryptographically confirmed. Allows full authentication over SSH and web console.

### FIND-04: SSH Root Password Authentication Enabled
- **Path:** `/etc/config/dropbear`
- **Impact:** Port 22 listener confirmed active (Dropbear 2017.75) with default options `RootPasswordAuth 'on'` and `PasswordAuth 'on'` in configuration, enabling network password guessing and unauthorized remote takeover. Live-validated in Task G (DYN-07): an interactive root shell was obtained over SSH.

### FIND-05: Insecure Firmware Update Pipeline (Missing Signature Verification)
- **Path:** `/sbin/sysupgrade`, `/lib/upgrade/fwtool.sh`
- **Impact:** `fwtool` only verifies board name strings. The `-F` switch permits flashing arbitrary, malicious, unsigned firmware images. No anti-rollback protections exist.

### FIND-06: Outdated Linux Kernel 4.14.95 with Remote Denial of Service (CVE-2019-11477)
- **Path:** `/boot/vmlinuz`, `/etc/sysctl.d/10-default.conf`
- **Impact:** Kernel 4.14.95 is vulnerable to critical TCP SACK Panic (CVE-2019-11477, CVSS 7.5), enabling remote unauthenticated Kernel Panic Denial of Service due to default `net.ipv4.tcp_sack=1`. While upstream kernel 4.14.95 is theoretically affected by CVE-2019-11815 (RDS protocol race), file inspection confirms the RDS kernel driver (`rds.ko`) is absent from this firmware build (Not Applicable). Architectural vulnerability CVE-2021-33909 (Sequoia) remains a theoretical `seq_file` layer risk subject to build and runtime validation. Additionally, `fs.suid_dumpable=2` activates `suidsafe` mode (restricting privileged core files to `0600` mode owned by root); combined with the verified absence of SUID binaries (FIND-10 / NEG-01), unprivileged credential harvesting is formally prevented (Positive Hardening Observation — No Action Required).

### FIND-07: Cleartext Storage of Sensitive Citizen PII in SQLite Database
- **Path:** `/usr/lib/lua/luci/controller/iotgoat/sensordata.db`
- **Impact:** Unencrypted SQLite database located within the LuCI controller application directory (`/usr/lib/lua/luci/controller/iotgoat/`, distinct from the `/www` web server document root) stores citizen names, email addresses, birthdates, and telemetry in plaintext ASCII (CWE-312), resulting in complete Confidentiality loss for resident PII (`C:H`). The file is exfiltratable via any filesystem access primitive (e.g., LuCI command injection FIND-02, backdoor FIND-01, SSH root access, or directory traversal). Superblock metadata confirms the file was packaged with anomalous `0777` (`-rwxrwxrwx root:root`) permissions (CWE-732).

### FIND-08: Insecure UPnP IGD Service Enabled by Default with Permissive Port Mapping
- **Path:** `/etc/config/upnpd`, `/etc/init.d/miniupnpd`
- **Impact:** The `miniupnpd` service runs automatically with `secure_mode=0` and permissive `0.0.0.0/0` forwarding rules (CWE-284 / CWE-1188), permitting unauthenticated LAN clients to punch arbitrary port forwarding holes through the WAN firewall.

### FIND-09: Residual Build Artifact Backup Configuration File
- **Path:** `/etc/config/network.bak`, `/etc/config/network.og`
- **Impact:** Residual build artifacts leave backup network configurations (lan 192.168.99.1/24, wan dhcp, Google DNS) in the production rootfs (CWE-530), indicating a build pipeline hygiene deficiency that discloses default network topology and increases risk of accidental configuration restoration.

### FIND-10 (NEG-01): Audit of Potential Privilege Escalation via SUID Binaries (Refuted)
- **Scope:** Full root filesystem scan filtered by `-perm -4000`
- **Outcome:** Zero SUID/SGID binaries exist on disk; privilege escalation hypothesis via setuid vector was formally refuted.

---

## 8. Severity & Impact Scoring

All findings are sorted in descending order of CVSS v3.1 base score (with tiebreak rule prioritizing unauthenticated network-wide Denial of Service [FIND-06] over local data-at-rest exposure [FIND-07]) with unified sequential numbering:

| Finding ID | Title | CVSS v3.1 Base Score | CVSS Vector String | Severity |
| :--- | :--- | :---: | :--- | :--- |
| **FIND-01** | Unauthenticated Root TCP Backdoor (Port 5515) | **10.0** | `CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:C/C:H/I:H/A:H` | **CRITICAL** |
| **FIND-02** | LuCI Web Interface Command Injection | **9.8** | `CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H` | **CRITICAL** |
| **FIND-03** | Default Administrative Credentials & MD5-crypt | **9.8** | `CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:H/A:H` | **CRITICAL** |
| **FIND-04** | SSH Root Password Authentication Enabled | **8.8** | `CVSS:3.1/AV:N/AC:L/PR:L/UI:N/S:U/C:H/I:H/A:H` | **HIGH** |
| **FIND-05** | Unsigned Firmware Updates & Missing Anti-Rollback | **8.1** | `CVSS:3.1/AV:N/AC:H/PR:N/UI:N/S:U/C:H/I:H/A:H` | **HIGH** |
| **FIND-06** | Outdated Linux Kernel 4.14.95 (TCP SACK Panic DoS) | **7.5** | `CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:N/I:N/A:H` | **HIGH** |
| **FIND-07** | Cleartext Storage of Sensitive Citizen PII in SQLite | **7.5** | `CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:H/I:N/A:N` | **HIGH** |
| **FIND-08** | Insecure UPnP IGD Daemon & Unrestricted Port Rules | **6.5** | `CVSS:3.1/AV:A/AC:L/PR:N/UI:N/S:U/C:L/I:L/A:L` | **MEDIUM** |
| **FIND-09** | Residual Build Artifact Backup Configuration File | **5.3** | `CVSS:3.1/AV:N/AC:L/PR:N/UI:N/S:U/C:L/I:N/A:N` | **MEDIUM** |

---

## 9. Remediation Recommendations

1. **Eradicate Backdoor Components:** Delete `/usr/bin/shellback`, `/etc/init.d/shellback`, and `/etc/config/shellback`. Ensure CI image builders fail on untracked executables.
2. **Remediate Web Command Injection:** Remove the `webcmd` endpoint in `iotgoat.lua` and delete `/usr/lib/lua/luci/view/iotgoat/cmd.htm`.
3. **Cryptographic Credential Hardening:**
   - Migrate `/etc/shadow` hashing from MD5-crypt to SHA-512 `$6$` or Argon2id.
   - Enforce mandatory password initialization upon first setup.
   - Separate privileges for `iotgoatuser` (assign `/home/iotgoatuser` and restrict shell).
4. **SSH Hardening:** Set `option RootPasswordAuth 'off'` and `option PasswordAuth 'off'` in `/etc/config/dropbear`. Enforce public key authentication exclusively.
5. **Cryptographic Update Signatures:** Enforce cryptographic signature verification in `sysupgrade` using `usign` Ed25519 keys; disallow `--force` overrides.
6. **Data Protection:** Implement database-level encryption at rest (SQLCipher / AES-GCM), restrict file permissions to mode `0600` owned by the runtime service UID, and apply cryptographic hashing or encryption for sensitive citizen identity attributes.

---

## 10. Firmware Hardening Roadmap

```mermaid
flowchart TD
    subgraph ST ["Phase 1: Immediate (Days 1 - 7)"]
        R1["Delete /usr/bin/shellback"] --> R2["Remove webcmd Lua Endpoint"]
        R2 --> R3["Disable Dropbear Root Password Login"]
        R3 --> R4["Remove .bak and .og config files"]
    end

    subgraph MT ["Phase 2: Medium Term (Weeks 2 - 4)"]
        R5["Enforce Cryptographic Image Signatures in sysupgrade"] --> R6["Upgrade Password Hashes to SHA-512"]
        R6 --> R7["Encrypt SQLite DB at Rest"]
        R7 --> R8["Correct iotgoatuser Home Directory"]
    end

    subgraph LT ["Phase 3: Long Term (Months 2 - 3)"]
        R9["Rebase to Current OpenWrt LTS & Kernel 6.x"] --> R10["Implement Hardware Root of Trust / Secure Boot"]
        R10 --> R11["Enforce Monotonic Anti-Rollback Counters"]
    end

    ST --> MT --> LT
```

---

## 11. Limitations

1. **Offline Scope:** Assessment was performed primarily via static binary and filesystem decomposition. Dynamic runtime behaviors relying on specific hardware peripheral stimuli were evaluated through code path reconstruction.
2. **Silicon & Hardware Verification:** Inability to probe physical UART, JTAG headers, SPI Flash chips, or SoC eFuses from an offline virtual disk artifact.
3. **Secure Boot Classification:** Secure Boot status was formally categorized as **`Unknown`** due to lack of physical hardware fuses verification.

---

## 12. Re-test Plan

Following patch implementation, the security posture must be re-evaluated through the following regression suite:

| Test ID | Objective | Verification Command / Procedure | Pass Criteria |
| :--- | :--- | :--- | :--- |
| **RT-01** | Verify Backdoor Removal | Port scan target IP on TCP port 5515: `nc -zv <IP> 5515` | Connection refused |
| **RT-02** | Verify RCE Removal | `curl -X POST http://<IP>/cgi-bin/luci/admin/iotgoat/webcmd -d "cmd=id"` | HTTP 404 Not Found |
| **RT-03** | Verify SSH Root Protection | `ssh root@<IP>` with password authentication | Permission denied (publickey only) |
| **RT-04** | Verify Image Signing Enforcement | Attempt flashing unsigned firmware: `sysupgrade unsigned.bin` | Upgrade rejected: signature verification failure |
| **RT-05** | Verify Database Encryption at Rest | Query `sensordata.db` records via local SQLite CLI / file inspection | Records encrypted at rest (ciphertext / hashed IDs) rather than plaintext ASCII |
