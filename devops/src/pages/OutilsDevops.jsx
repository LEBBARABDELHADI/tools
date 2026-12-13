import GuideOutil from '../components/devops/GuideOutil'
import Coffre from '../components/devops/Coffre'
import Incidents from '../components/devops/Incidents'
import { GUIDES } from '../lib/guidesDevops'
import { useState, useMemo, useEffect, useRef, lazy, Suspense } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import Icon from '../components/Icon'
import PanneauSync from '../components/PanneauSync'
import { BoutonIcone } from '../components/UI'
import { grotesk, serif, useTheme, useThemeMode } from '../lib/theme'
import { FOYERS, foyerDeLEspace } from '../lib/foyers'
import { useDonnéesSynchronisées } from '../lib/synchro'
import OutilCidr from '../components/devops/outils/Cidr'
import OutilCron from '../components/devops/outils/Cron'
import OutilChmod from '../components/devops/outils/Chmod'
import OutilBase64 from '../components/devops/outils/Base64'
import OutilJwt from '../components/devops/outils/Jwt'
import OutilTemps from '../components/devops/outils/Temps'
import OutilJson from '../components/devops/outils/Json'
import OutilHelm from '../components/devops/outils/Helm'
import OutilDns from '../components/devops/outils/Dns'
import OutilK8s from '../components/devops/outils/K8s'
import OutilTerraform from '../components/devops/outils/Terraform'
import OutilDocker from '../components/devops/outils/Docker'
import OutilGitlab from '../components/devops/outils/Gitlab'
import OutilLogs from '../components/devops/outils/Logs'
import OutilReseauAws from '../components/devops/outils/ReseauAws'
import OutilInsights from '../components/devops/outils/Insights'
import Palette from '../components/devops/Palette'
import { useStyles } from '../components/devops/outils/styles'

// Outils DevOps : boîte à outils (calculs dans le navigateur, rien n'est
// envoyé) et coffre de commandes à variables (synchronisé avec le dépôt
// privé, par espace).

// Validation Terraform avant plan (moteur local tfpv) : chargée à la demande.
const TerraformPrePlan = lazy(() => import('../components/devops/TerraformPrePlan'))
function OutilTfpv({ T, S }) {
  return <Suspense fallback={<div style={S.carte}>Chargement…</div>}><TerraformPrePlan T={T} S={S} /></Suspense>
}

// Query Generator (JSON → jq et JMESPath, exécutés localement) : chargé à la demande.
const QueryGenerator = lazy(() => import('../components/devops/QueryGenerator'))
function OutilQuery({ T, S }) {
  return <Suspense fallback={<div style={S.carte}>Chargement…</div>}><QueryGenerator T={T} S={S} /></Suspense>
}

// Règle IAM (assistant, constructeur, validation, simulation, exports) : chargée à la demande.
const IamBuilder = lazy(() => import('../components/devops/IamBuilder'))
const Entrainement = lazy(() => import('../components/devops/Entrainement'))
// Analyse de logs « intelligente » (motifs, pics, cause probable, problèmes connus) : chargée à la demande.
const Telechargements = lazy(() => import('../components/devops/Telechargements'))
const AnalyseLogs = lazy(() => import('../components/devops/AnalyseLogs'))
function OutilAnalyse({ T, S, exemple }) {
  return <Suspense fallback={<div style={S.carte}>Chargement…</div>}><AnalyseLogs T={T} S={S} exemple={exemple} /></Suspense>
}
function OutilIam({ T, S }) {
  return <Suspense fallback={<div style={S.carte}>Chargement…</div>}><IamBuilder T={T} S={S} /></Suspense>
}

const OUTILS = [['k8s', '☸️ YAML Kubernetes'], ['helm', '⎈ Helm'], ['tfplan', '🏗️ Plan Terraform'], ['tfpv', '🛡️ Terraform · TFLint'], ['query', '🧮 Query Generator'], ['iam', '🔑 Règle IAM'], ['reseau', '🛡️ Réseau AWS'], ['docker', '🐳 Dockerfile'], ['gitlab', '🦊 GitLab CI'], ['analyse', '🧠 Analyse de logs'], ['insights', '📈 Logs Insights'], ['logs', '🔎 Logs (regex / grok)'], ['dns', '🌍 DNS (dig)'], ['cidr', '🌐 CIDR'], ['cron', '⏰ Cron'], ['chmod', '🔐 chmod'], ['base64', '🔤 Base64'], ['jwt', '🎫 JWT'], ['temps', '🕒 Horodatage'], ['json', '🧾 JSON / YAML']]
const ONGLETS = [['outils', '🧰 Boîte à outils'], ['commandes', '⌨️ Commandes'], ['incidents', '🚑 Incidents AWS'], ['entrainement', '🎓 S\'entraîner'], ['telecharger', '📦 Télécharger']]
const compléterCommandes = d => ({
  commandes: Array.isArray(d?.commandes) ? d.commandes : [],
  profils: Array.isArray(d?.profils) && d.profils.length ? d.profils : [{ id: 'dev', nom: 'dev', valeurs: {} }, { id: 'prod', nom: 'prod', valeurs: {} }],
  profilActif: d?.profilActif || 'dev',
  recettes: Array.isArray(d?.recettes) ? d.recettes : [],
})

export default function OutilsDevops() {
  const { espace: espaceParam } = useParams()
  const foyer = FOYERS[foyerDeLEspace(espaceParam || 'perso')]
  const espace = espaceParam || `${foyer.préfixe}perso`
  const T = useTheme()
  const S = useStyles(T)
  const { mode, basculer } = useThemeMode()
  const config = useMemo(() => ({ id: espace, stockage: `react-blocs-commandes-${espace}`, chemin: `react-blocks/src/data/commandes-${espace}.json`, données: {} }), [espace])
  const { data, setData, token, statut, erreur, connecter, déconnecter } = useDonnéesSynchronisées(config, compléterCommandes)
  const [onglet, setOnglet] = useState(() => { try { return localStorage.getItem('react-blocs-outils-onglet') || 'outils' } catch { return 'outils' } })
  const [paramsUrl] = useSearchParams()
  const outilUrl = paramsUrl.get('outil')
  const [outil, setOutil] = useState(() => (OUTILS.some(([id]) => id === outilUrl) ? outilUrl : 'k8s'))
  // ?outil=… dans l'adresse (lien de tfpv serve) : choisit l'outil, même page ouverte.
  const [outilUrlVu, setOutilUrlVu] = useState(outilUrl)
  // exemple guidé chargé : { id de l'outil, n } (n change à chaque chargement pour réinitialiser l'outil)
  const [chargé, setChargé] = useState({ id: null, n: 0 })
  const zoneOutil = useRef(null)
  const chargerExemple = () => { setChargé(c => ({ id: outil, n: c.n + 1 })); setTimeout(() => zoneOutil.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60) }
  const barreOutils = useRef(null)
  // L'outil choisi reste visible dans la barre (téléphone : barre défilante).
  useEffect(() => {
    const actif = barreOutils.current?.querySelector('[aria-selected="true"]')
    const barre = barreOutils.current
    if (actif && barre) barre.scrollLeft = Math.max(0, actif.offsetLeft - barre.offsetLeft - 16)
  }, [outil, onglet])
  if (outilUrl !== outilUrlVu) {
    setOutilUrlVu(outilUrl)
    if (OUTILS.some(([id]) => id === outilUrl)) setOutil(outilUrl)
  }
  const ouvrirOutil = id => { choisirOnglet('outils'); setOutil(id); window.scrollTo({ top: 0, behavior: 'smooth' }) }
  const choisirOnglet = o => { setOnglet(o); try { localStorage.setItem('react-blocs-outils-onglet', o) } catch { /* ignore */ } }
  const Outil = { k8s: OutilK8s, helm: OutilHelm, tfplan: OutilTerraform, tfpv: OutilTfpv, query: OutilQuery, iam: OutilIam, reseau: OutilReseauAws, docker: OutilDocker, gitlab: OutilGitlab, analyse: OutilAnalyse, insights: OutilInsights, logs: OutilLogs, dns: OutilDns, cidr: OutilCidr, cron: OutilCron, chmod: OutilChmod, base64: OutilBase64, jwt: OutilJwt, temps: OutilTemps, json: OutilJson }[outil]
  return (
    <div style={{ background: T.bg, minHeight: '100dvh', padding: '20px 16px 60px', color: T.text }}>
      <div style={{ maxWidth: 820, margin: '0 auto' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 }}>
          <Link to={foyer.accueil} style={{ display: 'flex', alignItems: 'center', gap: 6, color: T.textMuted, fontSize: 13, fontFamily: grotesk, minHeight: 36 }}><Icon nom="fleche" taille={13} style={{ transform: 'rotate(180deg)' }} /> Accueil</Link>
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <div style={{ display: 'flex', background: T.surface, border: `1px solid ${T.border}`, borderRadius: 9, padding: 3 }}>
              {['perso', 'pro'].map(t => { const e = `${foyer.préfixe}${t}`; return <Link key={t} to={`/outils/${e}`} style={{ fontSize: 12, fontFamily: grotesk, fontWeight: 600, padding: '7px 12px', borderRadius: 6, background: e === espace ? T.accent : 'transparent', color: e === espace ? T.accentText : T.textMuted }}>{t === 'perso' ? 'Perso' : 'Pro'}</Link> })}
            </div>
            <BoutonIcone icon={mode === 'sombre' ? 'soleil' : 'lune'} title={mode === 'sombre' ? 'Thème clair' : 'Thème sombre'} onClick={basculer} />
          </div>
        </div>
        <h1 style={{ fontFamily: serif, fontStyle: 'italic', fontWeight: 500, fontSize: 32, margin: '0 0 12px', lineHeight: 1.1 }}>🧰 Outils DevOps</h1>
        <div role="tablist" style={{ display: 'flex', gap: 6, marginBottom: 14, flexWrap: 'wrap' }}>
          {ONGLETS.map(([id, nom]) => <button key={id} role="tab" aria-selected={onglet === id} onClick={() => choisirOnglet(id)} style={{ ...S.puce(onglet === id), minHeight: 44, fontSize: 14.5 }}>{id === 'commandes' ? `${nom} (${data.commandes.length})` : nom}</button>)}
        </div>
        <div style={{ margin: '-4px 0 12px' }}>
          <Palette T={T} S={S} outils={OUTILS} onglets={ONGLETS} onChoisir={(type, id) => (type === 'outil' ? ouvrirOutil(id) : choisirOnglet(id))} />
        </div>
        {onglet === 'outils' && (
          <>
            <div ref={barreOutils} role="tablist" aria-label="Outil" style={{ display: 'flex', gap: 6, overflowX: 'auto', paddingBottom: 6, marginBottom: 10 }}>
              {OUTILS.map(([id, nom]) => <button key={id} role="tab" aria-selected={outil === id} onClick={() => setOutil(id)} style={{ ...S.puce(outil === id), flexShrink: 0 }}>{nom}</button>)}
            </div>
            <GuideOutil key={outil} id={outil} guide={GUIDES[outil]} T={T} S={S} onCharger={chargerExemple} />
            <div ref={zoneOutil} style={{ scrollMarginTop: 12 }}><Outil key={`${outil}-${chargé.id === outil ? chargé.n : 0}`} T={T} S={S} exemple={chargé.id === outil ? GUIDES[outil]?.valeurs : null} /></div>
          </>
        )}
        {onglet === 'entrainement' && (
          <>
            <GuideOutil id="entrainement" guide={GUIDES.entrainement} T={T} S={S} />
            <Suspense fallback={<div style={S.carte}>Chargement…</div>}><Entrainement T={T} S={S} espace={espace} /></Suspense>
          </>
        )}
        {onglet === 'incidents' && <Incidents T={T} S={S} data={data} setData={setData} ouvrirOutil={ouvrirOutil} />}
        {onglet === 'telecharger' && <Suspense fallback={<div style={S.carte}>Chargement…</div>}><Telechargements T={T} S={S} /></Suspense>}
        {onglet === 'commandes' && (
          <>
            <PanneauSync statut={statut} erreur={erreur} token={token} connecter={connecter} déconnecter={déconnecter} nomFichier={`commandes-${espace}.json`} marginBottom="12px" />
            <GuideOutil id="commandes" guide={GUIDES.commandes} T={T} S={S} />
            <Coffre T={T} S={S} data={data} setData={setData} espace={espace} />
          </>
        )}
      </div>
    </div>
  )
}
