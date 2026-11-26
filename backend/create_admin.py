"""Crear o restablecer un administrador GMP con entrada de contraseña oculta."""

import argparse
import getpass
import re

from sqlalchemy import select
from sqlalchemy.orm import Session

from backend.app import AdminUser, engine, password_hasher


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--username", required=True)
    args = parser.parse_args()
    username = args.username.lower()
    if not re.fullmatch(r"[a-z0-9_.-]{3,64}", username):
        raise SystemExit("El usuario debe tener entre 3 y 64 caracteres: letras, números, _. -")
    password = getpass.getpass("Nueva contraseña (oculta): ")
    if not 12 <= len(password) <= 256:
        raise SystemExit("La contraseña debe tener entre 12 y 256 caracteres.")
    if password != getpass.getpass("Repetir contraseña (oculta): "):
        raise SystemExit("Las contraseñas no coinciden.")
    hashed = password_hasher.hash(password)
    del password
    AdminUser.__table__.create(engine, checkfirst=True)
    with Session(engine) as session:
        user = session.scalar(select(AdminUser).where(AdminUser.username == username))
        if user:
            user.password_hash = hashed
            user.active = True
            user.failed_attempts = 0
            user.locked_until = None
            user.token_version += 1
        else:
            session.add(AdminUser(username=username, password_hash=hashed))
        session.commit()
    print(f"Administrador {username} guardado. Contraseña protegida con Argon2.")


if __name__ == "__main__":
    main()
