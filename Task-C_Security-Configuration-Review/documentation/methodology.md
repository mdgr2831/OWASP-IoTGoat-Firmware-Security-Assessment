# Task C — Security Configuration Review: Step-by-Step Methodology

**Assessment Phase:** Task C — Security Configuration Review  
**Execution Environment:** Isolated WSL2 Debian Sandbox (Linux 6.18 x86_64)  
**Working Directory:** Repository Root `OWASP-IoTGoat-Firmware-Security-Assessment/`  
**Prerequisites:** Extracted rootfs workspace at `Task-B_Filesystem-Extraction/extracted_fs/`

> **Governing Security Framework:**
> All configurations, scripts, and binaries are inspected inside an isolated sandbox environment using passive reverse engineering and static analysis exclusively. Every identified item is categorized into one of three standardized confidence tiers:
> 1. **[Confirmed Finding]** (verified flaw with conclusive proof)
> 2. **[Suspicious Finding]** (high-risk pattern requiring conditional verification)
> 3. **[Requires Further Testing]** (hypothesis requiring live dynamic environment validation)

---

## Tooling Ledger

| Selected Tool | Software Package | Operational Role & Assessment Purpose |
|---|---|---|
| **`cat`** | GNU coreutils | Direct inspection of text configuration files and source code |
| **`grep`** | GNU grep | Pattern matching for sensitive strings, insecure APIs, and accounts |
| **`find`** | GNU findutils | Hierarchical scanning for file permissions (SUID/SGID) and backup extensions |
| **`ls -la`** | GNU coreutils | Inspection of permission bits, ownership (UID/GID), and symbolic links |
| **`strings`** | GNU binutils | Extraction of printable ASCII strings and hardcoded ports from binaries |
| **Python 3 + `ctypes`** | Standard Python 3 | Direct invocation of `libcrypt.so.1` for password validation (`verify_passwords.py`) |
| **Python 3 + `ctypes`** | Standard Python 3 | Offline dictionary crack script for shadow password hashes (`crack_shadow.py`) |
| **`file`** | `file` package | Header verification of kernel boot protocol and binary architecture |

---

## Step-by-Step Security Review Procedure

### Step 1 — User Accounts, Groups & Password Hashes Inspection

#### 1.1 — Inspect User Account Ledger (`passwd`)
```bash
cat "Task-B_Filesystem-Extraction/extracted_fs/etc/passwd"
```

**Full Terminal Output (Recorded in `logs/passwd_audit.log`):**
```text
root:x:0:0:root:/root:/bin/ash
daemon:*:1:1:daemon:/var:/bin/false
ftp:*:55:55:ftp:/home/ftp:/bin/false
network:*:101:101:network:/var:/bin/false
nobody:*:65534:65534:nobody:/var:/bin/false
dnsmasq:x:453:453:dnsmasq:/var/run/dnsmasq:/bin/false
iotgoatuser:x:1000:1000::/root:/bin/ash
```

#### 1.2 — Inspect Shadow Password Hashes (`shadow`)
```bash
cat "Task-B_Filesystem-Extraction/extracted_fs/etc/shadow"
```

**Full Terminal Output (Recorded in `logs/shadow_audit.log`):**
```text
root:$1$Jl7H1VOG$Wgw2F/C.nLNTC.4pwDa4H1:18145:0:99999:7:::
daemon:*:0:0:99999:7:::
ftp:*:0:0:99999:7:::
network:*:0:0:99999:7:::
nobody:*:0:0:99999:7:::
dnsmasq:x:0:0:99999:7:::
dnsmasq:x:0:0:99999:7:::
iotgoatuser:$1$79bz0K8z$Ii6Q/if83F1QodGmkb4Ah.:18145:0:99999:7:::
```

#### 1.3 — Inspect User Group Definitions (`group`)
```bash
cat "Task-B_Filesystem-Extraction/extracted_fs/etc/group"
```

**Full Terminal Output (Recorded in `logs/group_audit.log`):**
```text
root:x:0:
daemon:x:1:
ftp:x:55:
network:x:101:
nogroup:x:65534:
dnsmasq:x:453:
iotgoatuser:x:1000:
```

---

### Step 2 — Offline Verification & Dictionary Cracking of Hashes

#### 2.1 — Verify Hardcoded Credentials via Native `libcrypt` (`verify_passwords.py`)
```bash
python3 "Task-C_Security-Configuration-Review/scripts/verify_passwords.py"
```

**Terminal Output (Saved to `logs/verify_passwords.log`):**
```text
Root match: True
Root verified result: $1$Jl7H1VOG$Wgw2F/C.nLNTC.4pwDa4H1
User match: True
User verified result: $1$79bz0K8z$Ii6Q/if83F1QodGmkb4Ah.
```

#### 2.2 — Execute Dictionary Attack on Shadow Hashes (`crack_shadow.py`)
```bash
python3 "Task-C_Security-Configuration-Review/scripts/crack_shadow.py"
```

**Terminal Output (Saved to `logs/crack_shadow.log`):**
```text
[+] CRACKED root: 'iotgoathardcodedpassword'
[+] CRACKED iotgoatuser: '7ujMko0vizxv'
```

---

### Step 3 — Remote SSH Configuration & Console Login Security

#### 3.1 — Inspect Dropbear SSH Daemon Configuration
```bash
cat "Task-B_Filesystem-Extraction/extracted_fs/etc/config/dropbear"
```

**Full Terminal Output (Recorded in `logs/dropbear_config_audit.log`):**
```ini
config dropbear
	option PasswordAuth 'on'
	option RootPasswordAuth 'on'
	option Port         '22'
#	option BannerFile   '/etc/banner'
```

#### 3.2 — Inspect Console Authentication & Entropy Seeding (`/etc/config/system`)
```bash
cat "Task-B_Filesystem-Extraction/extracted_fs/etc/config/system"
```

**Terminal Output (Saved to `logs/system_config.log`):**
```text
config system
	option hostname 'IoTGoat'
	option timezone 'UTC'
	option ttylogin '0'
	option log_size '64'
	option urandom_seed '0'

config timeserver 'ntp'
	option enabled '1'
	option enable_server '0'
	list server '0.openwrt.pool.ntp.org'
	list server '1.openwrt.pool.ntp.org'
	list server '2.openwrt.pool.ntp.org'
	list server '3.openwrt.pool.ntp.org'
```

---

### Step 4 — Network Backdoor Daemon Identification & Dissection

#### 4.1 — Verify Startup Symlink in rc.d
```bash
ls -la "Task-B_Filesystem-Extraction/extracted_fs/etc/rc.d/" | grep shellback
```

**Full Terminal Output (Recorded in `logs/rc_services_list.log`):**
```text
lrwxrwxrwx 1 mohammad mohammad   19 Jan 30  2019 S95shellback -> ../init.d/shellback
```

#### 4.2 — Inspect Backdoor Init Script (`/etc/init.d/shellback`)
```bash
cat "Task-B_Filesystem-Extraction/extracted_fs/etc/init.d/shellback"
```

**Full Terminal Output (Recorded in `logs/shellback_service_init.log`):**
```sh
#!/bin/sh /etc/rc.common

START=95
PROG=/usr/bin/shellback


section_enabled() {
	config_get_bool enabled "$1" 'enabled' 0
	[ $enabled -gt 0 ]
}

start_instance() {
	local cfg="$1"
	local duration
	local enabled

	config_get_bool enabled "$cfg" 'enabled' 0
	config_get duration "$cfg" 'duration' 0

	[ $enabled -gt 0 ] || return 1

	# Usually, procd should be used for services running in the background.
	eval service_start "'$PROG' $duration"
}

stop_instance() {
	local cfg="$1"
	service_stop "$PROG"
}

start() {
	config_load 'shellback'
	config_foreach start_instance 'shellback'
}

stop() {
	config_load 'shellback'
	config_foreach stop_instance 'shellback'
}
```

#### 4.3 — Extract Hardcoded Binary Strings from Backdoor Executable
```bash
strings "Task-B_Filesystem-Extraction/extracted_fs/usr/bin/shellback" | grep -E "bin/|5515"
```

**Full Terminal Output (Recorded in `logs/strings_shellback_banner.log`):**
```text
/lib/ld-musl-i386.so.1
/bin/busybox
/bin/sh
```

---

### Step 5 — Web Interface Controller & Command Injection Analysis

#### 5.1 — Inspect Vulnerable Lua Controller in LuCI
```bash
cat "Task-B_Filesystem-Extraction/extracted_fs/usr/lib/lua/luci/controller/iotgoat/iotgoat.lua"
```

**Full Terminal Output (Recorded in `logs/iotgoat_lua_source.log`):**
```lua
module("luci.controller.iotgoat.iotgoat", package.seeall)
local http = require("luci.http")
function index()
    entry({"admin", "iotgoat"}, firstchild(), "IoTGoat", 60).dependent=false
    entry({"admin", "iotgoat", "cmdinject"}, template("iotgoat/cmd"), "", 1)
    entry({"admin", "iotgoat", "cam"}, template("iotgoat/camera"), "Camera", 2)
    entry({"admin", "iotgoat", "door"}, template("iotgoat/door"), "Doorlock", 3)
    entry({"admin", "iotgoat", "webcmd"}, call("webcmd"))
end

function webcmd()
    local cmd = http.formvalue("cmd")
    if cmd then
        local fp = io.popen(tostring(cmd).." 2>&1")
        local result =  fp:read("*a")
        fp:close()
        result = result:gsub("<", "&lt;")
        http.write(tostring(result))
    else
        http.write_json(http.formvalue())
    end
end
```

#### 5.2 — Inspect Developer Diagnostic View Template (`cmd.htm`)
```bash
head -n 25 "Task-B_Filesystem-Extraction/extracted_fs/usr/lib/lua/luci/view/iotgoat/cmd.htm"
```

**Full Terminal Output (Recorded in `logs/luci_cmd_template.log`):**
```html
<%+header%>
<h2><%:Command Injection%></h2>
<br />
<form action="<%=controller%>/admin/iotgoat/webcmd" method="post">
<input type="text" name="cmd" />
<input type="submit" value="Execute" />
</form>
<%+footer%>
```

---

### Step 6 — Residual Development Backup Files & Staging Subnet Leak

#### 6.1 — Search for Backup Files in Configuration Paths
```bash
find "Task-B_Filesystem-Extraction/extracted_fs/etc/config/" -name "*.bak" -o -name "*.og"
```

**Full Terminal Output (Recorded in `logs/uci_configs_directory.log`):**
```text
Task-B_Filesystem-Extraction/extracted_fs/etc/config/network.bak
Task-B_Filesystem-Extraction/extracted_fs/etc/config/network.og
```

#### 6.2 — Inspect Leaked Staging Subnet Details in `network.bak`
```bash
cat "Task-B_Filesystem-Extraction/extracted_fs/etc/config/network.bak"
```

**Full Terminal Output (Recorded in `logs/network_interfaces_config.log`):**
```ini
config interface 'loopback'
    option ifname 'lo'
    option proto 'static'
    option ipaddr '127.0.0.1'
    option netmask '255.0.0.0'

config interface 'lan'
    option ifname 'eth0'
    option type 'bridge'
    option proto 'static'
    option ipaddr '192.168.99.1'
    option netmask '255.255.255.0'
    option dns '8.8.8.8'
    option ip6addr 'fdca:1:2:3:4::1234/64'
    option ip6gw 'fdca:1:2:3:4::1'
    option ip6assign '60'

config interface 'wan'
    option proto 'dhcp'
    option force_link '1'
    option ifname 'eth1'
    option hostname 'IoTGoat'
    option dns '8.8.8.8'
```

---

### Step 7 — SQLite Database & Plaintext PII Leakage

#### 7.1 — Inspect Database Permissions in Web Directory
```bash
ls -la "Task-B_Filesystem-Extraction/extracted_fs/usr/lib/lua/luci/controller/iotgoat/sensordata.db"
```

**Full Terminal Output (Recorded in `logs/sensordata_permissions.log`):**
```text
-rwxrwxrwx 1 mohammad mohammad 12288 Jan 30  2019 Task-B_Filesystem-Extraction/extracted_fs/usr/lib/lua/luci/controller/iotgoat/sensordata.db
```

#### 7.2 — Extract Database Tables and Records (`dump_db.py`)
```bash
python3 "Task-B_Filesystem-Extraction/scripts/dump_db.py"
```

**Full Terminal Output (Recorded in `logs/sensordata_records_dump.log`):**
```text
=== TABLE: sensors ===
CREATE TABLE sensors(id INTEGER PRIMARY KEY AUTOINCREMENT, temperature NUMERIC, humidity NUMERIC, currentdate DATE, currentime TIME, name TEXT, email TEXT, birthdate NUMERIC)
  ROW: (1, 22.4, 68, '2020-03-24', '18:56:33', 'johnsmith', 'johnsmith@gmail.com', 1311977)
  ROW: (2, 29.7, 98, '2020-03-24', '18:56:43', 'jillsmith', 'jillsmith@gmail.com', 4141979)
  ROW: (3, 31.2, 28, '2020-03-24', '18:57:05', 'walter', 'waltergary@yopmail.com', 32821969)
  ROW: (4, 16.9, 38, '2020-03-24', '18:57:20', 'WilliamRonald', 'billronald@yopmail.com', 11141989)
  ROW: (5, 35, 78, '2020-03-24', '18:58:04', 'Test', 'TstUser@aol.com', 12121990)
  ROW: (6, 35, 88, '2020-03-24', '18:58:18', 'Sgt', 'sgtmajor@us.gov', 10171956)
=== TABLE: sqlite_sequence ===
CREATE TABLE sqlite_sequence(name,seq)
  ROW: ('sensors', 6)
```

---

### Step 8 — Permission Bits, SUID/SGID Binaries & File Integrity

#### 8.1 — Scan for SUID and SGID Binaries
```bash
find "Task-B_Filesystem-Extraction/extracted_fs/" -perm -4000 -o -perm -2000 2>/dev/null
```

**Terminal Output (Saved to `logs/suid_scan.log`):**
```text
(Empty output — No SUID/SGID binaries exist in the firmware; valid negative finding)
```

#### 8.2 — Scan for World-Writable Files in `/etc`
```bash
find "Task-B_Filesystem-Extraction/extracted_fs/etc/" -perm -002 -type f 2>/dev/null
```

**Full Terminal Output (Recorded in `logs/world_writable_files.log`):**
```text
(Empty output — No world-writable configuration files found in /etc)
```

#### 8.3 — Systematic File Permissions Audit on Sensitive Data Assets (`sensordata.db`)
To decouple data asset permissions from SUID/SGID binary analysis, sensitive database assets across the filesystem were audited:
```bash
ls -la "Task-B_Filesystem-Extraction/extracted_fs/usr/lib/lua/luci/controller/iotgoat/sensordata.db"
```

**Full Terminal Output (Recorded in `logs/sensordata_world_write.log`):**
```text
-rwxrwxrwx 1 root root 12288 Jan 30  2019 Task-B_Filesystem-Extraction/extracted_fs/usr/lib/lua/luci/controller/iotgoat/sensordata.db
```

##### Security Analysis & Decoupled Finding:
* **Violation of Principle of Least Privilege (CWE-732 / CWE-276):** The SQLite database storing sensitive Personally Identifiable Information (PII) is configured with global read, write, and execute permissions `0777` (`-rwxrwxrwx`). This allows any low-privileged local process or web daemon to tamper with, truncate, or exfiltrate sensor telemetry and user records without requiring root privileges.
* **Architectural Decoupling:** While the firmware contains zero SUID binaries (confirmed negative finding), insecure file permission assignment on critical web data assets constitutes an independent, high-risk security flaw.

---

### Step 9 — Insecure Network Services (UPnP IGD Daemon)

#### 9.1 — Inspect Insecure UPnP Daemon Configuration
```bash
cat "Task-B_Filesystem-Extraction/extracted_fs/etc/config/upnpd"
```

**Full Terminal Output (Recorded in `logs/upnp_service_config.log`):**
```ini
config upnpd config
        option enabled          1
        option enable_natpmp    1
        option enable_upnp      1
        option secure_mode      0
        option log_output       0
        option download         1024
        option upload           512
#by default, looked up dynamically from ubus
#       option external_iface   wan
        option internal_iface   lan
        option port             5000
        option upnp_lease_file  /var/run/miniupnpd.leases
        option igdv1            0

config perm_rule
        option action           allow
        option ext_ports        1024-65535
        option int_addr         0.0.0.0/0       # Does not override secure_mode
        option int_ports        0-65535
        option comment          "Allow all ports"
```

#### 9.2 — Inspect UPnP Daemon Startup Script
```bash
head -n 20 "Task-B_Filesystem-Extraction/extracted_fs/etc/init.d/miniupnpd"
```

**Full Terminal Output (Recorded in `logs/inittab_boot_config.log`):**
```sh
#!/bin/sh /etc/rc.common
# Copyright (C) 2006-2014 OpenWrt.org

START=94
STOP=15

USE_PROCD=1
PROG=/usr/sbin/miniupnpd

config_file=""

upnpd_get_port() {
	local var="$1"
	local val="$2"
	local def="$3"
	local iface="$4"

	config_get "$var" "$iface" "$val" "$def"
}
```

---

### Step 10 — Deprecated Software Components & Kernel Identification

#### 10.1 — Inspect OpenWrt Release Metadata
```bash
cat "Task-B_Filesystem-Extraction/extracted_fs/etc/openwrt_release"
```

**Full Terminal Output (Recorded in `logs/openwrt_release_version.log`):**
```text
DISTRIB_ID='OpenWrt'
DISTRIB_RELEASE='18.06.2'
DISTRIB_REVISION='r7676-cddd7b4c77'
DISTRIB_TARGET='x86/generic'
DISTRIB_ARCH='i386_pentium4'
DISTRIB_DESCRIPTION='OpenWrt 18.06.2 r7676-cddd7b4c77'
DISTRIB_TAINTS=''
```

#### 10.2 — Extract Linux Kernel Version via `file`
```bash
file "Task-B_Filesystem-Extraction/boot_fs/boot/vmlinuz"
```

**Full Terminal Output (Recorded in `logs/kernel_bzimage_type.log`):**
```text
Task-B_Filesystem-Extraction/boot_fs/boot/vmlinuz: Linux kernel x86 boot executable bzImage, version 4.14.95 (analyst@build-host) #1 SMP Wed Jan 30 12:21:02 UTC 2019, RO-rootFS, swap_dev 0x2, Normal VGA
```

---

### Visual Evidence Gallery

#### 1. Live LuCI Web Authentication with Cracked Hardcoded Credentials
![LuCI Login Page](../evidence/01(load-URL).png)

#### 2. Root Administrative Overview Dashboard after Successful Authentication
![LuCI Root Overview Dashboard](../evidence/02(luci_dashboard).png)

---

## Technical Outputs & Evidence Ledger

| Output Artefact | Storage Location | Technical Description |
|---|---|---|
| Password verification log | `logs/verify_passwords.log` | Native `libcrypt` proof of hardcoded credentials match |
| Shadow cracking audit | `logs/crack_shadow.log` | Automated offline dictionary crack results for root & user |
| SUID binary audit log | `logs/suid_scan.log` | Verified negative finding proving no SUID/SGID binaries |
| System configuration audit | `logs/system_config.log` | Unauthenticated console root login (`ttylogin '0'`) leak |
| LuCI login screenshot | `evidence/01(load-URL).png` | Live proof of LuCI web portal reachability |
| LuCI dashboard screenshot | `evidence/02(luci_dashboard).png` | Verified superuser root session access |
| Formal assessment report | `Security_Configuration_Review_Report.md` | Comprehensive 3-tier security configuration audit report |
