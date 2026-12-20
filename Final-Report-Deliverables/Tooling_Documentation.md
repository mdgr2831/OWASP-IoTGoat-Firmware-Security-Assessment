# Assessment Tooling Documentation & Technical Justification

**Assessment Scope:** OWASP IoTGoat Embedded Firmware Security Assessment  
**Target:** OWASP IoTGoat Firmware `IoTGoat-x86.vmdk`  
**Host Environment:** Isolated WSL2 Debian GNU/Linux (Kernel: `6.18.33.2-microsoft-standard-WSL2`, Debian GLIBC `2.41-12+deb13u4`, GCC 14.2.0; verified with functional parity on Debian 12 Bookworm LTS / Kernel 5.15)  

| Tool | Version / Package | Primary Role | Technical Justification |
| :--- | :--- | :--- | :--- |
| **`file`** | 5.45 (libmagic) | Initial file identification | Rapid non-destructive identification of binary magic bytes, endianness, and ELF architecture. |
| **`qemu-img`** | 10.0.13 (Debian `1:10.0.13+ds-0+deb13u1`) | Virtual disk conversion | Lossless conversion of sparse VMDK to flat 1:1 raw image for sector-accurate offset analysis. |
| **`fdisk`** | util-linux 2.40.4 | Partition table analysis | Parsing MBR/DOS partition structures, extracting sector boundaries, and verifying filesystem IDs. |
| **`binwalk`** | 2.3.4 | Firmware signature scanning | Industry standard tool for carving nested filesystems, kernel headers, and compression boundaries. |
| **`7z` / `p7zip-full`** | 7-Zip 25.01 (x64) | Partition unpacking | High-speed unpacking of Ext2 boot partitions and compressed containers. |
| **`unsquashfs`** | squashfs-tools 4.6.1 | SquashFS extraction | Native byte-for-byte decompression of XZ SquashFS 4.0 images preserving Unix permissions and symlinks. |
| **`readelf` / `objdump`** | GNU binutils 2.44 | ELF headers and symbols | Granular inspection of PT_LOAD segments, PT_DYNAMIC entries, and libc imported symbol tables. |
| **`ghidra`** | 11.2 (NSA SRE Framework) | Reverse Engineering & Decompilation | C decompilation, Control Flow Graph (CFG) reconstruction, cross-reference (Xref) analysis, and system call tracing on stripped `/usr/bin/shellback`. |
| **`capstone`** | Python Capstone 5.0.7 | Multi-architecture disassembly | Programmatic disassembly verification and machine code decoding for stripped binaries. |
| **`python3` + `matplotlib`** | Python 3.13.5 / Matplotlib 3.10 | Entropy mathematical modeling | Implementation of Shannon entropy formula across 64 KiB sliding blocks with visual plot generation. |
| **`libcrypt.so` (Python ctypes)** | GNU C Library (Debian GLIBC 2.41) | Password hash verification | Native C library bindings for offline verification of candidate credentials against `$1$` MD5-crypt hashes. |
| **`VMware Workstation Pro`** | 17.x | Isolated Virtual Hypervisor | Controlled hosting and live execution of the target IoTGoat appliance for non-destructive Task G dynamic verification on an isolated host-only network. |
