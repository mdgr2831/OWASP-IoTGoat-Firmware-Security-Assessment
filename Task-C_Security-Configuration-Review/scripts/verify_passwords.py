import ctypes

try:
    crypt_lib = ctypes.cdll.LoadLibrary('libcrypt.so.1')
except:
    crypt_lib = ctypes.cdll.LoadLibrary('libc.so.6')

crypt_fn = crypt_lib.crypt
crypt_fn.argtypes = [ctypes.c_char_p, ctypes.c_char_p]
crypt_fn.restype = ctypes.c_char_p

root_hash = b'$1$Jl7H1VOG$Wgw2F/C.nLNTC.4pwDa4H1'
root_cand = b'iotgoathardcodedpassword'
root_res = crypt_fn(root_cand, root_hash)
print('Root match:', root_res == root_hash)
print('Root verified result:', root_res.decode())

user_hash = b'$1$79bz0K8z$Ii6Q/if83F1QodGmkb4Ah.'
user_cand = b'7ujMko0vizxv'
user_res = crypt_fn(user_cand, user_hash)
print('User match:', user_res == user_hash)
print('User verified result:', user_res.decode())

