// Outils DevOps téléchargeables un par un (voir outils/telechargements/generer.mjs, lancé par npm run build).
// composant : fichier React de l'outil ; tests : fichiers de tests Node inclus dans le projet téléchargé.

export const OUTILS_TÉLÉCHARGEABLES = [
  { id: 'k8s', nom: '☸️ YAML Kubernetes', dossier: 'yaml-kubernetes', composant: 'src/components/devops/outils/K8s.jsx', tests: [] },
  { id: 'helm', nom: '⎈ Helm', dossier: 'helm', composant: 'src/components/devops/outils/Helm.jsx', tests: ['outils/helm/helm.test.mjs'] },
  { id: 'tfplan', nom: '🏗️ Plan Terraform', dossier: 'plan-terraform', composant: 'src/components/devops/outils/Terraform.jsx', tests: [] },
  { id: 'tfpv', nom: '🛡️ Terraform · TFLint', dossier: 'terraform-tflint', composant: 'src/components/devops/TerraformPrePlan.jsx', tests: ['outils/tfpv/moteur.test.mjs'],
    // les exemples Terraform des tests viennent du projet voisin : copiés dans le projet, chemin du test adapté
    copies: [['../terraform-preplan-validator/tests/fixtures', 'outils/tfpv/fixtures']],
    remplacements: { 'outils/tfpv/moteur.test.mjs': [["path.resolve(APP, '../terraform-preplan-validator/tests/fixtures')", "path.resolve(APP, 'outils/tfpv/fixtures')"]] } },
  { id: 'query', nom: '🧮 Query Generator', dossier: 'query-generator', composant: 'src/components/devops/QueryGenerator.jsx', tests: ['outils/querygen/moteur.test.mjs', 'outils/regexgen/moteur.test.mjs'] },
  { id: 'iam', nom: '🔑 Règle IAM', dossier: 'regle-iam', composant: 'src/components/devops/IamBuilder.jsx', tests: ['outils/iam/moteur.test.mjs'] },
  { id: 'reseau', nom: '🛡️ Réseau AWS', dossier: 'reseau-aws', composant: 'src/components/devops/outils/ReseauAws.jsx', tests: ['outils/reseau-aws/reseau.test.mjs'] },
  { id: 'docker', nom: '🐳 Dockerfile', dossier: 'dockerfile', composant: 'src/components/devops/outils/Docker.jsx', tests: [] },
  { id: 'gitlab', nom: '🦊 GitLab CI', dossier: 'gitlab-ci', composant: 'src/components/devops/outils/Gitlab.jsx', tests: [] },
  { id: 'analyse', nom: '🧠 Analyse de logs', dossier: 'analyse-de-logs', composant: 'src/components/devops/AnalyseLogs.jsx', tests: ['outils/logs-intelligents/analyse.test.mjs', 'outils/logs-intelligents/aws.test.mjs'] },
  { id: 'insights', nom: '📈 Logs Insights', dossier: 'logs-insights', composant: 'src/components/devops/outils/Insights.jsx', tests: ['outils/insights/insights.test.mjs'] },
  { id: 'logs', nom: '🔎 Logs (regex / grok)', dossier: 'logs-regex-grok', composant: 'src/components/devops/outils/Logs.jsx', tests: [] },
  { id: 'dns', nom: '🌍 DNS (dig)', dossier: 'dns-dig', composant: 'src/components/devops/outils/Dns.jsx', tests: ['outils/dns/dns.test.mjs'] },
  { id: 'cidr', nom: '🌐 CIDR', dossier: 'cidr', composant: 'src/components/devops/outils/Cidr.jsx', tests: [] },
  { id: 'cron', nom: '⏰ Cron', dossier: 'cron', composant: 'src/components/devops/outils/Cron.jsx', tests: [] },
  { id: 'chmod', nom: '🔐 chmod', dossier: 'chmod', composant: 'src/components/devops/outils/Chmod.jsx', tests: [] },
  { id: 'base64', nom: '🔤 Base64', dossier: 'base64', composant: 'src/components/devops/outils/Base64.jsx', tests: [] },
  { id: 'jwt', nom: '🎫 JWT', dossier: 'jwt', composant: 'src/components/devops/outils/Jwt.jsx', tests: [] },
  { id: 'temps', nom: '🕒 Horodatage', dossier: 'horodatage', composant: 'src/components/devops/outils/Temps.jsx', tests: [] },
  { id: 'json', nom: '🧾 JSON / YAML', dossier: 'json-yaml', composant: 'src/components/devops/outils/Json.jsx', tests: [] },
]

// Données statiques que certains outils chargent au démarrage (copiées dans public/ du projet téléchargé).
export const DONNÉES_PAR_FICHIER = {
  'src/lib/tfpv/client.js': 'public/tfpv',
  'src/lib/tfpv/moteur/worker.js': 'public/tfpv',
  'src/lib/iam/sourceWeb.js': 'public/iam',
  'outils/iam/source.mjs': 'public/iam',
}
