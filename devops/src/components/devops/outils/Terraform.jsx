import { useState, useMemo } from 'react'
import { grotesk } from '../../../lib/theme'
import { lirePlan, ACTIONS } from '../../../lib/terraformPlan'

const EXEMPLE_PLAN = `Terraform will perform the following actions:

  # aws_instance.web will be created
  + resource "aws_instance" "web" {
      + ami = "ami-0abc"
    }

  # aws_db_instance.main must be replaced
-/+ resource "aws_db_instance" "main" {
      ~ identifier        = "db-old" -> "db-new" # forces replacement
      ~ storage_encrypted = false -> true # forces replacement
    }

  # module.vpc.aws_subnet.private["a"] will be updated in-place
  ~ resource "aws_subnet" "private" {
      ~ tags = {}
    }

  # aws_s3_bucket.logs will be destroyed
  # (because aws_s3_bucket.logs is not in configuration)
  - resource "aws_s3_bucket" "logs" {
    }

Plan: 2 to add, 1 to change, 2 to destroy.`

export default function OutilTerraform({ T, S, exemple }) {
  const [texte, setTexte] = useState(exemple?.texte ?? '')
  const r = useMemo(() => lirePlan(texte), [texte])
  const ordre = ['delete', 'replace', 'update', 'create', 'import', 'move', 'forget', 'read']
  return (
    <>
      <div style={S.carte}>
        <p style={S.étiquette}>Colle la sortie de terraform plan (ou terraform show -json plan.out)</p>
        <textarea value={texte} onChange={e => setTexte(e.target.value)} rows={10} spellCheck={false} aria-label="Plan Terraform" style={{ ...S.champ, resize: 'vertical' }} />
        <div style={{ display: 'flex', gap: 8, marginTop: 8 }}>
          <button onClick={() => setTexte(EXEMPLE_PLAN)} style={S.puce(false)}>Exemple</button>
          {texte && <button onClick={() => setTexte('')} style={S.puce(false)}>Effacer</button>}
        </div>
        <p style={{ fontSize: 12.5, color: T.textMuted, margin: '8px 0 0' }}>Astuce : <code>terraform plan -no-color</code> ou <code>terraform plan -out=plan.out && terraform show -json plan.out</code>. Tout reste dans ton navigateur.</p>
      </div>
      {r?.erreur && <div style={S.carte}><p style={{ margin: 0, color: T.danger }}>{r.erreur}</p></div>}
      {r && !r.erreur && (
        <>
          {r.rien && !r.ressources.length && <div style={{ ...S.carte, borderColor: '#2e9e6b' }}><p style={{ margin: 0, fontFamily: grotesk, fontWeight: 800, color: '#2e9e6b' }}>✅ Aucun changement : l'infrastructure correspond à la configuration.</p></div>}
          {r.risquées.length > 0 && (
            <div role="alert" style={{ ...S.carte, background: '#d332', borderColor: '#d33' }}>
              <p style={{ margin: '0 0 6px', fontFamily: grotesk, fontWeight: 800, fontSize: 17, color: '#d33' }}>🛑 {r.risquées.length} ressource(s) seront détruites{r.compte.replace ? ' ou remplacées' : ''}</p>
              <ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.6 }}>{r.risquées.map(x => <li key={x.adresse}><code>{x.adresse}</code>{r.données.includes(x) && <strong style={{ color: '#d33' }}> · 💾 contient des données</strong>}</li>)}</ul>
            </div>
          )}
          <div style={S.carte}>
            <p style={S.étiquette}>Résumé · lu au format {r.format}</p>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
              {ordre.filter(a => r.compte[a]).map(a => <span key={a} style={{ padding: '6px 10px', borderRadius: 16, background: `${ACTIONS[a].couleur}22`, color: ACTIONS[a].couleur, fontFamily: grotesk, fontWeight: 800, fontSize: 13.5 }}>{ACTIONS[a].emoji} {r.compte[a]} {ACTIONS[a].nom.toLowerCase()}</span>)}
            </div>
            {r.annoncé && <p style={{ margin: '8px 0 0', fontSize: 13.5, color: r.incohérent ? '#b07400' : T.textMuted }}>Terraform annonce : {r.annoncé.importer ? `${r.annoncé.importer} à importer, ` : ''}{r.annoncé.ajouter} à ajouter, {r.annoncé.modifier} à modifier, {r.annoncé.détruire} à détruire{r.incohérent ? ' ⚠️ ne correspond pas aux ressources lues : vérifie que le plan est complet.' : ' (un remplacement compte comme un ajout et une destruction).'}</p>}
          </div>
          {ordre.filter(a => r.compte[a]).map(a => (
            <div key={a} style={S.carte}>
              <p style={{ ...S.étiquette, color: ACTIONS[a].couleur }}>{ACTIONS[a].emoji} {ACTIONS[a].nom} ({r.compte[a]})</p>
              {r.ressources.filter(x => x.action === a).map(x => (
                <div key={x.adresse + a} style={{ padding: '8px 0', borderBottom: `1px solid ${T.border}` }}>
                  <code style={{ fontSize: 14, wordBreak: 'break-all', fontWeight: 700 }}>{x.adresse}</code>{x.vers && <> → <code>{x.vers}</code></>}
                  <div style={{ fontSize: 13, color: T.textMuted, marginTop: 2 }}>{x.type}{x.module ? ` · module ${x.module}` : ''}{r.données.includes(x) ? ' · 💾 données' : ''}</div>
                  {x.attributs.length > 0 && <div style={{ fontSize: 13.5, marginTop: 2 }}>Remplacement forcé par : {x.attributs.map(t => <code key={t} style={{ marginRight: 6, color: '#e8590c' }}>{t}</code>)}</div>}
                  {x.raison && <div style={{ fontSize: 13, color: T.textMuted, marginTop: 2 }}>Raison : {x.raison}</div>}
                </div>
              ))}
            </div>
          ))}
          {r.conseils.length > 0 && <div style={S.carte}><p style={S.étiquette}>💡 Conseils</p><ul style={{ margin: 0, paddingLeft: 18, lineHeight: 1.6, fontSize: 14.5 }}>{r.conseils.map(c => <li key={c}>{c.split('`').map((m, k) => (k % 2 ? <code key={k}>{m}</code> : m))}</li>)}</ul></div>}
        </>
      )}
    </>
  )
}
