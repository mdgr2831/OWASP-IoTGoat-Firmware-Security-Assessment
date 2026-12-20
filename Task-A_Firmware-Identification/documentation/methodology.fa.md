# تسک A — شناسایی و آنالیز ساختار فریم‌ور: متدولوژی گام‌به‌گام

**فاز ارزیابی:** تسک A — شناسایی فریم‌ور  
**محیط اجرا:** محیط ایزوله WSL2 Debian (لینوکس 6.18 با معماری x86_64) و هایپروایزر VMware Workstation Pro
**مسیر کاری:** ریشه مخزن پروژه `OWASP-IoTGoat-Firmware-Security-Assessment/`

---

## ابزارهای مورد استفاده

| ابزار انتخابی | بسته نرم‌افزاری | نقش و هدف عملیاتی |
|---|---|---|
| **`sha256sum` / `md5sum`** | GNU coreutils | کنترل یکپارچگی رمزنگاری و تطابق با مقادیر رسمی |
| **`file` (libmagic)** | `file` package | شناسایی نوع کانتینر با بررسی بایت‌های جادویی (Magic Bytes) |
| **`qemu-img`** | `qemu-utils` package | تبدیل دیسک مجازی VMDK به ایمیج خام خطی `raw` |
| **`fdisk`** | `util-linux` package | بررسی ساختار MBR و استخراج مرزهای سکتوری پارتیشن‌ها |
| **`binwalk`** | `binwalk` package | پویش امضاهای باینری فریم‌ور و تشخیص سوپربلاک‌ها |
| **Python 3 + Matplotlib** | Standard Python 3 | محاسبه ریاضی و رسم نمودار توزیع انتروپی شانون |

---

## شرح گام‌به‌گام مراحل شناسایی فریم‌ور

### گام ۱ — کنترل یکپارچگی رمزنگاری (الزام اجباری پیش از آغاز آزمون)

پیش از آغاز هرگونه فرآیند مهندسی معکوس، اطمینان از صحت و عدم دستکاری فریم‌ور الزامی است:

#### ۱.۱ — محاسبه هش یکپارچگی SHA-256
```bash
sha256sum Sources/IoTGoat-x86.vmdk
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/sha256sum.log`):**
```text
9f407cf4630dd9673b6e8da61509e61be7062f76fddacdaa98520de7d4d5018a  Sources/IoTGoat-x86.vmdk
```

#### ۱.۲ — محاسبه هش یکپارچگی MD5
```bash
md5sum Sources/IoTGoat-x86.vmdk
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/md5sum.log`):**
```text
764f391b6a72cb7009c989cbd98698d1  Sources/IoTGoat-x86.vmdk
```

**راستی‌آزمایی:** مقدار SHA-256 با فهرست رسمی انتشار در مخزن گیت‌هاب OWASP IoTGoat `https://github.com/OWASP/IoTGoat/releases` تطابق ۱۰۰٪ بیت‌به‌بیت دارد.

---

### گام ۲ — شناسایی فرمت کانتینر فریم‌ور

```bash
file Sources/IoTGoat-x86.vmdk
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/file_analysis.log`):**
```
Sources/IoTGoat-x86.vmdk: VMware4 disk image
```

---

### گام ۳ — تبدیل ایمیج VMDK به تصویر باینری خام تخت (Raw)

فایل VMDK یک دیسک مجازی از نوع پویا و پراکنده (Sparse) است. جهت امکان‌پذیر شدن استخراج آفست‌های دقیق سکتوری برای ابزارهای `dd`، `fdisk` و `binwalk`، ایمیج به ساختار باینری خام خطی ۱:۱ تبدیل می‌شود:

#### ۳.۱ — تبدیل دیسک مجازی به ایمیج خام با ابزار `qemu-img`
```bash
qemu-img convert -p -f vmdk -O raw Sources/IoTGoat-x86.vmdk Sources/IoTGoat-x86.raw
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/qemu_convert.log`):**
```text
    (100.00/100%)
```

#### ۳.۲ — راستی‌آزمایی حجم فیزیکی فایل خام تولیدشده با `ls`
```bash
ls -lh Sources/IoTGoat-x86.raw
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/raw_image_stat.log`):**
```text
-rw-r--r-- 1 analyst analyst 273M Oct 29 12:45 Sources/IoTGoat-x86.raw
```

#### ۳.۳ — شناسایی ساختار باینری فایل خام با ابزار `file`
```bash
file Sources/IoTGoat-x86.raw
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/raw_image_file.log`):**
```text
Sources/IoTGoat-x86.raw: DOS/MBR boot sector
```

**تحلیل فنی:** تبدیل موفقیت‌آمیز ایمیج فریم‌ور به یک تصویر دیسک تخت به حجم دقیق ۲۸۵,۷۳۶,۹۶۰ بایت (۲۷۲.۵ مگابایت، ۵۵۸,۰۸۰ سکتور) با جدول استاندارد MBR در سکتور ۰.

---

### گام ۴ — تحلیل جدول پارتیشن‌های MBR

```bash
fdisk -l Sources/IoTGoat-x86.raw
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/fdisk_mbr.log`):**
```text
Disk Sources/IoTGoat-x86.raw: 272.5 MiB, 285736960 bytes, 558080 sectors
Units: sectors of 1 * 512 = 512 bytes
Sector size (logical/physical): 512 bytes / 512 bytes
I/O size (minimum/optimal): 512 bytes / 512 bytes
Disklabel type: dos
Disk identifier: 0x02b9c201

Device                   Boot Start    End Sectors  Size Id Type
Sources/IoTGoat-x86.raw1 *      512  33279   32768   16M 83 Linux
Sources/IoTGoat-x86.raw2      33792 558079  524288  256M 83 Linux
```

**تحلیل آفست‌ها و ساختار پارتیشن‌ها:**
* پارتیشن ۱ از سکتور ۵۱۲ آغاز می‌شود: آفست بایتی `512 × 512 = 262,144` (`0x40000`) با حجم ۱۶ مگابایت. دارای فلگ بوت فعال (`*`).
* پارتیشن ۲ از سکتور ۳۳۷۹۲ آغاز می‌شود: آفست بایتی `33792 × 512 = 17,301,504` (`0x1080000`) با حجم اسمی ۲۵۶ مگابایت (حاوی داده‌های سیستم‌فایل ریشه).

---

### گام ۵ — پویش امضاهای باینری فریم‌ور با Binwalk

```bash
binwalk Sources/IoTGoat-x86.raw
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/binwalk_raw.log`):**
```text
DECIMAL       HEXADECIMAL     DESCRIPTION
--------------------------------------------------------------------------------
262144        0x40000         Linux EXT filesystem, blocks count: 4096, image size: 4194304, rev 2.0, ext2 filesystem data, UUID=57f8f4bc-abf4-655f-bf67-946fc0f9c0f9
5325930       0x51446A        xz compressed data
17301504      0x1080000       Squashfs filesystem, little endian, version 4.0, compression:xz, size: 3481630 bytes, 1352 inodes, blocksize: 262144 bytes, created: 2019-01-30 12:21:02
```

**تحلیل فنی یافته‌های Binwalk:**
* آفست `0x40000` دقیقاً با سکتور ۵۱۲ جدول پارتیشن مطابقت دارد و حاوی سیستم‌فایل Ext2 است.
* آفست `0x51446A` حاوی داده‌های فشرده‌شده هسته لینوکس `vmlinuz` با الگوریتم XZ است.
* آفست `0x1080000` دقیقاً بر سکتور ۳۳۷۹۲ منطبق بوده و حاوی سیستم‌فایل ریشه SquashFS نسخه ۴.۰ می‌باشد.

---

### گام ۶ — تحلیل ریاضی انتروپی شانون (`entropy_analysis.py`)

محاسبه انتروپی در سراسر فایل خام جهت تفکیک نواحی رمزشده/فشرده از کدهای اجرایی و فضاهای خالی پدینگ:

```bash
python3 "Task-A_Firmware-Identification/scripts/entropy_analysis.py"
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/entropy_analysis.log`):**
```text
Entropy plot generated successfully
Saved to: Task-A_Firmware-Identification/evidence/01-entropy_plot.png
```

اسکریپت `entropy_analysis.py` فایل را در پنجره‌های ۶۴ کیلوبایتی خوانده، فرمول انتروپی شانون را محاسبه کرده و نمودار را در پوشه `evidence/01-entropy_plot.png` ذخیره می‌نماید:

$$H(X) = -\sum_{i=1}^{n} P(x_i) \log_2 P(x_i)$$

---

### گام ۷ — استخراج و بازرسی پارتیشن بوت (Ext2)

#### ۷.۱ — جداسازی سکتوری پارتیشن بوت با دستور `dd`
با توجه به خروجی `fdisk`، پارتیشن بوت از سکتور ۵۱۲ آغاز شده و دارای طول ۳۲,۷۶۸ سکتور (۱۶ مگابایت) است:

```bash
dd if=Sources/IoTGoat-x86.raw bs=512 skip=512 count=32768 of=Sources/boot.ext2
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/boot_partition_dd.log`):**
```text
32768+0 records in
32768+0 records out
16777216 bytes (17 MB, 16 MiB) copied, 0.0418 s, 401 MB/s
```

#### ۷.۲ — بازگشایی و استخراج محتویات پارتیشن با ابزار `7z`
استخراج ساختار درختی و فایل‌های درون ایمیج Ext2 به پوشه هدف:

```bash
7z x Sources/boot.ext2 -o"Task-B_Filesystem-Extraction/boot_fs/" -y
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/7z_boot_extract.log`):**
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

#### ۷.۳ — بازرسی و تحلیل فایل پیکربندی بوت‌لودر (`grub.cfg`)
مشاهده پارامترهای راه‌اندازی کرنل و گزینه‌های بوت‌لودر GRUB 2:

```bash
cat "Task-B_Filesystem-Extraction/boot_fs/boot/grub/grub.cfg"
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/grub_cfg_audit.log`):**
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

**تحلیل فنی یافته‌های بوت‌لودر:**
* کنسول سریال روی باودریت ۳۸۴۰۰ برای عیب‌یابی درگاه سریال فعال است (`console=ttyS0,38400n8`).
* پارامتر `rootfstype=squashfs` صراحتاً نوع سیستم‌فایل ریشه را تایید می‌کند.
* هسته بدون initramfs مستقل (`noinitrd`) لود شده و مستقیماً پارتیشن SquashFS را به عنوان ریشه مانت می‌کند.

---

### گام ۸ — شناسایی سیستم‌فایل ریشه SquashFS

```bash
# Inspect SquashFS superblock at offset 17301504 (Sector 33792)
dd if=Sources/IoTGoat-x86.raw bs=1 skip=17301504 count=128 2>/dev/null | xxd | head -20
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/squashfs_superblock.log`):**
```text
00000000: 6873 7173 4805 0000 ae96 515c 0000 0400  hsqsH.....Q\....
00000010: 1f00 0000 0400 1200 c006 0100 0400 0000  ................
00000020: c10d e620 0000 0000 1e20 3500 0000 0000  ... ..... 5.....
00000030: 1620 3500 0000 0000 ffff ffff ffff ffff  . 5.............
00000040: 42bc 3400 0000 0000 aee0 3400 0000 0000  B.4.......4.....
00000050: 0c16 3500 0000 0000 0020 3500 0000 0000  ..5...... 5.....
00000060: 0c80 0000 0400 1500 0900 9000 4000 fd37  ............@..7
00000070: 7a58 5a00 0001 6922 de36 04c1 ea9c 0880  zXZ...i".6......
```

**تحلیل تخصصی بایت‌های سوپربلاک:**
* بایت‌های `68 73 71 73` (کد اسکی `hsqs`): امضای استاندارد (Magic Number) سیستم‌فایل SquashFS نسخه ۴.۰ در قالب Little Endian.
* بایت‌های `48 05 00 00` (مقدار هگز `0x0548`): تعداد دقیق گره‌های فایل برابر با **۱,۳۵۲ Inode**.
* رشته متنی `zXZ` در انتهای هگز‌دامپ (`7a 58 5a 00`): شناسه الگوریتم فشرده‌سازی **XZ (LZMA2)**.

---

### شواهد تصویری و اسکرین‌شات‌ها

#### ۱. تنظیمات و مشخصات ماشین مجازی در VMware Workstation Pro
![پیکربندی ماشین مجازی در VMware](../evidence/00_vmware_workstation_gui.png)

#### ۲. تأیید برقراری ارتباط زنده شبکه و دسترسی تعاملی SSH
![اتصال زنده شبکه SSH](../evidence/02-ssh-to_vmware.png)

#### ۳. بررسی اینترفیس‌های شبکه و آدرس‌های IP در کنسول زنده (`ifconfig`)
![کنسول ماشین مجازی در VMware](../evidence/03_IoTGoat_running_console.png)

#### ۴. نمودار انتروپی شانون کل دیسک (بلاک‌های ۶۴ کیلوبایتی)
![نمودار انتروپی شانون کل دیسک](../evidence/01-entropy_plot.png)

---

## جدول شواهد و خروجی‌های فنی تسک A

| عنوان خروجی فنی | مسیر فایل | شرح فنی |
|---|---|---|
| هش یکپارچگی SHA-256 | `logs/sha256sum.log` | هش اعتبارسنجی یکپارچگی بیت‌به‌بیت فایل VMDK |
| هش یکپارچگی MD5 | `logs/md5sum.log` | هش ثانویه کنترل یکپارچگی |
| خروجی دستور `file` | `logs/file_analysis.log` | تشخیص کانتینر VMDK |
| تبدیل ایمیج با qemu-img | `logs/qemu_convert.log` | فرآیند تبدیل دیسک مجازی به ایمیج خام خطی |
| خروجی دستور `fdisk` | `logs/fdisk_mbr.log` | جدول پارتیشن و آفست‌های سکتوری |
| خروجی اسکن `binwalk` | `logs/binwalk_raw.log` | نقشه باینری مؤلفه‌های فریم‌ور |
| تحلیل انتروپی ریاضی | `logs/entropy_analysis.log` | لاگ اجرای اسکریپت انتروپی شانون |
| برش پارتیشن بوت با dd | `logs/boot_partition_dd.log` | جداسازی سکتوری پارتیشن بوت |
| استخراج فایل‌های بوت با 7z | `logs/7z_boot_extract.log` | استخراج دایرکتوری بوت و هسته |
| پیکربندی بوت‌لودر GRUB | `logs/grub_cfg_audit.log` | پارامترهای راه‌اندازی کرنل در grub.cfg |
| هگز‌دامپ سوپربلاک SquashFS | `logs/squashfs_superblock.log` | اثبات بایت‌های `hsqs` و فشرده‌سازی XZ |
| نمودار انتروپی | `evidence/01-entropy_plot.png` | منحنی توزیع تصادفی بودن داده‌ها |
| ایمیج باینری خام خطی | `Sources/IoTGoat-x86.raw` | فایل کاری دیسک تخت ۲۷۲.۵ مگابایتی |
| گزارش رسمی تسک | `Firmware_Identification_Report.fa.md` | مستندات کامل شناسایی فریم‌ور |
