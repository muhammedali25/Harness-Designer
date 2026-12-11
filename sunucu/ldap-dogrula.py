#!/usr/bin/env python3
"""
LDAP bind doğrulayıcı — harness sunucusu bunu KIMLIK=ldap kipinde çağırır.

Node çekirdeğinde LDAP istemcisi yok (bağımlılık sıfır kuralı). Sunucu bu
betiği çalıştırır:
  STDIN  <- {"kullanici": "...", "parola": "..."}
  STDOUT -> {"ok": true, "ad": "...", "gruplar": ["CN=...,OU=..."]}
         -> {"ok": false, "sebep": "..."}

malzeme_talep/app/auth.py ldap_auth ile AYNI desen (NTLM bind, DOMAIN\\kullanici).
Parola yalnızca bind için kullanılır, hiçbir yere yazılmaz.

GEREKSİNİM: pip install ldap3   (EHSİM offline_packages içinde var)

AYARLAR — sunucu/.env'den (harness servisi bu betiği aynı ortamla çalıştırır):
  LDAP_URL           ldap://dc.ehsim.local:389   (ldaps:// de olur)
  LDAP_DOMAIN        EHSIM                        (NetBIOS ad — NTLM bind için)
  LDAP_BASE          DC=ehsim,DC=local            (grup/ad araması için; boşsa atlanır)
  LDAP_USER_FORMAT   {domain}\\{user}             (ya da {user}@{domain} — UPN)
  LDAP_USER_ATTR     sAMAccountName               (arama filtresi alanı)
"""
import sys
import os
import json


def cikis(obj):
    sys.stdout.write(json.dumps(obj, ensure_ascii=False))
    sys.exit(0)


def main():
    try:
        istek = json.loads(sys.stdin.read() or "{}")
    except Exception:
        cikis({"ok": False, "sebep": "istek okunamadı"})

    kadi = str(istek.get("kullanici", "")).strip()
    parola = str(istek.get("parola", ""))
    if not kadi or not parola:
        cikis({"ok": False, "sebep": "kullanıcı adı veya parola boş"})

    url = os.environ.get("LDAP_URL", "").strip()
    domain = os.environ.get("LDAP_DOMAIN", "").strip()
    base = os.environ.get("LDAP_BASE", "").strip()
    user_fmt = os.environ.get("LDAP_USER_FORMAT", "{domain}\\{user}")
    user_attr = os.environ.get("LDAP_USER_ATTR", "sAMAccountName")

    if not url:
        cikis({"ok": False, "sebep": "LDAP_URL tanımsız (sunucu/.env)"})

    try:
        from ldap3 import Server, Connection, ALL, NTLM, SIMPLE, SUBTREE
    except ImportError:
        cikis({"ok": False, "sebep": "ldap3 kurulu değil — pip install ldap3"})

    bind_user = user_fmt.format(domain=domain, user=kadi)
    auth = NTLM if "\\" in bind_user else SIMPLE

    try:
        srv = Server(url, get_info=ALL, connect_timeout=8)
        conn = Connection(srv, user=bind_user, password=parola,
                          authentication=auth, auto_bind=True, receive_timeout=8)
    except Exception:
        # Yanlış parola ile "kullanıcı yok"u AYIRMA
        cikis({"ok": False, "sebep": "kullanıcı adı veya parola hatalı"})

    ad = kadi
    gruplar = []
    try:
        if base:
            conn.search(base, "(%s=%s)" % (user_attr, kadi), SUBTREE,
                        attributes=["displayName", "cn", "memberOf"])
            if conn.entries:
                e = conn.entries[0]
                if "displayName" in e and e.displayName:
                    ad = str(e.displayName)
                elif "cn" in e and e.cn:
                    ad = str(e.cn)
                if "memberOf" in e and e.memberOf:
                    gruplar = [str(g) for g in e.memberOf.values]
    except Exception:
        pass
    finally:
        try:
            conn.unbind()
        except Exception:
            pass

    cikis({"ok": True, "ad": ad, "gruplar": gruplar})


if __name__ == "__main__":
    main()
