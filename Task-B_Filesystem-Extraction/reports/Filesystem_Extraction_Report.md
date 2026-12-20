# Task B — Filesystem Extraction & Review Report

**Document Reference:** Task B — Filesystem Extraction  
**Target Firmware:** OWASP IoTGoat `IoTGoat-x86.vmdk`  
**Local Rootfs Workspace:** `Task-B_Filesystem-Extraction/extracted_fs`

> **Governing Security Rule:**
> Direct execution of unknown extracted files or target binaries on the host operating system is strictly prohibited. All extraction and inspection procedures were conducted exclusively inside an isolated sandbox environment using passive reverse engineering tooling.

> [!IMPORTANT]
> **Host Filesystem Artifact Notice (POSIX Permissions & Ownership Caveat):**
> When root filesystems are extracted onto non-POSIX host storage (such as Windows NTFS partitions within WSL2 workspaces), UNIX file permissions and ownership metadata are mapped to host defaults (resulting in synthetic `0777` permissions and local host user ownership, e.g., `mohammad:mohammad`).
> **Authoritative Baseline:** The immutable source of truth for canonical UNIX permissions, UID/GID ownership, and modification timestamps is the native SquashFS filesystem metadata, directly audited via `unsquashfs -ll Sources/rootfs.squashfs`. In this assessment, analytical findings strictly distinguish between host extraction artifacts and canonical firmware metadata.

> [!NOTE]
> **Deliverable Packaging Note (Reproducible Artifact):**
> The extracted root filesystem (`Task-B_Filesystem-Extraction/extracted_fs/`) is **intentionally omitted from the delivered archive**. It contains 214 UNIX symbolic links (e.g., `bin/ls -> busybox`) that do not pack on Windows hosts, plus native target binaries (including the `shellback` backdoor ELF) that may trigger host antivirus. The complete tree is fully reproducible from the retained `Sources/rootfs.squashfs`: `unsquashfs Sources/rootfs.squashfs`.

---

## 1. Executive Summary

This report documents the extraction methodology, structural dissection, and security analysis of the root filesystem (Rootfs) and boot partition of the OWASP IoTGoat firmware across all 8 core filesystem review domains.

Key outcomes of the extraction phase:
- **Boot Partition:** 16 MiB Ext2 filesystem containing GRUB 2 bootloader configurations and Linux Kernel 4.14.95.
- **Root Partition:** 1,246 files, 105 directories, and 214 symbolic links extracted from the compressed SquashFS 4.0 partition.
- **Target OS & Build:** Embedded OpenWrt 18.06.2 `r7676-cddd7b4c77` compiled for `x86/generic` (`i386_pentium4`).

---

## 2. Directory Structure Hierarchy (Directory Structure)

A survey of root directory nodes reveals the standard embedded Linux FHS hierarchy tailored for OpenWrt:

```
extracted_fs/
├── bin/          # Essential system utilities & BusyBox symlinks
├── dev/          # Standard Linux device nodes (console, null, tty, urandom)
├── etc/          # System configuration, centralized UCI files, init scripts, and Dropbear
├── lib/          # Shared dynamic libraries (musl libc, libgcc_s, libubus, libuci)
├── mnt/          # Mount points for temporary peripheral filesystems
├── overlay/      # Writable layer overlay mount point (JFFS2/mini_fo)
├── proc/         # Mount point for kernel procfs pseudo-filesystem
├── rom/          # Read-only base ROM mount reference
├── root/         # Superuser home directory (/root)
├── sbin/         # Administrative system binaries (procd, ubusd, fw3, sysupgrade)
├── sys/          # Mount point for sysfs pseudo-filesystem
├── tmp/          # Writable temporary storage in RAM (tmpfs)
├── usr/          # Userland secondary hierarchy (bin, sbin, lib)
├── var -> tmp    # Symlink pointing to /tmp
└── www/          # LuCI web management application and HTTP document root
```

---

## 3. Detailed Component Inspections (The 8 Mandatory Domains)

### 3.1 Directory Structure
The extracted root filesystem contains **105 directories**. The full directory hierarchy down to level 2 is audited and preserved in `logs/directory_tree.log`.

### 3.2 Startup Scripts
OpenWrt utilizes `procd` as its process supervisor. Services are registered via `/etc/rc.common` scripts and symlinked into `/etc/rc.d/`:
- The complete boot startup ledger is recorded in `logs/services_rc.log`.
- **Key Finding:** Symlink `/etc/rc.d/S95shellback` points to `/etc/init.d/shellback`, auto-starting a proprietary backdoor listener daemon at boot priority 95.

### 3.3 System Configuration
Inspection of `/etc/config/system` and kernel runtime controls in `/etc/sysctl.conf`:
- **Unauthenticated Console Shell:** In `/etc/config/system`, the setting `option ttylogin '0'` disables authentication for local and serial terminals, granting immediate root access without a password!
- **Entropy Generation Disabled:** The setting `option urandom_seed '0'` prevents initial entropy seeding.
- **Kernel Hardening Absent:** `/etc/sysctl.conf` lacks standard Linux network hardening flags.

### 3.4 User & Account Configuration
Inspection of `/etc/passwd` and `/etc/shadow` reveals major credential flaws:

**Account Ledger (`/etc/passwd`):**
```text
root:x:0:0:root:/root:/bin/ash
daemon:*:1:1:daemon:/var:/bin/false
ftp:*:55:55:ftp:/home/ftp:/bin/false
network:*:101:101:network:/var:/bin/false
nobody:*:65534:65534:nobody:/var:/bin/false
dnsmasq:x:453:453:dnsmasq:/var/run/dnsmasq:/bin/false
iotgoatuser:x:1000:1000::/root:/bin/ash
```

**Shadow Hashes (`/etc/shadow`):**
```text
root:$1$Jl7H1VOG$Wgw2F/C.nLNTC.4pwDa4H1:18145:0:99999:7:::
iotgoatuser:$1$79bz0K8z$Ii6Q/if83F1QodGmkb4Ah.:18145:0:99999:7:::
```

#### Credential Vulnerability Analysis:
1. **Deprecated Hashing Scheme:** Both accounts use MD5-crypt (`$1$`), which is highly vulnerable to rapid offline brute-force and dictionary attacks.
2. **Hardcoded Root Password:** Cracked in seconds to `iotgoathardcodedpassword`.
3. **Flawed Privilege Separation:** Account `iotgoatuser` (UID 1000) shares `/root` as its home directory and is assigned a valid login shell (`/bin/ash`).
4. **Weak Secondary Password:** `iotgoatuser` password hash cracked to `7ujMko0vizxv`.

### 3.5 Installed Services
Inventory of active background service daemons:

| Priority | Script Path | Daemon Process | Security Evaluation |
|:---:|:---|:---|:---|
| **S10** | `/etc/init.d/boot` | Init / procd | Rootfs mounts and core setup |
| **S12** | `/etc/init.d/rpcd` | rpcd daemon | OpenWrt RPC daemon on ubus socket |
| **S19** | `/etc/init.d/dropbear` | Dropbear SSH | SSH server; **Root password logins enabled (`RootPasswordAuth 'on'`)** |
| **S19** | `/etc/init.d/firewall` | fw3 / iptables | Stateful packet firewall with permissive rules |
| **S20** | `/etc/init.d/network` | netifd | Bridge and network interface daemon |
| **S50** | `/etc/init.d/uhttpd` | uhttpd webserver | Web server hosting LuCI on ports 80 and 443 |
| **S60** | `/etc/init.d/dnsmasq` | dnsmasq | Local DNS resolver and DHCP daemon |
| **S94** | `/etc/init.d/miniupnpd` | miniupnpd | UPnP IGD; **Unauthenticated dynamic port forwarding risk** |
| **S95** | `/etc/init.d/shellback` | **shellback backdoor** | **High-severity finding: root listener bound to TCP 5515** |

### 3.6 Network Configuration & Firewall
- **WAN Interface:** Configured for DHCP on `eth1`.
- **LAN Interface:** Configured as bridge (`br-lan`) on `eth0`.
- **Residual Developer Artifacts (`network.bak`):** Backup file `/etc/config/network.bak` reveals internal staging network `192.168.99.1/24` and IPv6 gateway `fdca:1:2:3:4::1`.
- **UPnP Configuration Flaw (`/etc/config/upnpd`):** Configured with `option secure_mode 0` and permission rule `Allow all ports`, allowing internal network nodes to punch holes in the WAN firewall dynamically.

### 3.7 Web Interface & CGI Assets
- **HTTP Server:** `uhttpd` serving `/www` on ports 80 and 443.
- **LuCI Architecture:** Lua-based MVC framework.

#### Visual Evidence of Live Web Portal
![LuCI Web Management Interface](../evidence/01_luci_web_interface.png)
- **Custom IoTGoat Controller:** `/usr/lib/lua/luci/controller/iotgoat/iotgoat.lua` defines:
  - `/cgi-bin/luci/admin/iotgoat/cmdinject`: Diagnostics web console.
  - `/cgi-bin/luci/admin/iotgoat/webcmd`: **Vulnerable endpoint piping untrusted user input directly into `io.popen(cmd .. " 2>&1")`, enabling trivial Remote Code Execution (RCE) as root.**
- **Sensitive Database in Web Root:** SQLite database at `/usr/lib/lua/luci/controller/iotgoat/sensordata.db` contains plaintext user names, email addresses (`@gmail.com`, `@us.gov`), and birthdates (dumped in `logs/dump_db.log`).

### 3.8 Executable Binaries Dissection
- **Standard Binaries:** 59 standalone ELF binaries identified in standard PATH directories.
- **Non-Standard Binary:** `/usr/bin/shellback` (4,100 bytes), an x86 32-bit ELF executable stripped of section headers, serving as the backdoor daemon.

---

## 4. Evidence Matrix

| Assessment Domain | File Path | Finding Summary | Supporting Evidence / Log |
|:---|:---|:---|:---|
| **Directory Structure** | `extracted_fs/` | 105 distinct directories | `logs/directory_tree.log` |
| **Startup Scripts** | `/etc/init.d/shellback` | Auto-launching root backdoor service | `logs/services_rc.log` |
| **System Configuration** | `/etc/config/system` | `ttylogin '0'` root shell without password on console | Config file audit |
| **Account Configuration** | `/etc/shadow` | Weak MD5-crypt hashes with cracked defaults | `passwd` & `shadow` inspection |
| **Network Services** | `/etc/config/dropbear` | `RootPasswordAuth 'on'` enabling brute-force | Dropbear config |
| **UPnP Service** | `/etc/config/upnpd` | Insecure mode `secure_mode 0` and full port forward | UPnP config |
| **Web Interface Capture** | `evidence/01_luci_web_interface.png` | Live LuCI web management portal in browser | Visual evidence |
| **Web UI & RCE** | `/usr/lib/lua/luci/controller/iotgoat/iotgoat.lua` | Critical OS Command Injection via `io.popen` | Lua controller source |
| **Sensitive Database** | `/usr/lib/lua/luci/controller/iotgoat/sensordata.db` | Unencrypted PII records in Lua controller directory | `logs/dump_db.log` |
| **Developer Leftovers** | `/etc/config/network.bak` | Exposed staging subnet `192.168.99.1/24` | Backup file audit |
| **Anomalous Binary** | `/usr/bin/shellback` | Stripped x86 32-bit ELF backdoor executable | `file` inspection |

---

## 5. Task B Status & Conclusion
- **Status:** **COMPLETE & VERIFIED**
- All 8 mandated inspection areas have been extracted, audited, and cataloged with exact file references, complete command-output pairings, and verifiable technical evidence.
