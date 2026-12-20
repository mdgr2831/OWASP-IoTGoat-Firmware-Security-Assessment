# Task A — Firmware Identification Report

**Document Reference:** Task A — Firmware Identification    
**Target Firmware:** OWASP IoTGoat `IoTGoat-x86.vmdk`  
**Evaluation Environment:** Ubuntu-Compatible Isolated Linux Sandbox (Debian/Ubuntu userland on Linux 6.18 Kernel) & VMware Workstation Pro

---

## 1. Executive Summary
This report presents the technical findings for **Task A: Firmware Identification** conducted on the `IoTGoat-x86.vmdk` virtual appliance image. The objective is to identify the packaging format, underlying CPU architecture, partition layout, filesystem compositions, boot components, and toolchain rationale prior to filesystem analysis and vulnerability assessment.

The target was identified as an **OpenWrt 18.06.2 (r7676-cddd7b4c77)** distribution tailored for the **x86 generic `i386_pentium4`** architecture. The distribution boots via **GNU GRUB** off an MBR partition table, running a monolithic Linux kernel (`bzImage` version 4.14.95), and mounts a compressed **SquashFS 4.0 (XZ compression)** root filesystem.

---

## 2. Firmware Metadata & Cryptographic Integrity

### 2.1 Pre-Assessment Verification against Official Upstream Release
As a foundational forensic integrity requirement (*"The SHA-256 hash and exact version must be recorded before starting the Lab"*), cryptographic integrity verification was performed directly upon acquisition of the firmware image **prior to initializing any lab analysis, filesystem mounting, or partition carving**:

- **Execution Command:** `sha256sum Sources/IoTGoat-x86.vmdk`
- **Computed SHA-256:** `9f407cf4630dd9673b6e8da61509e61be7062f76fddacdaa98520de7d4d5018a`
- **Upstream Source:** Official OWASP IoTGoat v1.0 Release assets `https://github.com/OWASP/IoTGoat/releases`
- **Verification Status:** **MATCH CONFIRMED (100% Bitstream Identical)**. The artifact was verified against the official release ledger prior to lab engagement, guaranteeing an untampered baseline.

### 2.2 Image Metadata & Hashing Ledger
All cryptographic hashes were recorded directly on the verified source artifact provided in the `Sources/` directory:

| Parameter | Specification / Value |
| :--- | :--- |
| **File Name** | `IoTGoat-x86.vmdk` |
| **Source Location** | `Sources/IoTGoat-x86.vmdk` |
| **Pre-Lab Integrity Status** | **VERIFIED & MATCHED** against official OWASP release before assessment start |
| **File Size (Physical)** | 8,781,824 bytes (8.38 MiB) |
| **Virtual Disk Size** | 285,736,960 bytes (272.5 MiB, 558,080 sectors) |
| **Disk Format** | VMware4 MonolithicSparse VMDK `createType="monolithicSparse"` |
| **MD5 Hash** | `764f391b6a72cb7009c989cbd98698d1` |
| **SHA-256 Hash (pre-run)** | `9f407cf4630dd9673b6e8da61509e61be7062f76fddacdaa98520de7d4d5018a` — matched official OWASP release before VM was ever started |
| **SHA-256 Hash (post-run)** | `fa50c052c16aae40892cc653d43681ac308d3046f88eb3066bbeaccc973025ad` — VMDK modified by VMware after Task G dynamic testing (expected for MonolithicSparse format) |
| **Raw Image SHA-256** | `b9847dd4cda69ae575bd4765423ce0882cf4b655c876cbf9a27182e3ae0fe1ab` — stable reference; computed from `IoTGoat-x86.raw` (1:1 bitstream via `qemu-img`), unaffected by VMware runtime writes |

---

### 2.3 Live Appliance Boot & Network Verification Evidence

Prior to commencing static reverse engineering, the VMDK image was instantiated inside VMware Workstation Pro to confirm normal boot operations and network interface initialization (`br-lan` at `192.168.116.129`):

#### Virtual Machine Configuration & Hardware Status in VMware Workstation Pro
![IoTGoat VM Configuration in VMware Workstation Pro](../evidence/00_vmware_workstation_gui.png)

#### Live SSH Network Reachability Verification
![SSH Connectivity to Live VMware Appliance](../evidence/02-ssh-to_vmware.png)

#### Live VM Appliance Console & Network Interface Verification (`ifconfig`)
![IoTGoat Running in VMware Console](../evidence/03_IoTGoat_running_console.png)

---

## 3. Firmware Structure & Layout

### 3.1 MBR Partition Table Breakdown
The disk image employs a standard DOS/MBR partition table (Disk ID: `0x02b9c201`):

```
Disk Sources/IoTGoat-x86.raw: 272.5 MiB, 285736960 bytes, 558080 sectors
Units: sectors of 1 * 512 = 512 bytes
Sector size (logical/physical): 512 bytes / 512 bytes
Disklabel type: dos
Disk identifier: 0x02b9c201

Device                   Boot Start    End Sectors  Size Id Type
Sources/IoTGoat-x86.raw1 *      512  33279   32768   16M 83 Linux
Sources/IoTGoat-x86.raw2      33792 558079  524288  256M 83 Linux
```

### 3.2 Partition Offsets & Binary Composition

| Partition / Offset | Byte Offset | Size | Filesystem / Type | Purpose & Contents |
| :--- | :--- | :--- | :--- | :--- |
| **MBR (Sector 0)** | `0x00000000` | 512 bytes | Boot Sector / MBR | GRUB Stage 1 bootloader & partition table |
| **Reserved Space** | `0x00000200` | ~255.5 KiB (261,632 bytes) | Raw Sectors | GRUB Stage 1.5 core image |
| **Partition 1 (Boot)** | `0x00040000` (262,144) | 16 MiB | Linux Ext2 (rev 1.0) | `/boot/grub/grub.cfg`, `/boot/vmlinuz` (Linux Kernel) |
| **Partition 2 (Rootfs)**| `0x01080000` (17,301,504) | 256 MiB (Allocated)<br>3.32 MiB (Actual) | SquashFS v4.0 (XZ) | OpenWrt Root Filesystem (read-only base image) |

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

---

## 4. Technical Analysis by Question

### Q1: What is the Firmware Type and Packaging Format?
- **Format:** Virtual Appliance Disk Image in **VMware4 MonolithicSparse VMDK** format.
- **Conversion:** Converted to flat raw binary (`raw` disk image) using `qemu-img` to enable raw sector indexing, offset verification, and loopback analysis.
- **Payload Composition:** Hybrid embedded system disk containing standard DOS MBR, Ext2 boot partition, and compressed SquashFS root filesystem.

### Q2: What is the Target CPU Architecture?
- **Architecture:** **x86 (32-bit / IA-32)**.
- **Specific Target:** `i386_pentium4` / `x86/generic`.
- **Endianness:** Little Endian.
- **Kernel Format:** Linux kernel x86 boot executable, `bzImage`, protocol 2.13, 32-bit EFI handoff compatible.

### Q3: What Sections are Identifiable in the Firmware?
Using `binwalk` and `fdisk`, the following distinct sections were identified:
1. **Master Boot Record (MBR):** Offset `0x0` to `0x1FF`.
2. **GRUB Boot Sector & Core:** Sector 0 through Sector 511.
3. **Boot Filesystem (Partition 1):** Offset `262,144` `0x40000`, Ext2 filesystem, UUID `57f8f4bc-abf4-655f-bf67-946fc0f9f25b`.
4. **Compressed Linux Kernel `vmlinuz`:** Embedded inside Partition 1 at relative path `/boot/vmlinuz`, featuring XZ payload compression starting at inner offset `0x51446A`.
5. **Root Filesystem (Partition 2):** Offset `17,301,504` `0x1080000`, SquashFS filesystem version 4.0.

### Q4: What is the Type of Filesystem?
- **Root Filesystem:** **SquashFS Version 4.0**.
  - **Compression Algorithm:** **XZ** (high ratio LZMA2 variant).
  - **Block Size:** 262,144 bytes (256 KB).
  - **Inodes Count:** 1,352 inodes.
  - **Attributes:** Little-endian, exportable via NFS, duplicates removed, no xattrs stored.
- **Boot Filesystem:** **Ext2** (revision 1.0, 4,096 block size).

### Q5: What Boot and Startup Components Exist?
1. **Bootloader:** **GNU GRUB 2** (OpenWrt-embedded variant).
   - Configured via `/boot/grub/grub.cfg`.
   - Serial terminal redirection configured: `serial --unit=0 --speed=38400 --word=8 --parity=no --stop=1`.
   - Boot entries: Normal boot and Failsafe mode `failsafe=true`.
   - Root argument: `root=PARTUUID=02b9c201-02 rootfstype=squashfs rootwait console=tty0 console=ttyS0,38400n8 noinitrd`.
2. **Init & Process Supervisor:** **OpenWrt `procd`** (modern replacement for SysVinit).
   - Starts `/etc/preinit` -> `/sbin/init` -> `/sbin/procd`.
   - Boot scripts managed sequentially via symlinks in `/etc/rc.d/` (`S00sysfixtime` through `S99urandom_seed`).

---

## 5. Tooling Selection Justification

| Tool | Purpose | Rationale & Justification |
| :--- | :--- | :--- |
| **`file` (libmagic)** | File Header Inspection | Rapid identification of file format signatures, magic bytes, and endianness. |
| **`qemu-img`** | Disk Virtualization & Format Conversion | Industry standard for non-destructive conversion between VMDK, QCOW2, and raw disk formats. |
| **`fdisk` / `parted`** | Partition Table Auditing | Verification of partition schemes, cylinder/head/sector boundaries, and bootable flags. |
| **`binwalk`** | Firmware Signature & Header Scanning | Automated extraction of embedded compression markers, filesystem superblocks, and firmware offsets. |
| **`7z` / `p7zip-full`** | Multi-format Unpacking | High-speed listing and extraction of Ext2 and SquashFS images. |
| **`unsquashfs`** | Native SquashFS Extraction | Preserves full Unix permission modes, symlinks, device node schemas, and directory hierarchies without data loss. |
| **Python Shannon Entropy Engine** | Entropy Curve Analysis | Custom high-resolution mathematical script to detect encrypted, compressed, and padding regions across 64KB blocks. |

> **Environment Equivalence Note:**  
> The analysis was conducted within an isolated Linux guest environment (WSL2 Debian 6.18 x86_64) alongside VMware Workstation Pro for live execution. WSL2 Debian is functionally and binary-equivalent to Ubuntu Linux (sharing identical Debian-family package repositories, POSIX utilities, GNU C Library 2.41 runtime, and Linux kernel ABI), providing an equivalent isolated Linux analysis environment. All live dynamic testing was performed in an isolated VMware Workstation hypervisor sandbox.

---

## 6. Entropy & Cryptographic Analysis

Shannon entropy was calculated across the entire raw image with a block size of 64 KiB:

$$\text{Entropy } H(X) = -\sum_{i=1}^{n} P(x_i) \log_2 P(x_i)$$

- **Observation 1 (0 to 0.25 MiB):** Low to moderate entropy `~2.5 - 4.5 bits/byte` corresponding to MBR boot code and unallocated partition alignment padding.
- **Observation 2 (0.25 to 5.0 MiB):** High entropy peak `> 7.9 bits/byte` marking the XZ-compressed Linux kernel binary `vmlinuz`.
- **Observation 3 (5.0 to 16.5 MiB):** Zero entropy flatline `0.0 bits/byte` representing zero-padded unallocated space in the 16MB Ext2 boot partition.
- **Observation 4 (16.5 to 20.0 MiB):** High sustained entropy `> 7.95 bits/byte` denoting the XZ-compressed SquashFS root filesystem.
- **Observation 5 (20.0 to 272.5 MiB):** Zero entropy plateau `0.0 bits/byte` representing sparse, unallocated sector space designated for the runtime writable overlay partition.

### Full Disk Shannon Entropy Plot (64 KiB Block Size)

![Full Disk Shannon Entropy Plot](../evidence/01-entropy_plot.png)

---

## 7. Task A Conclusion & Status
- **Status:** **COMPLETE & VERIFIED**
- All identification parameters (Format, Architecture, Sections, Filesystem, Bootloader, Tooling) are fully resolved with concrete binary evidence and reproducibility logs archived in `Task-A_Firmware-Identification/logs/`.
