import { rendreChart, assemblerChart, lireTar } from '../../../lib/helm'
import { EXEMPLE_CHART, EXEMPLE_VALUES, EXEMPLE_TEMPLATES } from '../../../lib/helmExemple'
import { useState, useMemo } from 'react'
import yaml from 'js-yaml'
import { grotesk } from '../../../lib/theme'
import { analyserManifestes } from '../../../lib/k8sExplication'
import { NIVEAUX } from './styles'
import CartesK8s from './CartesK8s'

// Helm : rendu d'un chart (templates + values) comme `helm template`, puis mêmes vérifications que l'outil Kubernetes
export default function OutilHelm({ T, S, exemple }) {
  const [chart, setChart] = useState(exemple?.chart ?? '')
  const [values, setValues] = useState(exemple?.values ?? '')
  const [templates, setTemplates] = useState(exemple?.templates ?? '')
  const [release, setRelease] = useState('demo')
  const [namespace, setNamespace] = useState('default')
  const [surcharges, setSurcharges] = useState('')
  const [avis, setAvis] = useState(null)
  const [copié, setCopié] = useState(false)
  const r = useMemo(() => {
    if (!templates.trim()) return null
    const rendu = rendreChart({ chartYaml: chart, valuesYaml: values, templates, release: release || 'demo', namespace: namespace || 'default', surcharges })
    const docs = [], sources = [], yamlErreurs = []
    for (const d of rendu.documents) { try { for (const o of yaml.loadAll(d.texte)) if (o) { docs.push(o); sources.push(d.source) } } catch (e) { yamlErreurs.push(`${d.source} : le YAML produit est invalide (${e.message.split('\n')[0]}). Vérifie l'indentation (nindent / indent).`) } }
    let manifestes = []; try { manifestes = analyserManifestes(docs).map(m => ({ ...m, alertes: m.alertes.filter(x => !/^Pas de namespace/.test(x.texte)) })) } catch (e) { yamlErreurs.push(e.message) }      // le namespace d'un chart est donné à l'installation (--namespace)
    return { ...rendu, manifestes, sources, yamlErreurs }
  }, [chart, values, templates, release, namespace, surcharges])
  const charger = ({ chartYaml, valuesYaml, templates: t, ignorés }, nom) => { setChart(chartYaml); setValues(valuesYaml); setTemplates(t); setSurcharges(''); setAvis(`✓ Chart « ${nom} » importé${ignorés.length ? ' · ' + ignorés.join(' · ') : ''}`) }
  const importerDossier = async e => {
    const fs = [...(e.target.files || [])]; e.target.value = ''; if (!fs.length) return
    const lus = await Promise.all(fs.filter(f => /\.(ya?ml|tpl)$/.test(f.name) && f.size < 2e6).map(async f => ({ chemin: f.webkitRelativePath || f.name, texte: await f.text() })))
    const c = assemblerChart(lus); if (!c.templates) { setAvis('Aucun dossier templates/ trouvé : choisis le dossier du chart (celui qui contient Chart.yaml).'); return }
    charger(c, lus[0]?.chemin.split('/')[0] || 'chart')
  }
  const importerArchive = async e => {
    const f = e.target.files?.[0]; e.target.value = ''; if (!f) return
    try {
      let octets = new Uint8Array(await f.arrayBuffer())
      if (octets[0] === 0x1f && octets[1] === 0x8b) octets = new Uint8Array(await new Response(new Blob([octets]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer())
      const c = assemblerChart(lireTar(octets)); if (!c.templates) throw new Error('pas de dossier templates/')
      charger(c, f.name)
    } catch (err) { setAvis(`Impossible de lire « ${f.name} » : ${err.message}. Attendu : une archive .tgz produite par helm package.`) }
  }
  const zone = (titre, val, set, lignes, aide) => (
    <div style={{ marginTop: 10 }}>
      <p style={S.étiquette}>{titre}</p>
      <textarea value={val} onChange={e => set(e.target.value)} rows={lignes} spellCheck={false} aria-label={titre} style={{ ...S.champ, resize: 'vertical', fontFamily: 'ui-monospace, Menlo, monospace', fontSize: 13 }} />
      {aide && <p style={{ margin: '4px 0 0', fontSize: 12.5, color: T.textMuted }}>{aide}</p>}
    </div>
  )
  const nb = r ? r.erreurs.length + r.yamlErreurs.length : 0
  return (
    <>
      <div style={S.carte}>
        <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', alignItems: 'center' }}>
          <button onClick={() => { setChart(EXEMPLE_CHART); setValues(EXEMPLE_VALUES); setTemplates(EXEMPLE_TEMPLATES); setAvis(null) }} style={S.puce(false)}>Exemple</button>
          <label style={{ ...S.puce(false), cursor: 'pointer' }}>📁 Dossier du chart<input type="file" webkitdirectory="" directory="" multiple onChange={importerDossier} style={{ display: 'none' }} /></label>
          <label style={{ ...S.puce(false), cursor: 'pointer' }}>📦 Archive .tgz<input type="file" accept=".tgz,.tar.gz,.tar" onChange={importerArchive} style={{ display: 'none' }} /></label>
          {(templates || values || chart) && <button onClick={() => { setChart(''); setValues(''); setTemplates(''); setSurcharges(''); setAvis(null) }} style={S.puce(false)}>Effacer</button>}
        </div>
        {avis && <p style={{ margin: '8px 0 0', fontSize: 13.5 }}>{avis}</p>}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '0 12px' }}>
          {zone('Chart.yaml', chart, setChart, 5)}
          {zone('values.yaml', values, setValues, 5)}
        </div>
        {zone('Templates', templates, setTemplates, 12, 'Plusieurs fichiers : commence chacun par une ligne « # fichier: templates/nom.yaml ». Les fichiers qui commencent par _ (ex. _helpers.tpl) contiennent les define et ne sont pas rendus.')}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(160px, 1fr))', gap: 10, marginTop: 10 }}>
          <label style={{ fontSize: 13 }}>Nom de la release<input value={release} onChange={e => setRelease(e.target.value)} style={{ ...S.champ, marginTop: 4 }} aria-label="Nom de la release" /></label>
          <label style={{ fontSize: 13 }}>Namespace<input value={namespace} onChange={e => setNamespace(e.target.value)} style={{ ...S.champ, marginTop: 4 }} aria-label="Namespace" /></label>
        </div>
        {zone('Surcharges --set (une par ligne : clé.sous=valeur)', surcharges, setSurcharges, 2, 'Ex. image.tag=1.28.1 ou ingress.enabled=false : comme helm template --set.')}
      </div>
      {r && (
        <div style={S.carte} data-helm-resultat>
          <div style={{ display: 'flex', alignItems: 'baseline', gap: 10, flexWrap: 'wrap' }}>
            <strong style={{ fontFamily: grotesk, fontSize: 17 }}>⎈ Rendu de « {r.nomChart} »</strong>
            <span style={{ fontSize: 13.5, fontFamily: grotesk, fontWeight: 700, color: nb ? T.danger : '#2e9e6b' }}>{nb ? `${nb} erreur(s)` : `✓ ${r.documents.length} objet(s) rendu(s) depuis ${r.fichiers.length} fichier(s)`}</span>
          </div>
          {[...r.erreurs, ...r.yamlErreurs].map((e, k) => <p key={'e' + k} style={{ margin: '8px 0 0', padding: '8px 10px', borderRadius: 10, background: T.bg, borderLeft: `4px solid ${NIVEAUX.erreur[1]}`, fontSize: 14 }}>⛔ {e}</p>)}
          {r.manquantes.map((m, k) => <p key={'m' + k} style={{ margin: '8px 0 0', padding: '8px 10px', borderRadius: 10, background: T.bg, borderLeft: `4px solid ${NIVEAUX.alerte[1]}`, fontSize: 14 }}>⚠️ <code>{m.réf}</code> n'existe pas dans values.yaml ({m.lieu}) : rendu vide. Ajoute la valeur ou utilise default.</p>)}
          {r.inutilisées.length > 0 && <p style={{ margin: '8px 0 0', padding: '8px 10px', borderRadius: 10, background: T.bg, borderLeft: `4px solid ${NIVEAUX.info[1]}`, fontSize: 14 }}>ℹ️ Valeurs jamais utilisées par les templates : {r.inutilisées.map(v => <code key={v} style={{ marginRight: 6 }}>{v}</code>)}</p>}
          {r.avertissements.map((a, k) => <p key={'a' + k} style={{ margin: '8px 0 0', fontSize: 13.5, color: T.textMuted }}>ℹ️ {a}</p>)}
          {r.texte && (
            <details open style={{ marginTop: 10 }}>
              <summary style={{ cursor: 'pointer', fontFamily: grotesk, fontWeight: 700, fontSize: 14, minHeight: 32 }}>YAML rendu (comme helm template)</summary>
              <div style={{ display: 'flex', gap: 8, margin: '6px 0' }}>
                <button onClick={() => { navigator.clipboard?.writeText(r.texte).then(() => { setCopié(true); setTimeout(() => setCopié(false), 1500) }).catch(() => {}) }} style={S.puce(false)}>{copié ? '✓ Copié' : '📋 Copier'}</button>
                <button onClick={() => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([r.texte], { type: 'text/yaml' })); a.download = `${r.nomChart}-rendu.yaml`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000) }} style={S.puce(false)}>⬇ Télécharger</button>
              </div>
              <pre style={{ margin: 0, padding: 10, borderRadius: 8, background: T.bg, border: `1px solid ${T.border}`, fontSize: 12.5, lineHeight: 1.45, overflow: 'auto', maxHeight: 420 }}><code>{r.texte}</code></pre>
            </details>
          )}
        </div>
      )}
      {r && <CartesK8s T={T} S={S} manifestes={r.manifestes} détails={false} sources={r.sources} />}
    </>
  )
}
