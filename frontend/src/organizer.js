/**
 * Organiseur de fichiers — version navigateur (File System Access API).
 * Port de organiser.py : la logique tourne entièrement côté client,
 * aucun fichier n'est envoyé sur un serveur.
 */

export const DEFAULT_CATEGORIES = {
  '.jpg': 'Images', '.jpeg': 'Images', '.png': 'Images', '.gif': 'Images',
  '.bmp': 'Images', '.svg': 'Images', '.webp': 'Images', '.ico': 'Images',
  '.heic': 'Images', '.tiff': 'Images', '.tif': 'Images',
  '.mp4': 'Vidéos', '.avi': 'Vidéos', '.mkv': 'Vidéos', '.mov': 'Vidéos',
  '.wmv': 'Vidéos', '.flv': 'Vidéos', '.webm': 'Vidéos', '.m4v': 'Vidéos',
  '.mpeg': 'Vidéos', '.mpg': 'Vidéos',
  '.pdf': 'Documents', '.doc': 'Documents', '.docx': 'Documents',
  '.txt': 'Documents', '.rtf': 'Documents', '.odt': 'Documents',
  '.xls': 'Documents', '.xlsx': 'Documents', '.ppt': 'Documents',
  '.pptx': 'Documents', '.csv': 'Documents', '.md': 'Documents',
  '.pages': 'Documents', '.numbers': 'Documents', '.key': 'Documents',
  '.mp3': 'Audio', '.wav': 'Audio', '.flac': 'Audio', '.aac': 'Audio',
  '.ogg': 'Audio', '.m4a': 'Audio', '.wma': 'Audio',
  '.zip': 'Archives', '.rar': 'Archives', '.7z': 'Archives',
  '.tar': 'Archives', '.gz': 'Archives', '.bz2': 'Archives',
  '.xz': 'Archives', '.dmg': 'Archives', '.iso': 'Archives',
  '.py': 'Code', '.js': 'Code', '.ts': 'Code', '.html': 'Code',
  '.css': 'Code', '.java': 'Code', '.c': 'Code', '.cpp': 'Code',
  '.h': 'Code', '.json': 'Code', '.xml': 'Code', '.sql': 'Code',
  '.rb': 'Code', '.go': 'Code', '.rs': 'Code', '.php': 'Code',
  '.swift': 'Code', '.sh': 'Code', '.yaml': 'Code', '.yml': 'Code',
  '.exe': 'Programmes', '.msi': 'Programmes', '.app': 'Programmes',
  '.deb': 'Programmes', '.rpm': 'Programmes', '.pkg': 'Programmes',
}

export const DEFAULT_AUTRES = 'Autres'

const CONFIG_KEY = 'organizerConfig'

/** Vérifie que le navigateur supporte la File System Access API. */
export function isFileSystemAccessSupported() {
  return typeof window !== 'undefined' && 'showDirectoryPicker' in window
}

/** Charge la config depuis localStorage (ou les valeurs par défaut). */
export function loadConfig() {
  try {
    const raw = localStorage.getItem(CONFIG_KEY)
    if (raw) {
      const data = JSON.parse(raw)
      if (data.categories && Object.keys(data.categories).length > 0) {
        return {
          categories: data.categories,
          dossier_autres: data.dossier_autres || DEFAULT_AUTRES,
        }
      }
    }
  } catch {
    // Config corrompue → valeurs par défaut
  }
  return { categories: { ...DEFAULT_CATEGORIES }, dossier_autres: DEFAULT_AUTRES }
}

/** Sauvegarde la config dans localStorage. */
export function saveConfig(categories, dossierAutres) {
  const sorted = Object.fromEntries(
    Object.entries(categories).sort(([a], [b]) => a.localeCompare(b))
  )
  localStorage.setItem(
    CONFIG_KEY,
    JSON.stringify({ categories: sorted, dossier_autres: dossierAutres })
  )
}

/** Regroupe les extensions par dossier de destination. */
export function categoriesParDossier(categories) {
  const parDossier = {}
  for (const [ext, dossier] of Object.entries(categories)) {
    if (!parDossier[dossier]) parDossier[dossier] = []
    parDossier[dossier].push(ext)
  }
  for (const exts of Object.values(parDossier)) exts.sort()
  return Object.fromEntries(
    Object.entries(parDossier).sort(([a], [b]) => a.localeCompare(b))
  )
}

/** Construit le payload de config (même forme que l'API Python). */
export function buildConfigPayload(categories, dossierAutres) {
  const parDossier = categoriesParDossier(categories)
  if (!(dossierAutres in parDossier)) parDossier[dossierAutres] = []
  return { categories, dossier_autres: dossierAutres, par_dossier: parDossier }
}

/** Ouvre le sélecteur de dossier natif (consentement de l'utilisateur). */
export async function pickDirectory() {
  return window.showDirectoryPicker({ mode: 'readwrite' })
}

/* ------------------------------------------------------------------ */
/*  Agent local (contourne le blocage navigateur de Téléchargements…)  */
/* ------------------------------------------------------------------ */

export const AGENT_URL = 'http://127.0.0.1:8765'

/** Vérifie si l'agent local tourne. Retourne ses infos ou null. */
export async function detectAgent(timeoutMs = 1500) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const res = await fetch(`${AGENT_URL}/api/ping`, { signal: ctrl.signal })
    if (!res.ok) return null
    const data = await res.json()
    return data.ok ? data : null
  } catch {
    return null
  } finally {
    clearTimeout(timer)
  }
}

/** Organise un dossier via l'agent local (chemin texte, ex: ~/Downloads). */
export async function organiserViaAgent(
  dossier,
  categories,
  dossierAutres = DEFAULT_AUTRES,
  { simulation = false, inclureCaches = false } = {}
) {
  const res = await fetch(`${AGENT_URL}/api/organiser`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      dossier,
      categories,
      dossier_autres: dossierAutres,
      simulation,
      inclure_caches: inclureCaches,
    }),
  })
  const data = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(data.error || `Erreur agent (${res.status})`)
  return data
}

function detectOS() {
  const ua = navigator.userAgent
  if (/Windows/i.test(ua)) return 'windows'
  if (/Mac/i.test(ua)) return 'mac'
  return 'linux'
}

/** Génère le script de lancement adapté à l'OS, avec l'origine du site intégrée. */
export function buildAgentLauncher() {
  const origin = window.location.origin
  const agentUrl = `${origin}/agent.py`
  const os = detectOS()

  if (os === 'windows') {
    const content = [
      '@echo off',
      'title Organiseur de fichiers - agent local',
      'cd /d "%USERPROFILE%"',
      `curl -fsSL "${agentUrl}" -o organiseur-agent.py || (echo Telechargement impossible & pause & exit /b 1)`,
      `python organiseur-agent.py --origin "${origin}"`,
      'pause',
      '',
    ].join('\r\n')
    return { filename: 'organiseur-agent.bat', content, os }
  }

  const content = [
    '#!/bin/bash',
    'cd "$HOME"',
    `curl -fsSL "${agentUrl}" -o organiseur-agent.py || { echo "Téléchargement impossible"; read -n1; exit 1; }`,
    `python3 organiseur-agent.py --origin "${origin}"`,
    '',
  ].join('\n')
  return { filename: os === 'mac' ? 'organiseur-agent.command' : 'organiseur-agent.sh', content, os }
}

/** Déclenche le téléchargement du lanceur. */
export function downloadAgentLauncher() {
  const { filename, content, os } = buildAgentLauncher()
  const blob = new Blob([content], { type: 'application/octet-stream' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = filename
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return { filename, os }
}

// Fichiers système : toujours ignorés, même avec l'option « fichiers cachés ».
const NOMS_SYSTEME = new Set([
  // macOS
  '.ds_store', '.localized', '.apdisk', '.volumeicon.icns', 'icon\r',
  '.spotlight-v100', '.trashes', '.fseventsd', '.temporaryitems',
  '.documentrevisions-v100', '.com.apple.timemachine.donotpresent',
  // Windows
  'thumbs.db', 'ehthumbs.db', 'ehthumbs_vista.db', 'desktop.ini',
  '$recycle.bin', 'system volume information', 'pagefile.sys',
  'hiberfil.sys', 'swapfile.sys', 'ntuser.dat',
  // Linux
  '.directory', '.trash', '.trash-1000',
])

const PREFIXES_SYSTEME = ['._', '~$', '.~lock.', '.nfs']

const EXTENSIONS_SYSTEME = new Set([
  '.sys', '.dll', '.drv', '.dylib', '.so', '.lnk',
  '.tmp', '.temp', '.swp', '.swo',
  // téléchargements en cours : les déplacer casserait le téléchargement
  '.crdownload', '.part', '.partial', '.download', '.opdownload',
])

export function estFichierSysteme(name) {
  const nom = name.toLowerCase()
  if (NOMS_SYSTEME.has(nom)) return true
  if (PREFIXES_SYSTEME.some((p) => nom.startsWith(p))) return true
  return EXTENSIONS_SYSTEME.has(extensionOf(nom))
}

function extensionOf(name) {
  const i = name.lastIndexOf('.')
  return i > 0 ? name.slice(i).toLowerCase() : ''
}

function splitName(name) {
  const i = name.lastIndexOf('.')
  return i > 0 ? [name.slice(0, i), name.slice(i)] : [name, '']
}

async function entryExists(dirHandle, name) {
  try {
    await dirHandle.getFileHandle(name)
    return true
  } catch {
    return false
  }
}

/** Trouve un nom de destination libre : "nom (n).ext" comme la version Python. */
async function destinationUnique(dirHandle, name) {
  if (!(await entryExists(dirHandle, name))) return name
  const [stem, suffix] = splitName(name)
  let n = 1
  while (true) {
    const candidate = `${stem} (${n})${suffix}`
    if (!(await entryExists(dirHandle, candidate))) return candidate
    n += 1
  }
}

/**
 * Déplace un fichier vers un sous-dossier.
 * Utilise FileSystemHandle.move() si disponible, sinon copie + suppression.
 */
async function moveFile(fileHandle, sourceDir, targetDir, destName) {
  if (typeof fileHandle.move === 'function') {
    try {
      await fileHandle.move(targetDir, destName)
      return
    } catch {
      // Fallback copie + suppression ci-dessous
    }
  }
  const file = await fileHandle.getFile()
  const destHandle = await targetDir.getFileHandle(destName, { create: true })
  const writable = await destHandle.createWritable()
  await writable.write(file)
  await writable.close()
  await sourceDir.removeEntry(fileHandle.name)
}

/**
 * Organise les fichiers d'un dossier (port de organiser() en Python).
 *
 * @param {FileSystemDirectoryHandle} dirHandle - Dossier choisi par l'utilisateur
 * @param {Object} categories - Mapping extension → nom de dossier
 * @param {string} dossierAutres - Dossier pour les fichiers non catégorisés
 * @param {Object} options
 * @param {boolean} options.simulation - Si true, ne déplace rien (dry-run)
 * @param {boolean} options.inclureCaches - Inclure les fichiers cachés (.xxx)
 * @param {function} options.onLog - Callback de journalisation
 * @returns {Promise<{deplaces: number, ignores: number}>}
 */
export async function organiser(
  dirHandle,
  categories,
  dossierAutres = DEFAULT_AUTRES,
  { simulation = false, inclureCaches = false, onLog = null } = {}
) {
  const log = (msg) => { if (onLog) onLog(msg) }
  const geres = new Set([...Object.values(categories), dossierAutres])
  let deplaces = 0
  let ignores = 0

  // Collecter et trier les entrées (comme sorted(dossier.iterdir()))
  const entries = []
  for await (const handle of dirHandle.values()) {
    entries.push(handle)
  }
  entries.sort((a, b) => a.name.localeCompare(b.name))

  for (const handle of entries) {
    if (handle.kind === 'directory') {
      if (geres.has(handle.name)) continue
      ignores += 1
      log(`  ⊘ Dossier ignoré : ${handle.name}/`)
      continue
    }

    if (handle.kind !== 'file') {
      ignores += 1
      continue
    }

    if (estFichierSysteme(handle.name)) {
      ignores += 1
      log(`  ⊘ Fichier système ignoré : ${handle.name}`)
      continue
    }

    if (!inclureCaches && handle.name.startsWith('.')) {
      ignores += 1
      continue
    }

    const cat = categories[extensionOf(handle.name)] || dossierAutres

    if (simulation) {
      let destName = handle.name
      try {
        const sub = await dirHandle.getDirectoryHandle(cat)
        destName = await destinationUnique(sub, handle.name)
      } catch {
        // Sous-dossier inexistant → le nom reste inchangé
      }
      log(`  → ${handle.name}  →  ${cat}/${destName}`)
      deplaces += 1
      continue
    }

    const sousDossier = await dirHandle.getDirectoryHandle(cat, { create: true })
    const destName = await destinationUnique(sousDossier, handle.name)
    await moveFile(handle, dirHandle, sousDossier, destName)
    log(`  ✓ ${handle.name}  →  ${cat}/`)
    deplaces += 1
  }

  return { deplaces, ignores }
}
