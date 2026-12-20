# Task B — Filesystem Extraction & Analysis: Step-by-Step Methodology

**Assessment Phase:** Task B — Filesystem Extraction  
**Execution Environment:** Isolated WSL2 Debian Sandbox (Linux 6.18 x86_64)  
**Working Directory:** Repository Root `OWASP-IoTGoat-Firmware-Security-Assessment/`  
**Prerequisites:** Linear flat binary image `Sources/IoTGoat-x86.raw` (generated in Task A)

> **Governing Security Rule:**
> Direct execution of unknown extracted files or target binaries on the host operating system is strictly prohibited. All extraction, dissection, and inspection procedures must take place inside an isolated sandbox environment using passive reverse engineering tools exclusively.

> [!IMPORTANT]
> **Host Filesystem Artifact Notice (POSIX Permissions & Ownership Caveat):**
> When root filesystems are extracted onto non-POSIX host storage (such as Windows NTFS partitions within WSL2 workspaces), UNIX file permissions and ownership metadata are mapped to host defaults (resulting in synthetic `0777` permissions and local host user ownership, e.g., `mohammad:mohammad`).
> **Authoritative Baseline:** The immutable source of truth for canonical UNIX permissions, UID/GID ownership, and modification timestamps is the native SquashFS filesystem metadata, directly audited via `unsquashfs -ll Sources/rootfs.squashfs`. In this assessment, analytical findings strictly distinguish between host extraction artifacts and canonical firmware metadata.

> [!NOTE]
> **Deliverable Packaging Note (Reproducible Artifact):**
> The extracted root filesystem (`Task-B_Filesystem-Extraction/extracted_fs/`) is **intentionally omitted from the delivered archive**. It contains 214 UNIX symbolic links (e.g., `bin/ls -> busybox`) that do not pack on Windows hosts, plus native target binaries (including the `shellback` backdoor ELF) that may trigger host antivirus. The complete tree is fully reproducible from the retained `Sources/rootfs.squashfs`: `unsquashfs Sources/rootfs.squashfs`.

---

## Tooling Ledger

| Selected Tool | Software Package | Operational Role & Assessment Purpose |
|---|---|---|
| **`dd`** | GNU coreutils | Sector-precise carving of partitions based on analyzed disk offsets |
| **`7z`** | `p7zip-full` | Unpacking and hierarchical extraction of the Ext2 boot partition |
| **`unsquashfs`** | `squashfs-tools` | Reference extraction of SquashFS 4.0 rootfs preserving permissions & symlinks |
| **`file`** | `file` package | Header verification and file format identification of extracted assets |
| **`cat` / `ls -la`** | GNU coreutils | Direct inspection of service init scripts, permissions, and UCI configs |
| **`find`** | GNU findutils | Hierarchical scanning and counting of executable binaries |
| **`python3`** | Standard Python 3 | SQLite database parsing and table extraction script (`dump_db.py`) |

---

## Step-by-Step Extraction & Inspection Procedure

### Step 1 — Sector-Precise Carving of Boot Partition (Ext2, Partition 1)

Based on the MBR partition table identified in Task A, Partition 1 starts at sector 512 and spans 32,768 sectors (16 MiB):

#### 1.1 — Carve Boot Partition with `dd`
```bash
dd if=Sources/IoTGoat-x86.raw bs=512 skip=512 count=32768 of=Sources/boot.ext2
```

**Full Terminal Output (Recorded in `logs/boot_partition_dd.log`):**
```text
32768+0 records in
32768+0 records out
16777216 bytes (17 MB, 16 MiB) copied, 0.0418 s, 401 MB/s
```

#### 1.2 — Validate Carved Boot Filesystem with `file`
```bash
file Sources/boot.ext2
```

**Full Terminal Output (Recorded in `logs/boot_partition_file.log`):**
```text
Sources/boot.ext2: Linux rev 1.0 ext2 filesystem data, UUID=57f8f4bc-abf4-655f-bf67-946fc0f9f25b
```

---

### Step 2 — Extract Boot Partition Hierarchy

#### 2.1 — Unpack Ext2 Archive with `7z`
```bash
7z x Sources/boot.ext2 -o"Task-B_Filesystem-Extraction/boot_fs/" -y
```

**Terminal Output (Saved to `logs/7z_extract_rootfs.log`):**
```text
7-Zip 25.01 (x64) : Copyright (c) 1999-2025 Igor Pavlov : 2025-08-03
Scanning the drive for archives:
1 file, 16777216 bytes (16 MiB)

Extracting archive: Sources/boot.ext2
--
Path = Sources/boot.ext2
Type = Ext
Physical Size = 16777216
Cluster Size = 4096
Free Space = 11702272

Everything is Ok

Folders: 3
Files: 2
Size:       4741914
Compressed: 16777216
```

#### 2.2 — Enumerate Extracted Boot Files
```bash
find Task-B_Filesystem-Extraction/boot_fs/ -type f
```

**Full Terminal Output (Recorded in `logs/boot_fs_files.log`):**
```text
Task-B_Filesystem-Extraction/boot_fs/boot/vmlinuz
Task-B_Filesystem-Extraction/boot_fs/boot/grub/grub.cfg
```

---

### Step 3 — Sector-Precise Carving of Root Filesystem (SquashFS 4.0, Partition 2)

Partition 2 begins at disk sector 33792. While the MBR partition table allocates 256 MiB (524,288 sectors) for Partition 2 as container headroom for runtime writeable overlays (JFFS2), the actual static SquashFS 4.0 filesystem stream is defined by its superblock as occupying exactly 3,481,630 bytes. Rounding up to 512-byte sector alignment requires `ceil(3,481,630 / 512) = 6,801` sectors (3,482,112 bytes). Carving with `count=6801` extracts precisely the valid compressed filesystem image, avoiding the extraction of ~252.68 MiB of unallocated trailing null padding:

#### 3.1 — Carve Root Filesystem with `dd`
```bash
dd if=Sources/IoTGoat-x86.raw bs=512 skip=33792 count=6801 of=Sources/rootfs.squashfs
```

**Full Terminal Output (Recorded in `logs/rootfs_partition_dd.log`):**
```text
6801+0 records in
6801+0 records out
3482112 bytes (3.5 MB, 3.3 MiB) copied, 0.0094 s, 370 MB/s
```

#### 3.2 — Validate Compressed Root Archive with `file`
```bash
file Sources/rootfs.squashfs
```

**Full Terminal Output (Recorded in `logs/rootfs_partition_file.log`):**
```text
Sources/rootfs.squashfs: Squashfs filesystem, little endian, version 4.0, xz compressed, 3481630 bytes, 1352 inodes, blocksize: 262144 bytes, created: Wed Jan 30 12:21:02 2019
```

---

### Step 4 — Native Extraction via `unsquashfs`

The SquashFS archive is unpacked using the official `unsquashfs` utility to preserve file attributes and symbolic links:

```bash
sudo unsquashfs -f -d "Task-B_Filesystem-Extraction/extracted_fs/" Sources/rootfs.squashfs
```

**Full Terminal Output (Saved to `logs/unsquashfs_rootfs.log`):**
```text
Parallel unsquashfs: Using 12 processors
1246 inodes (1029 blocks) to write

[============================================================/] 2275/2275 100%

created 1031 files
created 106 directories
created 214 symlinks
created 2 devices
created 0 fifos
created 0 sockets
created 0 hardlinks
```

---

### Step 5 — Directory Structure Hierarchy Inspection

#### 5.1 — Enumerate Top-Level Rootfs Directories
```bash
ls -la "Task-B_Filesystem-Extraction/extracted_fs/"
```

**Full Terminal Output (Recorded in `logs/rootfs_extracted_ls.log`):**
```text
total 4
drwxrwxrwx 1 mohammad mohammad 4096 Jan 30  2019 .
drwxrwxrwx 1 mohammad mohammad 4096 Nov  4 18:32 ..
drwxrwxrwx 1 mohammad mohammad 4096 Jan 30  2019 bin
drwxrwxrwx 1 mohammad mohammad 4096 Jan 30  2019 dev
-rwxrwxrwx 1 mohammad mohammad  797 Jan 30  2019 dnsmasq_setup.sh
drwxrwxrwx 1 mohammad mohammad 4096 Jan 30  2019 etc
drwxrwxrwx 1 mohammad mohammad 4096 Jan 30  2019 lib
drwxrwxrwx 1 mohammad mohammad 4096 Jan 30  2019 mnt
drwxrwxrwx 1 mohammad mohammad 4096 Jan 30  2019 overlay
drwxrwxrwx 1 mohammad mohammad 4096 Jan 30  2019 proc
drwxrwxrwx 1 mohammad mohammad 4096 Jan 30  2019 rom
drwxrwxrwx 1 mohammad mohammad 4096 Jan 30  2019 root
drwxrwxrwx 1 mohammad mohammad 4096 Jan 30  2019 sbin
drwxrwxrwx 1 mohammad mohammad 4096 Jan 30  2019 sys
drwxrwxrwx 1 mohammad mohammad 4096 Jan 30  2019 tmp
drwxrwxrwx 1 mohammad mohammad 4096 Jan 30  2019 usr
lrwxrwxrwx 1 mohammad mohammad    3 Jan 30  2019 var -> tmp
drwxrwxrwx 1 mohammad mohammad 4096 Jan 30  2019 www
```

#### 5.2 — Scan Filesystem Depth Hierarchy
```bash
find "Task-B_Filesystem-Extraction/extracted_fs/" -maxdepth 2 -type d | sort
```

**Full Terminal Output (Saved to `logs/directory_tree.log`):**
```text
Task-B_Filesystem-Extraction/extracted_fs/
Task-B_Filesystem-Extraction/extracted_fs/bin
Task-B_Filesystem-Extraction/extracted_fs/dev
Task-B_Filesystem-Extraction/extracted_fs/etc
Task-B_Filesystem-Extraction/extracted_fs/etc/board.d
Task-B_Filesystem-Extraction/extracted_fs/etc/config
Task-B_Filesystem-Extraction/extracted_fs/etc/crontabs
Task-B_Filesystem-Extraction/extracted_fs/etc/dropbear
Task-B_Filesystem-Extraction/extracted_fs/etc/hotplug.d
Task-B_Filesystem-Extraction/extracted_fs/etc/init.d
Task-B_Filesystem-Extraction/extracted_fs/etc/iproute2
Task-B_Filesystem-Extraction/extracted_fs/etc/luci-uploads
Task-B_Filesystem-Extraction/extracted_fs/etc/modules.d
Task-B_Filesystem-Extraction/extracted_fs/etc/modules-boot.d
Task-B_Filesystem-Extraction/extracted_fs/etc/opkg
Task-B_Filesystem-Extraction/extracted_fs/etc/ppp
Task-B_Filesystem-Extraction/extracted_fs/etc/rc.button
Task-B_Filesystem-Extraction/extracted_fs/etc/rc.d
Task-B_Filesystem-Extraction/extracted_fs/etc/sysctl.d
Task-B_Filesystem-Extraction/extracted_fs/etc/uci-defaults
Task-B_Filesystem-Extraction/extracted_fs/lib
Task-B_Filesystem-Extraction/extracted_fs/lib/config
Task-B_Filesystem-Extraction/extracted_fs/lib/firmware
Task-B_Filesystem-Extraction/extracted_fs/lib/functions
Task-B_Filesystem-Extraction/extracted_fs/lib/modules
Task-B_Filesystem-Extraction/extracted_fs/lib/netifd
Task-B_Filesystem-Extraction/extracted_fs/lib/network
Task-B_Filesystem-Extraction/extracted_fs/lib/preinit
Task-B_Filesystem-Extraction/extracted_fs/lib/upgrade
Task-B_Filesystem-Extraction/extracted_fs/mnt
Task-B_Filesystem-Extraction/extracted_fs/overlay
Task-B_Filesystem-Extraction/extracted_fs/proc
Task-B_Filesystem-Extraction/extracted_fs/rom
Task-B_Filesystem-Extraction/extracted_fs/root
Task-B_Filesystem-Extraction/extracted_fs/sbin
Task-B_Filesystem-Extraction/extracted_fs/sys
Task-B_Filesystem-Extraction/extracted_fs/tmp
Task-B_Filesystem-Extraction/extracted_fs/usr
Task-B_Filesystem-Extraction/extracted_fs/usr/bin
Task-B_Filesystem-Extraction/extracted_fs/usr/lib
Task-B_Filesystem-Extraction/extracted_fs/usr/libexec
Task-B_Filesystem-Extraction/extracted_fs/usr/sbin
Task-B_Filesystem-Extraction/extracted_fs/usr/share
Task-B_Filesystem-Extraction/extracted_fs/www
Task-B_Filesystem-Extraction/extracted_fs/www/cgi-bin
Task-B_Filesystem-Extraction/extracted_fs/www/luci-static
```

---

### Step 6 — Startup Scripts & Init Services Inspection

#### 6.1 — Enumerate Startup Scripts by Execution Priority
```bash
ls -la "Task-B_Filesystem-Extraction/extracted_fs/etc/rc.d/"
```

**Full Terminal Output (Saved to `logs/services_rc.log`):**
```text
total 0
drwxrwxrwx 1 mohammad mohammad 4096 Jan 30  2019 .
drwxrwxrwx 1 mohammad mohammad 4096 Jan 30  2019 ..
lrwxrwxrwx 1 mohammad mohammad   21 Jan 30  2019 K10gpio_switch -> ../init.d/gpio_switch
lrwxrwxrwx 1 mohammad mohammad   19 Jan 30  2019 K15miniupnpd -> ../init.d/miniupnpd
lrwxrwxrwx 1 mohammad mohammad   18 Jan 30  2019 K50dropbear -> ../init.d/dropbear
lrwxrwxrwx 1 mohammad mohammad   17 Jan 30  2019 K90network -> ../init.d/network
lrwxrwxrwx 1 mohammad mohammad   20 Jan 30  2019 K90sysfixtime -> ../init.d/sysfixtime
lrwxrwxrwx 1 mohammad mohammad   14 Jan 30  2019 K98boot -> ../init.d/boot
lrwxrwxrwx 1 mohammad mohammad   16 Jan 30  2019 K99umount -> ../init.d/umount
lrwxrwxrwx 1 mohammad mohammad   20 Jan 30  2019 S00sysfixtime -> ../init.d/sysfixtime
lrwxrwxrwx 1 mohammad mohammad   14 Jan 30  2019 S10boot -> ../init.d/boot
lrwxrwxrwx 1 mohammad mohammad   16 Jan 30  2019 S10system -> ../init.d/system
lrwxrwxrwx 1 mohammad mohammad   16 Jan 30  2019 S11sysctl -> ../init.d/sysctl
lrwxrwxrwx 1 mohammad mohammad   14 Jan 30  2019 S12rpcd -> ../init.d/rpcd
lrwxrwxrwx 1 mohammad mohammad   18 Jan 30  2019 S19dropbear -> ../init.d/dropbear
lrwxrwxrwx 1 mohammad mohammad   18 Jan 30  2019 S19firewall -> ../init.d/firewall
lrwxrwxrwx 1 mohammad mohammad   17 Jan 30  2019 S20network -> ../init.d/network
lrwxrwxrwx 1 mohammad mohammad   14 Jan 30  2019 S50cron -> ../init.d/cron
lrwxrwxrwx 1 mohammad mohammad   16 Jan 30  2019 S50uhttpd -> ../init.d/uhttpd
lrwxrwxrwx 1 mohammad mohammad   17 Jan 30  2019 S60dnsmasq -> ../init.d/dnsmasq
lrwxrwxrwx 1 mohammad mohammad   18 Jan 30  2019 S80ucitrack -> ../init.d/ucitrack
lrwxrwxrwx 1 mohammad mohammad   21 Jan 30  2019 S94gpio_switch -> ../init.d/gpio_switch
lrwxrwxrwx 1 mohammad mohammad   19 Jan 30  2019 S94miniupnpd -> ../init.d/miniupnpd
lrwxrwxrwx 1 mohammad mohammad   14 Jan 30  2019 S95done -> ../init.d/done
lrwxrwxrwx 1 mohammad mohammad   19 Jan 30  2019 S95shellback -> ../init.d/shellback
lrwxrwxrwx 1 mohammad mohammad   13 Jan 30  2019 S96led -> ../init.d/led
lrwxrwxrwx 1 mohammad mohammad   17 Jan 30  2019 S98sysntpd -> ../init.d/sysntpd
lrwxrwxrwx 1 mohammad mohammad   22 Jan 30  2019 S99urandom_seed -> ../init.d/urandom_seed
```

#### 6.2 — Inspect Backdoor Service Startup Script (`shellback`)
```bash
cat "Task-B_Filesystem-Extraction/extracted_fs/etc/init.d/shellback"
```

**Full Terminal Output (Recorded in `logs/shellback_init_script.log`):**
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

#### 6.3 — Inspect SSH Daemon Startup Configuration (`dropbear`)
```bash
head -n 25 "Task-B_Filesystem-Extraction/extracted_fs/etc/init.d/dropbear"
```

**Full Terminal Output (Recorded in `logs/inittab_head.log`):**
```sh
#!/bin/sh /etc/rc.common
# Copyright (C) 2006-2010 OpenWrt.org
# Copyright (C) 2006 Carlos Sobrinho

START=19
STOP=50

USE_PROCD=1
PROG=/usr/sbin/dropbear
NAME=dropbear
PIDCOUNT=0
EXTRA_COMMANDS="killclients"
EXTRA_HELP="	killclients Kill ${NAME} processes except servers and yourself"

append_ports()
{
	local ipaddrs="$1"
	local port="$2"

	[ -z "$ipaddrs" ] && {
		procd_append_param command -p "$port"
		return
	}

	for addr in $ipaddrs; do
		procd_append_param command -p "$addr:$port"
	done
}
```

---

### Step 7 — User Accounts & Shadow Passwords Inspection

#### 7.1 — Inspect User Account Definitions (`passwd`)
```bash
cat "Task-B_Filesystem-Extraction/extracted_fs/etc/passwd"
```

**Full Terminal Output (Recorded in `logs/passwd_content.log`):**
```text
root:x:0:0:root:/root:/bin/ash
daemon:*:1:1:daemon:/var:/bin/false
ftp:*:55:55:ftp:/home/ftp:/bin/false
network:*:101:101:network:/var:/bin/false
nobody:*:65534:65534:nobody:/var:/bin/false
dnsmasq:x:453:453:dnsmasq:/var/run/dnsmasq:/bin/false
iotgoatuser:x:1000:1000::/root:/bin/ash
```

#### 7.2 — Inspect Password Hashes (`shadow`)
```bash
cat "Task-B_Filesystem-Extraction/extracted_fs/etc/shadow"
```

**Full Terminal Output (Recorded in `logs/shadow_content.log`):**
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

---

### Step 8 — Network Configuration & Firewall Analysis

#### 8.1 — Inspect Production Interface Configuration
```bash
cat "Task-B_Filesystem-Extraction/extracted_fs/etc/config/network"
```

**Full Terminal Output (Recorded in `logs/network_lan_config.log`):**
```ini
config interface 'loopback'
	option ifname 'lo'
	option proto 'static'
	option ipaddr '127.0.0.1'
	option netmask '255.0.0.0'

config interface 'lan'
        option ifname 'eth0'
        option type 'bridge'
        option proto 'dhcp'

config interface 'wan'
	option proto 'dhcp'
	option force_link '1'
	option ifname 'eth1'
	option hostname 'IoTGoat'
	option dns '8.8.8.8'
```

#### 8.2 — Inspect Developer Backup Network File (`network.bak`)
```bash
cat "Task-B_Filesystem-Extraction/extracted_fs/etc/config/network.bak"
```

**Full Terminal Output (Recorded in `logs/network_wan_config.log`):**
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

#### 8.3 — Inspect SSH Daemon Configuration (`dropbear`)
```bash
cat "Task-B_Filesystem-Extraction/extracted_fs/etc/config/dropbear"
```

**Full Terminal Output (Recorded in `logs/dropbear_config.log`):**
```ini
config dropbear
	option PasswordAuth 'on'
	option RootPasswordAuth 'on'
	option Port         '22'
#	option BannerFile   '/etc/banner'
```

#### 8.4 — Inspect UPnP Daemon Configuration (`upnpd`)
```bash
cat "Task-B_Filesystem-Extraction/extracted_fs/etc/config/upnpd"
```

**Full Terminal Output (Recorded in `logs/upnp_config.log`):**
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

---

### Step 9 — Web Interface & Lua Controller Analysis

#### 9.1 — Enumerate LuCI IoTGoat Custom Controller Assets
```bash
ls -la "Task-B_Filesystem-Extraction/extracted_fs/usr/lib/lua/luci/controller/iotgoat/"
```

**Full Terminal Output (Recorded in `logs/luci_controllers_ls.log`):**
```text
total 16
drwxrwxrwx 1 mohammad mohammad  4096 Jan 30  2019 .
drwxrwxrwx 1 mohammad mohammad  4096 Jan 30  2019 ..
-rwxrwxrwx 1 mohammad mohammad   810 Jan 30  2019 iotgoat.lua
-rwxrwxrwx 1 mohammad mohammad 12288 Jan 30  2019 sensordata.db
```

#### 9.2 — Inspect Vulnerable Lua Controller Code
```bash
cat "Task-B_Filesystem-Extraction/extracted_fs/usr/lib/lua/luci/controller/iotgoat/iotgoat.lua"
```

**Full Terminal Output (Recorded in `logs/iotgoat_lua_code.log`):**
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

---

### Step 10 — Executable Binaries Dissection

#### 10.1 — Count ELF Binaries in Standard System Search Paths
```bash
find "Task-B_Filesystem-Extraction/extracted_fs/" \
  \( -path "*/bin/*" -o -path "*/sbin/*" -o -path "*/usr/bin/*" -o -path "*/usr/sbin/*" \) \
  -type f | wc -l
```

**Full Terminal Output (Recorded in `logs/suid_files_scan.log`):**
```text
59
```

#### 10.2 — Identify Anomalous Backdoor Binary (`shellback`)
```bash
file "Task-B_Filesystem-Extraction/extracted_fs/usr/bin/shellback"
```

**Full Terminal Output (Recorded in `logs/shellback_elf_file.log`):**
```text
Task-B_Filesystem-Extraction/extracted_fs/usr/bin/shellback: ELF 32-bit LSB executable, Intel i386, version 1 (SYSV), dynamically linked, interpreter /lib/ld-musl-i386.so.1, no section header
```

---

### Step 11 — SQLite Sensor Database Extraction (`dump_db.py`)

```bash
python3 "Task-B_Filesystem-Extraction/scripts/dump_db.py"
```

**Full Terminal Output (Saved to `logs/dump_db.log`):**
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

### Visual Evidence Gallery

#### 1. Live LuCI Web Management Portal Interface
![LuCI Web Management Interface](../evidence/01_luci_web_interface.png)

---

## Technical Outputs & Evidence Ledger

| Output Artefact | Storage Location | Technical Description |
|---|---|---|
| Boot partition image | `Sources/boot.ext2` | Carved 16 MiB Ext2 boot partition |
| Root filesystem image | `Sources/rootfs.squashfs` | Carved 3.32 MiB SquashFS 4.0 archive |
| Unpacked boot assets | `boot_fs/` | GRUB 2 configuration and Linux kernel bzImage |
| Extracted root filesystem | `extracted_fs/` | Complete OpenWrt root tree with 1,246 files |
| Web portal screenshot | `evidence/01_luci_web_interface.png` | Live LuCI web interface capture |
| 7z extraction log | `logs/7z_extract_rootfs.log` | Archive extraction status |
| Unsquashfs execution log | `logs/unsquashfs_rootfs.log` | Node, directory, and symlink extraction audit |
| Directory tree hierarchy | `logs/directory_tree.log` | Complete level-2 directory layout |
| Startup services ledger | `logs/services_rc.log` | Sorted rc.d initialization script mappings |
| SQLite database dump | `logs/dump_db.log` | Extracted sensor tables and plaintext PII records |
| Formal assessment report | `Filesystem_Extraction_Report.md` | Comprehensive Task B evaluation report |
