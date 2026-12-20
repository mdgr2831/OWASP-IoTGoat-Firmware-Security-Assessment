# تسک B — استخراج و بازرسی سیستم‌فایل: متدولوژی گام‌به‌گام

**فاز ارزیابی:** تسک B — استخراج سیستم‌فایل  
**محیط اجرا:** محیط ایزوله WSL2 Debian (لینوکس 6.18 با معماری x86_64)  
**مسیر کاری:** ریشه مخزن پروژه `OWASP-IoTGoat-Firmware-Security-Assessment/`  
**پیش‌نیاز:** وجود ایمیج خام خطی `Sources/IoTGoat-x86.raw` (تولیدشده در فاز تسک A)

> **قاعده امنیتی حاکم:**
> اجرای مستقیم فایل‌های ناشناخته و باینری‌های استخراج‌شده روی سیستم اصلی تحلیلگر ممنوع است. کلیه مراحل جداسازی، اکسترکت و آنالیز محتوایی باید در محیط سندباکس ایزوله و صرفاً با ابزارهای بازرسی غیرفعال (Passive Inspection) انجام پذیرد.

> [!IMPORTANT]
> **نکته فنی پیرامون متادیتای سیستم‌فایل میزبان (Extraction Artifact Caveat):**
> در فرآیند استخراج سیستم‌فایل ریشه بر روی دیسک‌های میزبان فاقد پشتیبانی ذاتی از مجوزهای POSIX (نظیر پارتیشن‌های NTFS ویندوز در محیط WSL2)، ساختار دسترسی‌ها و مالکیت فایل‌ها بر اساس تنظیمات پیش‌فرض میزبان شبیه‌سازی می‌شود (منجر به نمایش دسترسی ظاهری `0777` و مالکیت کاربر جاری ویندوز).
> **مرجع قطعی و معتبر (Authoritative Baseline):** تنها مرجع موثق برای استخراج و استناد به مجوزهای فایل، شناسه کاربری/گروهی (UID/GID) و تاریخچه زمانی، ساختار باینری ابربلوک (Superblock) کانتینر اصلی SquashFS است که با دستور `unsquashfs -ll Sources/rootfs.squashfs` خوانده می‌شود. تحلیل‌های این پروژه با انضباط کامل، آثار و خطاهای ناشی از محیط میزبان را از شواهد واقعی فریم‌ور تفکیک نموده است.

> [!NOTE]
> **نکته بسته‌بندی تحویل (خروجی بازتولیدشدنی):**
> سیستم‌فایل ریشه استخراج‌شده (`Task-B_Filesystem-Extraction/extracted_fs/`) **به‌صورت عمدی از آرشیو تحویل حذف شده است**. این پوشه شامل ۲۱۴ لینک نمادین یونیکسی (مانند `bin/ls -> busybox`) است که روی میزبان ویندوز آرشیو نمی‌شوند، به‌علاوه باینری‌های بومی هدف (از جمله فایل اجرایی درب‌پشتی `shellback`) که ممکن است آنتی‌ویروس میزبان را فعال کنند. کل این درخت از روی فایل نگه‌داشته‌شده `Sources/rootfs.squashfs` و با دستور `unsquashfs Sources/rootfs.squashfs` کاملاً بازتولیدشدنی است.

---

## ابزارهای مورد استفاده

| ابزار انتخابی | بسته نرم‌افزاری | نقش و هدف عملیاتی |
|---|---|---|
| **`dd`** | GNU coreutils | استخراج سکتوری و Carving دقیق پارتیشن‌ها بر مبنای آفست‌های دیسک |
| **`7z`** | `p7zip-full` | بازگشایی و استخراج ساختار پارتیشن بوت Ext2 |
| **`unsquashfs`** | `squashfs-tools` | استخراج بومی سیستم‌فایل ریشه SquashFS 4.0 با حفظ پیوندها و دسترسی‌ها |
| **`file`** | `file` package | بررسی هدرهای باینری و شناسایی ماهیت فایل‌های استخراج‌شده |
| **`cat` / `ls -la`** | GNU coreutils | بازرسی محتوای اسکریپت‌ها، ساختار پوشه‌ها و فایل‌های پیکربندی |
| **`find`** | GNU findutils | پویش و شمارش سلسله‌مراتبی فایل‌ها و باینری‌های اجرایی |
| **`python3`** | Standard Python 3 | اسکریپت استخراج داده‌های جداول پایگاه‌داده SQLite (`dump_db.py`) |

---

## شرح گام‌به‌گام مراحل استخراج و بررسی

### گام ۱ — جداسازی سکتوری پارتیشن بوت (Ext2، پارتیشن ۱)

بر اساس جدول پارتیشن MBR استخراج‌شده در تسک A، پارتیشن ۱ از سکتور ۵۱۲ دیسک آغاز شده و دارای ۳۲,۷۶۸ سکتور (۱۶ مگابایت) است:

#### ۱.۱ — برش سکتوری پارتیشن بوت با دستور `dd`
```bash
dd if=Sources/IoTGoat-x86.raw bs=512 skip=512 count=32768 of=Sources/boot.ext2
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/boot_partition_dd.log`):**
```text
32768+0 records in
32768+0 records out
16777216 bytes (17 MB, 16 MiB) copied, 0.0418 s, 401 MB/s
```

#### ۱.۲ — اعتبارسنجی ساختار سیستم‌فایل پارتیشن بوت با `file`
```bash
file Sources/boot.ext2
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/boot_partition_file.log`):**
```text
Sources/boot.ext2: Linux rev 1.0 ext2 filesystem data, UUID=57f8f4bc-abf4-655f-bf67-946fc0f9f25b
```

---

### گام ۲ — بازگشایی و استخراج محتویات پارتیشن بوت

#### ۲.۱ — استخراج ساختار فایل‌های پارتیشن بوت با ابزار `7z`
```bash
7z x Sources/boot.ext2 -o"Task-B_Filesystem-Extraction/boot_fs/" -y
```

**خروجی ترمینال (ثبت‌شده در `logs/7z_extract_rootfs.log`):**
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

#### ۲.۲ — فهرست‌گیری فایل‌های به‌دست‌آمده در پارتیشن بوت
```bash
find Task-B_Filesystem-Extraction/boot_fs/ -type f
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/boot_fs_files.log`):**
```text
Task-B_Filesystem-Extraction/boot_fs/boot/vmlinuz
Task-B_Filesystem-Extraction/boot_fs/boot/grub/grub.cfg
```

---

### گام ۳ — جداسازی سکتوری سیستم‌فایل ریشه (SquashFS 4.0، پارتیشن ۲)

پارتیشن ۲ از سکتور ۳۳۷۹۲ دیسک آغاز می‌شود. جدول پارتیشن MBR فضایی معادل ۲۵۶ مگابایت (۵۲۴,۲۸۸ سکتور) را به عنوان ظرفیت کانتینر برای لایه دیسک نوشتنی پویا در زمان اجرا (JFFS2/Overlay) در نظر گرفته است؛ با این حال، تحلیل سوپربلاک SquashFS 4.0 مشخص می‌سازد که اندازه واقعی جریان فشرده‌شده دقیقاً ۳,۴۸۱,۶۳۰ بایت است. با تراز کردن سکتورهای ۵۱۲ بایتی، به تعداد `ceil(3,481,630 / 512) = 6801` سکتور (۳,۴۸۲,۱۱۲ بایت) نیاز است. بنابراین برش سکتوری با پارامتر `count=6801` دقیقاً داده‌های معتبر سیستم‌فایل فشرده را استخراج کرده و از استخراج حدود ۲۵۲.۶۸ مگابایت فضای خالی و بایت‌های صفر (Padding) جلوگیری می‌نماید:

#### ۳.۱ — برش سکتوری پارتیشن سیستم‌فایل ریشه با `dd`
```bash
dd if=Sources/IoTGoat-x86.raw bs=512 skip=33792 count=6801 of=Sources/rootfs.squashfs
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/rootfs_partition_dd.log`):**
```text
6801+0 records in
6801+0 records out
3482112 bytes (3.5 MB, 3.3 MiB) copied, 0.0094 s, 370 MB/s
```

#### ۳.۲ — اعتبارسنجی سیستم‌فایل فشرده ریشه با `file`
```bash
file Sources/rootfs.squashfs
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/rootfs_partition_file.log`):**
```text
Sources/rootfs.squashfs: Squashfs filesystem, little endian, version 4.0, xz compressed, 3481630 bytes, 1352 inodes, blocksize: 262144 bytes, created: Wed Jan 30 12:21:02 2019
```

---

### گام ۴ — بازگشایی سیستم‌فایل ریشه با ابزار بومی `unsquashfs`

سیستم‌فایل ریشه با ابزار بومی `unsquashfs` استخراج می‌شود تا مجوزها و پیوندهای نمادین بدون آسیب حفظ شوند:

```bash
sudo unsquashfs -f -d "Task-B_Filesystem-Extraction/extracted_fs/" Sources/rootfs.squashfs
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/unsquashfs_rootfs.log`):**
```text
Parallel unsquashfs: Using 12 processors
1246 inodes (1029 blocks) to write

[============================================================/] 2275/2275 100%

created 1031 files
created 106 directories
created 214 symlinks
created 2 devices
created 0 fifos
created 0 sockets
created 0 hardlinks
```

> **علت اولویت `unsquashfs` بر `binwalk -e`:** ابزار `unsquashfs` پیاده‌سازی مرجع مهندسی SquashFS است؛ این ابزار متادیتای سیستم‌فایل نظیر مجوزهای دسترسی لینوکس، شناسه‌های کاربری (UID/GID)، فایل‌های ویژه نود دستگاهی (`/dev/console`) و لینک‌های نمادین را ۱۰۰٪ منطبق بر استاندارد یونیکس بازسازی می‌کند.

---

### گام ۵ — بررسی سلسله‌مراتب ساختار دایرکتوری‌ها (Directory Structure)

#### ۵.۱ — فهرست‌گیری پوشه‌های ریشه با جزئیات مجوزها
```bash
ls -la "Task-B_Filesystem-Extraction/extracted_fs/"
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/rootfs_extracted_ls.log`):**
```text
total 4
drwxrwxrwx 1 mohammad mohammad 4096 Jan 30  2019 .
drwxrwxrwx 1 mohammad mohammad 4096 Nov  4 18:32 ..
drwxrwxrwx 1 mohammad mohammad 4096 Jan 30  2019 bin
drwxrwxrwx 1 mohammad mohammad 4096 Jan 30  2019 dev
-rwxrwxrwx 1 mohammad mohammad  797 Jan 30  2019 dnsmasq_setup.sh
drwxrwxrwx 1 mohammad mohammad 4096 Jan 30  2019 etc
drwxrwxrwx 1 mohammad mohammad 4096 Jan 30  2019 lib
drwxrwxrwx 1 mohammad mohammad 4096 Jan 30  2019 mnt
drwxrwxrwx 1 mohammad mohammad 4096 Jan 30  2019 overlay
drwxrwxrwx 1 mohammad mohammad 4096 Jan 30  2019 proc
drwxrwxrwx 1 mohammad mohammad 4096 Jan 30  2019 rom
drwxrwxrwx 1 mohammad mohammad 4096 Jan 30  2019 root
drwxrwxrwx 1 mohammad mohammad 4096 Jan 30  2019 sbin
drwxrwxrwx 1 mohammad mohammad 4096 Jan 30  2019 sys
drwxrwxrwx 1 mohammad mohammad 4096 Jan 30  2019 tmp
drwxrwxrwx 1 mohammad mohammad 4096 Jan 30  2019 usr
lrwxrwxrwx 1 mohammad mohammad    3 Jan 30  2019 var -> tmp
drwxrwxrwx 1 mohammad mohammad 4096 Jan 30  2019 www
```

#### ۵.۲ — بررسی عمق دایرکتوری‌های سیستم‌فایل
```bash
find "Task-B_Filesystem-Extraction/extracted_fs/" -maxdepth 2 -type d | sort
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/directory_tree.log`):**
```text
Task-B_Filesystem-Extraction/extracted_fs/
Task-B_Filesystem-Extraction/extracted_fs/bin
Task-B_Filesystem-Extraction/extracted_fs/dev
Task-B_Filesystem-Extraction/extracted_fs/etc
Task-B_Filesystem-Extraction/extracted_fs/etc/board.d
Task-B_Filesystem-Extraction/extracted_fs/etc/config
Task-B_Filesystem-Extraction/extracted_fs/etc/crontabs
Task-B_Filesystem-Extraction/extracted_fs/etc/dropbear
Task-B_Filesystem-Extraction/extracted_fs/etc/hotplug.d
Task-B_Filesystem-Extraction/extracted_fs/etc/init.d
Task-B_Filesystem-Extraction/extracted_fs/etc/iproute2
Task-B_Filesystem-Extraction/extracted_fs/etc/luci-uploads
Task-B_Filesystem-Extraction/extracted_fs/etc/modules.d
Task-B_Filesystem-Extraction/extracted_fs/etc/modules-boot.d
Task-B_Filesystem-Extraction/extracted_fs/etc/opkg
Task-B_Filesystem-Extraction/extracted_fs/etc/ppp
Task-B_Filesystem-Extraction/extracted_fs/etc/rc.button
Task-B_Filesystem-Extraction/extracted_fs/etc/rc.d
Task-B_Filesystem-Extraction/extracted_fs/etc/sysctl.d
Task-B_Filesystem-Extraction/extracted_fs/etc/uci-defaults
Task-B_Filesystem-Extraction/extracted_fs/lib
Task-B_Filesystem-Extraction/extracted_fs/lib/config
Task-B_Filesystem-Extraction/extracted_fs/lib/firmware
Task-B_Filesystem-Extraction/extracted_fs/lib/functions
Task-B_Filesystem-Extraction/extracted_fs/lib/modules
Task-B_Filesystem-Extraction/extracted_fs/lib/netifd
Task-B_Filesystem-Extraction/extracted_fs/lib/network
Task-B_Filesystem-Extraction/extracted_fs/lib/preinit
Task-B_Filesystem-Extraction/extracted_fs/lib/upgrade
Task-B_Filesystem-Extraction/extracted_fs/mnt
Task-B_Filesystem-Extraction/extracted_fs/overlay
Task-B_Filesystem-Extraction/extracted_fs/proc
Task-B_Filesystem-Extraction/extracted_fs/rom
Task-B_Filesystem-Extraction/extracted_fs/root
Task-B_Filesystem-Extraction/extracted_fs/sbin
Task-B_Filesystem-Extraction/extracted_fs/sys
Task-B_Filesystem-Extraction/extracted_fs/tmp
Task-B_Filesystem-Extraction/extracted_fs/usr
Task-B_Filesystem-Extraction/extracted_fs/usr/bin
Task-B_Filesystem-Extraction/extracted_fs/usr/lib
Task-B_Filesystem-Extraction/extracted_fs/usr/libexec
Task-B_Filesystem-Extraction/extracted_fs/usr/sbin
Task-B_Filesystem-Extraction/extracted_fs/usr/share
Task-B_Filesystem-Extraction/extracted_fs/www
Task-B_Filesystem-Extraction/extracted_fs/www/cgi-bin
Task-B_Filesystem-Extraction/extracted_fs/www/luci-static
```

---

### گام ۶ — بررسی اسکریپت‌های راه‌اندازی و سرویس‌های Init (Startup Scripts & Services)

#### ۶.۱ — استخراج فهرست اسکریپت‌های راه‌اندازی با اولویت ترتیبی
```bash
ls -la "Task-B_Filesystem-Extraction/extracted_fs/etc/rc.d/"
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/services_rc.log`):**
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

#### ۶.۲ — بازرسی اسکریپت راه‌اندازی سرویس ناشناخته درب پشتی (`shellback`)
```bash
cat "Task-B_Filesystem-Extraction/extracted_fs/etc/init.d/shellback"
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/shellback_init_script.log`):**
```sh
#!/bin/sh /etc/rc.common

START=95
PROG=/usr/bin/shellback


section_enabled() {
	config_get_bool enabled "$1" 'enabled' 0
	[ $enabled -gt 0 ]
}

start_instance() {
	local cfg="$1"
	local duration
	local enabled

	config_get_bool enabled "$cfg" 'enabled' 0
	config_get duration "$cfg" 'duration' 0

	[ $enabled -gt 0 ] || return 1

	# Usually, procd should be used for services running in the background.
	eval service_start "'$PROG' $duration"
}

stop_instance() {
	local cfg="$1"
	service_stop "$PROG"
}

start() {
	config_load 'shellback'
	config_foreach start_instance 'shellback'
}

stop() {
	config_load 'shellback'
	config_foreach stop_instance 'shellback'
}
```

#### ۶.۳ — بررسی پارامترهای راه‌اندازی سرور SSH در اسکریپت Init (`dropbear`)
```bash
head -n 25 "Task-B_Filesystem-Extraction/extracted_fs/etc/init.d/dropbear"
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/inittab_head.log`):**
```sh
#!/bin/sh /etc/rc.common
# Copyright (C) 2006-2010 OpenWrt.org
# Copyright (C) 2006 Carlos Sobrinho

START=19
STOP=50

USE_PROCD=1
PROG=/usr/sbin/dropbear
NAME=dropbear
PIDCOUNT=0
EXTRA_COMMANDS="killclients"
EXTRA_HELP="	killclients Kill ${NAME} processes except servers and yourself"

append_ports()
{
	local ipaddrs="$1"
	local port="$2"

	[ -z "$ipaddrs" ] && {
		procd_append_param command -p "$port"
		return
	}

	for addr in $ipaddrs; do
		procd_append_param command -p "$addr:$port"
	done
}
```

---

### گام ۷ — بررسی حساب‌های کاربری و کلمات عبور (User / Account Configuration)

#### ۷.۱ — بازرسی فایل تعریف حساب‌های کاربری (`passwd`)
```bash
cat "Task-B_Filesystem-Extraction/extracted_fs/etc/passwd"
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/passwd_content.log`):**
```text
root:x:0:0:root:/root:/bin/ash
daemon:*:1:1:daemon:/var:/bin/false
ftp:*:55:55:ftp:/home/ftp:/bin/false
network:*:101:101:network:/var:/bin/false
nobody:*:65534:65534:nobody:/var:/bin/false
dnsmasq:x:453:453:dnsmasq:/var/run/dnsmasq:/bin/false
iotgoatuser:x:1000:1000::/root:/bin/ash
```

#### ۷.۲ — بازرسی فایل هش‌های کلمات عبور (`shadow`)
```bash
cat "Task-B_Filesystem-Extraction/extracted_fs/etc/shadow"
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/shadow_content.log`):**
```text
root:$1$Jl7H1VOG$Wgw2F/C.nLNTC.4pwDa4H1:18145:0:99999:7:::
daemon:*:0:0:99999:7:::
ftp:*:0:0:99999:7:::
network:*:0:0:99999:7:::
nobody:*:0:0:99999:7:::
dnsmasq:x:0:0:99999:7:::
dnsmasq:x:0:0:99999:7:::
iotgoatuser:$1$79bz0K8z$Ii6Q/if83F1QodGmkb4Ah.:18145:0:99999:7:::
```

---

### گام ۸ — بررسی پیکربندی شبکه، فایروال و سرویس‌ها (Network & System Configuration)

#### ۸.۱ — بازرسی تنظیمات رابط‌های شبکه پروداکشن
```bash
cat "Task-B_Filesystem-Extraction/extracted_fs/etc/config/network"
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/network_lan_config.log`):**
```ini
config interface 'loopback'
	option ifname 'lo'
	option proto 'static'
	option ipaddr '127.0.0.1'
	option netmask '255.0.0.0'

config interface 'lan'
        option ifname 'eth0'
        option type 'bridge'
        option proto 'dhcp'

config interface 'wan'
	option proto 'dhcp'
	option force_link '1'
	option ifname 'eth1'
	option hostname 'IoTGoat'
	option dns '8.8.8.8'
```

#### ۸.۲ — بازرسی فایل پشتیبان شبکه و افشای ساب‌نت استیجینگ (`network.bak`)
```bash
cat "Task-B_Filesystem-Extraction/extracted_fs/etc/config/network.bak"
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/network_wan_config.log`):**
```ini
config interface 'loopback'
    option ifname 'lo'
    option proto 'static'
    option ipaddr '127.0.0.1'
    option netmask '255.0.0.0'

config interface 'lan'
    option ifname 'eth0'
    option type 'bridge'
    option proto 'static'
    option ipaddr '192.168.99.1'
    option netmask '255.255.255.0'
    option dns '8.8.8.8'
    option ip6addr 'fdca:1:2:3:4::1234/64'
    option ip6gw 'fdca:1:2:3:4::1'
    option ip6assign '60'

config interface 'wan'
    option proto 'dhcp'
    option force_link '1'
    option ifname 'eth1'
    option hostname 'IoTGoat'
    option dns '8.8.8.8'
```

#### ۸.۳ — بازرسی تنظیمات امنیتی سرویس SSH Dropbear
```bash
cat "Task-B_Filesystem-Extraction/extracted_fs/etc/config/dropbear"
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/dropbear_config.log`):**
```ini
config dropbear
	option PasswordAuth 'on'
	option RootPasswordAuth 'on'
	option Port         '22'
#	option BannerFile   '/etc/banner'
```

#### ۸.۴ — بازرسی تنظیمات سرویس UPnP و آسیب‌پذیری نگاشت پورت‌ها (`upnpd`)
```bash
cat "Task-B_Filesystem-Extraction/extracted_fs/etc/config/upnpd"
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/upnp_config.log`):**
```ini
config upnpd config
        option enabled          1
        option enable_natpmp    1
        option enable_upnp      1
        option secure_mode      0
        option log_output       0
        option download         1024
        option upload           512
#by default, looked up dynamically from ubus
#       option external_iface   wan
        option internal_iface   lan
        option port             5000
        option upnp_lease_file  /var/run/miniupnpd.leases
        option igdv1            0

config perm_rule
        option action           allow
        option ext_ports        1024-65535
        option int_addr         0.0.0.0/0       # Does not override secure_mode
        option int_ports        0-65535
        option comment          "Allow all ports"
```

---

### گام ۹ — بررسی فایل‌ها و کنترلرهای پورتال وب (Web Interface Files)

#### ۹.۱ — فهرست‌گیری فایل‌های پوشه کنترلر LuCI IoTGoat
```bash
ls -la "Task-B_Filesystem-Extraction/extracted_fs/usr/lib/lua/luci/controller/iotgoat/"
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/luci_controllers_ls.log`):**
```text
total 16
drwxrwxrwx 1 mohammad mohammad  4096 Jan 30  2019 .
drwxrwxrwx 1 mohammad mohammad  4096 Jan 30  2019 ..
-rwxrwxrwx 1 mohammad mohammad   810 Jan 30  2019 iotgoat.lua
-rwxrwxrwx 1 mohammad mohammad 12288 Jan 30  2019 sensordata.db
```

#### ۹.۲ — بازرسی سورس کد کنترلر آسیب‌پذیر Lua
```bash
cat "Task-B_Filesystem-Extraction/extracted_fs/usr/lib/lua/luci/controller/iotgoat/iotgoat.lua"
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/iotgoat_lua_code.log`):**
```lua
module("luci.controller.iotgoat.iotgoat", package.seeall)
local http = require("luci.http")
function index()
    entry({"admin", "iotgoat"}, firstchild(), "IoTGoat", 60).dependent=false
    entry({"admin", "iotgoat", "cmdinject"}, template("iotgoat/cmd"), "", 1)
    entry({"admin", "iotgoat", "cam"}, template("iotgoat/camera"), "Camera", 2)
    entry({"admin", "iotgoat", "door"}, template("iotgoat/door"), "Doorlock", 3)
    entry({"admin", "iotgoat", "webcmd"}, call("webcmd"))
end

function webcmd()
    local cmd = http.formvalue("cmd")
    if cmd then
        local fp = io.popen(tostring(cmd).." 2>&1")
        local result =  fp:read("*a")
        fp:close()
        result = result:gsub("<", "&lt;")
        http.write(tostring(result))
    else
        http.write_json(http.formvalue())
    end
end
```

---

### گام ۱۰ — شناسایی و تفکیک باینری‌های اجرایی (Executable Binaries)

#### ۱۰.۱ — پویش باینری‌های اجرایی در مسیرهای استاندارد لینوکس
```bash
find "Task-B_Filesystem-Extraction/extracted_fs/" \
  \( -path "*/bin/*" -o -path "*/sbin/*" -o -path "*/usr/bin/*" -o -path "*/usr/sbin/*" \) \
  -type f | wc -l
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/suid_files_scan.log`):**
```text
59
```

#### ۱۰.۲ — بازرسی هویت باینری نامتعارف و دستکاری‌شده `/usr/bin/shellback`
```bash
file "Task-B_Filesystem-Extraction/extracted_fs/usr/bin/shellback"
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/shellback_elf_file.log`):**
```text
Task-B_Filesystem-Extraction/extracted_fs/usr/bin/shellback: ELF 32-bit LSB executable, Intel i386, version 1 (SYSV), dynamically linked, interpreter /lib/ld-musl-i386.so.1, no section header
```

---

### گام ۱۱ — استخراج و بررسی پایگاه‌داده SQLite سنسورها (`dump_db.py`)

```bash
python3 "Task-B_Filesystem-Extraction/scripts/dump_db.py"
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/dump_db.log`):**
```text
=== TABLE: sensors ===
CREATE TABLE sensors(id INTEGER PRIMARY KEY AUTOINCREMENT, temperature NUMERIC, humidity NUMERIC, currentdate DATE, currentime TIME, name TEXT, email TEXT, birthdate NUMERIC)
  ROW: (1, 22.4, 68, '2020-03-24', '18:56:33', 'johnsmith', 'johnsmith@gmail.com', 1311977)
  ROW: (2, 29.7, 98, '2020-03-24', '18:56:43', 'jillsmith', 'jillsmith@gmail.com', 4141979)
  ROW: (3, 31.2, 28, '2020-03-24', '18:57:05', 'walter', 'waltergary@yopmail.com', 32821969)
  ROW: (4, 16.9, 38, '2020-03-24', '18:57:20', 'WilliamRonald', 'billronald@yopmail.com', 11141989)
  ROW: (5, 35, 78, '2020-03-24', '18:58:04', 'Test', 'TstUser@aol.com', 12121990)
  ROW: (6, 35, 88, '2020-03-24', '18:58:18', 'Sgt', 'sgtmajor@us.gov', 10171956)
=== TABLE: sqlite_sequence ===
CREATE TABLE sqlite_sequence(name,seq)
  ROW: ('sensors', 6)
```

---

### شواهد تصویری و اسکرین‌شات‌ها

#### ۱. نمای پورتال مدیریت وب LuCI فریم‌ور در حال اجرا
![پورتال وب LuCI فریم‌ور IoTGoat](../evidence/01_luci_web_interface.png)

---

## جدول شواهد و خروجی‌های فنی تسک B

| عنوان خروجی فنی | مسیر ذخیره‌سازی | شرح فنی |
|---|---|---|
| ایمیج پارتیشن بوت | `Sources/boot.ext2` | پارتیشن استخراج‌شده ۱۶ مگابایتی Ext2 |
| ایمیج سیستم‌فایل ریشه | `Sources/rootfs.squashfs` | فایل فشرده SquashFS 4.0 با حجم ۳.۳۲ مگابایت |
| فایل‌های بازگشایی‌شده بوت | `boot_fs/` | تنظیمات GRUB 2 و فایل هسته `vmlinuz` |
| سیستم‌فایل ریشه استخراج‌شده | `extracted_fs/` | درخت کامل سیستم‌فایل OpenWrt حاوی ۱,۲۴۶ فایل |
| تصویر پورتال وب | `evidence/01_luci_web_interface.png` | نمای رابط کاربری وب پورتال LuCI |
| لاگ استخراج 7z پارتیشن بوت | `logs/7z_extract_rootfs.log` | گزارش استخراج و اعتبارسنجی آرشیو |
| لاگ استخراج SquashFS | `logs/unsquashfs_rootfs.log` | گزارش استخراج کامل نودها و سیم‌لینک‌های ریشه |
| ساختار درختی دایرکتوری‌ها | `logs/directory_tree.log` | فهرست کامل سلسله‌مراتب پوشه‌ها در سطح دوم |
| فهرست سرویس‌های راه‌اندازی | `logs/services_rc.log` | فهرست اولویت‌بندی‌شده اسکریپت‌های rc.d |
| دامپ اطلاعات پایگاه داده | `logs/dump_db.log` | استخراج جداول و داده‌های هویتی حساس SQLite |
| گزارش رسمی تسک | `Filesystem_Extraction_Report.fa.md` | مستندات جامع بررسی سیستم‌فایل |
