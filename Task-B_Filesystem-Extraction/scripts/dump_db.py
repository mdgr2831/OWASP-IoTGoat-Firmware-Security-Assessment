import argparse
import os
import sqlite3
import sys


def main():
    parser = argparse.ArgumentParser(
        description='Dump all SQLite tables and rows from extracted firmware database.'
    )
    parser.add_argument(
        '-d', '--db',
        default='Task-B_Filesystem-Extraction/extracted_fs/usr/lib/lua/luci/controller/iotgoat/sensordata.db',
        help='Path to SQLite database'
    )
    args = parser.parse_args()

    if not os.path.isfile(args.db):
        print(
            f"[!] Database not found: {args.db}\n"
            "    Extract rootfs first with: unsquashfs -f -d Task-B_Filesystem-Extraction/extracted_fs Sources/rootfs.squashfs",
            file=sys.stderr,
        )
        sys.exit(1)

    conn = sqlite3.connect(args.db)
    cursor = conn.cursor()

    tables = cursor.execute("SELECT name, sql FROM sqlite_master WHERE type='table';").fetchall()
    for tname, tsql in tables:
        print(f"=== TABLE: {tname} ===")
        print(tsql)
        rows = cursor.execute(f"SELECT * FROM {tname};").fetchall()
        for r in rows:
            print("  ROW:", r)
    conn.close()


if __name__ == '__main__':
    main()
