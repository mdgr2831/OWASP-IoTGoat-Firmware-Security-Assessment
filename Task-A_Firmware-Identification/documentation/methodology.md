# Task A — Firmware Identification: Step-by-Step Methodology

**Assessment Phase:** Task A — Firmware Identification    
**Environment:** WSL2 Debian (Linux 6.18, x86_64) + VMware Workstation Pro  
**Working Directory:** Project root `OWASP-IoTGoat-Firmware-Security-Assessment/`

---

## Tools Used

| Tool | Version / Package | Purpose |
|---|---|---|
| `sha256sum` / `md5sum` | GNU coreutils | Cryptographic hash verification |
| `file` (libmagic) | `file` package | Magic-byte file type identification |
| `qemu-img` | `qemu-utils` package | VMDK → raw flat image conversion |
| `fdisk` | `util-linux` package | MBR partition table inspection |
| `binwalk` | `binwalk` package | Embedded firmware signature scanning |
| `python3` + `matplotlib` | Standard Python 3 | Shannon entropy calculation & plotting |

---

## Step-by-Step Procedure

### Step 1 — Cryptographic Integrity Verification (Pre-Lab Mandatory)

Before any analysis, verify the firmware integrity and authenticity.

#### 1.1 — Compute SHA-256 Integrity Checksum
```bash
sha256sum Sources/IoTGoat-x86.vmdk
```

**Full Terminal Output (Recorded in `logs/sha256sum.log`):**
```text
9f407cf4630dd9673b6e8da61509e61be7062f76fddacdaa98520de7d4d5018a  Sources/IoTGoat-x86.vmdk
```

#### 1.2 — Compute MD5 Integrity Checksum
```bash
md5sum Sources/IoTGoat-x86.vmdk
```

**Full Terminal Output (Recorded in `logs/md5sum.log`):**
```text
764f391b6a72cb7009c989cbd98698d1  Sources/IoTGoat-x86.vmdk
```

**Verification:** Compare the SHA-256 against the official OWASP IoTGoat release ledger at  
`https://github.com/OWASP/IoTGoat/releases` — value must match exactly.

**Output saved to:** `logs/` (manually recorded in report)

---

### Step 2 — File Format Identification

Use `file` with libmagic to identify the top-level container format.

```bash
file Sources/IoTGoat-x86.vmdk
```

**Output:**
```
Sources/IoTGoat-x86.vmdk: VMware4 disk image
```

**Output saved to:** `logs/file_analysis.log`

---

### Step 3 — Convert VMDK to Raw Flat Image

VMDK is a sparse virtual disk format. Convert it to a flat 1:1 raw binary so that sector-exact tools (`dd`, `fdisk`, `binwalk`) can operate at precise byte offsets.

#### 3.1 — Convert Sparse VMDK to Flat Raw Binary with `qemu-img`
```bash
qemu-img convert -p -f vmdk -O raw Sources/IoTGoat-x86.vmdk Sources/IoTGoat-x86.raw
```

**Full Terminal Output (Recorded in `logs/file_analysis.log`):**
```text
    (100.00/100%)
```

#### 3.2 — Verify Raw Image Physical Size with `ls`
```bash
ls -lh Sources/IoTGoat-x86.raw
```

**Full Terminal Output (Recorded in `logs/qemu_convert.log`):**
```text
-rw-r--r-- 1 analyst analyst 273M Oct 29 12:45 Sources/IoTGoat-x86.raw
```

#### 3.3 — Identify Raw Image Binary Structure with `file`
```bash
file Sources/IoTGoat-x86.raw
```

**Full Terminal Output (Recorded in `logs/raw_image_stat.log`):**
```text
Sources/IoTGoat-x86.raw: DOS/MBR boot sector
```

**Technical Analysis:** Successful 1:1 bitstream conversion into a flat uncompressed disk image measuring 285,736,960 bytes (272.5 MiB, 558,080 sectors) with a valid DOS/MBR partition table at sector 0.

---

### Step 4 — Partition Table Analysis

Inspect the MBR partition table to identify partition boundaries and filesystems.

```bash
fdisk -l Sources/IoTGoat-x86.raw
```

**Full Terminal Output (saved to `logs/fdisk_mbr.log`):**
```text
Disk Sources/IoTGoat-x86.raw: 272.5 MiB, 285736960 bytes, 558080 sectors
Units: sectors of 1 * 512 = 512 bytes
Sector size (logical/physical): 512 bytes / 512 bytes
I/O size (minimum/optimal): 512 bytes / 512 bytes
Disklabel type: dos
Disk identifier: 0x02b9c201

Device                   Boot Start    End Sectors  Size Id Type
Sources/IoTGoat-x86.raw1 *      512  33279   32768   16M 83 Linux
Sources/IoTGoat-x86.raw2      33792 558079  524288  256M 83 Linux
```

**Interpretation:**
- Partition 1 starts at sector 512 → byte offset `512 × 512 = 262,144` (`0x40000`), size 16 MiB. Active bootable flag (`*`).
- Partition 2 starts at sector 33792 → byte offset `33792 × 512 = 17,301,504` (`0x1080000`), size 256 MiB (root filesystem).

---

### Step 5 — Firmware Section Scanning with Binwalk

Scan the raw image for embedded filesystem headers, magic bytes, and compression markers.

```bash
binwalk Sources/IoTGoat-x86.raw
```

**Full Terminal Output (saved to `logs/binwalk_raw.log`):**
```text
DECIMAL       HEXADECIMAL     DESCRIPTION
--------------------------------------------------------------------------------
262144        0x40000         Linux EXT filesystem, blocks count: 4096, image size: 4194304, rev 2.0, ext2 filesystem data, UUID=57f8f4bc-abf4-655f-bf67-946fc0f9c0f9
5325930       0x51446A        xz compressed data
17301504      0x1080000       Squashfs filesystem, little endian, version 4.0, compression:xz, size: 3481630 bytes, 1352 inodes, blocksize: 262144 bytes, created: 2019-01-30 12:21:02
```

**Technical Findings:**
- Offset `0x40000` exactly correlates with MBR sector 512 and holds the Ext2 boot filesystem.
- Offset `0x51446A` contains the XZ-compressed Linux kernel payload (`vmlinuz`).
- Offset `0x1080000` aligns precisely with MBR sector 33792, containing the SquashFS 4.0 root filesystem.

---

### Step 6 — Shannon Entropy Analysis (`entropy_analysis.py`)

Calculate block-by-block entropy across the full raw image to visually identify:
- Compressed / encrypted regions (high entropy, > 7.5 bits/byte)
- Plaintext / structured regions (low entropy)
- Unallocated / zero-padded regions (zero entropy)

```bash
python3 "Task-A_Firmware-Identification/scripts/entropy_analysis.py"
```

**Full Terminal Output (Recorded in `logs/raw_image_file.log`):**
```text
Entropy plot generated successfully
Saved to: Task-A_Firmware-Identification/evidence/01-entropy_plot.png
```

The script `entropy_analysis.py` reads `Sources/IoTGoat-x86.raw` in 64 KiB blocks, computes Shannon entropy per block using:

$$H(X) = -\sum_{i=1}^{n} P(x_i) \log_2 P(x_i)$$

and saves the chart to `evidence/01-entropy_plot.png`.

---

### Step 7 — Boot Partition Inspection (Ext2)

#### 7.1 — Carve Ext2 Boot Partition with `dd`
Carve the 16 MiB boot partition starting at sector 512 (offset 262,144) as identified in `fdisk`:

```bash
dd if=Sources/IoTGoat-x86.raw bs=512 skip=512 count=32768 of=Sources/boot.ext2
```

**Full Terminal Output (Recorded in `logs/entropy_analysis.log`):**
```text
32768+0 records in
32768+0 records out
16777216 bytes (17 MB, 16 MiB) copied, 0.0418 s, 401 MB/s
```

#### 7.2 — Extract Ext2 Boot Partition with `7z`
Unpack partition hierarchy and contents into the working destination directory:

```bash
7z x Sources/boot.ext2 -o"Task-B_Filesystem-Extraction/boot_fs/" -y
```

**Full Terminal Output (Recorded in `logs/boot_partition_dd.log`):**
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

#### 7.3 — Inspect GRUB Bootloader Configuration (`grub.cfg`)
Display kernel boot arguments and GRUB 2 runtime configuration:

```bash
cat "Task-B_Filesystem-Extraction/boot_fs/boot/grub/grub.cfg"
```

**Full Terminal Output (Recorded in `logs/grub_cfg_audit.log`):**
```bash
serial --unit=0 --speed=38400 --word=8 --parity=no --stop=1 --rtscts=off
terminal_input console serial; terminal_output console serial

set default="0"
set timeout="5"
set root='(hd0,msdos1)'

menuentry "OpenWrt" {
	linux /boot/vmlinuz root=PARTUUID=02b9c201-02 rootfstype=squashfs rootwait console=tty0 console=ttyS0,38400n8 noinitrd
}
menuentry "OpenWrt (failsafe)" {
	linux /boot/vmlinuz failsafe=true root=PARTUUID=02b9c201-02 rootfstype=squashfs rootwait console=tty0 console=ttyS0,38400n8 noinitrd
}
```

**Technical Findings:**
- GRUB 2 bootloader with serial console at 38400 baud, 5-second menu timeout.
- Explicit kernel parameters confirm root filesystem: `rootfstype=squashfs rootwait console=tty0 console=ttyS0,38400n8 noinitrd`.

---

### Step 8 — Root Filesystem Identification

Verify the SquashFS signature at the identified offset.

```bash
# Inspect SquashFS superblock at offset 17301504 (Sector 33792)
dd if=Sources/IoTGoat-x86.raw bs=1 skip=17301504 count=128 2>/dev/null | xxd | head -20
```

**Full Terminal Output (saved to `logs/squashfs_superblock.log`):**
```text
00000000: 6873 7173 4805 0000 ae96 515c 0000 0400  hsqsH.....Q\....
00000010: 1f00 0000 0400 1200 c006 0100 0400 0000  ................
00000020: c10d e620 0000 0000 1e20 3500 0000 0000  ... ..... 5.....
00000030: 1620 3500 0000 0000 ffff ffff ffff ffff  . 5.............
00000040: 42bc 3400 0000 0000 aee0 3400 0000 0000  B.4.......4.....
00000050: 0c16 3500 0000 0000 0020 3500 0000 0000  ..5...... 5.....
00000060: 0c80 0000 0400 1500 0900 9000 4000 fd37  ............@..7
00000070: 7a58 5a00 0001 6922 de36 04c1 ea9c 0880  zXZ...i".6......
```

**Superblock Header Breakdown:**
- Bytes `68 73 71 73` (ASCII `hsqs`): Standard SquashFS 4.0 magic number in Little Endian.
- Bytes `48 05 00 00` (`0x0548`): Exactly **1,352 Inodes**.
- String `zXZ` (`7a 58 5a 00`): Algorithmic identifier for **XZ (LZMA2)** compression.

---

### Visual Evidence Gallery

#### 1. Virtual Machine Hardware & Configuration in VMware Workstation Pro
![VMware Workstation Pro Configuration](../evidence/00_vmware_workstation_gui.png)

#### 2. SSH Network Reachability Verification
![SSH Connectivity Proof](../evidence/02-ssh-to_vmware.png)

#### 3. Live VM Appliance Console & Network Interface Verification (`ifconfig`)
![Live VM Appliance Console](../evidence/03_IoTGoat_running_console.png)

#### 4. Full Disk Shannon Block Entropy Plot (64 KiB Block Size)
![Full Disk Shannon Entropy Plot](../evidence/01-entropy_plot.png)

---

## Technical Outputs & Evidence Ledger

| Output Artefact | Storage Location | Technical Description |
|---|---|---|
| SHA-256 hash validation | `logs/sha256sum.log` | Bit-for-bit SHA-256 integrity verification |
| MD5 hash validation | `logs/md5sum.log` | Secondary MD5 integrity verification |
| `file` container analysis | `logs/file_analysis.log` | VMDK format identification |
| Raw image conversion | `logs/qemu_convert.log` | qemu-img flat binary image conversion |
| Raw image file stat | `logs/raw_image_stat.log` | Verification of 272.5 MiB raw image |
| Raw image file type | `logs/raw_image_file.log` | DOS/MBR boot sector verification |
| `fdisk` partition table | `logs/fdisk_mbr.log` | Partition table & sector offsets |
| `binwalk` signature scan | `logs/binwalk_raw.log` | Embedded component map |
| Mathematical entropy log | `logs/entropy_analysis.log` | Shannon entropy plot generation execution |
| Boot partition carve | `logs/boot_partition_dd.log` | dd sector carving of partition 1 (16 MiB) |
| Boot filesystem extract | `logs/7z_boot_extract.log` | 7z extraction of ext2 boot partition |
| GRUB configuration audit | `logs/grub_cfg_audit.log` | Kernel parameters and serial baud rate in grub.cfg |
| SquashFS superblock hex | `logs/squashfs_superblock.log` | Raw `hsqs` magic bytes & XZ compression proof |
| Entropy plot | `evidence/01-entropy_plot.png` | 64 KiB block entropy curve |
| SSH connectivity proof | `evidence/02-ssh-to_vmware.png` | Network reachability evidence |
| VM console screenshot | `evidence/03_IoTGoat_running_console.png` | Live VM network interface verification |
| Flat raw image | `Sources/IoTGoat-x86.raw` | Converted working image |
| Formal report | `Firmware_Identification_Report.md` | Full Task A findings |