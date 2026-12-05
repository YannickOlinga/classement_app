#!/usr/bin/env python3
"""
Agent local de l'Organiseur de fichiers.

Petit serveur HTTP (bibliothèque standard uniquement, aucune dépendance)
qui écoute sur 127.0.0.1 et permet au site web d'organiser les dossiers
que le navigateur bloque (Téléchargements, Bureau, Documents…).

Sécurité :
  - écoute uniquement sur 127.0.0.1 (jamais accessible depuis le réseau)
  - n'accepte que les requêtes provenant des origines autorisées (--origin)
  - n'agit que dans le dossier personnel de l'utilisateur
  - ne fait que déplacer des fichiers vers des sous-dossiers, jamais supprimer

Usage :
  python3 agent.py --origin https://mon-site.example
"""

import argparse
import json
import sys
from http.server import BaseHTTPRequestHandler, HTTPServer
from pathlib import Path
from urllib.parse import urlparse

PORT = 8765
ALLOWED_ORIGINS: set[str] = set()


def is_origin_allowed(origin: str) -> bool:
    if not origin:
        return False
    if origin in ALLOWED_ORIGINS:
        return True
    parsed = urlparse(origin)
    return parsed.hostname in ("localhost", "127.0.0.1")


def validate_path(p: Path) -> bool:
    try:
        home = Path.home().resolve()
        p = p.resolve()
        return p == home or home in p.parents
    except Exception:
        return False


# Fichiers système : toujours ignorés, même avec l'option « fichiers cachés ».
NOMS_SYSTEME: frozenset[str] = frozenset({
    # macOS
    ".ds_store", ".localized", ".apdisk", ".volumeicon.icns", "icon\r",
    ".spotlight-v100", ".trashes", ".fseventsd", ".temporaryitems",
    ".documentrevisions-v100", ".com.apple.timemachine.donotpresent",
    # Windows
    "thumbs.db", "ehthumbs.db", "ehthumbs_vista.db", "desktop.ini",
    "$recycle.bin", "system volume information", "pagefile.sys",
    "hiberfil.sys", "swapfile.sys", "ntuser.dat",
    # Linux
    ".directory", ".trash", ".trash-1000",
})

PREFIXES_SYSTEME: tuple[str, ...] = (
    "._",       # métadonnées AppleDouble (macOS)
    "~$",       # fichiers de verrouillage Microsoft Office
    ".~lock.",  # fichiers de verrouillage LibreOffice
    ".nfs",     # fichiers temporaires NFS
)

EXTENSIONS_SYSTEME: frozenset[str] = frozenset({
    ".sys", ".dll", ".drv", ".dylib", ".so", ".lnk",
    ".tmp", ".temp", ".swp", ".swo",
    # téléchargements en cours : les déplacer casserait le téléchargement
    ".crdownload", ".part", ".partial", ".download", ".opdownload",
})


def est_fichier_systeme(chemin: Path) -> bool:
    nom = chemin.name.lower()
    if nom in NOMS_SYSTEME:
        return True
    if nom.startswith(PREFIXES_SYSTEME):
        return True
    if chemin.suffix.lower() in EXTENSIONS_SYSTEME:
        return True
    try:
        st = chemin.lstat()
    except OSError:
        return False
    # Windows : attribut « système »
    if getattr(st, "st_file_attributes", 0) & 0x4:
        return True
    return False


def destination_unique(dossier: Path, nom: str) -> Path:
    cible = dossier / nom
    if not cible.exists():
        return cible
    stem, suffix = Path(nom).stem, Path(nom).suffix
    n = 1
    while True:
        candidate = dossier / f"{stem} ({n}){suffix}"
        if not candidate.exists():
            return candidate
        n += 1


def organiser(dossier: Path, categories: dict, dossier_autres: str,
              simulation: bool, inclure_caches: bool, journal) -> tuple[int, int]:
    geres = set(categories.values()) | {dossier_autres}
    deplaces = ignores = 0

    for elem in sorted(dossier.iterdir()):
        if elem.is_dir():
            if elem.name in geres:
                continue
            ignores += 1
            journal(f"  ⊘ Dossier ignoré : {elem.name}/")
            continue
        if not elem.is_file():
            ignores += 1
            continue
        if est_fichier_systeme(elem):
            ignores += 1
            journal(f"  ⊘ Fichier système ignoré : {elem.name}")
            continue
        if not inclure_caches and elem.name.startswith("."):
            ignores += 1
            continue

        cat = categories.get(elem.suffix.lower(), dossier_autres)
        sous = dossier / cat

        if simulation:
            dest = destination_unique(sous, elem.name) if sous.is_dir() else sous / elem.name
            journal(f"  → {elem.name}  →  {cat}/{dest.name}")
            deplaces += 1
            continue

        sous.mkdir(exist_ok=True)
        dest = destination_unique(sous, elem.name)
        elem.rename(dest)
        journal(f"  ✓ {elem.name}  →  {cat}/")
        deplaces += 1

    return deplaces, ignores


class Handler(BaseHTTPRequestHandler):
    def log_message(self, fmt, *args):
        pass

    def _cors(self):
        origin = self.headers.get("Origin", "")
        if is_origin_allowed(origin):
            self.send_header("Access-Control-Allow-Origin", origin)
            self.send_header("Vary", "Origin")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.send_header("Access-Control-Allow-Headers", "Content-Type")
        self.send_header("Access-Control-Max-Age", "600")

    def send_json(self, payload, status=200):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self._cors()
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.end_headers()
        self.wfile.write(body)

    def _check_origin(self) -> bool:
        origin = self.headers.get("Origin", "")
        if not is_origin_allowed(origin):
            self.send_json({"error": f"Origine non autorisée : {origin or '(aucune)'}"}, 403)
            return False
        return True

    def do_OPTIONS(self):
        self.send_response(204)
        self._cors()
        self.end_headers()

    def do_GET(self):
        if not self._check_origin():
            return
        path = urlparse(self.path).path
        if path == "/api/ping":
            self.send_json({"ok": True, "home": str(Path.home()), "version": 1})
            return
        self.send_json({"error": "Introuvable"}, 404)

    def do_POST(self):
        if not self._check_origin():
            return
        path = urlparse(self.path).path
        if path != "/api/organiser":
            self.send_json({"error": "Introuvable"}, 404)
            return

        try:
            length = int(self.headers.get("Content-Length", "0"))
            data = json.loads(self.rfile.read(length) or b"{}")
        except Exception:
            self.send_json({"error": "Corps JSON invalide"}, 400)
            return

        raw = str(data.get("dossier", "")).strip()
        if not raw:
            self.send_json({"error": "Dossier requis"}, 400)
            return

        dossier = Path(raw).expanduser()
        if not validate_path(dossier):
            self.send_json({"error": "Seuls les dossiers de votre espace personnel sont autorisés"}, 403)
            return
        dossier = dossier.resolve()
        if not dossier.is_dir():
            self.send_json({"error": f"Le dossier n'existe pas : {dossier}"}, 400)
            return

        categories = data.get("categories") or {}
        dossier_autres = str(data.get("dossier_autres") or "Autres")
        if not isinstance(categories, dict):
            self.send_json({"error": "Catégories invalides"}, 400)
            return

        lignes: list[str] = []
        try:
            deplaces, ignores = organiser(
                dossier, categories, dossier_autres,
                simulation=bool(data.get("simulation", True)),
                inclure_caches=bool(data.get("inclure_caches", False)),
                journal=lignes.append,
            )
        except PermissionError as e:
            self.send_json({"error": "Permission refusée : " + str(e)}, 403)
            return
        except Exception as e:
            self.send_json({"error": "Erreur : " + str(e)}, 500)
            return

        self.send_json({"lignes": lignes, "deplaces": deplaces, "ignores": ignores,
                        "dossier": str(dossier)})


def main() -> None:
    parser = argparse.ArgumentParser(description="Agent local de l'Organiseur de fichiers")
    parser.add_argument("--origin", action="append", default=[],
                        help="Origine web autorisée (répétable), ex: https://mon-site.example")
    parser.add_argument("--port", type=int, default=PORT)
    args = parser.parse_args()

    ALLOWED_ORIGINS.update(o.rstrip("/") for o in args.origin)

    try:
        server = HTTPServer(("127.0.0.1", args.port), Handler)
    except OSError:
        print(f"\n  Le port {args.port} est déjà utilisé — l'agent tourne peut-être déjà.")
        sys.exit(1)

    print("\n  Organiseur de fichiers — agent local")
    print(f"  En écoute sur http://127.0.0.1:{args.port}")
    print(f"  Origines autorisées : localhost" +
          (", " + ", ".join(sorted(ALLOWED_ORIGINS)) if ALLOWED_ORIGINS else ""))
    print("  Retournez sur le site : il détecte l'agent automatiquement.")
    print("  Fermez cette fenêtre (ou Ctrl+C) pour arrêter.\n")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n  Arrêt.")


if __name__ == "__main__":
    main()
