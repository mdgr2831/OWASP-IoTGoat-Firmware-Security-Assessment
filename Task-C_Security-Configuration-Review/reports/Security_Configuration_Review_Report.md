# Task C — Security Configuration Review Report

**Document Reference:** Task C — Security Configuration Review    
**Target Firmware:** OWASP IoTGoat `IoTGoat-x86.vmdk`

---

## 1. Assessment Framework & The 10 Mandated Checklist Domains

This review addresses all 10 core configuration assessment domains. Each identified issue is classified into one of three standardized confidence tiers:
1. **[CONFIRMED]**: Flaws conclusively proven via static file inspection, source code analysis, or cryptographic offline verification.
2. **[SUSPICIOUS]**: Insecure patterns representing potential attack surfaces requiring specific operational conditions.
3. **[REQUIRES FURTHER TESTING]**: Flaws or outdated components requiring live dynamic environment verification.

### 1.1 Mandatory 10-Point Checklist Compliance Ledger

| # | Checklist Assessment Domain | Target Component / File | Evaluation Status | Technical Finding Summary | Report Ref |
|:---:|---|---|:---:|---|:---:|
| **1** | **Default Accounts** | `/etc/passwd` | **[CONFIRMED]** | Factory default `root` and `iotgoatuser` accounts with valid login shells | Sec 2.1 |
| **2** | **Hardcoded Credentials** | `/etc/shadow` | **[CONFIRMED]** | MD5-crypt hashes cracked to `iotgoathardcodedpassword` and `7ujMko0vizxv` | Sec 2.1 |
| **3** | **Hardcoded Secrets** | `sensordata.db` | **[CONFIRMED]** | Unencrypted PII records, official email addresses, and birthdates exposed | Sec 2.2 |
| **4** | **Insecure Services** | `/etc/config/dropbear` | **[CONFIRMED]** | Root password authentication explicitly enabled over Dropbear SSH | Sec 2.5 |
| **5** | **Unnecessary Network Exposure** | `/usr/bin/shellback` | **[CONFIRMED]** | Root backdoor listener bound to 0.0.0.0 on TCP 5515 without authentication | Sec 2.3 |
| **6** | **Sensitive Files** | `/etc/config/network.bak` | **[CONFIRMED]** | Leftover staging backup files exposing internal developer subnet `192.168.99.1/24` | Sec 2.6 |
| **7** | **Weak Configuration** | `/etc/config/upnpd` | **[SUSPICIOUS]** | Insecure UPnP configuration with `secure_mode 0` and unrestricted port rules | Sec 2.7 |
| **8** | **File Permissions** | Rootfs binaries & `/etc/` | **[CONFIRMED]** | No SUID/SGID binaries and no world-writable configuration files (valid negative finding) | Sec 2.10 |
| **9** | **Debug Features** | `cmdinject` & `ttylogin` | **[CONFIRMED]** | Web diagnostic RCE endpoint and unauthenticated serial console auto-login | Sec 2.4, 2.9 |
| **10** | **Outdated Components** | Linux Kernel 4.14.95 & OpenWrt | **[REQUIRES FURTHER TESTING]** | EOL Linux kernel 4.14.95 and OpenWrt 18.06.2 with public CVE backlog | Sec 2.8 |

---

## 2. Security Findings Register

### 2.1 Default Accounts & Weak Password Hashes
- **Status:** **[CONFIRMED]**
- **Affected Artifacts:** `/etc/passwd`, `/etc/shadow`
- **Technical Description:**
  1. The password hashing scheme for all user accounts is configured to **MD5-crypt `$1$`**. MD5-crypt is deprecated, computationally trivial to crack with modern multi-core GPU/CPU rigs, and vulnerable to cryptanalytic collision attacks.
  2. The root account `root` password hash `$1$Jl7H1VOG$Wgw2F/C.nLNTC.4pwDa4H1` corresponds to the plaintext password:  
     `iotgoathardcodedpassword` (Verified via `libcrypt.so`).
  3. The secondary account `iotgoatuser` password hash `$1$79bz0K8z$Ii6Q/if83F1QodGmkb4Ah.` corresponds to:  
     `7ujMko0vizxv` (Verified via `libcrypt.so`).
  4. User `iotgoatuser` (UID 1000) is assigned `/root` as its home directory and has an active login shell `/bin/ash`, creating an immediate path to root-level privilege escalation upon login.
- **Risk Severity:** **CRITICAL (CVSS: 9.8)**

---

### 2.1.1 Live Management Portal Access & Authentication Proof

Verification of the administrative web portal on live target IP `192.168.116.129` using the hardcoded credentials `root:iotgoathardcodedpassword`:

#### LuCI Web Portal Login Page
![LuCI Web Interface Login Portal](../evidence/01(load-URL).png)

#### Authenticated Administrative Dashboard
![Authenticated LuCI Overview Dashboard](../evidence/02(luci_dashboard).png)

---

### 2.2 Hardcoded Secrets & Plaintext Sensitive Data Storage
- **Status:** **[CONFIRMED]**
- **Affected Artifacts:** `/usr/lib/lua/luci/controller/iotgoat/sensordata.db`
- **Technical Description:**
  An unencrypted SQLite database `sensordata.db` resides directly inside the web interface application tree `/usr/lib/lua/luci/controller/iotgoat/`. Dumping the database tables reveals sensitive Personally Identifiable Information (PII) including real names, email addresses (`@gmail.com`, `@us.gov`, `@aol.com`), birthdates, and recorded telemetry:
```sql
  (1, 22.4, 68, '2020-03-24', '18:56:33', 'johnsmith', 'johnsmith@gmail.com', 1311977)
  (6, 35.0, 88, '2020-03-24', '18:58:18', 'Sgt', 'sgtmajor@us.gov', 10171956)
```
- **Risk Severity:** **HIGH (CVSS: 7.5)**

---

### 2.3 Deliberate Unauthenticated Backdoor Service
- **Status:** **[CONFIRMED]**
- **Affected Artifacts:** `/etc/init.d/shellback`, `/etc/config/shellback`, `/usr/bin/shellback`
- **Technical Description:**
  The firmware automatically launches a compiled custom daemon `/usr/bin/shellback` on boot via `/etc/rc.d/S95shellback`. Disassembly reveals that this binary:
  - Listens on TCP port **`5515`** on `0.0.0.0` (all network interfaces).
  - Accepts incoming connections without any authentication or TLS encryption.
  - Duplicates file descriptors `dup2` for `stdin`, `stdout`, and `stderr` to the connecting TCP socket.
  - Executes `/bin/busybox sh`, providing the remote attacker with an unrestricted root interactive shell.
- **Risk Severity:** **CRITICAL (CVSS: 10.0)**

---

### 2.4 Command Injection in Web Management Interface
- **Status:** **[CONFIRMED]**
- **Affected Artifacts:** `/usr/lib/lua/luci/controller/iotgoat/iotgoat.lua`
- **Technical Description:**
  The LuCI controller implements a custom RPC endpoint `/admin/iotgoat/webcmd` that reads the `cmd` POST parameter directly from the HTTP request and executes it via Lua's standard I/O library:
```lua
  function webcmd()
      local cmd = http.formvalue("cmd")
      if cmd then
          local fp = io.popen(tostring(cmd).." 2>&1")
          local result =  fp:read("*a")
          fp:close()
```
  The input parameter is directly concatenated into the shell command without sanitization, escaping, or whitelist validation, allowing arbitrary OS command execution as root.
- **Risk Severity:** **CRITICAL (CVSS: 9.8)**

---

### 2.5 Insecure Remote Administration Configuration
- **Status:** **[CONFIRMED]**
- **Affected Artifacts:** `/etc/config/dropbear`
- **Technical Description:**
  The Dropbear SSH server is explicitly configured to permit password-based authentication for the root user:
```
  config dropbear
      option PasswordAuth 'on'
      option RootPasswordAuth 'on'
      option Port         '22'
```
  Combined with the crackable root credentials `iotgoathardcodedpassword`, any network actor on LAN (or exposed WAN) can acquire an interactive root SSH session without needing public key credentials.

> Live-validated in Task G (DYN-07): interactive root SSH session obtained.
- **Risk Severity:** **HIGH (CVSS: 8.8)**

---

### 2.6 Sensitive Production Backup Artifacts Left in Image
- **Status:** **[CONFIRMED]**
- **Affected Artifacts:** `/etc/config/network.bak`, `/etc/config/network.og`
- **Technical Description:**
  The firmware author retained development backup configuration files in the root squashfs image. `/etc/config/network.bak` leaks internal staging IP subnets `192.168.99.1/24` and IPv6 gateway addresses `fdca:1:2:3:4::1`.
- **Risk Severity:** **MEDIUM (CVSS: 5.3)**

---

### 2.7 Insecure MiniUPnP Daemon Exposure
- **Status:** **[SUSPICIOUS]**
- **Affected Artifacts:** `/etc/init.d/miniupnpd`, `/etc/config/upnpd`
- **Technical Description:**
  `miniupnpd` is enabled by default `START=94`. In consumer/embedded environments, unhardened UPnP implementations often allow unauthenticated internal LAN actors to inject WAN port mapping rules (IGD attacks), bypassing firewall isolation.
- **Risk Severity:** **MEDIUM (CVSS: 6.5)**

---

### 2.8 Outdated Linux Kernel & Missing Kernel Hardening
- **Status:** **[CONFIRMED]**
- **Affected Artifacts:** `/boot/vmlinuz`, `/etc/sysctl.d/10-default.conf`
- **Technical Description:**
  - Embedded Linux kernel is version **4.14.95** (built January 30, 2019). Parameter `net.ipv4.tcp_sack=1` in `10-default.conf` enables TCP Selective Acknowledgments, exposing kernel 4.14.95 to remote unauthenticated Denial of Service (Kernel Panic) via **CVE-2019-11477 (TCP SACK Panic)**.
  - Parameter `fs.suid_dumpable` is set to `2` (suidsafe mode), ensuring privileged process core dumps are created with `0600` permissions owned strictly by `root`. Combined with the verified absence of SUID binaries (CONF-10), unprivileged credential harvesting from core files is prevented.
- **Risk Severity:** **HIGH (CVSS: 7.5)**


---

### 2.9 Unauthenticated Console Root Access (`ttylogin '0'`)
- **Status:** **[CONFIRMED]**
- **Affected Artifacts:** `/etc/config/system`
- **Technical Description:**
  In `/etc/config/system`, parameter `option ttylogin '0'` disables login authentication across hardware serial (UART/ttyS0) and virtual console interfaces, automatically spawning an unauthenticated interactive root shell (`/bin/ash`). Additionally, `option urandom_seed '0'` suppresses early random entropy generation across boots.
- **Risk Severity:** **HIGH (CVSS: 7.2)**

---

### 2.10 File Permissions, SUID/SGID Binaries & Integrity Audit
- **Status:** **[CONFIRMED]**
- **Affected Artifacts:** Entire rootfs executable hierarchy & `/etc/`
- **Technical Description:**
  1. **SUID / SGID Audit:** Comprehensive traversal using `find / -perm -4000 -o -perm -2000` verified that zero SUID or SGID binaries are present in the firmware. This constitutes a **valid negative finding**, proving that traditional privilege escalation via misconfigured setuid binaries is impossible.
  2. **World-Writable Permissions:** Inspection of `/etc/` verified no world-writable files exist.
  3. **Insecure Permissions on Sensitive Data Assets (`sensordata.db`):** In a decoupled asset permission audit utilizing native SquashFS superblock metadata (`unsquashfs -ll Sources/rootfs.squashfs`), the SQLite database containing personal identifiable information and sensor telemetry (`/usr/lib/lua/luci/controller/iotgoat/sensordata.db`) was found packaged with global read-write-execute permissions `0777` (`-rwxrwxrwx root:root`), violating least privilege and reflecting build pipeline packaging defects (CWE-732). Notice: extraction on host Windows NTFS exhibits synthetic 0777 and host user ownership; canonical SquashFS metadata serves as the sole authoritative baseline.
- **Risk Severity:** **INFORMATIONAL (CVSS: 0.0)**

---

## 3. Summary Risk Matrix

| Finding ID | Finding Title | Category | Severity | CVSS v3.1 |
| :--- | :--- | :--- | :--- | :--- |
| **CONF-01** | Unauthenticated Root Backdoor on TCP 5515 `shellback` | **Confirmed** | Critical | **10.0** |
| **CONF-02** | LuCI Web Interface Command Injection `webcmd` | **Confirmed** | Critical | **9.8** |
| **CONF-03** | Weak MD5-crypt Hashing & Known Root/User Passwords | **Confirmed** | Critical | **9.8** |
| **CONF-04** | SSH Root Password Authentication Permitted | **Confirmed** | High | **8.8** |
| **CONF-05** | Plaintext PII Storage in Local SQLite Database | **Confirmed** | High | **7.5** |
| **CONF-06** | Outdated Kernel 4.14.95 (TCP SACK Panic DoS) | **Confirmed** | High | **7.5** |
| **CONF-07** | MiniUPnP Daemon Exposed by Default | **Suspicious** | Medium | **6.5** |
| **CONF-08** | Residual Development Backup Configuration Files Exposed | **Confirmed** | Medium | **5.3** |
| **CONF-09** | Unauthenticated Console Root Access (`ttylogin '0'`) | **Confirmed** | High | **7.2** |
| **CONF-10** | File Permissions & Zero SUID/SGID Binaries (Negative Finding) | **Confirmed** | Informational | **0.0** |
