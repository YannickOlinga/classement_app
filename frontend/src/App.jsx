import { useState, useEffect, useRef } from 'react'
import './App.css'
import {
  buildConfigPayload,
  detectAgent,
  downloadAgentLauncher,
  isFileSystemAccessSupported,
  loadConfig,
  organiser,
  organiserViaAgent,
  pickDirectory,
} from './organizer'

// Cookie consent hook
function useCookieConsent() {
  const [consent, setConsent] = useState(null)
  const [showBanner, setShowBanner] = useState(false)

  useEffect(() => {
    const checkConsent = () => {
      const storedConsent = localStorage.getItem('cookieConsent')
      if (storedConsent === null) {
        setShowBanner(true)
      } else {
        setConsent(storedConsent)
      }
    }
    
    checkConsent()
  }, [])

  const acceptCookies = () => {
    localStorage.setItem('cookieConsent', 'accepted')
    setConsent('accepted')
    setShowBanner(false)
  }

  const rejectCookies = () => {
    localStorage.setItem('cookieConsent', 'rejected')
    setConsent('rejected')
    setShowBanner(false)
  }

  return { consent, showBanner, acceptCookies, rejectCookies }
}

// Google Ads Banner Component
function AdBanner({ size = 'leaderboard', className = '' }) {
  const adSizes = {
    leaderboard: { width: '728px', height: '90px' },
    rectangle: { width: '300px', height: '250px' },
    skyscraper: { width: '160px', height: '600px' },
    mobile: { width: '320px', height: '50px' }
  }

  const adStyle = {
    width: '100%',
    maxWidth: adSizes[size]?.width || '728px',
    height: adSizes[size]?.height || '90px',
    margin: '0 auto',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: 'var(--color-bg-secondary)',
    border: '1px solid var(--color-border)',
    borderRadius: 'var(--radius-md)',
    color: 'var(--color-text-muted)',
    fontSize: '0.875rem',
    fontWeight: '500'
  }

  return (
    <div className={`ad-banner ${className}`} style={adStyle}>
      <div className="ad-placeholder">
        <span>Publicité</span>
        <small>Google Ads {size}</small>
      </div>
    </div>
  )
}

function LandingPage({ onNavigate }) {
  const [currentSlide, setCurrentSlide] = useState(0)

  useEffect(() => {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add('visible')
          }
        })
      },
      { threshold: 0.1 }
    )

    const elements = document.querySelectorAll('.scroll-reveal')
    elements.forEach((el) => observer.observe(el))

    return () => {
      elements.forEach((el) => observer.unobserve(el))
    }
  }, [])

  // Carousel functions
  const scrollCarousel = (direction) => {
    const track = document.querySelector('.carousel-track')
    const slides = document.querySelectorAll('.carousel-slide')
    const slideWidth = slides[0].offsetWidth
    const newSlide = Math.max(0, Math.min(slides.length - 1, currentSlide + direction))
    
    setCurrentSlide(newSlide)
    track.style.transform = `translateX(-${newSlide * slideWidth}px)`
    
    // Update indicators
    document.querySelectorAll('.indicator').forEach((indicator, index) => {
      indicator.classList.toggle('active', index === newSlide)
    })
  }

  const goToSlide = (index) => {
    const track = document.querySelector('.carousel-track')
    const slides = document.querySelectorAll('.carousel-slide')
    const slideWidth = slides[0].offsetWidth
    
    setCurrentSlide(index)
    track.style.transform = `translateX(-${index * slideWidth}px)`
    
    // Update indicators
    document.querySelectorAll('.indicator').forEach((indicator, i) => {
      indicator.classList.toggle('active', i === index)
    })
  }

  return (
    <div className="landing-page">
      {/* HEADER */}
      <header className="header">
        <div className="header-container">
          <div className="logo">
            <span className="logo-icon">◆</span>
            <span className="logo-text">Organiseur</span>
          </div>
          <nav className="nav">
            <a href="#features" className="nav-link">Fonctionnalités</a>
            <a href="#why" className="nav-link">Avantages</a>
          </nav>
        </div>
      </header>

      {/* HERO SECTION */}
      <section className="hero">
        <div className="hero-container">
          <h1 className="hero-title">
            Transformez le chaos<br />en ordre parfait
          </h1>
          <p className="hero-subtitle">
            Automatisez l'organisation de vos fichiers en quelques secondes. 
            Plus de temps perdu à trier manuellement, retrouvez instantanément ce que vous cherchez.
          </p>
          <div className="hero-cta">
            <button className="btn btn-primary" onClick={() => onNavigate('organizer')}>
              Démarrer gratuitement
            </button>
            <button className="btn btn-secondary" onClick={() => document.getElementById('features').scrollIntoView({ behavior: 'smooth' })}>
              Découvrir les fonctionnalités
            </button>
          </div>
        </div>
      </section>

      {/* Google Ads - After Hero */}
      <AdBanner position="top" size="leaderboard" className="ad-hero" />

      {/* FEATURES SECTION */}
      <section id="features" className="features scroll-reveal">
        <div className="features-container">
          <h2 className="section-title">Puissance et simplicité</h2>
          <p className="section-subtitle">Une solution complète pour organiser votre espace numérique</p>
          
          <div className="features-grid stagger-animation">
            <div className="feature">
              <div className="feature-icon">
                <img src="https://images.unsplash.com/photo-1586953208448-b95a79798f07?w=80&h=80&fit=crop&crop=center" alt="Sélection intuitive" />
              </div>
              <div className="feature-number">01</div>
              <h3 className="feature-title">Sélection intuitive</h3>
              <p className="feature-text">Choisissez n'importe quel dossier en un clic. Interface simple, résultat immédiat.</p>
            </div>
            <div className="feature">
              <div className="feature-icon">
                <img src="https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=80&h=80&fit=crop&crop=center" alt="Classification automatique" />
              </div>
              <div className="feature-number">02</div>
              <h3 className="feature-title">Classification automatique</h3>
              <p className="feature-text">Algorithmes intelligents qui identifient et classent vos fichiers par type.</p>
            </div>
            <div className="feature">
              <div className="feature-icon">
                <img src="https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=80&h=80&fit=crop&crop=center" alt="Performance instantanée" />
              </div>
              <div className="feature-number">03</div>
              <h3 className="feature-title">Performance instantanée</h3>
              <p className="feature-text">Traitez des milliers de fichiers en quelques secondes seulement.</p>
            </div>
            <div className="feature">
              <div className="feature-icon">
                <img src="https://images.unsplash.com/photo-1573164713988-8665fc963095?w=80&h=80&fit=crop&crop=center" alt="Gratuit et illimité" />
              </div>
              <div className="feature-number">04</div>
              <h3 className="feature-title">Gratuit et illimité</h3>
              <p className="feature-text">Aucune restriction, aucun compte requis, zéro coûts cachés.</p>
            </div>
            <div className="feature">
              <div className="feature-icon">
                <img src="https://images.unsplash.com/photo-1563013544-824ae1b704d3?w=80&h=80&fit=crop&crop=center" alt="Sécurité maximale" />
              </div>
              <div className="feature-number">05</div>
              <h3 className="feature-title">Sécurité maximale</h3>
              <p className="feature-text">Vos données restent sur votre appareil. Aucune transmission externe.</p>
            </div>
            <div className="feature">
              <div className="feature-icon">
                <img src="https://images.unsplash.com/photo-1558655146-9f40138edfeb?w=80&h=80&fit=crop&crop=center" alt="Personnalisation totale" />
              </div>
              <div className="feature-number">06</div>
              <h3 className="feature-title">Personnalisation totale</h3>
              <p className="feature-text">Créez vos propres catégories et adaptez l'outil à vos besoins.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Google Ads - Before Carousel */}
      <AdBanner position="middle" size="rectangle" className="ad-carousel" />

      {/* CAROUSEL SECTION */}
      <section className="carousel-section scroll-reveal">
        <div className="carousel-container">
          <h2 className="section-title">Comment ça fonctionne</h2>
          <p className="section-subtitle">Un processus simple en 3 étapes</p>
          
          <div className="carousel">
            <div className="carousel-track">
              <div className="carousel-slide">
                <div className="carousel-content">
                  <div className="carousel-image">
                    <img src="https://images.unsplash.com/photo-1586953208448-b95a79798f07?w=400&h=300&fit=crop" alt="Étape 1" />
                  </div>
                  <div className="carousel-text">
                    <h3>1. Sélectionnez votre dossier</h3>
                    <p>Choisissez le dossier que vous souhaitez organiser parmi vos répertoires locaux.</p>
                  </div>
                </div>
              </div>
              
              <div className="carousel-slide">
                <div className="carousel-content">
                  <div className="carousel-image">
                    <img src="https://images.unsplash.com/photo-1551288049-bebda4e38f71?w=400&h=300&fit=crop" alt="Étape 2" />
                  </div>
                  <div className="carousel-text">
                    <h3>2. Lancement automatique</h3>
                    <p>L'application analyse et classe automatiquement tous vos fichiers par catégories.</p>
                  </div>
                </div>
              </div>
              
              <div className="carousel-slide">
                <div className="carousel-content">
                  <div className="carousel-image">
                    <img src="https://images.unsplash.com/photo-1460925895917-afdab827c52f?w=400&h=300&fit=crop" alt="Étape 3" />
                  </div>
                  <div className="carousel-text">
                    <h3>3. Profitez de l'ordre</h3>
                    <p>Retrouvez instantanément vos fichiers organisés dans des dossiers logiques.</p>
                  </div>
                </div>
              </div>
            </div>
            
            <div className="carousel-nav">
              <button className="carousel-btn prev" onClick={() => scrollCarousel(-1)}>‹</button>
              <button className="carousel-btn next" onClick={() => scrollCarousel(1)}>›</button>
            </div>
            
            <div className="carousel-indicators">
              <span className="indicator active" onClick={() => goToSlide(0)}></span>
              <span className="indicator" onClick={() => goToSlide(1)}></span>
              <span className="indicator" onClick={() => goToSlide(2)}></span>
            </div>
          </div>
        </div>
      </section>

      {/* WHY SECTION */}
      <section id="why" className="why scroll-reveal">
        <div className="why-container">
          <h2 className="section-title">Pourquoi choisir Organiseur ?</h2>
          <div className="benefits stagger-animation">
            <div className="benefit">
              <div className="benefit-icon">→</div>
              <h3>Efficacité redoublée</h3>
              <p>Terminez en minutes ce qui vous prenait des heures. Concentrez-vous sur l'essentiel.</p>
            </div>
            <div className="benefit">
              <div className="benefit-icon">→</div>
              <h3>Productivité maximale</h3>
              <p>Accédez instantanément à vos fichiers. Plus de temps perdu à chercher.</p>
            </div>
            <div className="benefit">
              <div className="benefit-icon">→</div>
              <h3>Espace optimisé</h3>
              <p>Une structure claire facilite la gestion et libère de l'espace disque.</p>
            </div>
          </div>
        </div>
      </section>

      {/* Google Ads - Before Social Proof */}
      <AdBanner position="bottom" size="leaderboard" className="ad-social" />

      {/* SOCIAL PROOF SECTION */}
      <section className="social-proof scroll-reveal">
        <div className="social-proof-container">
          <p className="social-proof-title">Rejoignez une communauté en croissance</p>
          <div className="stats stagger-animation">
            <div className="stat">
              <span className="stat-number">50K+</span>
              <span className="stat-label">Fichiers organisés</span>
            </div>
            <div className="stat">
              <span className="stat-number">1K+</span>
              <span className="stat-label">Utilisateurs actifs</span>
            </div>
            <div className="stat">
              <span className="stat-number">100%</span>
              <span className="stat-label">Gratuit</span>
            </div>
          </div>
        </div>
      </section>

      {/* FOOTER */}
      <footer className="footer">
        <div className="footer-container">
          <div className="footer-content">
            <div className="footer-section">
              <h4>Organiseur</h4>
              <p>La solution simple et efficace pour organiser vos fichiers automatiquement.</p>
            </div>
            <div className="footer-section">
              <h4>Navigation</h4>
              <ul className="footer-links">
                <li><a href="#features">Fonctionnalités</a></li>
                <li><a href="#why">Avantages</a></li>
              </ul>
            </div>
            <div className="footer-section">
              <h4>Légal</h4>
              <ul className="footer-links">
                <li><button className="footer-link" onClick={() => onNavigate('cgu')}>Conditions d'utilisation</button></li>
                <li><button className="footer-link" onClick={() => onNavigate('privacy')}>Politique de confidentialité</button></li>
                <li><button className="footer-link" onClick={() => onNavigate('cookies')}>Gestion des cookies</button></li>
              </ul>
            </div>
          </div>
          <div className="footer-bottom">
            <p>&copy; 2026 Organiseur. Tous droits réservés.</p>
          </div>
        </div>
      </footer>
    </div>
  )
}

function OrganizerPage({ onNavigate }) {
  const [config] = useState(() => {
    const { categories, dossier_autres } = loadConfig()
    return buildConfigPayload(categories, dossier_autres)
  })
  const [dirHandle, setDirHandle] = useState(null)
  const [dirName, setDirName] = useState('')
  const [organizing, setOrganizing] = useState(false)
  const [simulation, setSimulation] = useState(true)
  const [logs, setLogs] = useState([])
  const [summary, setSummary] = useState(null)
  const [error, setError] = useState(null)
  const [activeTab, setActiveTab] = useState('categories')
  const [isDragging, setIsDragging] = useState(false)
  const [agent, setAgent] = useState(null)
  const [agentPath, setAgentPath] = useState('~/Downloads')
  const [source, setSource] = useState('fsa')
  const [launcher, setLauncher] = useState(null)
  const supported = isFileSystemAccessSupported()
  const agentWasOnline = useRef(false)
  const hasHandle = useRef(false)

  useEffect(() => {
    hasHandle.current = !!dirHandle
  }, [dirHandle])

  useEffect(() => {
    let cancelled = false
    const check = async () => {
      const info = await detectAgent()
      if (cancelled) return
      setAgent(info)
      if (info && !agentWasOnline.current && !hasHandle.current) setSource('agent')
      agentWasOnline.current = !!info
    }
    check()
    const id = setInterval(check, 3000)
    return () => {
      cancelled = true
      clearInterval(id)
    }
  }, [])

  const handleInstallAgent = () => {
    const info = downloadAgentLauncher()
    setLauncher(info)
  }

  const applyDirHandle = async (handle) => {
    // Demander l'accès en écriture (requis pour les handles du drag & drop)
    if (typeof handle.queryPermission === 'function') {
      let perm = await handle.queryPermission({ mode: 'readwrite' })
      if (perm !== 'granted') {
        perm = await handle.requestPermission({ mode: 'readwrite' })
      }
      if (perm !== 'granted') {
        setError('Accès en écriture refusé pour ce dossier')
        return
      }
    }
    setDirHandle(handle)
    setDirName(handle.name)
    setSource('fsa')
    setError(null)
    setLogs([])
    setSummary(null)
  }

  const handleDrop = async (e) => {
    e.preventDefault()
    setIsDragging(false)
    try {
      for (const item of e.dataTransfer.items) {
        if (item.kind !== 'file') continue
        const handle = await item.getAsFileSystemHandle()
        if (handle && handle.kind === 'directory') {
          await applyDirHandle(handle)
          return
        }
      }
      setError('Déposez un dossier (pas un fichier)')
    } catch (err) {
      setError("Impossible d'ouvrir ce dossier : " + err.message)
    }
  }

  const handlePickFolder = async () => {
    try {
      const handle = await pickDirectory()
      await applyDirHandle(handle)
    } catch (err) {
      // AbortError = l'utilisateur a annulé la boîte de dialogue
      if (err.name !== 'AbortError') {
        setError("Impossible d'ouvrir ce dossier : " + err.message)
      }
    }
  }

  const handleOrganize = async () => {
    const useAgent = source === 'agent' && agent
    if (!useAgent && !dirHandle) {
      setError('Veuillez choisir un dossier')
      return
    }
    if (useAgent && !agentPath.trim()) {
      setError('Veuillez saisir un chemin de dossier')
      return
    }

    try {
      setOrganizing(true)
      setError(null)
      setLogs([])
      setSummary(null)

      if (useAgent) {
        const data = await organiserViaAgent(
          agentPath.trim(),
          config.categories,
          config.dossier_autres,
          { simulation }
        )
        setLogs(data.lignes || [])
        setSummary({ deplaces: data.deplaces, ignores: data.ignores })
        setDirName(data.dossier)
        setActiveTab('journal')
        return
      }

      const lignes = []
      const result = await organiser(
        dirHandle,
        config.categories,
        config.dossier_autres,
        {
          simulation,
          onLog: (msg) => {
            lignes.push(msg)
            setLogs([...lignes])
          },
        }
      )
      setSummary(result)
      setActiveTab('journal')
    } catch (err) {
      setError(err.message)
      console.error('Error organizing:', err)
    } finally {
      setOrganizing(false)
    }
  }

  return (
    <div className="app-layout">
      {/* SIDEBAR */}
      <aside className="sidebar">
        <div className="sidebar-header">
          <button className="btn-back" onClick={() => onNavigate('landing')}>
            ← Retour
          </button>
          <h1>Organiseur</h1>
          <p>Organisez vos fichiers intelligemment</p>
        </div>

        {!supported ? (
          <div className="sidebar-content">
            <div className="error-message">
              <strong>Navigateur non compatible</strong>
              <p>
                L'organisation locale nécessite Chrome, Edge ou Opera.
                Firefox et Safari ne permettent pas encore l'accès aux dossiers.
              </p>
            </div>
          </div>
        ) : config ? (
          <div className="sidebar-content">
            <div className="stats">
              <div className="stat-item">
                <span className="stat-label">Catégories</span>
                <span className="stat-value">{Object.keys(config.categories).length}</span>
              </div>
              <div className="stat-item">
                <span className="stat-label">Dossiers</span>
                <span className="stat-value">{Object.keys(config.par_dossier).length}</span>
              </div>
            </div>

            {/* Google Ads - Sidebar */}
            <AdBanner position="sidebar" size="rectangle" className="ad-sidebar" />

            {/* FOLDER PICKER — sélecteur natif + glisser-déposer */}
            <div
              className={`folder-section drop-zone ${isDragging ? 'dragging' : ''}`}
              onDragOver={(e) => { e.preventDefault(); setIsDragging(true) }}
              onDragLeave={() => setIsDragging(false)}
              onDrop={handleDrop}
            >
              <label className="folder-label">
                Dossier à organiser
              </label>
              <button className="btn btn-secondary folder-pick-btn" onClick={handlePickFolder}>
                Choisir un dossier…
              </button>
              <p className="drop-hint">
                ou glissez-déposez un dossier ici
              </p>
              {dirName && source === 'fsa' && (
                <div className="folder-selected">
                  {dirName}
                </div>
              )}

              {agent ? (
                <div className="agent-box agent-online">
                  <div className="agent-status">
                    <span className="agent-dot" /> Agent local connecté
                  </div>
                  <p className="drop-hint">
                    Téléchargements, Bureau et Documents sont accessibles via l'agent.
                  </p>
                  <input
                    type="text"
                    className="agent-path-input"
                    value={agentPath}
                    onChange={(e) => { setAgentPath(e.target.value); setSource('agent') }}
                    onFocus={() => setSource('agent')}
                    placeholder="~/Downloads"
                    spellCheck={false}
                  />
                  <div className="agent-suggestions">
                    {[
                      ['Téléchargements', '~/Downloads'],
                      ['Bureau', '~/Desktop'],
                      ['Documents', '~/Documents'],
                    ].map(([label, p]) => (
                      <button
                        key={p}
                        type="button"
                        className={`agent-chip ${source === 'agent' && agentPath === p ? 'active' : ''}`}
                        onClick={() => { setAgentPath(p); setSource('agent') }}
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div className="agent-box">
                  <p className="drop-hint">
                    <strong>Téléchargements, Bureau ou Documents ?</strong> Chrome bloque
                    ces dossiers pour tous les sites. Installez l'agent local (script Python,
                    aucune dépendance) pour les organiser.
                  </p>
                  <button type="button" className="btn btn-secondary folder-pick-btn" onClick={handleInstallAgent}>
                    Installer l'agent local
                  </button>
                  {launcher && (
                    <ol className="agent-steps">
                      <li>Ouvrez <code>{launcher.filename}</code> dans vos téléchargements.</li>
                      {launcher.os === 'mac' && (
                        <li>Si macOS le bloque : clic droit → Ouvrir, ou <code>chmod +x</code> puis double-clic.</li>
                      )}
                      {launcher.os === 'windows' && (
                        <li>Python requis : <a href="https://www.python.org/downloads/" target="_blank" rel="noreferrer">python.org</a> (cochez « Add to PATH »).</li>
                      )}
                      <li>Laissez la fenêtre ouverte — cette page détecte l'agent automatiquement.</li>
                    </ol>
                  )}
                </div>
              )}
              <label className="simulation-toggle">
                <input
                  type="checkbox"
                  checked={simulation}
                  onChange={(e) => setSimulation(e.target.checked)}
                />
                Mode simulation (rien n'est déplacé)
              </label>
            </div>

            <div className="tabs">
              <button 
                className={`tab ${activeTab === 'categories' ? 'active' : ''}`}
                onClick={() => setActiveTab('categories')}
              >
                Catégories
              </button>
              <button 
                className={`tab ${activeTab === 'folders' ? 'active' : ''}`}
                onClick={() => setActiveTab('folders')}
              >
                Dossiers
              </button>
              <button 
                className={`tab ${activeTab === 'journal' ? 'active' : ''}`}
                onClick={() => setActiveTab('journal')}
              >
                Journal
              </button>
            </div>

            {error && (
              <div className="error-message-compact">
                <strong>Erreur</strong>
                <p>{error}</p>
              </div>
            )}

            <button
              className="btn-organize"
              onClick={handleOrganize}
              disabled={organizing || (source === 'agent' ? !agent : !dirHandle)}
            >
              {organizing
                ? 'Organisation en cours...'
                : simulation
                  ? "Simuler l'organisation"
                  : 'Organiser les fichiers'}
            </button>
          </div>
        ) : null}
      </aside>

      {/* MAIN CONTENT */}
      <main className="main-content">
        {config ? (
          <>
            {activeTab === 'categories' && (
              <section>
                <h2>Catégories de fichiers</h2>
                <div className="items-grid">
                  {Object.entries(config.categories).map(([ext, cat]) => (
                    <div key={ext} className="item-card">
                      <div className="item-ext">{ext}</div>
                      <div className="item-cat">{cat}</div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {activeTab === 'folders' && (
              <section>
                <h2>Dossiers d'organisation</h2>
                <div className="items-grid">
                  {Object.entries(config.par_dossier).map(([folder, files]) => (
                    <div key={folder} className="item-card">
                      <div className="item-title">{folder}</div>
                      <div className="item-count">{files.length} type{files.length > 1 ? 's' : ''}</div>
                    </div>
                  ))}
                </div>
              </section>
            )}

            {activeTab === 'journal' && (
              <section>
                <h2>Journal</h2>
                {summary && (
                  <p className="journal-summary">
                    {summary.deplaces} fichier(s) {simulation ? 'seraient classés' : 'classés'}
                    {summary.ignores > 0 && ` — ${summary.ignores} élément(s) ignoré(s)`}
                  </p>
                )}
                {logs.length > 0 ? (
                  <ul className="journal-list">
                    {logs.map((ligne, i) => (
                      <li key={i} className="journal-entry">{ligne}</li>
                    ))}
                  </ul>
                ) : (
                  <p className="journal-empty">
                    Choisissez un dossier puis lancez l'organisation pour voir le journal.
                  </p>
                )}
              </section>
            )}
          </>
        ) : null}
      </main>
    </div>
  )
}

function CGUPage({ onNavigate }) {
  return (
    <div className="legal-page">
      <header className="legal-header">
        <button className="btn-back" onClick={() => onNavigate('landing')}>
          ← Retour
        </button>
        <h1>Conditions Générales d'Utilisation</h1>
      </header>
      <main className="legal-content">
        {/* Google Ads - Top */}
        <AdBanner position="top" size="leaderboard" className="ad-legal" />
        
        <section>
          <h2>1. Acceptation des conditions</h2>
          <p>
            En utilisant l'application Organiseur, vous reconnaissez avoir lu, compris et accepté les présentes 
            conditions d'utilisation. Si vous n'acceptez pas ces conditions, vous devez cesser immédiatement 
            l'utilisation de cette application. L'utilisation de cette application constitue une acceptation 
            pleine et entière de ces conditions.
          </p>
        </section>

        <section>
          <h2>2. Description du service</h2>
          <p>
            Organiseur est une application locale open-source qui permet de classer automatiquement vos fichiers 
            par catégories (Images, Vidéos, Documents, Audio, Archives, Code, Programmes, Autres). 
            L'application fonctionne entièrement sur votre ordinateur et ne nécessite pas de connexion internet 
            pour son fonctionnement principal. L'application ne collecte, ne stocke ni ne transmet aucune donnée 
            vers des serveurs externes.
          </p>
        </section>

        <section>
          <h2>3. Responsabilités de l'utilisateur</h2>
          <p>
            L'utilisateur est seul responsable des fichiers qu'il choisit d'organiser. L'utilisateur garantit 
            qu'il dispose de tous les droits nécessaires pour traiter les fichiers sélectionnés et que 
            leur traitement ne viole aucune loi ou réglementation applicable. L'utilisateur s'engage à :
          </p>
          <ul>
            <li>Ne pas utiliser l'application à des fins illégales ou frauduleuses</li>
            <li>Ne pas organiser des fichiers contenant des contenus illicites</li>
            <li>Respecter les droits de propriété intellectuelle des fichiers traités</li>
            <li>Sauvegarder ses données importantes avant d'utiliser l'application</li>
            <li>Vérifier que les chemins de dossiers sélectionnés sont corrects</li>
          </ul>
        </section>

        <section>
          <h2>4. Limitation de responsabilité</h2>
          <p>
            L'application est fournie "en l'état", sans garantie d'aucune sorte, expresse ou implicite. 
            L'auteur ne peut être tenu responsable des dommages directs, indirects, accessoires, spéciaux 
            ou consécutifs résultant de l'utilisation ou de l'impossibilité d'utiliser cette application, 
            y compris, mais sans s'y limiter, la perte de données, la perte de profits ou toute autre 
            perte immatérielle.
          </p>
          <p>
            L'auteur décline toute responsabilité en cas de :
          </p>
          <ul>
            <li>Perte de données résultant de l'utilisation de l'application</li>
            <li>Erreur de classification des fichiers</li>
            <li>Conflit avec d'autres logiciels ou systèmes</li>
            <li>Indisponibilité temporaire de l'application</li>
            <li>Utilisation non conforme des instructions fournies</li>
          </ul>
        </section>

        <section>
          <h2>5. Protection des données et vie privée</h2>
          <p>
            L'application est conçue pour fonctionner localement sur votre appareil. Aucune donnée personnelle 
            ou fichier n'est collecté, stocké ou transmis vers des serveurs externes. L'utilisateur conserve 
            le contrôle total de ses données à tout moment. L'application n'utilise aucun cookie de suivi ou 
            module de télémétrie.
          </p>
        </section>

        <section>
          <h2>6. Propriété intellectuelle</h2>
          <p>
            L'application Organiseur, son code source, sa documentation et tous les éléments associés sont 
            la propriété de leur auteur et sont protégés par les lois sur la propriété intellectuelle. 
            Toute reproduction, modification, distribution ou utilisation non autorisée est strictement 
            interdite et pourrait faire l'objet de poursuites judiciaires.
          </p>
        </section>

        <section>
          <h2>7. Garantie de non-responsabilité</h2>
          <p>
            L'utilisateur reconnaît que l'application traite des fichiers locaux et que l'auteur n'a aucun 
            contrôle sur le contenu de ces fichiers. L'utilisateur exonère l'auteur de toute responsabilité 
            en cas de problème juridique lié au contenu des fichiers traités par l'application.
          </p>
        </section>

        <section>
          <h2>8. Modifications des conditions</h2>
          <p>
            Nous nous réservons le droit de modifier ces conditions à tout moment sans préavis. Les 
            modifications entreront en vigueur dès leur publication sur cette page. Il est de la 
            responsabilité de l'utilisateur de consulter régulièrement cette page pour prendre 
            connaissance des éventuelles modifications.
          </p>
        </section>

        <section>
          <h2>9. Loi applicable et juridiction</h2>
          <p>
            Les présentes conditions sont régies par le droit français. Tout litige relatif à l'utilisation 
            de cette application sera soumis à la compétence exclusive des tribunaux français.
          </p>
        </section>

        <section>
          <h2>10. Contact</h2>
          <p>
            Pour toute question concernant ces conditions d'utilisation, veuillez nous contacter 
            via les informations disponibles sur la page GitHub du projet ou par email à l'adresse 
            indiquée dans le fichier README du projet.
          </p>
        </section>
      </main>
    </div>
  )
}

function PrivacyPage({ onNavigate }) {
  return (
    <div className="legal-page">
      <header className="legal-header">
        <button className="btn-back" onClick={() => onNavigate('landing')}>
          ← Retour
        </button>
        <h1>Politique de Confidentialité</h1>
      </header>
      <main className="legal-content">
        {/* Google Ads - Top */}
        <AdBanner position="top" size="leaderboard" className="ad-legal" />
        
        <section>
          <h2>1. Collecte des données</h2>
          <p>
            Organiseur est une application 100% locale qui fonctionne entièrement sur votre appareil. 
            <strong>Aucune donnée n'est collectée, stockée ou transmise vers des serveurs externes.</strong> 
            L'application ne nécessite aucune connexion internet pour son fonctionnement principal et 
            ne contient aucun module de télémétrie ou d'analyse de données.
          </p>
        </section>

        <section>
          <h2>2. Types de données traitées</h2>
          <p>
            L'application traite uniquement les fichiers que vous sélectionnez explicitement pour organisation. 
            Ces fichiers ne quittent jamais votre appareil et ne sont analysés que localement pour déterminer 
            leur catégorie en fonction de leur extension de fichier. L'application n'accède pas au contenu 
            des fichiers, uniquement à leurs métadonnées (nom, extension, taille).
          </p>
        </section>

        <section>
          <h2>3. Cookies et technologies similaires</h2>
          <p>
            L'application utilise uniquement des cookies techniques locaux pour stocker vos préférences 
            utilisateur (comme le consentement aux cookies). Ces cookies :
          </p>
          <ul>
            <li>Ne contiennent aucune information personnelle</li>
            <li>Ne sont pas partagés avec des tiers</li>
            <li>Sont stockés uniquement sur votre appareil</li>
            <li>Peuvent être supprimés à tout moment via les paramètres de votre navigateur</li>
          </ul>
        </section>

        <section>
          <h2>4. Stockage local</h2>
          <p>
            Les seules données stockées localement par l'application sont :
          </p>
          <ul>
            <li>Vos préférences de configuration (catégories personnalisées)</li>
            <li>Votre consentement aux cookies</li>
            <li>Les chemins des dossiers que vous avez récemment utilisés</li>
          </ul>
          <p>
            Ces données sont stockées dans le localStorage de votre navigateur et ne sont accessibles 
            que par l'application sur votre appareil.
          </p>
        </section>

        <section>
          <h2>5. Partage des données</h2>
          <p>
            <strong>Aucune donnée n'est partagée avec des tiers.</strong> L'application ne contient aucun 
            module de télémétrie, d'analyse de données, ou de publicité. Aucune entreprise tierce n'a 
            accès à vos données ou informations d'utilisation.
          </p>
        </section>

        <section>
          <h2>6. Sécurité des données</h2>
          <p>
            Comme l'application fonctionne localement, la sécurité de vos données dépend principalement 
            de la sécurité de votre appareil. Nous recommandons de :
          </p>
          <ul>
            <li>Maintenir votre système d'exploitation à jour</li>
            <li>Utiliser des mots de passe sécurisés pour votre appareil</li>
            <li>Utiliser un antivirus et un pare-feu</li>
            <li>Éviter d'utiliser l'application sur des appareils partagés ou publics</li>
          </ul>
        </section>

        <section>
          <h2>7. Accès aux fichiers de l'utilisateur</h2>
          <p>
            L'application nécessite votre autorisation explicite pour accéder aux dossiers que vous 
            sélectionnez. L'utilisateur garde le contrôle total sur les dossiers et fichiers auxquels 
            l'application a accès. L'application ne peut accéder qu'aux dossiers spécifiquement sélectionnés 
            par l'utilisateur et ne parcourt pas automatiquement l'ensemble du système de fichiers.
          </p>
        </section>

        <section>
          <h2>8. Vos droits</h2>
          <p>
            Conformément au RGPD et aux lois sur la protection des données, vous avez le droit de :
          </p>
          <ul>
            <li>Accéder à vos données stockées localement</li>
            <li>Supprimer vos données de configuration à tout moment</li>
            <li>Désactiver les cookies via les paramètres de votre navigateur</li>
            <li>Exporter vos données de configuration</li>
            <li>Demander la suppression de toutes vos données locales</li>
          </ul>
        </section>

        <section>
          <h2>9. Conformité légale</h2>
          <p>
            Cette politique de confidentialité est conforme au Règlement Général sur la Protection des 
            Données (RGPD) et aux lois françaises sur la protection des données. Comme l'application 
            ne collecte aucune donnée personnelle et fonctionne localement, elle est exemptée de la 
            plupart des obligations de déclaration et de consentement.
          </p>
        </section>

        <section>
          <h2>10. Modifications de la politique</h2>
          <p>
            Nous nous réservons le droit de modifier cette politique de confidentialité. Les modifications 
            seront publiées sur cette page avec la date de mise à jour. Il est de votre responsabilité 
            de consulter régulièrement cette page pour prendre connaissance des éventuelles modifications.
          </p>
        </section>

        <section>
          <h2>11. Contact</h2>
          <p>
            Pour toute question concernant cette politique de confidentialité ou l'exercice de vos droits, 
            veuillez nous contacter via les informations disponibles sur la page GitHub du projet.
          </p>
        </section>
      </main>
    </div>
  )
}

function CookiesPage({ onNavigate }) {
  const { consent, acceptCookies, rejectCookies } = useCookieConsent()

  return (
    <div className="legal-page">
      <header className="legal-header">
        <button className="btn-back" onClick={() => onNavigate('landing')}>
          ← Retour
        </button>
        <h1>Gestion des Cookies</h1>
      </header>
      <main className="legal-content">
        {/* Google Ads - Top */}
        <AdBanner size="leaderboard" className="ad-legal" />
        
        <section>
          <h2>1. Qu'est-ce qu'un cookie ?</h2>
          <p>
            Un cookie est un petit fichier texte stocké sur votre appareil qui permet de mémoriser 
            vos préférences et d'améliorer votre expérience utilisateur.
          </p>
        </section>

        <section>
          <h2>2. Cookies utilisés par Organiseur</h2>
          <div className="cookie-list">
            <div className="cookie-item">
              <h3>Cookies techniques</h3>
              <p>
                Ces cookies sont nécessaires au bon fonctionnement de l'application. Ils mémorisent 
                vos préférences comme le consentement aux cookies.
              </p>
              <p className="cookie-status">Statut : {consent === 'accepted' ? 'Activés' : consent === 'rejected' ? 'Désactivés' : 'Non défini'}</p>
            </div>
          </div>
        </section>

        <section>
          <h2>3. Gestion de votre consentement</h2>
          <p>
            Votre consentement actuel : <strong>{consent === 'accepted' ? 'Accepté' : consent === 'rejected' ? 'Refusé' : 'Non défini'}</strong>
          </p>
          <div className="cookie-actions">
            <button className="btn btn-primary" onClick={acceptCookies}>
              Accepter les cookies
            </button>
            <button className="btn btn-secondary" onClick={rejectCookies}>
              Refuser les cookies
            </button>
          </div>
        </section>

        <section>
          <h2>4. Durée de conservation</h2>
          <p>
            Les cookies techniques sont conservés tant que vous ne les supprimez pas via les paramètres 
            de votre navigateur.
          </p>
        </section>

        <section>
          <h2>5. Suppression des cookies</h2>
          <p>
            Vous pouvez supprimer les cookies à tout moment via les paramètres de votre navigateur. 
            La procédure varie selon le navigateur utilisé.
          </p>
        </section>

        <section>
          <h2>6. Cookies tiers</h2>
          <p>
            Organiseur n'utilise aucun cookie tiers. Aucune donnée n'est partagée avec des services 
            d'analyse ou de publicité.
          </p>
        </section>
      </main>
    </div>
  )
}

function CookieBanner({ onAccept, onReject }) {
  return (
    <div className="cookie-banner">
      <div className="cookie-banner-content">
        <h3>Gestion des cookies</h3>
        <p>
          Nous utilisons des cookies techniques pour améliorer votre expérience. 
          Vous pouvez accepter ou refuser ces cookies à tout moment.
        </p>
        <div className="cookie-banner-actions">
          <button className="btn btn-primary" onClick={onAccept}>
            Accepter
          </button>
          <button className="btn btn-secondary" onClick={onReject}>
            Refuser
          </button>
          <button className="btn btn-link" onClick={() => window.location.href = '#cookies'}>
            En savoir plus
          </button>
        </div>
      </div>
    </div>
  )
}

export default function App() {
  const [currentPage, setCurrentPage] = useState('landing')
  const { showBanner, acceptCookies, rejectCookies } = useCookieConsent()

  const renderPage = () => {
    switch (currentPage) {
      case 'landing':
        return <LandingPage onNavigate={setCurrentPage} />
      case 'organizer':
        return <OrganizerPage onNavigate={setCurrentPage} />
      case 'cgu':
        return <CGUPage onNavigate={setCurrentPage} />
      case 'privacy':
        return <PrivacyPage onNavigate={setCurrentPage} />
      case 'cookies':
        return <CookiesPage onNavigate={setCurrentPage} />
      default:
        return <LandingPage onNavigate={setCurrentPage} />
    }
  }

  return (
    <>
      {renderPage()}
      {showBanner && (
        <CookieBanner 
          onAccept={acceptCookies} 
          onReject={rejectCookies} 
        />
      )}
    </>
  )
}
