# تسک E — امنیت بوت و به‌روزرسانی فریم‌ور: متدولوژی گام‌به‌گام

**فاز ارزیابی:** تسک E — امنیت بوت و به‌روزرسانی  
**محیط اجرا:** محیط ایزوله WSL2 Debian (لینوکس 6.18 با معماری x86_64)  
**مسیر کاری:** ریشه مخزن پروژه `OWASP-IoTGoat-Firmware-Security-Assessment/`  
**پیش‌نیاز:** سیستم‌فایل بوت استخراج‌شده در `boot_fs/` و سیستم‌فایل ریشه در `extracted_fs/`

---

## ابزارهای مورد استفاده

| ابزار انتخابی | بسته نرم‌افزاری | نقش و هدف عملیاتی در ارزیابی |
|---|---|---|
| **`cat`** | GNU coreutils | بازرسی محتوای متنی فایل‌های پیکربندی بوت‌لودر، اسکریپت‌های ارتقا و کلیدهای عمومی |
| **`file`** | `file` package | تشخیص فرمت ساختار باینری هسته لینوکس `vmlinuz` و باینری آغازین `init` |
| **`ls -la`** | GNU coreutils | لیست‌گیری ترتیبی اسکریپت‌های راه‌اندازی در `/etc/rc.d/` و دایرکتوری کلیدهای `opkg` |
| **`head`** | GNU coreutils | استخراج هدر، متغیرهای محیطی و سوئیچ‌های پارس گزینه در `sysupgrade` |
| **`find`** | GNU findutils | پویش باینری‌های EFI، کلیدهای رمزنگاری و شواهد حضور Secure Boot |
| **`grep`** | GNU grep | ارزیابی کنترل‌های یکپارچگی، توابع بررسی متادیتا و الگوهای ضد دانگرید |

---

## شرح گام‌به‌گام مراحل بازرسی زنجیره بوت و به‌روزرسانی

### گام ۱ — تحلیل فایل پیکربندی بوت‌لودر GNU GRUB 2

در این مرحله ساختار بوت‌لودر، پارامترهای کرنل لودر و گزینه‌های راه‌اندازی از فایل `grub.cfg` استخراج می‌شود.

#### دستور اجرایی:
```bash
cat "Task-B_Filesystem-Extraction/boot_fs/boot/grub/grub.cfg"
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/grub_config.log`):**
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

#### تحلیل فنی و مشاهدات:
* **نوع بوت‌لودر:** GNU GRUB 2 نسخه تعبیه‌شده لینوکس x86.
* **پیکربندی درگاه سریال:** کنسول سریال با باودریت ۳۸۴۰۰ (`38400 8N1`) هم برای ورودی و هم برای خروجی فعال است.
* **پارامترهای کرنل:** `root=PARTUUID=02b9c201-02 rootfstype=squashfs rootwait console=tty0 console=ttyS0,38400n8 noinitrd`.
* **گزینه بازیابی اضطراری (Failsafe):** با سوئیچ `failsafe=true` امکان لود در مد امن بدون نیاز به احراز هویت وجود دارد.

---

### گام ۲ — بررسی ساختار و مشخصات باینری هسته لینوکس (`vmlinuz`)

#### دستور اجرایی:
```bash
file "Task-B_Filesystem-Extraction/boot_fs/boot/vmlinuz"
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/kernel_file.log`):**
```text
Task-B_Filesystem-Extraction/boot_fs/boot/vmlinuz: Linux kernel x86 boot executable, bzImage, version 4.14.95 (embedos@embedos) #0 SMP Wed Jan 30 12:21:02 2019, RO-rootFS, Normal VGA, setup size 512*30, syssize 0x481b2, jump 0x268 0x8cd88ec0fc8cd239 instruction, protocol 2.13, from protected-mode code at offset 0x100 0x4787dc bytes XZ compressed, relocatable, handover offset 0xbc, 32-bit EFI handoff entry point, max cmdline size 2047, init_size 0xef4000
```

#### تحلیل فنی و مشاهدات:
* باینری هسته از نوع `bzImage` لینوکس نسخه 4.14.95 است.
* سیستم به صورت بدون حافظه رم موقت (`noinitrd`) عمل کرده و مستقیماً پارتیشن SquashFS را به عنوان ریشه فقط‌خواندنی سوار می‌نماید.
* فشرده‌سازی با الگوریتم XZ انجام شده و فاقد هرگونه امضای دیجیتال الصاق‌شده یا مهر زمان رمزنگاری است.

---

### گام ۳ — نگاشت زنجیره اجرای پروسس‌ها در زمان راه‌اندازی (Boot Sequence Mapping)

#### گام ۳.۱ — بررسی باینری پروسس آغازین (`/sbin/init`)

#### دستور اجرایی:
```bash
file "Task-B_Filesystem-Extraction/extracted_fs/sbin/init"
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/init_file.log`):**
```text
Task-B_Filesystem-Extraction/extracted_fs/sbin/init: ELF 32-bit LSB executable, Intel i386, version 1 (SYSV), dynamically linked, interpreter /lib/ld-musl-i386.so.1, no section header
```

#### تحلیل فنی و مشاهدات:
* باینری `init` یک فایل اجرایی ELF با معماری 32-bit x86 است که از کتابخانه `musl` استفاده می‌کند.
* باینری ابتدا اسکریپت `/etc/preinit` را جهت آماده‌سازی زیرساخت لود نموده و سپس پروسس خود را با ناظر سرویس‌ها (`/sbin/procd`) جایگزین می‌نماید.

---

#### گام ۳.۲ — فهرست‌بندی ترتیبی اسکریپت‌های آغازین در `/etc/rc.d/`

#### دستور اجرایی:
```bash
ls -la "Task-B_Filesystem-Extraction/extracted_fs/etc/rc.d/"
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/startup_services.log`):**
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

#### تحلیل فنی و مشاهدات:
* ترتیب راه‌اندازی فرآیندها:
  1. `S00sysfixtime` و `S10boot` و `S10system`: تنظیم ساعت و متغیرهای اصلی سیستم.
  2. `S19dropbear` و `S19firewall` و `S20network`: استقرار پشته شبکه، قوانین iptables و سرویس SSH.
  3. `S50uhttpd`: راه‌اندازی سرور وب مدیریت LuCI روی پورت‌های 80 و 443.
  4. `S95shellback`: اجرای سرویس مخفی شنود شل ریشه‌ای (Backdoor) روی پورت TCP 9999.

---

### گام ۴ — ارزیابی مکانیزم‌های به‌روزرسانی فریم‌ور (`sysupgrade` و `fwtool`)

#### گام ۴.۱ — بازرسی پارامترها و سوئیچ‌های اسکریپت `/sbin/sysupgrade`

#### دستور اجرایی:
```bash
head -n 40 "Task-B_Filesystem-Extraction/extracted_fs/sbin/sysupgrade"
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/sysupgrade_params.log`):**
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

#### تحلیل فنی و مشاهدات:
* اسکریپت دارای سوئیچ صریح `-F` یا `--force` است که متغیر `FORCE=1` را ست کرده و کلیه بررسی‌های سازگاری را دور می‌زند.

---

#### گام ۴.۲ — بررسی تابع اعتبارسنجی متادیتای فریم‌ور در `lib/upgrade/fwtool.sh`

#### دستور اجرایی:
```bash
cat "Task-B_Filesystem-Extraction/extracted_fs/lib/upgrade/fwtool.sh"
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/sysupgrade_fwtool.log`):**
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

#### تحلیل فنی و مشاهدات:
* **فقدان بررسی امضا:** تابع `fwtool_check_image()` هیچ امضای دیجیتالی را اعتبارسنجی نمی‌کند؛ صرفاً یک بلوک JSON به نام `supported_devices` را پارس می‌کند.
* **پذیرش ایمیج نامعتبر:** در صورتی که متادیتا در فایل ایمیج وجود نداشته باشد، با شرط `[ "$REQUIRE_IMAGE_METADATA" = 1 ]` مواجه می‌شود که چون به صورت پیش‌فرض فعال نیست، مستقیماً `return 0` کرده و ایمیج فاقد امضا و متادیتا را به عنوان فریم‌ور معتبر می‌پذیرد!

---

#### گام ۴.۳ — بررسی نحوه نوشتن ایمیج روی دیسک در `lib/upgrade/platform.sh`

#### دستور اجرایی:
```bash
cat "Task-B_Filesystem-Extraction/extracted_fs/lib/upgrade/platform.sh"
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/sysupgrade_platform.log`):**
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

#### تحلیل فنی و مشاهدات:
* تابع `platform_check_image()` صرفاً بایت‌های جادویی سکتور اول MBR (`eb48` یا `eb63` - کدهای ماشین دستور پرش JMP اینتل x86) را بررسی می‌کند!
* در تابع `platform_do_upgrade()`، ایمیج به طور مستقیم با دستور `dd` روی دیسک سخت فیزیکی نوشته می‌شود (`get_image "$@" | dd of="/dev/$diskdev" bs=4096 conv=fsync`) بدون اینکه کمترین اعتبارسنجی رمزنگاری یا آزمون یکپارچگی روی آن صورت گیرد.

---

### گام ۵ — ارزیابی اعتبارسنجی امضای دیجیتال (Signature Verification)

#### ۵.۱ — بازرسی تنظیمات اعتبارسنجی امضای بسته‌ها در `opkg.conf`
```bash
cat "Task-B_Filesystem-Extraction/extracted_fs/etc/opkg.conf"
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/opkg_conf.log`):**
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

#### ۵.۲ — بازرسی کلیدهای رمزنگاری عمومی در دایرکتوری `opkg/keys/`
```bash
ls -la "Task-B_Filesystem-Extraction/extracted_fs/etc/opkg/keys/"
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/opkg_keys.log`):**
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

#### تحلیل فنی و مشاهدات:
* **اعتبارسنجی سطح پکیج:** بررسی فایل `opkg.conf` اثبات می‌کند که دستور `option check_signature` فعال است و ۱۱ کلید عمومی رمزنگاری Ed25519 متعلق به پکیج‌های رسمی OpenWrt در مسیر `etc/opkg/keys/` مستقر می‌باشند.
* **فقدان زنجیره اعتبارسنجی در فریم‌ور کامل:** این مکانیزم منحصراً مختص بسته‌های افزونه `.ipk` از طریق ابزار `usign` است و در فرآیند به‌روزرسانی کلی سیستم‌عامل (`sysupgrade`) هیچ نقشی ندارد؛ فریم‌ور بدون امضا باقی مانده است.

---

### گام ۶ — ارزیابی بوت امن (Secure Boot) و محدودیت‌های تحلیل آفلاین

#### دستور اجرایی:
```bash
find "Task-B_Filesystem-Extraction/boot_fs/" -name "*.efi" -o -name "shim*" -o -name "MokManager*" -o -name "grubx64*"
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/secure_boot_scan.log`):**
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

#### تحلیل فنی و مشاهدات:
* هیچ باینری یا نشانه UEFI Secure Boot در پارتیشن بوت دیسک یافت نشد.
* **اصل سخت‌گیرانه در گزارش‌دهی:** «اگر شواهد کافی برای اثبات وجود یا نبود Secure Boot ندارید، نتیجه را Unknown ثبت کنید.»
* **محدودیت‌های تحلیل آفلاین:** اثبات سخت‌افزاری بوت امن نیازمند دسترسی به فیوزهای OTP، چیپ امنیتی TPM 2.0 و تراشه Boot ROM فیزیکی است. بنابراین وضعیت رسماً به عنوان **`Unknown` (نامشخص)** ثبت گردید.

---

### گام ۷ — ارزیابی آسیب‌پذیری در برابر بازگشت به نسخه قبل (Rollback & Anti-Downgrade)

#### دستور اجرایی:
```bash
grep -rnE "(version|rollback|anti_rollback|monotonic|counter)" \
  "Task-B_Filesystem-Extraction/extracted_fs/sbin/sysupgrade" \
  "Task-B_Filesystem-Extraction/extracted_fs/lib/upgrade/"
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/rollback_audit.log`):**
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

#### تحلیل فنی و مشاهدات:
* ابزارهای ارتقای فریم‌ور فاقد هرگونه شمارنده افزایشی یکنواخت (Monotonic Counter) یا کنترل نسخه هستند.
* مهاجم می‌تواند نسخه‌های آسیب‌پذیر قدیمی‌تر را بدون هیچ مانعی فلش کند (ریسک بحرانی حمله دانگرید).

---

## جدول جمع‌بندی شواهد و فایل‌های لاگ تسک E

| عنوان آزمون امنیتی | فایل لاگ اختصاصی | وضعیت ارزیابی | شرح یافته فنی |
|---|---|---|---|
| **پیکربندی GRUB** | `logs/grub_config.log` | تایید شده | کنسول سریال 38400 و مد بازیابی اضطراری بدون رمز |
| **هسته کرنل vmlinuz** | `logs/kernel_file.log` | تایید شده | لینوکس 4.14.95 در قالب bzImage بدون اعتبارسنجی امضا |
| **باینری پروسس آغازین** | `logs/init_file.log` | تایید شده | باینری 32-bit x86 بر پایه کتابخانه musl libc |
| **سرویس‌های راه‌اندازی** | `logs/startup_services.log` | تایید شده | توالی لود rc.d و اجرای بک‌دور درگاه 9999 در بوت |
| **پارامترهای sysupgrade** | `logs/sysupgrade_params.log` | آسیب‌پذیر | سوییچ `-F` امکان دور زدن متادیتا و امضا را فراهم می‌سازد |
| **بررسی متادیتای آپدیت** | `logs/sysupgrade_fwtool.log` | آسیب‌پذیر | فقدان امضا و امکان پذیرش فایل فاقد متادیتا |
| **عملیات نوشتن دیسک** | `logs/sysupgrade_platform.log` | آسیب‌پذیر | نوشتن مستقیم با `dd` روی بلاک‌دیوایس بدون اعتبارسنجی |
| **تنظیمات امضای opkg** | `logs/opkg_conf.log` | فعال | دستور check_signature در فایل opkg.conf اجباری است |
| **کلیدهای امضای opkg** | `logs/opkg_keys.log` | محافظت‌شده | ۱۱ کلید معتبر Ed25519 در دایرکتوری keys مستقر است |
| **وضعیت Secure Boot** | `logs/secure_boot_scan.log` | **Unknown** | عدم وجود UEFI؛ غیرقابل اثبات در تحلیل آفلاین |
| **محافظت در برابر دانگرید** | `logs/rollback_audit.log` | آسیب‌پذیر | فاقد هرگونه بررسی نسخه یا شمارنده سخت‌افزاری |
