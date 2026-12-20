# Task A — Task Definition: Firmware Identification

**Assessment Phase:** Phase 1 — Static Identification & Architecture Reconnaissance  
**Target Artifact:** OWASP IoTGoat Firmware Image (`IoTGoat-x86.vmdk`)  
**Operational Status:** Completed & Fully Verified

---

## 1. Task Overview & Mandate

The primary mandate of Task A is to conduct initial reconnaissance and static inspection of the supplied firmware container in an isolated analysis environment. The objective is to identify container packaging, partition structure, CPU architecture, embedded operating system details, and foundational storage properties prior to mounting, extraction, or dynamic execution.

> [!IMPORTANT]
> **Pre-Assessment Integrity Requirement:**  
> Exact firmware version, original filename, SHA-256 cryptographic hash, and laboratory environment configurations must be formally recorded and matched against upstream official releases before initiating tests.

---

## 2. Core Evaluation Questions

In accordance with the **Task A** static reconnaissance scope, the assessment determines and answers the following six foundational questions:

1. **What is the firmware type and container format?**
   * **Inspection Scope:** Determine virtualization container layout (`VMDK MonolithicSparse`), descriptor text, embedded geometry, and physical vs. virtual disk sizes.

2. **What is the target processor architecture?**
   * **Inspection Scope:** Identify CPU instruction set architecture (`x86 32-bit / i386`), word size, and byte ordering (`Little-Endian`).

3. **What partitions and structural regions are identifiable?**
   * **Inspection Scope:** Locate master boot record (`MBR`) partition tables, active boot flags (`Bootable`), sector boundaries, and precise byte offsets.

4. **What type of filesystem is utilized?**
   * **Inspection Scope:** Classify filesystem formats for boot partition (`ext2`) and rootfs (`SquashFS 4.0` with `XZ` compression).

5. **What bootloader or startup components are present?**
   * **Inspection Scope:** Identify stage-1/stage-2 bootloader (`GNU GRUB`), monolithic kernel binary (`bzImage` 4.14.95), and init system (`procd`).

6. **What tools were selected for analysis and what are the technical justifications?**
   * **Inspection Scope:** Document the specific forensic and reverse-engineering toolchain (`qemu-nbd`, `fdisk`, `binwalk`, `file`, `dd`) and rationale for each.

---

### Task A Requirements Traceability & Compliance Table

| # | Core Evaluation Question | Technical Assessment Focus | Target Section in "Technical Findings Report" |
|:---:|:---|:---|:---|
| 1 | What is the firmware type and format? | VMDK MonolithicSparse container & descriptor layout | [Q1 (Section 4) in Technical Findings](../reports/Firmware_Identification_Report.md#q1) |
| 2 | What is the target processor architecture? | x86 32-bit (i386) architecture & Little-Endian ordering | [Q2 (Section 4) in Technical Findings](../reports/Firmware_Identification_Report.md#q2) |
| 3 | What partitions and structural regions are identifiable? | MBR partition table, sector ranges, bootable partition | [Q3 (Section 4) in Technical Findings](../reports/Firmware_Identification_Report.md#q3) |
| 4 | What type of filesystem is utilized? | ext2 boot partition & SquashFS 4.0 XZ rootfs | [Q4 (Section 4) in Technical Findings](../reports/Firmware_Identification_Report.md#q4) |
| 5 | What bootloader or startup components are present? | GNU GRUB, Linux kernel bzImage 4.14.95, procd init | [Q5 (Section 4) in Technical Findings](../reports/Firmware_Identification_Report.md#q5) |
| 6 | What tools were selected for analysis and why? | Forensic toolchain justification (binwalk, fdisk, nbd) | [Section 5 (Tooling Justification)](../reports/Firmware_Identification_Report.md#5) |

---

## 3. Evaluation Rules & Acceptance Criteria

* **Analytical Rigor:** Merely naming tools or taking raw screenshots without in-depth technical analysis is insufficient.
* **Traceability:** Cryptographic checksums (MD5, SHA-256) and sector-level offsets must accompany all partition identifications.
* **Read-Only Hygiene:** All operations on the primary firmware image must preserve forensic integrity via read-only loop/nbd attachments.

---

## 4. Associated Workspace Deliverables

* **Technical Findings Report:** [Firmware Identification Report](../reports/Firmware_Identification_Report.md)
* **Execution Methodology & Terminal Logs:** [Methodology & Command Logs](../documentation/methodology.md)
