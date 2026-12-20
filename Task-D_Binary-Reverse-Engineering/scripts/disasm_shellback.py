import argparse
import os
import sys
import capstone


def main():
    parser = argparse.ArgumentParser(
        description='Disassemble /usr/bin/shellback full .text region using Capstone.'
    )
    parser.add_argument(
        '-b', '--binary',
        default='Task-B_Filesystem-Extraction/extracted_fs/usr/bin/shellback',
        help='Path to shellback ELF binary'
    )
    args = parser.parse_args()

    if not os.path.isfile(args.binary):
        print(
            f"[!] Binary not found: {args.binary}\n"
            "    Extract rootfs first with: unsquashfs -f -d Task-B_Filesystem-Extraction/extracted_fs Sources/rootfs.squashfs",
            file=sys.stderr,
        )
        sys.exit(1)

    with open(args.binary, 'rb') as f:
        binary_data = f.read()

    # Base address from ELF LOAD segment is 0x08048000
    # Code starts around 0x08048400 to 0x08048740
    md = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)
    md.detail = True

    code_start = 0x400
    code_end = 0x740
    base_addr = 0x08048000 + code_start

    print("=== SHELLBACK FULL DISASSEMBLY ===")
    for insn in md.disasm(binary_data[code_start:code_end], base_addr):
        print(f"0x{insn.address:08x}:\t{insn.mnemonic}\t{insn.op_str}")


if __name__ == '__main__':
    main()
