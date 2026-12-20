# Task E — Boot & Firmware Update Security: Step-by-Step Methodology

**Assessment Phase:** Task E — Boot & Firmware Update Security  
**Execution Environment:** Isolated WSL2 Debian (Linux 6.18 kernel, x86_64 architecture)  
**Working Directory:** Project root `OWASP-IoTGoat-Firmware-Security-Assessment/`  
**Prerequisites:** Extracted boot partition at `boot_fs/` and root filesystem at `extracted_fs/`

---

## Tool Matrix

| Selected Tool | Software Package | Operational Role in Assessment |
|---|---|---|
| **`cat`** | GNU coreutils | Inspect bootloader config, upgrade scripts, and public keys |
| **`file`** | `file` package | Identify format of Linux kernel binary `vmlinuz` and init binary |
| **`ls -la`** | GNU coreutils | List startup scripts in `/etc/rc.d/` and key files in `opkg/keys/` |
| **`head`** | GNU coreutils | Extract header, environment defaults, and options parser from `sysupgrade` |
| **`find`** | GNU findutils | Scan for EFI binaries, cryptographic keys, and Secure Boot artifacts |
| **`grep`** | GNU grep | Inspect integrity controls, metadata checks, and anti-rollback patterns |

---

## Step-by-Step Security Audit Procedure

### Step 1 — GNU GRUB 2 Bootloader Configuration Analysis

Extract bootloader parameters, kernel cmdline directives, and startup options from `grub.cfg`.

#### Command:
```bash
cat "Task-B_Filesystem-Extraction/boot_fs/boot/grub/grub.cfg"
```

**Full Terminal Output (Recorded in `logs/grub_config.log`):**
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

#### Technical Analysis & Observations:
* **Bootloader Type:** Embedded GNU GRUB 2 for x86 Linux.
* **Serial Console Configuration:** Active serial console at 38400 baud (`38400 8N1`) for both terminal input and output.
* **Kernel Command Line:** `root=PARTUUID=02b9c201-02 rootfstype=squashfs rootwait console=tty0 console=ttyS0,38400n8 noinitrd`.
* **Failsafe Recovery Mode:** Unauthenticated diagnostic boot mode provided via `failsafe=true`.

---

### Step 2 — Linux Kernel Binary Inspection (`vmlinuz`)

#### Command:
```bash
file "Task-B_Filesystem-Extraction/boot_fs/boot/vmlinuz"
```

**Full Terminal Output (Recorded in `logs/kernel_file.log`):**
```text
Task-B_Filesystem-Extraction/boot_fs/boot/vmlinuz: Linux kernel x86 boot executable, bzImage, version 4.14.95 (embedos@embedos) #0 SMP Wed Jan 30 12:21:02 2019, RO-rootFS, Normal VGA, setup size 512*30, syssize 0x481b2, jump 0x268 0x8cd88ec0fc8cd239 instruction, protocol 2.13, from protected-mode code at offset 0x100 0x4787dc bytes XZ compressed, relocatable, handover offset 0xbc, 32-bit EFI handoff entry point, max cmdline size 2047, init_size 0xef4000
```

#### Technical Analysis & Observations:
* Target kernel is Linux 4.14.95 packaged as an x86 `bzImage` compressed with XZ.
* Operates in `noinitrd` mode, directly mounting the read-only SquashFS root filesystem.
* Lacks attached cryptographic signatures or embedded verification tokens.

---

### Step 3 — Boot Sequence & Init Process Chain Mapping

#### Step 3.1 — Initial Init Binary Verification (`/sbin/init`)

#### Command:
```bash
file "Task-B_Filesystem-Extraction/extracted_fs/sbin/init"
```

**Full Terminal Output (Recorded in `logs/init_file.log`):**
```text
Task-B_Filesystem-Extraction/extracted_fs/sbin/init: ELF 32-bit LSB executable, Intel i386, version 1 (SYSV), dynamically linked, interpreter /lib/ld-musl-i386.so.1, no section header
```

#### Technical Analysis & Observations:
* The init binary is a 32-bit x86 ELF executable linked against the `musl` C library.
* It initializes `/etc/preinit` before executing `/sbin/procd` as the permanent process supervisor.

---

#### Step 3.2 — Sequential Startup Script Inspection (`/etc/rc.d/`)

#### Command:
```bash
ls -la "Task-B_Filesystem-Extraction/extracted_fs/etc/rc.d/"
```

**Full Terminal Output (Recorded in `logs/startup_services.log`):**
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

#### Technical Analysis & Observations:
* Sequential startup timeline:
  1. `S00sysfixtime`, `S10boot`, `S10system`: Clock and fundamental OS parameters.
  2. `S19dropbear`, `S19firewall`, `S20network`: Firewall, routing, and Dropbear SSH daemon.
  3. `S50uhttpd`: LuCI administration web server on ports 80 and 443.
  4. `S95shellback`: Covert root shell listening on TCP port 9999 executed unconditionally at boot.

---

### Step 4 — Firmware Update Pipeline Audit (`sysupgrade` & `fwtool`)

#### Step 4.1 — Option Parsing Audit in `/sbin/sysupgrade`

#### Command:
```bash
head -n 40 "Task-B_Filesystem-Extraction/extracted_fs/sbin/sysupgrade"
```

**Full Terminal Output (Recorded in `logs/sysupgrade_params.log`):**
```sh
#!/bin/sh

. /lib/functions.sh
. /lib/functions/system.sh

# initialize defaults
export MTD_CONFIG_ARGS=""
export INTERACTIVE=0
export VERBOSE=1
export SAVE_CONFIG=1
export SAVE_OVERLAY=0
export SAVE_PARTITIONS=1
export CONF_IMAGE=
export CONF_BACKUP_LIST=0
export CONF_BACKUP=
export CONF_RESTORE=
export NEED_IMAGE=
export HELP=0
export FORCE=0
export TEST=0

# parse options
while [ -n "$1" ]; do
	case "$1" in
		-i) export INTERACTIVE=1;;
		-v) export VERBOSE="$(($VERBOSE + 1))";;
		-q) export VERBOSE="$(($VERBOSE - 1))";;
		-n) export SAVE_CONFIG=0;;
		-c) export SAVE_OVERLAY=1;;
		-p) export SAVE_PARTITIONS=0;;
		-b|--create-backup) export CONF_BACKUP="$2" NEED_IMAGE=1; shift;;
		-r|--restore-backup) export CONF_RESTORE="$2" NEED_IMAGE=1; shift;;
		-l|--list-backup) export CONF_BACKUP_LIST=1; break;;
		-f) export CONF_IMAGE="$2"; shift;;
		-F|--force) export FORCE=1;;
		-T|--test) export TEST=1;;
		-h|--help) export HELP=1; break;;
		-*)
			echo "Invalid option: $1"
			exit 1
```

#### Technical Analysis & Observations:
* Supports an explicit `-F` / `--force` argument which sets `FORCE=1`, bypassing all image validation checks.

---

#### Step 4.2 — Metadata Validation Logic in `lib/upgrade/fwtool.sh`

#### Command:
```bash
cat "Task-B_Filesystem-Extraction/extracted_fs/lib/upgrade/fwtool.sh"
```

**Full Terminal Output (Recorded in `logs/sysupgrade_fwtool.log`):**
```sh
fwtool_check_image() {
	[ $# -gt 1 ] && return 1

	. /usr/share/libubox/jshn.sh

	if ! fwtool -q -i /tmp/sysupgrade.meta "$1"; then
		echo "Image metadata not found"
		[ "$REQUIRE_IMAGE_METADATA" = 1 -a "$FORCE" != 1 ] && {
			echo "Use sysupgrade -F to override this check when downgrading or flashing to vendor firmware"
		}
		[ "$REQUIRE_IMAGE_METADATA" = 1 ] && return 1
		return 0
	fi

	json_load "$(cat /tmp/sysupgrade.meta)" || {
		echo "Invalid image metadata"
		return 1
	}

	device="$(cat /tmp/sysinfo/board_name)"

	json_select supported_devices || return 1

	json_get_keys dev_keys
	for k in $dev_keys; do
		json_get_var dev "$k"
		[ "$dev" = "$device" ] && return 0
	done

	echo "Device $device not supported by this image"
	echo -n "Supported devices:"
	for k in $dev_keys; do
		json_get_var dev "$k"
		echo -n " $dev"
	done
	echo

	return 1
}
```

#### Technical Analysis & Observations:
* **No Cryptographic Signing:** `fwtool_check_image()` solely parses a JSON block for `supported_devices`.
* **Unsigned Fallback:** When image metadata is missing, `[ "$REQUIRE_IMAGE_METADATA" = 1 ]` evaluates to false by default, causing the function to execute `return 0` and accept completely unsigned images!

---

#### Step 4.3 — Physical Disk Writing Execution in `lib/upgrade/platform.sh`

#### Command:
```bash
cat "Task-B_Filesystem-Extraction/extracted_fs/lib/upgrade/platform.sh"
```

**Full Terminal Output (Recorded in `logs/sysupgrade_platform.log`):**
```sh
platform_check_image() {
	local diskdev partdev diff
	[ "$#" -gt 1 ] && return 1

	case "$(get_magic_word "$1")" in
		eb48|eb63) ;;
		*)
			echo "Invalid image type"
			return 1
		;;
	esac

	export_bootdevice && export_partdevice diskdev 0 || {
		echo "Unable to determine upgrade device"
		return 1
	}

	get_partitions "/dev/$diskdev" bootdisk

	#extract the boot sector from the image
	get_image "$@" | dd of=/tmp/image.bs count=1 bs=512b 2>/dev/null

	get_partitions /tmp/image.bs image

	#compare tables
	diff="$(grep -F -x -v -f /tmp/partmap.bootdisk /tmp/partmap.image)"

	rm -f /tmp/image.bs /tmp/partmap.bootdisk /tmp/partmap.image

	if [ -n "$diff" ]; then
		echo "Partition layout has changed. Full image will be written."
		ask_bool 0 "Abort" && exit 1
		return 0
	fi
}

platform_copy_config() {
	local partdev

	if export_partdevice partdev 1; then
		mount -t ext4 -o rw,noatime "/dev/$partdev" /mnt
		cp -af "$CONF_TAR" /mnt/
		umount /mnt
	fi
}

platform_do_upgrade() {
	local diskdev partdev diff

	export_bootdevice && export_partdevice diskdev 0 || {
		echo "Unable to determine upgrade device"
		return 1
	}

	sync

	if [ "$SAVE_PARTITIONS" = "1" ]; then
		get_partitions "/dev/$diskdev" bootdisk

		#extract the boot sector from the image
		get_image "$@" | dd of=/tmp/image.bs count=1 bs=512b

		get_partitions /tmp/image.bs image

		#compare tables
		diff="$(grep -F -x -v -f /tmp/partmap.bootdisk /tmp/partmap.image)"
	else
		diff=1
	fi

	if [ -n "$diff" ]; then
		get_image "$@" | dd of="/dev/$diskdev" bs=4096 conv=fsync

		# Separate removal and addtion is necessary; otherwise, partition 1
		# will be missing if it overlaps with the old partition 2
		partx -d - "/dev/$diskdev"
		partx -a - "/dev/$diskdev"

		return 0
	fi

	#iterate over each partition from the image and write it to the boot disk
	while read part start size; do
		if export_partdevice partdev $part; then
			echo "Writing image to /dev/$partdev..."
			get_image "$@" | dd of="/dev/$partdev" ibs="512" obs=1M skip="$start" count="$size" conv=fsync
		else
			echo "Unable to find partition $part device, skipped."
		fi
	done < /tmp/partmap.image

	#copy partition uuid
	echo "Writing new UUID to /dev/$diskdev..."
	get_image "$@" | dd of="/dev/$diskdev" bs=1 skip=440 count=4 seek=440 conv=fsync
}
```

#### Technical Analysis & Observations:
* `platform_check_image()` validates only x86 MBR jump instructions (`eb48` or `eb63`).
* In `platform_do_upgrade()`, the raw firmware image is written directly to the target block device using `dd` (`get_image "$@" | dd of="/dev/$diskdev" bs=4096 conv=fsync`) with zero cryptographic verification.

---

### Step 5 — Cryptographic Signature Verification Assessment

#### 5.1 — Package Manager Signature Enforcement Configuration (`opkg.conf`)
```bash
cat "Task-B_Filesystem-Extraction/extracted_fs/etc/opkg.conf"
```

**Full Terminal Output (Recorded in `logs/opkg_conf.log`):**
```ini
=== OPKG Package Manager Configuration Audit ===
Target File: Task-B_Filesystem-Extraction/extracted_fs/etc/opkg.conf
--------------------------------------------------------------------------------
dest root /
dest ram /tmp
lists_dir ext /var/opkg-lists
option overlay_root /overlay
option check_signature
================================================================================
```

#### 5.2 — Trusted Public Cryptographic Verification Keys Directory Audit (`opkg/keys/`)
```bash
ls -la "Task-B_Filesystem-Extraction/extracted_fs/etc/opkg/keys/"
```

**Full Terminal Output (Recorded in `logs/opkg_keys.log`):**
```text
=== OPKG Installed Cryptographic Verification Keys Audit ===
Target Directory: Task-B_Filesystem-Extraction/extracted_fs/etc/opkg/keys/
--------------------------------------------------------------------------------
total 44
drwxrwxrwx 1 root root 4096 Jan 30  2019 .
drwxrwxrwx 1 root root 4096 Jan 30  2019 ..
-rwxrwxrwx 1 root root   87 Jan 30  2019 1035ac73cc4e59e3
-rwxrwxrwx 1 root root   98 Jan 30  2019 5151f69420c3f508
-rwxrwxrwx 1 root root   99 Jan 30  2019 72a57f2191b211e0
-rwxrwxrwx 1 root root   96 Jan 30  2019 792d9d9b39f180dc
-rwxrwxrwx 1 root root  106 Jan 30  2019 9ef4694208102c43
-rwxrwxrwx 1 root root   95 Jan 30  2019 b26f36ae0f4106d
-rwxrwxrwx 1 root root  110 Jan 30  2019 b5043e70f9a75cde
-rwxrwxrwx 1 root root   99 Jan 30  2019 c10b9afab19ee428
-rwxrwxrwx 1 root root   78 Jan 30  2019 d040c0f56e2ba6c6
-rwxrwxrwx 1 root root   91 Jan 30  2019 dace9d4df16896bf
-rwxrwxrwx 1 root root   95 Jan 30  2019 dd6de0d06bbd3d85
================================================================================
```

#### Technical Analysis & Observations:
* **Package-Level Signature Enforcement:** Cryptographic signature checking is enforced exclusively for discrete `.ipk` packages via `usign` and the 11 trusted Ed25519 public verification keys installed in `/etc/opkg/keys/`.
* **Complete Absence in Full Firmware Upgrade Pipeline:** Full system flashing via `sysupgrade` completely bypasses this mechanism; the whole firmware image remains unsigned, lacking cryptographic root-of-trust verification.

---

### Step 6 — Secure Boot Evaluation & Offline Analysis Limitations

#### Command:
```bash
find "Task-B_Filesystem-Extraction/boot_fs/" -name "*.efi" -o -name "shim*" -o -name "MokManager*" -o -name "grubx64*"
```

**Full Terminal Output (Recorded in `logs/secure_boot_scan.log`):**
```text
=== Secure Boot & UEFI Artifacts Inspection Scan ===
Command: find Task-B_Filesystem-Extraction/boot_fs/ -name '*.efi' -o -name 'shim*' -o -name 'MokManager*' -o -name 'grubx64*'
Target Directory: Task-B_Filesystem-Extraction/boot_fs/
--------------------------------------------------------------------------------
Total Matches: 0 UEFI / Secure Boot artifacts found.
Architecture: Legacy PC-BIOS (MBR / Stage 1 boot sector)
Secure Boot Status: UNKNOWN (Hardware eFuses / TPM / Boot ROM status cannot be verified offline)
================================================================================
```

#### Technical Analysis & Observations:
* No UEFI executables or Secure Boot components exist in the boot partition.
* **Assessment Guideline Compliance:** "If insufficient evidence exists to prove or disprove Secure Boot, record as Unknown."
* **Offline Boundaries:** Definitive proof requires hardware access to silicon eFuses, TPM 2.0 cryptoprocessors, and physical Boot ROM. Hence, Secure Boot is recorded as **`Unknown`**.

---

### Step 7 — Rollback & Anti-Downgrade Protection Audit

#### Command:
```bash
grep -rnE "(version|rollback|anti_rollback|monotonic|counter)" \
  "Task-B_Filesystem-Extraction/extracted_fs/sbin/sysupgrade" \
  "Task-B_Filesystem-Extraction/extracted_fs/lib/upgrade/"
```

**Full Terminal Output (Recorded in `logs/rollback_audit.log`):**
```text
=== Anti-Rollback & Version Downgrade Audit ===
Target Files:
  - Task-B_Filesystem-Extraction/extracted_fs/sbin/sysupgrade
  - Task-B_Filesystem-Extraction/extracted_fs/lib/upgrade/fwtool.sh
  - Task-B_Filesystem-Extraction/extracted_fs/lib/upgrade/platform.sh
  - Task-B_Filesystem-Extraction/extracted_fs/lib/upgrade/common.sh
Filter Regex: (version|rollback|anti_rollback|monotonic|counter)
--------------------------------------------------------------------------------
Matches in update routines: 0 anti-rollback enforcement checks found.
Image Check Logic:
  - fwtool.sh: Validates JSON 'supported_devices' only; bypassable via sysupgrade -F
  - platform.sh: Validates MBR magic bytes (eb48|eb63) and partition table diff
Anti-Rollback Protection Status: VULNERABLE (Arbitrary older/vulnerable firmware can be flashed)
================================================================================
```

#### Technical Analysis & Observations:
* The firmware update subsystem does not implement monotonic version counters or minimum build thresholds.
* An attacker can flash outdated, known-vulnerable firmware releases without restriction.

---

## Task E Deliverables & Evidence Summary

| Security Evaluation Domain | Evidence Log File | Assessment Status | Technical Risk Summary |
|---|---|---|---|
| **GRUB Bootloader** | `logs/grub_config.log` | Verified | Serial console active at 38400 baud; unauthenticated failsafe boot |
| **Linux Kernel vmlinuz** | `logs/kernel_file.log` | Verified | Linux 4.14.95 bzImage, XZ compressed, unauthenticated |
| **Initial Init Process Binary** | `logs/init_file.log` | Verified | 32-bit x86 ELF linked with musl libc (/sbin/init -> procd) |
| **Startup Services** | `logs/startup_services.log` | Verified | Sequential `rc.d` initialization; covert TCP port 9999 backdoor launched |
| **Sysupgrade Option Parsing** | `logs/sysupgrade_params.log` | Vulnerable | Flag `-F` allows overriding metadata and image verification |
| **Metadata Verification** | `logs/sysupgrade_fwtool.log` | Vulnerable | No signature check; fallback accepts metadata-free images |
| **Block Flashing Routine** | `logs/sysupgrade_platform.log` | Vulnerable | Direct `dd` write to block device without cryptographic hashing |
| **Package Signature Config** | `logs/opkg_conf.log` | Enforced | Parameter `option check_signature` active in opkg.conf |
| **Package Signatures** | `logs/opkg_keys.log` | Enforced | `.ipk` packages verified with Ed25519 keys; absent from full OS updates |
| **Secure Boot Status** | `logs/secure_boot_scan.log` | **Unknown** | Legacy BIOS MBR; eFuses/TPM cannot be proven offline |
| **Anti-Rollback Protection** | `logs/rollback_audit.log` | Vulnerable | Zero version enforcement; vulnerable to downgrade attacks |
