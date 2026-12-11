#!/usr/bin/env python3
"""Gera o "Secret Key (for OAuth)" do Supabase (Authentication > Providers > Apple).
Uso:  python3 gerar-segredo-apple.py ~/Downloads/AuthKey_6Y5K44XVF5.p8
Não instala nada: usa só o Python e o openssl que já vêm no Mac. O .p8 não sai do seu computador.
A Apple limita a validade a 6 meses: gere de novo antes de vencer (a data aparece no final).
"""
import sys, os, json, time, base64, subprocess

TEAM_ID = "W4CX95B4F2"
KEY_ID = "6Y5K44XVF5"
SERVICES_ID = "com.dicaslgbt.login"

def b64(b): return base64.urlsafe_b64encode(b).rstrip(b"=").decode()

def der_para_rs(der):
    # assinatura ECDSA em DER -> R||S (64 bytes), formato exigido pelo JWT ES256
    i = 2 if der[1] < 0x80 else 2 + (der[1] & 0x7F)
    assert der[i] == 0x02
    lr = der[i + 1]; r = der[i + 2:i + 2 + lr]; i = i + 2 + lr
    assert der[i] == 0x02
    ls = der[i + 1]; s = der[i + 2:i + 2 + ls]
    return r.lstrip(b"\x00").rjust(32, b"\x00") + s.lstrip(b"\x00").rjust(32, b"\x00")

if len(sys.argv) < 2:
    sys.exit("Passe o caminho do .p8. Ex.: python3 gerar-segredo-apple.py ~/Downloads/AuthKey_6Y5K44XVF5.p8")
caminho = os.path.expanduser(sys.argv[1])
if not os.path.exists(caminho):
    sys.exit("Arquivo não encontrado: " + caminho)

agora = int(time.time()); validade = agora + 15777000 - 3600
cab = b64(json.dumps({"alg": "ES256", "kid": KEY_ID}, separators=(",", ":")).encode())
cor = b64(json.dumps({"iss": TEAM_ID, "iat": agora, "exp": validade,
                      "aud": "https://appleid.apple.com", "sub": SERVICES_ID}, separators=(",", ":")).encode())
msg = (cab + "." + cor).encode()
r = subprocess.run(["openssl", "dgst", "-sha256", "-sign", caminho], input=msg, capture_output=True)
if r.returncode != 0:
    sys.exit("openssl não conseguiu ler o .p8: " + r.stderr.decode())
token = cab + "." + cor + "." + b64(der_para_rs(r.stdout))

try:
    subprocess.run(["pbcopy"], input=token.encode(), check=True)
    print("\n>>> JÁ COPIADO para a área de transferência. É só colar (Cmd+V) no Supabase. <<<")
except Exception:
    print("\n=== COPIE O TEXTO ABAIXO ===\n" + token)
print("\nVale até:", time.strftime("%d/%m/%Y", time.localtime(validade)), "- gere de novo antes dessa data.\n")
