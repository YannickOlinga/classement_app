#!/usr/bin/env python3
"""API FastAPI pour l'organiseur de fichiers."""
from __future__ import annotations

import json
import re
import threading
from pathlib import Path
from typing import Any, Optional, Union

try:
    from fastapi import FastAPI, HTTPException
    from fastapi.middleware.cors import CORSMiddleware
    from fastapi.responses import JSONResponse
except ImportError:
    print("❌ FastAPI not installed. Run: pip install fastapi uvicorn")
    exit(1)

from organiser import (
    categories_par_dossier,
    charger_config,
    dossier_telechargements,
    normaliser_extension,
    organiser,
    sauvegarder_config,
)

app = FastAPI(title="Organiseur API", version="1.0.0")


def sanitize_path(path_str: str) -> str:
    """Sanitize a path string to prevent security issues.
    
    Args:
        path_str: The path string to sanitize
        
    Returns:
        Sanitized path string
    """
    if not path_str:
        return ""
    
    # Remove potentially dangerous characters
    sanitized = re.sub(r'[<>\"\'`]', '', path_str)
    
    # Prevent path traversal attacks
    sanitized = sanitized.replace('..', '')
    
    # Remove command injection characters
    sanitized = re.sub(r'[;&|$]', '', sanitized)
    
    # Remove null bytes
    sanitized = sanitized.replace('\x00', '')
    
    return sanitized.strip()


def validate_path(path_obj: Path) -> bool:
    """Validate that a path is safe to access.
    
    Args:
        path_obj: Path object to validate
        
    Returns:
        True if path is safe, False otherwise
    """
    try:
        # Resolve to absolute path
        resolved = path_obj.resolve()
        
        # Check if path exists
        if not resolved.exists():
            return False
        
        # Check if it's a directory
        if not resolved.is_dir():
            return False
        
        # Check if path is within user's home directory or system safe locations
        # This prevents access to system directories
        home = Path.home()
        safe_paths = [
            home,
            home / "Desktop",
            home / "Documents", 
            home / "Downloads",
            home / "Pictures",
            home / "Music",
            home / "Videos",
            Path("/tmp"),
            Path("/var/tmp"),
        ]
        
        # Check if resolved path is within safe locations
        for safe_path in safe_paths:
            try:
                resolved.relative_to(safe_path)
                return True
            except ValueError:
                continue
        
        # Additional check: prevent access to system directories
        system_dirs = [
            "/System", "/bin", "/sbin", "/usr", "/etc", "/var", "/root",
            "C:\\Windows", "C:\\Program Files", "C:\\Program Files (x86)"
        ]
        
        for sys_dir in system_dirs:
            try:
                resolved.relative_to(sys_dir)
                return False  # Path is in system directory
            except ValueError:
                continue
        
        # If not in known safe paths but not in system paths, allow with caution
        # This allows custom paths while blocking system directories
        return True
        
    except (OSError, ValueError, PermissionError) as e:
        return False

# Enable CORS for React frontend
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Global state
_cats, _dossier_autres = charger_config()
_lock = threading.Lock()


def get_state() -> tuple[dict, str]:
    """Récupère l'état actuel."""
    with _lock:
        return dict(_cats), _dossier_autres


def set_state(cats: dict, autres: str) -> None:
    """Définit l'état actuel."""
    global _cats, _dossier_autres
    with _lock:
        _cats, _dossier_autres = cats, autres
    sauvegarder_config(cats, autres)


def build_config_payload(cats: dict, autres: str) -> dict:
    """Construit la réponse de configuration."""
    pd = categories_par_dossier(cats)
    if autres not in pd:
        pd[autres] = []
    return {"categories": cats, "dossier_autres": autres, "par_dossier": pd}


# Routes
@app.get("/api/config")
async def get_config() -> dict[str, Any]:
    """Récupère la configuration actuelle."""
    cats, autres = get_state()
    return build_config_payload(cats, autres)


@app.post("/api/config")
async def update_config(payload: dict[str, Any]) -> dict[str, Any]:
    """Met à jour la configuration."""
    try:
        cats = payload.get("categories", {})
        autres = payload.get("dossier_autres", "Autres")
        set_state(cats, autres)
        return build_config_payload(cats, autres)
    except Exception as e:
        raise HTTPException(status_code=400, detail=str(e))


@app.post("/api/organiser")
async def apply_organiser(body: Optional[dict[str, Any]] = None) -> dict[str, Any]:
    """Applique l'organiseur."""
    try:
        cats, autres = get_state()
        
        # Récupérer le dossier depuis la requête - requis
        if not body or "dossier" not in body or not body["dossier"]:
            raise ValueError("Dossier requis dans la requête")
        
        # Security: Sanitize the input path
        dossier_str = sanitize_path(body["dossier"])
        
        if not dossier_str:
            raise ValueError("Chemin de dossier invalide")
        
        # Security: Validate the path
        dossier = Path(dossier_str).expanduser().resolve()
        
        if not validate_path(dossier):
            raise ValueError("Accès non autorisé à ce dossier pour des raisons de sécurité")
        
        if not dossier.is_dir():
            raise ValueError(f"Le dossier n'existe pas: {dossier}")
        
        deplaces, ignores = organiser(dossier, cats, autres)
        return {
            "success": True,
            "message": f"Fichiers organisés avec succès ({deplaces} déplacés, {ignores} ignorés)",
            "deplaces": deplaces,
            "ignores": ignores,
            "dossier": str(dossier),
            "config": build_config_payload(cats, autres),
        }
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except PermissionError as e:
        raise HTTPException(status_code=403, detail=f"Permission refusée: {str(e)}")
    except Exception as e:
        import traceback
        error_detail = f"{str(e)}\n{traceback.format_exc()}"
        raise HTTPException(status_code=500, detail=error_detail)


@app.get("/api/health")
async def health() -> dict[str, str]:
    """Vérification de santé."""
    return {"status": "ok"}


if __name__ == "__main__":
    import uvicorn

    uvicorn.run(app, host="127.0.0.1", port=8000)
