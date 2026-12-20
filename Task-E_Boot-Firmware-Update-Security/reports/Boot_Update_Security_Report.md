# Task E — Boot & Firmware Update Security Report

**Document Reference:** Task E — Boot & Firmware Update Security    
**Target Firmware:** OWASP IoTGoat `IoTGoat-x86.vmdk`

---

## 1. Executive Summary

This report evaluates the boot chain integrity, flashing mechanisms, cryptographic signature validation, rollback protections, and Secure Boot feasibility for the IoTGoat embedded platform.

The analysis reveals that while package installation `opkg` implements cryptographic signature verification, the **firmware update pipeline `sysupgrade` completely lacks cryptographic image signature verification**. Furthermore, there are no hardware-enforced anti-rollback safeguards, exposing the system to malicious image replacement and firmware downgrade attacks.

---

## 2. Inferred Boot Process Chain

The boot architecture follows the classical embedded PC/x86 boot sequence:

```mermaid
flowchart TD
    ROM["Platform BIOS / VM Boot ROM"] --> MBR["Master Boot Record (Sector 0)"]
    MBR --> GRUB_CORE["GRUB Stage 1.5 Core Image (Sectors 1-511)"]
    GRUB_CORE --> GRUB_CFG["/boot/grub/grub.cfg (Partition 1: Ext2)"]
    GRUB_CFG --> KERNEL["Linux Kernel bzImage 4.14.95 (/boot/vmlinuz)"]
    KERNEL --> ROOT_MOUNT["Mount Partition 2 (SquashFS 4.0 read-only rootfs)"]
    ROOT_MOUNT --> INIT["/sbin/init -> /sbin/procd"]
    INIT --> INIT_SCRIPTS["Execute /etc/rc.d/S* (Services, Network, uhttpd, Shellback)"]
```

### Boot Sequence Breakdown:
1. **Host ROM / BIOS Initialization:** Executes MBR code at sector 0.
2. **Bootloader (GNU GRUB):** Reads `/boot/grub/grub.cfg` from Ext2 partition 1. Configures serial console at 38400 baud.
   * Reference Log: `logs/grub_config.log`
3. **Kernel Loading:** Loads compressed `bzImage` (`vmlinuz`, protocol 2.13) into protected mode memory. Kernel command line parameters:
```text
root=PARTUUID=02b9c201-02 rootfstype=squashfs rootwait console=tty0 console=ttyS0,38400n8 noinitrd
```
   * Reference Log: `logs/kernel_file.log`
4. **Rootfs Mounting:** Mounts `02b9c201-02` (SquashFS 4.0 partition) as read-only root.
5. **Pre-init & Process Supervision:** `/etc/preinit` transitions execution to `/sbin/init` which spawns OpenWrt's `procd` supervisor.
6. **Service Launch:** Sequential startup scripts in `/etc/rc.d/` initialize network, firewall, web interface, and background daemons.
   * Reference Log: `logs/startup_services.log`

---

## 3. Firmware Flashing & Update Mechanisms

Firmware flashing and upgrade functions are implemented through two primary vectors:
1. **Command Line Utility:** `/sbin/sysupgrade`
2. **Web Administrative UI:** LuCI Flash Operations (`/admin/system/flashops` mapping to `/usr/lib/lua/luci/view/admin_system/flashops.htm`).

### Code Audit of `sysupgrade` & `fwtool`:
Inspection of `lib/upgrade/fwtool.sh` reveals the image validation logic:
```bash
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
...
```

* Metadata verification log: `logs/sysupgrade_fwtool.log`
* Direct block write log: `logs/sysupgrade_platform.log`

### Critical Security Finding:
- **No Cryptographic Signature Verification:** `fwtool_check_image()` solely parses a JSON metadata block `supported_devices` to ensure the board name matches `x86/generic`.
- **Complete Verification Bypass:** The script explicitly provides a `-F` `--force` flag that completely suppresses even the metadata check, allowing arbitrary binary images to be flashed into block storage.

---

## 4. Package Signature Verification `opkg`

In contrast to full firmware updates, package installations through `opkg` enforce signature verification:
- `/etc/opkg.conf` contains: `option check_signature`
- Cryptographic public keys are stored in `/etc/opkg/keys/` (`usign` Ed25519 public keys).
- Downloaded package feed indices `Packages.sig` are validated using `usign -V`.

* Reference Log: `logs/opkg_keys.log`

---

## 5. Secure Boot Evaluation

### Verdict: **`Unknown`**
> **Audit Note:** "If insufficient evidence exists to prove or disprove Secure Boot, record as Unknown".

### Technical Offline Rationale:
1. **Image Characteristics:** The image is formatted for standard legacy PC-BIOS / MBR boot `i386_pentium4` using an unauthenticated GRUB stage 1 boot sector.
2. **Missing UEFI Artifacts:** There are no UEFI signed EFI executables (`shim.efi`, signed `bootx64.efi`), Microsoft Authenticode signatures, or MokManager enrollments in the boot partition.
3. **Hardware Boundaries:** Verifying hardware-root-of-trust Secure Boot requires physical inspection of target hardware elements:
   - SoC One-Time-Programmable (OTP) eFuses.
   - Hardware security module (HSM) or Trusted Platform Module (TPM 2.0).
   - Boot ROM public key hash burning.
   Because these silicon features cannot be conclusively audited from an offline virtual disk artifact, the platform's hardware Secure Boot state is formally categorized as **`Unknown`**.

* Reference Log: `logs/secure_boot_scan.log`

---

## 6. Rollback (Downgrade) Analysis

- **Rollback Feasibility:** **HIGH RISK**
- **Evidence & Findings:**
  - Neither the partition scheme nor `sysupgrade` implements a monotonic version counter.
  - No hardware anti-rollback enforcement is present.
  - An attacker with administrative privileges (or leveraging the Task C/D vulnerabilities) can easily flash older, known-vulnerable firmware releases to re-introduce patched vulnerabilities.

* Reference Log: `logs/rollback_audit.log`

---

## 7. Offline Analysis Limitations

Static, offline firmware image analysis incurs the following inherent constraints:
1. **No Physical Interconnect / Bus Access:** Inability to probe UART serial pads, JTAG debugging headers, or SPI flash traffic to test board-level boot interruption and memory bus tampering.
2. **Hardware Cryptographic Engines:** Inability to evaluate on-die crypto engines, secure enclaves, or PUFs (Physically Unclonable Functions).
3. **Volatile Runtime State:** Ephemeral RAM keys, dynamic network sockets, and kernel runtime state cannot be observed from static storage images.

---

## 8. Summary of Task E Assessment Items

| Evaluated Parameter | Assessment Verdict | Technical References & Evidence | Associated Log |
|:--- |:--- |:--- |:--- |
| **Boot Chain Architecture** | **GRUB 2 -> Linux 4.14.95 -> procd** | `/boot/grub/grub.cfg` and `/sbin/init` | `logs/grub_config.log` |
| **Firmware Update Mechanism** | **`sysupgrade` CLI & LuCI Flashops** | `/sbin/sysupgrade` and `/lib/upgrade/fwtool.sh` | `logs/sysupgrade_fwtool.log` |
| **Firmware Signature Verification** | **Absent / Vulnerable** | `fwtool.sh` lacks cryptographic check; bypassable with `-F` | `logs/sysupgrade_platform.log` |
| **Package Signature Verification** | **Enforced** | `/etc/opkg.conf` and `usign` key directory `/etc/opkg/keys/` | `logs/opkg_keys.log` |
| **Secure Boot Status** | **UNKNOWN** | Silicon eFuses / TPM cannot be evaluated in offline image | `logs/secure_boot_scan.log` |
| **Anti-Rollback Protection** | **Vulnerable** | Zero monotonic version counters or downgrade barriers | `logs/rollback_audit.log` |
