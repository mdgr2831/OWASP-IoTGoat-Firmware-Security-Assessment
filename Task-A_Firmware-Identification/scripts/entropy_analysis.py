import argparse
import math
import os
import sys

import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt


def main():
    parser = argparse.ArgumentParser(
        description='Compute 64 KiB block Shannon entropy and generate plot for a raw firmware image.'
    )
    parser.add_argument(
        '-i', '--input',
        default='Sources/IoTGoat-x86.raw',
        help='Path to flat raw firmware image (default: Sources/IoTGoat-x86.raw)'
    )
    parser.add_argument(
        '-o', '--output',
        default='Task-A_Firmware-Identification/evidence/01-entropy_plot.png',
        help='Output PNG plot path'
    )
    parser.add_argument(
        '-b', '--block-size',
        type=int,
        default=64 * 1024,
        help='Block size in bytes (default: 65536)'
    )
    args = parser.parse_args()

    if not os.path.isfile(args.input):
        print(
            f"[!] Input image not found: {args.input}\n"
            "    Generate it first with: qemu-img convert -p -f vmdk -O raw Sources/IoTGoat-x86.vmdk Sources/IoTGoat-x86.raw",
            file=sys.stderr,
        )
        sys.exit(1)

    entropies = []
    offsets_mb = []

    with open(args.input, 'rb') as f:
        offset = 0
        while True:
            data = f.read(args.block_size)
            if not data:
                break
            byte_counts = [0] * 256
            for b in data:
                byte_counts[b] += 1
            entropy = 0.0
            length = len(data)
            for count in byte_counts:
                if count > 0:
                    p = count / length
                    entropy -= p * math.log2(p)
            entropies.append(entropy)
            offsets_mb.append(offset / (1024 * 1024))
            offset += len(data)

    plt.figure(figsize=(10, 4.5))
    plt.plot(offsets_mb, entropies, color='#1f77b4', linewidth=1.0)
    plt.title('IoTGoat-x86 Firmware Shannon Entropy Analysis')
    plt.xlabel('Offset (MiB)')
    plt.ylabel('Entropy (bits/byte)')
    plt.ylim(0, 8.5)
    plt.axhline(y=7.5, color='r', linestyle='--', alpha=0.6, label='High Entropy Threshold (~7.5 bits/byte)')
    plt.grid(True, linestyle=':', alpha=0.6)
    plt.legend(loc='upper right')
    plt.tight_layout()
    plt.savefig(args.output, dpi=150)
    print('Entropy plot generated successfully')


if __name__ == '__main__':
    main()
