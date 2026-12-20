# تسک B — گزارش استخراج و بررسی سیستم‌فایل

**مرجع سند:** تسک B — استخراج سیستم‌فایل  
**فریم‌ور هدف:** OWASP IoTGoat `IoTGoat-x86.vmdk`  
**مسیر محلی سیستم‌فایل ریشه استخراج‌شده:** `Task-B_Filesystem-Extraction/extracted_fs`

> **قاعده ایمنی حاکم:**
> اجرای مستقیم فایل‌های ناشناخته و باینری‌های هدف روی سیستم اصلی تحلیلگر اکیداً ممنوع است. کلیه فرآیندهای بازگشایی و تحلیل جامع سیستم‌فایل منحصراً درون محیط ایزوله سندباکس و با ابزارهای بازرسی غیرفعال انجام گرفته است.

> [!IMPORTANT]
> **نکته فنی پیرامون متادیتای سیستم‌فایل میزبان (Extraction Artifact Caveat):**
> در فرآیند استخراج سیستم‌فایل ریشه بر روی دیسک‌های میزبان فاقد پشتیبانی ذاتی از مجوزهای POSIX (نظیر پارتیشن‌های NTFS ویندوز در محیط WSL2)، ساختار دسترسی‌ها و مالکیت فایل‌ها بر اساس تنظیمات پیش‌فرض میزبان شبیه‌سازی می‌شود (منجر به نمایش دسترسی ظاهری `0777` و مالکیت کاربر جاری ویندوز).
> **مرجع قطعی و معتبر (Authoritative Baseline):** تنها مرجع موثق برای استخراج و استناد به مجوزهای فایل، شناسه کاربری/گروهی (UID/GID) و تاریخچه زمانی، ساختار باینری ابربلوک (Superblock) کانتینر اصلی SquashFS است که با دستور `unsquashfs -ll Sources/rootfs.squashfs` خوانده می‌شود. تحلیل‌های این پروژه با انضباط کامل، آثار و خطاهای ناشی از محیط میزبان را از شواهد واقعی فریم‌ور تفکیک نموده است.

> [!NOTE]
> **نکته بسته‌بندی تحویل (خروجی بازتولیدشدنی):**
> سیستم‌فایل ریشه استخراج‌شده (`Task-B_Filesystem-Extraction/extracted_fs/`) **به‌صورت عمدی از آرشیو تحویل حذف شده است**. این پوشه شامل ۲۱۴ لینک نمادین یونیکسی (مانند `bin/ls -> busybox`) است که روی میزبان ویندوز آرشیو نمی‌شوند، به‌علاوه باینری‌های بومی هدف (از جمله فایل اجرایی درب‌پشتی `shellback`) که ممکن است آنتی‌ویروس میزبان را فعال کنند. کل این درخت از روی فایل نگه‌داشته‌شده `Sources/rootfs.squashfs` و با دستور `unsquashfs Sources/rootfs.squashfs` کاملاً بازتولیدشدنی است.

---

## ۱. خلاصه اجرایی

این گزارش مستندات مربوط به متدولوژی استخراج، تفکیک ساختار و بررسی فنی سیستم‌فایل ریشه (Rootfs) و پارتیشن بوت فریم‌ور OWASP IoTGoat را در ۸ محور کلیدی تشریح می‌کند.

در این فرآیند، بخش‌های زیر با موفقیت استخراج و بازرسی شدند:
* **پارتیشن بوت (Boot Partition):** سیستم‌فایل Ext2 با حجم ۱۶ مگابایت حاوی تنظیمات بوت‌لودر GRUB 2 و هسته لینوکس نسخه 4.14.95.
* **پارتیشن سیستم‌فایل ریشه (Rootfs):** تعداد ۱,۲۴۶ فایل، ۱۰۵ پوشه و ۲۱۴ پیوند نمادین (Symlink) استخراج‌شده از پارتیشن فشرده SquashFS 4.0.
* **سیستم‌عامل و مشخصات هدف:** سیستم‌عامل تعبیه‌شده OpenWrt 18.06.2 `r7676-cddd7b4c77` کامپایل‌شده برای معماری `x86/generic` (`i386_pentium4`).

---

## ۲. سلسله‌مراتب ساختار دایرکتوری سیستم‌فایل (Directory Structure)

بررسی ساختار درختی ریشه نشان‌دهنده چیدمان استاندارد توزیع‌های لینوکس تعبیه‌شده و سیستم‌عامل OpenWrt است:

```
extracted_fs/
├── bin/          # Essential system utilities & BusyBox symlinks
├── dev/          # Standard Linux device nodes (console, null, tty, urandom)
├── etc/          # System configuration, centralized UCI files, init scripts, and Dropbear
├── lib/          # Shared dynamic libraries (musl libc, libgcc_s, libubus, libuci)
├── mnt/          # Mount points for temporary peripheral filesystems
├── overlay/      # Writable layer overlay mount point (JFFS2/mini_fo)
├── proc/         # Mount point for kernel procfs pseudo-filesystem
├── rom/          # Read-only base ROM mount reference
├── root/         # Superuser home directory (/root)
├── sbin/         # Administrative system binaries (procd, ubusd, fw3, sysupgrade)
├── sys/          # Mount point for sysfs pseudo-filesystem
├── tmp/          # Writable temporary storage in RAM (tmpfs)
├── usr/          # Userland secondary hierarchy (bin, sbin, lib)
├── var -> tmp    # Symlink pointing to /tmp
└── www/          # LuCI web management application and HTTP document root
```

---

## ۳. بررسی تفصیلی مؤلفه‌های الزامی سیستم‌فایل (موارد ۸ گانه)

### ۳.۱ ساختار دایرکتوری‌ها (Directory Structure)
سیستم‌فایل ریشه استخراج‌شده دارای **۱۰۵ دایرکتوری** در سطوح مختلف است. فهرست کامل ساختار تا سطح ۲ در لاگ `logs/directory_tree.log` ذخیره گردیده است. تفکیک دقیق دایرکتوری‌های حساس مانند `/etc/config`، `/usr/lib/lua/luci` و `/etc/init.d` پایه و اساس کشف سایر آسیب‌پذیری‌ها را فراهم ساخته است.

### ۳.۲ اسکریپت‌های راه‌اندازی (Startup Scripts)
توزیع OpenWrt از مدیر فرآیند `procd` و ساختار استاندارد `/etc/rc.common` برای راه‌اندازی سرویس‌ها در زمان بوت استفاده می‌کند. پیوندهای ترتیبی در `/etc/rc.d/` نحوه و اولویت بالا آمدن دیمون‌ها را تعیین می‌کنند:
* فهرست کامل اسکریپت‌ها در لاگ `logs/services_rc.log` ثبت شده است.
* **یافته کلیدی:** پیوند `/etc/rc.d/S95shellback` که به اسکریپت `/etc/init.d/shellback` اشاره دارد، یک دیمون مشکوک و غیررسمی را با بالاترین سطح دسترسی در مرحله نهایی بوت اجرا می‌کند.

### ۳.۳ پیکربندی سیستم (System Configuration)
بررسی فایل‌های پیکربندی هسته سیستم در `/etc/config/system` و `/etc/sysctl.conf`:
* **دسترسی کنسول بدون احراز هویت:** در فایل `/etc/config/system` پارامتر `option ttylogin '0'` تنظیم شده است؛ این بدان معناست که هرگونه دسترسی فیزیکی، پورت سریال، یا کنسول ماشین مجازی مستقیماً شل root را بدون درخواست کلمه عبور باز می‌کند!
* **غیرفعال بودن تولید بذر تصادفی:** پارامتر `option urandom_seed '0'` باعث تضعیف کیفیت انتروپی کلیدهای رمزنگاری در زمان راه‌اندازی اولیه می‌گردد.
* **فقدان سخت‌سازی کرنل:** فایل `/etc/sysctl.conf` فاقد تنظیمات امنیتی مدرن (نظیر محافظت در برابر جعل آدرس IP و محدودسازی dmesg) است.

### ۳.۴ حساب‌های کاربری و کلمات عبور (User / Account Configuration)
بررسی فایل‌های `/etc/passwd` و `/etc/shadow` حاکی از نقایص امنیتی شدید در مدیریت هویت است:

**محتوای فایل: `/etc/passwd`**
```text
root:x:0:0:root:/root:/bin/ash
daemon:*:1:1:daemon:/var:/bin/false
ftp:*:55:55:ftp:/home/ftp:/bin/false
network:*:101:101:network:/var:/bin/false
nobody:*:65534:65534:nobody:/var:/bin/false
dnsmasq:x:453:453:dnsmasq:/var/run/dnsmasq:/bin/false
iotgoatuser:x:1000:1000::/root:/bin/ash
```

**محتوای فایل: `/etc/shadow`**
```text
root:$1$Jl7H1VOG$Wgw2F/C.nLNTC.4pwDa4H1:18145:0:99999:7:::
iotgoatuser:$1$79bz0K8z$Ii6Q/if83F1QodGmkb4Ah.:18145:0:99999:7:::
```

#### یافته‌های کلیدی در بخش مدیریت کاربران:
1. **الگوریتم هش‌گذاری منسوخ:** استفاده از الگوریتم قدیمی MD5-crypt (`$1$`) که در برابر حملات کرک آفلاین با دیکشنری و کارت‌های گرافیک مدرن کاملاً بی‌دفاع است.
2. **کلمه عبور هاردکد شده Root:** هش مربوط به کاربر root در چند ثانیه شکسته شد و برابر با کلمه عبور پیش‌فرض `iotgoathardcodedpassword` است.
3. **تفکیک نامناسب دسترسی‌ها (Insecure Privilege Separation):** کاربر غیراصلی `iotgoatuser` (با UID 1000)، پوشه خانگی حساس `/root` را به عنوان مسیر خانگی دارد و دسترسی شل تعاملی معتبر `/bin/ash` به آن داده شده است.
4. **کلمه عبور ضعیف حساب دوم:** هش کاربر `iotgoatuser` نیز کرک شد و عبارت `7ujMko0vizxv` می‌باشد.

### ۳.۵ سرویس‌های نصب‌شده (Installed Services)
بررسی سرویس‌های پس‌زمینه نصب‌شده در سیستم:

| اولویت | مسیر اسکریپت | سرویس و فرآیند | شرح عملکرد و ریسک امنیتی |
|:---:|:---|:---|:---|
| **S10** | `/etc/init.d/boot` | Init / procd | مانت سیستم‌فایل‌های اولیه و راه‌اندازی هسته |
| **S12** | `/etc/init.d/rpcd` | rpcd daemon | دیمون RPC اوپن‌ورت روی سوکت محلی ubus |
| **S19** | `/etc/init.d/dropbear` | Dropbear SSH | سرور SSH؛ **ورود با پسورد ریشه فعال است (`RootPasswordAuth 'on'`)** |
| **S19** | `/etc/init.d/firewall` | fw3 / iptables | فایروال سیستم با قواعد عبور باز روی اینترفیس اینترنت |
| **S20** | `/etc/init.d/network` | netifd | دیمون مدیریت رابط‌های شبکه و بریج |
| **S50** | `/etc/init.d/uhttpd` | uhttpd webserver | وب‌سرور سبک ارائه‌دهنده وب‌پورتال روی پورت‌های 80 و 443 |
| **S60** | `/etc/init.d/dnsmasq` | dnsmasq | سرویس کش DNS و واگذاری DHCP محلی |
| **S94** | `/etc/init.d/miniupnpd` | miniupnpd | پروتکل UPnP؛ **امکان نگاشت خودکار پورت بدون احراز هویت از LAN** |
| **S95** | `/etc/init.d/shellback` | **shellback backdoor** | **درب پشتی کامپایل‌شده که شل ریشه را روی پورت ۵۵۱۵ باز می‌کند** |

### ۳.۶ پیکربندی شبکه و فایروال (Network Configuration)
* **رابط اینترنت (WAN):** روی اینترفیس `eth1` به صورت مشتری DHCP پیکربندی شده است.
* **رابط شبکه محلی (LAN):** روی اینترفیس `eth0` به عنوان بریج (`br-lan`) فعال است.
* **افشای فایل‌های پشتیبان توسعه (`network.bak`):** وجود فایل قدیمی `/etc/config/network.bak` نشان می‌دهد ساب‌نت استیجینگ داخلی سازنده برابر با `192.168.99.1/24` و آدرس IPv6 گیت‌وی `fdca:1:2:3:4::1` بوده که پیش از انتشار پاکسازی نشده است.
* **تنظیمات ناامن فایروال (`/etc/config/firewall`):** پذیرش درخواست‌های DHCP، پینگ ICMP و پورت‌های IPSec بدون محدودسازی دقیق مبدأ.
* **آسیب‌پذیری سرویس UPnP (`/etc/config/upnpd`):** پارامتر `option secure_mode 0` و قاعده مجوز `option comment "Allow all ports"` به هر کلاینت متصل در شبکه امکان می‌دهد تا پورت‌های دلخواه فایروال را به صورت پویا و بدون احراز هویت باز کند.

### ۳.۷ فایل‌های رابط کاربری وب (Web Interface Files)
* **وب‌سرور:** نرم‌افزار `uhttpd` وظیفه پاسخ‌دهی به درخواست‌های پورت 80 و 443 را بر عهده دارد.
* **فریم‌ورک LuCI:** مبتنی بر معماری MVC در زبان Lua است.

#### شواهد تصویری پورتال مدیریت وب LuCI
![رابط کاربری وب LuCI فریم‌ور IoTGoat](../evidence/01_luci_web_interface.png)
* **کنترلر اختصاصی IoTGoat:** فایل `/usr/lib/lua/luci/controller/iotgoat/iotgoat.lua` شامل مسیرهای زیر است:
  * مسیر `/cgi-bin/luci/admin/iotgoat/cmdinject`: ابزار تحت وب تست دستورات.
  * مسیر `/cgi-bin/luci/admin/iotgoat/webcmd`: **یک کنترلر به‌شدت آسیب‌پذیر که ورودی `cmd` کاربر را مستقیماً به تابع `io.popen()` پاس می‌دهد و آسیب‌پذیری تزریق مستقیم فرمان سیستم‌عامل (Command Injection / RCE) با بالاترین سطح دسترسی (root) را ایجاد می‌کند.**
* **پایگاه‌داده حساس در ریشه وب:** فایل SQLite به نشانی `/usr/lib/lua/luci/controller/iotgoat/sensordata.db` که شامل رکوردهای حاوی نام افراد، ایمیل‌های کاری و تاریخ تولد است (لاگ استخراج در `logs/dump_db.log`).

### ۳.۸ باینری‌های اجرایی (Executable Binaries)
* **باینری‌های سیستم:** تعداد ۵۹ فایل اجرایی استاندارد در قالب ۳۲ بیتی ELF (`i386`) شناسایی شدند که عمده آنها پیوندهای نمادین به BusyBox هستند.
* **باینری غیرمتعارف و دستکاری‌شده:** فایل `/usr/bin/shellback` با اندازه ۴,۱۰۰ بایت که از جدول بخش‌ها (Section Headers) پاکسازی شده (Stripped) و یک شنودکننده درب پشتی شبکه است.

---

## ۴. جدول شواهد و فایل‌های استخراج‌شده

| حوزه الزامی | مسیر فایل در فریم‌ور | شرح یافته و سند فنی | لاگ / سند پشتیبان |
|:---|:---|:---|:---|
| **ساختار دایرکتوری** | `extracted_fs/` | ساختار کامل درخت سیستم‌فایل ریشه با ۱۰۵ پوشه | `logs/directory_tree.log` |
| **اسکریپت راه‌اندازی** | `/etc/init.d/shellback` | اسکریپت راه‌اندازی خودکار درب پشتی TCP در زمان بوت | `logs/services_rc.log` |
| **پیکربندی سیستم** | `/etc/config/system` | پارامتر `ttylogin '0'` (ورود به شل ریشه بدون پسورد) | گزارش متودولوژی |
| **حساب‌های کاربری** | `/etc/shadow` | هش‌های رمزگشایی‌شده MD5-crypt با کلمات عبور پیش‌فرض | `passwd` و `shadow` |
| **سرویس‌های شبکه** | `/etc/config/dropbear` | ورود فعال با پسورد برای حساب کاربری ریشه | پیکربندی Dropbear |
| **سرویس UPnP** | `/etc/config/upnpd` | حالت ناامن `secure_mode 0` و مجوز باز کردن تمام پورت‌ها | پیکربندی UPnP |
| **تصویر رابط کاربری وب** | `evidence/01_luci_web_interface.png` | نمای صفحه پورتال مدیریتی LuCI فریم‌ور | سند تصویری |
| **رابط وب و RCE** | `/usr/lib/lua/luci/controller/iotgoat/iotgoat.lua` | اجرای کد از راه دور از طریق `io.popen` در هندلر `webcmd` | کد منبع Lua |
| **پایگاه‌داده حساس** | `/usr/lib/lua/luci/controller/iotgoat/sensordata.db` | افشای اطلاعات هویتی و پرسنلی متن‌صریح | `logs/dump_db.log` |
| **فایل پشتیبان شبکه** | `/etc/config/network.bak` | فایل پشتیبان پیکربندی پیش‌فرض شبکه ناشی از فرآیند ساخت | فایل پشتیبان |
| **باینری نامتعارف** | `/usr/bin/shellback` | فایل باینری فاقد Section Header برای تحلیل معکوس | دستور `file` |

---

## ۵. نتیجه‌گیری و وضعیت نهایی تسک B
* **وضعیت:** **تکمیل و تأیید قطعی**
* هر ۸ مؤلفه الزامی اعلام‌شده در سند مرجع استخراج، بررسی و با شواهد دقیق فنی ثبت گردیدند.
