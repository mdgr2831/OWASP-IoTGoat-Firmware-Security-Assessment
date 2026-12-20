import ctypes

try:
    crypt_lib = ctypes.cdll.LoadLibrary('libcrypt.so.1')
except:
    crypt_lib = ctypes.cdll.LoadLibrary('libc.so.6')

crypt_fn = crypt_lib.crypt
crypt_fn.argtypes = [ctypes.c_char_p, ctypes.c_char_p]
crypt_fn.restype = ctypes.c_char_p

hashes = [
    ("root", "$1$Jl7H1VOG$Wgw2F/C.nLNTC.4pwDa4H1"),
    ("iotgoatuser", "$1$79bz0K8z$Ii6Q/if83F1QodGmkb4Ah.")
]

candidates = [
    "iotgoat", "IoTGoat", "password", "admin", "root", "123456", "1234", "toor", 
    "openwrt", "OpenWrt", "user", "iotgoatuser", "guest", "pass", "12345678", 
    "qwerty", "changeme", "welcome", "letmein", "test", "embedos", "owasp", "OWASP",
    "iotgoathardcodedpassword", "7ujMko0vizxv",
    "123", "password123", "admin123", "iot", "IoT", "router", "default", "pentium"
]

for user, h in hashes:
    h_bytes = h.encode('utf-8')
    parts = h.split('$')
    salt_bytes = f"${parts[1]}${parts[2]}$".encode('utf-8')
    found = False
    for c in candidates:
        res = crypt_fn(c.encode('utf-8'), salt_bytes)
        if res and res == h_bytes:
            print(f"[+] CRACKED {user}: '{c}'")
            found = True
            break
    if not found:
        print(f"[-] Not found in wordlist for {user}")
