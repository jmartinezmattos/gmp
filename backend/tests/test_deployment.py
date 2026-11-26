"""Protege el formato que consume el detector Python de Vercel."""

from pathlib import Path


def test_vercel_requirements_are_flat_and_match_lockfile():
    backend = Path(__file__).resolve().parents[1]
    requirements = (backend / "requirements.txt").read_text(encoding="utf-8")
    lock = (backend / "requirements.lock.txt").read_text(encoding="utf-8")
    assert requirements == lock, "Copiar el lock de producción a requirements.txt tras regenerarlo"
    lines = [
        line.strip()
        for line in requirements.splitlines()
        if line.strip() and not line.lstrip().startswith("#")
    ]
    assert all("==" in line and not line.startswith("-") for line in lines)
    assert any(line.startswith("fastapi==") for line in lines)
