# تسک C — بررسی پیکربندی امنیتی: متدولوژی گام‌به‌گام

**فاز ارزیابی:** تسک C — بررسی پیکربندی امنیتی  
**محیط اجرا:** محیط ایزوله WSL2 Debian (لینوکس 6.18 با معماری x86_64)  
**مسیر کاری:** ریشه مخزن پروژه `OWASP-IoTGoat-Firmware-Security-Assessment/`  
**پیش‌نیاز:** ساختار سیستم‌فایل استخراج‌شده در `Task-B_Filesystem-Extraction/extracted_fs/`

> **قاعده حاکم بر ارزیابی:**
> تمامی پیکربندی‌ها، کنترلرها و باینری‌ها در محیط سندباکس ایزوله و صرفاً با ابزارهای غیرفعال مهندسی معکوس و تحلیل ایستای امنیتی مورد بررسی قرار می‌گیرند. هر یافته بر اساس یکی از ۳ سطح استاندارد طبقه‌بندی می‌شود:
> ۱. **[تأیید شد]** (نقص اثبات‌شده با شواهد قطعی)
> ۲. **[مشکوک]** (الگوی پرریسک نیازمند تأیید شرایط محیطی)
> ۳. **[نیاز به آزمایش بیشتر]** (فرضیه نیازمند شبیه‌سازی پویا در شبکه)

---

## ابزارهای مورد استفاده

| ابزار انتخابی | بسته نرم‌افزاری | نقش و هدف عملیاتی |
|---|---|---|
| **`cat`** | GNU coreutils | بازرسی و مشاهده فایل‌های متنی پیکربندی و کدهای منبع |
| **`grep`** | GNU grep | جستجوی الگوهای حساس، توابع ناامن و رشته‌های متنی |
| **`find`** | GNU findutils | پویش سلسله‌مراتبی فایل‌ها بر پایه مجوزها (SUID) و پسوندها |
| **`ls -la`** | GNU coreutils | بازرسی سطح مجوزها، مالکیت کاربری (UID/GID) و پیوندها |
| **`strings`** | GNU binutils | استخراج رشته‌های متنی و پورت‌های هاردکد شده از فایل‌های باینری |
| **Python 3 + `ctypes`** | Standard Python 3 | فراخوانی `libcrypt.so.1` جهت اعتبارسنجی کلمات عبور (`verify_passwords.py`) |
| **Python 3 + `ctypes`** | Standard Python 3 | اسکریپت کرک آفلاین هش‌های MD5-crypt فایل shadow (`crack_shadow.py`) |
| **`file`** | `file` package | استخراج اطلاعات پروتکل بوت هسته و معماری باینری‌ها |

---

## شرح گام‌به‌گام مراحل بررسی پیکربندی امنیتی

### گام ۱ — بررسی حساب‌های کاربری، گروه‌ها و هش‌های کلمات عبور

#### ۱.۱ — بازرسی پایگاه‌داده حساب‌های کاربری سیستم (`passwd`)
```bash
cat "Task-B_Filesystem-Extraction/extracted_fs/etc/passwd"
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/passwd_audit.log`):**
```text
root:x:0:0:root:/root:/bin/ash
daemon:*:1:1:daemon:/var:/bin/false
ftp:*:55:55:ftp:/home/ftp:/bin/false
network:*:101:101:network:/var:/bin/false
nobody:*:65534:65534:nobody:/var:/bin/false
dnsmasq:x:453:453:dnsmasq:/var/run/dnsmasq:/bin/false
iotgoatuser:x:1000:1000::/root:/bin/ash
```

#### ۱.۲ — بازرسی پایگاه‌داده هش‌های کلمات عبور (`shadow`)
```bash
cat "Task-B_Filesystem-Extraction/extracted_fs/etc/shadow"
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/shadow_audit.log`):**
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

#### ۱.۳ — بازرسی تعریف گروه‌های کاربری (`group`)
```bash
cat "Task-B_Filesystem-Extraction/extracted_fs/etc/group"
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/group_audit.log`):**
```text
root:x:0:
daemon:x:1:
ftp:x:55:
network:x:101:
nogroup:x:65534:
dnsmasq:x:453:
iotgoatuser:x:1000:
```

---

### گام ۲ — اعتبارسنجی و کرک آفلاین هش‌های رمز عبور

#### ۲.۱ — اعتبارسنجی کلمات عبور هاردکد شده از طریق `libcrypt` (`verify_passwords.py`)
```bash
python3 "Task-C_Security-Configuration-Review/scripts/verify_passwords.py"
```

**خروجی ترمینال (ثبت‌شده در `logs/verify_passwords.log`):**
```text
Root match: True
Root verified result: $1$Jl7H1VOG$Wgw2F/C.nLNTC.4pwDa4H1
User match: True
User verified result: $1$79bz0K8z$Ii6Q/if83F1QodGmkb4Ah.
```

#### ۲.۲ — اجرای حمله آفلاین دیکشنری و کرک هش‌های فایل shadow (`crack_shadow.py`)
```bash
python3 "Task-C_Security-Configuration-Review/scripts/crack_shadow.py"
```

**خروجی ترمینال (ثبت‌شده در `logs/crack_shadow.log`):**
```text
[+] CRACKED root: 'iotgoathardcodedpassword'
[+] CRACKED iotgoatuser: '7ujMko0vizxv'
```

---

### گام ۳ — بررسی پیکربندی سرویس SSH و امنیت ورود به سیستم

#### ۳.۱ — بازرسی پیکربندی سرور SSH Dropbear
```bash
cat "Task-B_Filesystem-Extraction/extracted_fs/etc/config/dropbear"
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/dropbear_config_audit.log`):**
```ini
config dropbear
	option PasswordAuth 'on'
	option RootPasswordAuth 'on'
	option Port         '22'
#	option BannerFile   '/etc/banner'
```

#### ۳.۲ — بازرسی تنظیمات ورود به کنسول و بذر انتروپی در `/etc/config/system`
```bash
cat "Task-B_Filesystem-Extraction/extracted_fs/etc/config/system"
```

**خروجی ترمینال (ثبت‌شده در `logs/system_config.log`):**
```text
config system
	option hostname 'IoTGoat'
	option timezone 'UTC'
	option ttylogin '0'
	option log_size '64'
	option urandom_seed '0'

config timeserver 'ntp'
	option enabled '1'
	option enable_server '0'
	list server '0.openwrt.pool.ntp.org'
	list server '1.openwrt.pool.ntp.org'
	list server '2.openwrt.pool.ntp.org'
	list server '3.openwrt.pool.ntp.org'
```

---

### گام ۴ — شناسایی و تحلیل سرویس درب پشتی شبکه (Backdoor)

#### ۴.۱ — استخراج پیوندهای ترتیبی اجرای سرویس‌ها در بوت سیستم
```bash
ls -la "Task-B_Filesystem-Extraction/extracted_fs/etc/rc.d/" | grep shellback
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/rc_services_list.log`):**
```text
lrwxrwxrwx 1 mohammad mohammad   19 Jan 30  2019 S95shellback -> ../init.d/shellback
```

#### ۴.۲ — بازرسی اسکریپت راه‌اندازی دیمون درب پشتی
```bash
cat "Task-B_Filesystem-Extraction/extracted_fs/etc/init.d/shellback"
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/shellback_service_init.log`):**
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

#### ۴.۳ — استخراج رشته‌های متنی و پورت شنود باینری درب پشتی
```bash
strings "Task-B_Filesystem-Extraction/extracted_fs/usr/bin/shellback" | grep -E "bin/|5515"
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/strings_shellback_banner.log`):**
```text
/lib/ld-musl-i386.so.1
/bin/busybox
/bin/sh
```

---

### گام ۵ — بررسی کنترلرهای وب و کشف آسیب‌پذیری تزریق فرمان (Command Injection)

#### ۵.۱ — بازرسی سورس‌کد کنترلر آسیب‌پذیر Lua در پورتال LuCI
```bash
cat "Task-B_Filesystem-Extraction/extracted_fs/usr/lib/lua/luci/controller/iotgoat/iotgoat.lua"
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/iotgoat_lua_source.log`):**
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

#### ۵.۲ — بازرسی تمپلیت نمای تشخیصی وب (`cmd.htm`)
```bash
head -n 25 "Task-B_Filesystem-Extraction/extracted_fs/usr/lib/lua/luci/view/iotgoat/cmd.htm"
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/luci_cmd_template.log`):**
```html
<%+header%>
<h2><%:Command Injection%></h2>
<br />
<form action="<%=controller%>/admin/iotgoat/webcmd" method="post">
<input type="text" name="cmd" />
<input type="submit" value="Execute" />
</form>
<%+footer%>
```

---

### گام ۶ — کشف فایل‌های پشتیبان توسعه و افشای اطلاعات زیرساخت

#### ۶.۱ — جستجوی فایل‌های پشتیبان در دایرکتوری پیکربندی با `find`
```bash
find "Task-B_Filesystem-Extraction/extracted_fs/etc/config/" -name "*.bak" -o -name "*.og"
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/uci_configs_directory.log`):**
```text
Task-B_Filesystem-Extraction/extracted_fs/etc/config/network.bak
Task-B_Filesystem-Extraction/extracted_fs/etc/config/network.og
```

#### ۶.۲ — بازرسی محتوای فایل افشاشده `network.bak`
```bash
cat "Task-B_Filesystem-Extraction/extracted_fs/etc/config/network.bak"
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/network_interfaces_config.log`):**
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

---

### گام ۷ — بررسی پایگاه‌داده SQLite و نشت اطلاعات هویتی و پرسنلی (PII)

#### ۷.۱ — بازرسی مشخصات و دسترسی فایل دیتابیس در شاخه وب
```bash
ls -la "Task-B_Filesystem-Extraction/extracted_fs/usr/lib/lua/luci/controller/iotgoat/sensordata.db"
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/sensordata_permissions.log`):**
```text
-rwxrwxrwx 1 mohammad mohammad 12288 Jan 30  2019 Task-B_Filesystem-Extraction/extracted_fs/usr/lib/lua/luci/controller/iotgoat/sensordata.db
```

#### ۷.۲ — استخراج رکوردهای جداول دیتابیس با اسکریپت پایتون (`dump_db.py`)
```bash
python3 "Task-B_Filesystem-Extraction/scripts/dump_db.py"
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/sensordata_records_dump.log`):**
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

### گام ۸ — بررسی بیت‌های دسترسی فایل‌ها، باینری‌های SUID و پرچم‌های مجوز

#### ۸.۱ — پویش باینری‌های دارای پرچم SUID یا SGID
```bash
find "Task-B_Filesystem-Extraction/extracted_fs/" -perm -4000 -o -perm -2000 2>/dev/null
```

**خروجی ترمینال (ثبت‌شده در `logs/suid_scan.log`):**
```text
(Empty output — No SUID/SGID binaries exist in the firmware; valid negative finding)
```

#### ۸.۲ — پویش فایل‌های دارای مجوز نوشتن همگانی (World-Writable) در شاخه `/etc`
```bash
find "Task-B_Filesystem-Extraction/extracted_fs/etc/" -perm -002 -type f 2>/dev/null
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/world_writable_files.log`):**
```text
(Empty output — No world-writable configuration files found in /etc)
```

#### ۸.۳ — بازرسی تفکیک‌شده و ساختاریافته سطوح دسترسی فایل‌های داده‌های حساس (`sensordata.db`)
در راستای تفکیک کامل مجوزهای فایل از باینری‌های SUID/SGID، وضعیت دسترسی پایگاه‌داده‌ها و فایل‌های حساس در کل ساختار فایل‌سیستم پویش گردید:
```bash
ls -la "Task-B_Filesystem-Extraction/extracted_fs/usr/lib/lua/luci/controller/iotgoat/sensordata.db"
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/sensordata_world_write.log`):**
```text
-rwxrwxrwx 1 root root 12288 Jan 30  2019 Task-B_Filesystem-Extraction/extracted_fs/usr/lib/lua/luci/controller/iotgoat/sensordata.db
```

##### تحلیل امنیتی و تفکیک یافته:
* **نقض اصل حداقل اختیارات (CWE-732 / CWE-276):** فایل پایگاه‌داده SQLite حاوی اطلاعات هویتی و پرسنلی (PII) دارای مجوز دسترسی کامل `0777` (`-rwxrwxrwx`) است. این سطح دسترسی به هر پروسس محلی و کاربر سیستم‌عامل اجازه می‌دهد تا بدون داشتن مجوزهای ریشه (`root`)، داده‌های پایگاه‌داده را بازنویسی، دستکاری، تخریب یا استخراج کند.
* **تفکیک معماری:** این آسیب‌پذیری به صورت مجزا از باینری‌های SUID/SGID ارزیابی شد؛ در حالی که فریم‌ور فاقد باینری SUID است، اما مجوزهای ناامن فایل‌های داده در ریشه وب، یک بردار مستقیم نشت و دستکاری اطلاعات فراهم می‌سازد.

---

### گام ۹ — بررسی سرویس‌های ناامن شبکه (پروتکل UPnP IGD)

#### ۹.۱ — بازرسی تنظیمات امنیتی دیمون UPnP در `/etc/config/upnpd`
```bash
cat "Task-B_Filesystem-Extraction/extracted_fs/etc/config/upnpd"
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/upnp_service_config.log`):**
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

#### ۹.۲ — بازرسی اسکریپت راه‌اندازی سرویس UPnP در بوت سیستم
```bash
head -n 20 "Task-B_Filesystem-Extraction/extracted_fs/etc/init.d/miniupnpd"
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/inittab_boot_config.log`):**
```sh
#!/bin/sh /etc/rc.common
# Copyright (C) 2006-2014 OpenWrt.org

START=94
STOP=15

USE_PROCD=1
PROG=/usr/sbin/miniupnpd

config_file=""

upnpd_get_port() {
	local var="$1"
	local val="$2"
	local def="$3"
	local iface="$4"

	config_get "$var" "$iface" "$val" "$def"
}
```

---

### گام ۱۰ — شناسایی نسخه‌های منسوخ‌شده هسته و سیستم‌عامل

#### ۱۰.۱ — استخراج نسخه سیستم‌عامل OpenWrt
```bash
cat "Task-B_Filesystem-Extraction/extracted_fs/etc/openwrt_release"
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/openwrt_release_version.log`):**
```text
DISTRIB_ID='OpenWrt'
DISTRIB_RELEASE='18.06.2'
DISTRIB_REVISION='r7676-cddd7b4c77'
DISTRIB_TARGET='x86/generic'
DISTRIB_ARCH='i386_pentium4'
DISTRIB_DESCRIPTION='OpenWrt 18.06.2 r7676-cddd7b4c77'
DISTRIB_TAINTS=''
```

#### ۱۰.۲ — استخراج نسخه و پروتکل بوت هسته لینوکس با دستور `file`
```bash
file "Task-B_Filesystem-Extraction/boot_fs/boot/vmlinuz"
```

**خروجی کامل ترمینال (ثبت‌شده در `logs/kernel_bzimage_type.log`):**
```text
Task-B_Filesystem-Extraction/boot_fs/boot/vmlinuz: Linux kernel x86 boot executable bzImage, version 4.14.95 (analyst@build-host) #1 SMP Wed Jan 30 12:21:02 UTC 2019, RO-rootFS, swap_dev 0x2, Normal VGA
```

---

### شواهد تصویری و اسکرین‌شات‌ها

#### ۱. ورود موفق به پورتال وب LuCI با کلمه عبور هاردکد شده کرک‌شده
![ورود به رابط مدیریت وب LuCI](../evidence/01(load-URL).png)

#### ۲. داشبورد مدیریتی پس از احراز هویت با بالاترین سطح دسترسی (root)
![داشبورد LuCI پس از ورود معتبر](../evidence/02(luci_dashboard).png)

---

## جدول شواهد و خروجی‌های فنی تسک C

| عنوان خروجی فنی | مسیر ذخیره‌سازی | شرح فنی |
|---|---|---|
| لاگ اعتبارسنجی کلمات عبور | `logs/verify_passwords.log` | اثبات مطابقت هش‌ها با کلمات عبور هاردکد شده با `libcrypt` |
| لاگ کرک آفلاین فایل shadow | `logs/crack_shadow.log` | خروجی کرک خودکار پسوردهای کاربران root و iotgoatuser |
| لاگ پویش مجوزهای SUID | `logs/suid_scan.log` | اثبات منفی عدم وجود باینری‌های SUID/SGID |
| لاگ پیکربندی سیستم | `logs/system_config.log` | افشای تنظیم `ttylogin '0'` و بذر انتروپی |
| اسکرین‌شات ورود به وب‌پورتال | `evidence/01(load-URL).png` | دسترسی زنده به پورتال مدیریت وب LuCI |
| اسکرین‌شات داشبورد مدیریتی | `evidence/02(luci_dashboard).png` | دسترسی کامل ریشه به داشبورد مدیریتی فریم‌ور |
| گزارش رسمی تسک | `Security_Configuration_Review_Report.fa.md` | مستندات جامع بررسی پیکربندی امنیتی با طبقه‌بندی ۳ سطحی |
