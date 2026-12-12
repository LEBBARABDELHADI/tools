// Formation « Pipelines CI/CD par la pratique » (Jenkins et GitLab CI, en français) : plan léger, chargé tout de suite.
// Le contenu des leçons (projets.js) est chargé à la demande.
export const PLAN = [
  { id: 'labo', num: 'Étape 0', court: '0', titre: 'Le labo : Jenkins, GitLab Runner et le projet démo', durée: 20, but: 'Un Jenkins avec Maven et Docker, un runner GitLab, une petite appli Java testée.' },
  { id: 'p1', num: 'Projet 1', court: '1', titre: 'Pipeline simple', durée: 15, but: 'Stages, jobs et étapes : le squelette de tout pipeline.' },
  { id: 'p2', num: 'Projet 2', court: '2', titre: 'Pipeline avec tests', durée: 15, but: 'Tests unitaires automatiques, rapports, artefacts et cache.' },
  { id: 'p3', num: 'Projet 3', court: '3', titre: 'Pipeline avec SonarQube', durée: 20, but: 'Analyse de qualité et Quality Gate qui bloque le pipeline.' },
  { id: 'p4', num: 'Projet 4', court: '4', titre: 'Pipeline Docker', durée: 20, but: 'Construire une image, la tester, la publier dans un registry.' },
  { id: 'p5', num: 'Projet 5', court: '5', titre: 'Pipeline avec variables', durée: 15, but: 'Variables, paramètres et secrets sans fuite dans les logs.' },
  { id: 'p6', num: 'Projet 6', court: '6', titre: 'Pipeline multi-environnements', durée: 25, but: 'La même image déployée en DEV, TEST puis PROD.' },
  { id: 'p7', num: 'Projet 7', court: '7', titre: 'Pipeline avec approbation', durée: 10, but: 'Une validation humaine avant la production.' },
  { id: 'p8', num: 'Projet 8', court: '8', titre: 'Pipeline avec notifications', durée: 10, but: 'Alerter l\'équipe en cas d\'échec, de réussite ou de réparation.' },
  { id: 'a', num: 'Projet complet A', court: 'A', titre: 'Construire un pipeline de zéro (Jenkins)', durée: 25, but: 'Checkout Git, build Maven, tests JUnit, archivage des artefacts.' },
  { id: 'b', num: 'Projet complet B', court: 'B', titre: 'Comprendre les contrôles qualité', durée: 25, but: 'SonarQube, couverture, Quality Gate qui bloque puis qui passe.' },
  { id: 'c', num: 'Projet complet C', court: 'C', titre: 'Automatiser un déploiement (GitLab CI)', durée: 35, but: 'Build Docker, scan Trivy, push vers Harbor, déploiement Kubernetes.' },
  { id: 'notions', num: 'Bilan', court: '✓', titre: 'Les notions à maîtriser et la documentation', durée: 15, but: 'Stage, job, runner, artefact, cache, variables, dépendances, règles.' },
]

export const DURÉE_TOTALE = PLAN.reduce((n, l) => n + l.durée, 0)
export function durée(minutes) {
  const h = Math.floor(minutes / 60), m = minutes % 60
  return h ? `${h} h${m ? ` ${String(m).padStart(2, '0')}` : ''}` : `${m} min`
}
