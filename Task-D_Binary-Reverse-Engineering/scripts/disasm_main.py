import argparse
import os
import sys
import capstone


def main():
    parser = argparse.ArgumentParser(
        description='Disassemble /usr/bin/shellback entry point and main function using Capstone.'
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

    # Base address is 0x08048000; entry point is 0x080485ec -> file offset 0x5ec
    md = capstone.Cs(capstone.CS_ARCH_X86, capstone.CS_MODE_32)
    md.detail = True

    print("=== ENTRY POINT CODE (0x080485ec) ===")
    for insn in md.disasm(binary_data[0x5ec:0x740], 0x080485ec):
        print(f"0x{insn.address:08x}:\t{insn.mnemonic}\t{insn.op_str}")

    print("\n=== FUNCTION BEFORE ENTRY POINT (0x080484e0 - 0x080485ec) ===")
    for insn in md.disasm(binary_data[0x4e0:0x5ec], 0x080484e0):
        print(f"0x{insn.address:08x}:\t{insn.mnemonic}\t{insn.op_str}")


if __name__ == '__main__':
    main()
