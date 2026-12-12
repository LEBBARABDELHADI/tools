// Scénarios des démos « vidéo » de la formation Pipelines CI/CD (un par leçon pratique).
// Ce sont des SIMULATIONS : écrans et logs reconstitués pour illustrer la leçon, pas des captures réelles.
const MVN = 'maven:3.9-eclipse-temurin-21'

// ---------- morceaux de logs ----------
const jStage = (nom, lignes) => ['[Pipeline] stage', `[Pipeline] { (${nom})`, ...lignes, '[Pipeline] }']
const mvnCompile = ['+ mvn -B -DskipTests compile', '[INFO] Scanning for projects...', '[INFO] --- compiler:3.13.0:compile (default-compile) @ demo ---', '[INFO] Compiling 1 source file with javac [debug release 21] to target/classes', '[INFO] BUILD SUCCESS']
const mvnTest = (cmd = '+ mvn -B test') => [cmd, '[INFO] --- surefire:3.2.5:test (default-test) @ demo ---', '[INFO] Running fr.demo.AppTest', '[INFO] Tests run: 1, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.042 s -- in fr.demo.AppTest', '[INFO] BUILD SUCCESS']
const mvnTestKo = (cmd = '+ mvn -B test') => [cmd, '[INFO] Running fr.demo.AppTest', '[ERROR] Tests run: 1, Failures: 1, Errors: 0, Skipped: 0 <<< FAILURE!', '[ERROR] fr.demo.AppTest.messageDAccueil -- expected: <Bonjour> but was: <Hello from demo>', '[ERROR] BUILD FAILURE', 'ERROR: script returned exit code 1']
const mvnPackage = (cmd = '+ mvn -B -DskipTests package') => [cmd, '[INFO] --- jar:3.4.1:jar (default-jar) @ demo ---', '[INFO] Building jar: target/demo-1.0-SNAPSHOT.jar', '[INFO] BUILD SUCCESS']
const gJob = (image, cmds) => [`Running with gitlab-runner 17.6.0 (on labo-runner)`, `Using Docker executor with image ${image} ...`, 'Getting source from Git repository', 'Checking out 4f2a91c3 as detached HEAD (ref is main)...', ...cmds]
const okJob = ['Cleaning up project directory and file based variables', 'Job succeeded']
const koJob = ['Cleaning up project directory and file based variables', 'ERROR: Job failed: exit code 1']

const run = (stage, lignes, { ok = true, dit, état } = {}) => [{ stage, état: 'cours', dit }, { log: lignes }, { stage, état: état ?? (ok ? 'ok' : 'ko') }]
const job = (stage, image, cmds, { ok = true, dit } = {}) => [{ stage, état: 'cours', job: stage, dit }, { log: [...gJob(image, cmds), ...(ok ? okJob : koJob)] }, { stage, état: ok ? 'ok' : 'ko' }]

// ====================================================================================================
const labo = [
  { terminal: { titre: 'Démarrer le labo' }, dit: 'Étape zéro : on démarre le labo. Jenkins et SonarQube tournent dans Docker.' },
  { tape: 'cd labo-ci && DOCKER_GID=$(stat -c \'%g\' /var/run/docker.sock) docker compose up -d --build' },
  { sortie: ['[+] Building 74.2s (9/9) FINISHED', ' => [jenkins] apt-get install docker.io maven curl', ' => [jenkins] jenkins-plugin-cli --plugins workflow-aggregator git junit ...', '[+] Running 3/3', ' ✔ Network labo-ci_default        Created', ' ✔ Container labo-ci-sonarqube-1  Started', ' ✔ Container labo-ci-jenkins-1    Started'], dit: 'L\'image Jenkins contient Maven, Docker, kubectl et les plugins des projets.' },
  { tape: 'docker compose exec jenkins cat /var/jenkins_home/secrets/initialAdminPassword' },
  { sortie: ['3f9c1d7e8a2b4c6d9e0f1a2b3c4d5e6f'], dit: 'Ce mot de passe débloque l\'assistant d\'installation, sur localhost 8080.' },
  { terminal: { titre: 'Enregistrer le runner GitLab' }, dit: 'Côté GitLab, on lance un runner et on l\'enregistre avec le jeton du projet.' },
  { tape: 'docker exec -it gitlab-runner gitlab-runner register --non-interactive --url https://gitlab.com --token glrt-•••• --executor docker --docker-image alpine:3.21 --docker-privileged' },
  { sortie: ['Runtime platform                                    arch=amd64 os=linux pid=21 revision=… version=17.6.0', 'Verifying runner... is valid                        runner=t3Xq9', 'Runner registered successfully. Feel free to start it, but if it\'s running already the config should be automatically reloaded!'] },
  { scène: { outil: 'jenkins', titre: 'Vérification : outils', stages: ['Outils'] }, dit: 'Dernier contrôle : un pipeline d\'une ligne affiche les versions des outils.' },
  ...run('Outils', jStage('Outils', ['+ mvn -v', 'Apache Maven 3.9.9', '+ docker version --format {{.Server.Version}}', '27.4.1', '+ kubectl version --client', 'Client Version: v1.31.4'])),
  { log: ['Finished: SUCCESS'], statut: 'SUCCESS', dit: 'Tout répond : le labo est prêt pour les projets.' },
]

// ====================================================================================================
const p1 = [
  { fichier: { nom: 'Jenkinsfile', code: `pipeline {\n  agent any\n  stages {\n    stage('Build')   { steps { sh 'mvn -B -DskipTests compile' } }\n    stage('Test')    { steps { sh 'mvn -B test' } }\n    stage('Package') { steps { sh 'mvn -B -DskipTests package' } }\n  }\n}` }, dit: 'Projet 1 : trois stages, Build, Test et Package. Chaque stage contient des étapes.' },
  { scène: { outil: 'jenkins', titre: 'demo #1', stages: ['Build', 'Test', 'Package'] }, dit: 'On lance le build. Les stages s\'exécutent dans l\'ordre.' },
  ...run('Build', jStage('Build', mvnCompile)),
  ...run('Test', jStage('Test', mvnTest())),
  ...run('Package', jStage('Package', mvnPackage())),
  { log: ['Finished: SUCCESS'], statut: 'SUCCESS', dit: 'Trois stages verts : le pipeline a réussi.' },
  { scène: { outil: 'jenkins', titre: 'demo #2 — test cassé', stages: ['Build', 'Test', 'Package'] }, dit: 'Maintenant, on casse le stage Test exprès.' },
  ...run('Build', jStage('Build', mvnCompile)),
  ...run('Test', jStage('Test', ['+ exit 1', 'ERROR: script returned exit code 1']), { ok: false, dit: 'Test échoue…' }),
  { stage: 'Package', état: 'ignoré', log: ['Stage "Package" skipped due to earlier failure(s)', 'Finished: FAILURE'], statut: 'FAILURE', dit: '… alors Package n\'est jamais exécuté. Un stage rouge arrête la suite.' },
  { scène: { outil: 'gitlab', titre: 'Pipeline #1041', stages: ['compiler', 'tester', 'empaqueter'] }, dit: 'Le même pipeline dans GitLab : un job par stage, chacun dans un conteneur neuf.' },
  ...job('compiler', MVN, ['$ mvn -B -DskipTests compile', '[INFO] BUILD SUCCESS']),
  ...job('tester', MVN, ['$ mvn -B test', '[INFO] Tests run: 1, Failures: 0, Errors: 0, Skipped: 0', '[INFO] BUILD SUCCESS'], { dit: 'Chaque job repart d\'un clone neuf : il recompile, car rien ne passe sans artefact.' }),
  ...job('empaqueter', MVN, ['$ mvn -B -DskipTests package', '[INFO] Building jar: target/demo-1.0-SNAPSHOT.jar', '[INFO] BUILD SUCCESS']),
  { statut: 'SUCCESS', dit: 'Pipeline passed : même résultat, deux outils.' },
]

// ====================================================================================================
const p2 = [
  { scène: { outil: 'jenkins', titre: 'demo #3', stages: ['Build', 'Test'] }, dit: 'Projet 2 : les tests unitaires tournent à chaque push, et leurs résultats sont publiés.' },
  ...run('Build', jStage('Build', mvnPackage())),
  ...run('Test', jStage('Test', [...mvnTest(), '[Pipeline] junit', 'Recording test results', '[Checks API] No suitable checks publisher found.'])),
  { artefact: 'demo-1.0-SNAPSHOT.jar', log: ['[Pipeline] archiveArtifacts', 'Archiving artifacts', 'Recording fingerprints', 'Finished: SUCCESS'], statut: 'SUCCESS', dit: 'Le rapport JUnit est publié et le jar est archivé : on peut le télécharger depuis le build.' },
  { popup: { type: 'rapport', titre: 'Test Result', lignes: ['1 test · 0 échec · 0 ignoré', 'fr.demo.AppTest.messageDAccueil  ✅  0,042 s'] }, dit: 'La page Test Result montre chaque test, son statut et sa durée.' },
  { fermer: true },
  { scène: { outil: 'jenkins', titre: 'demo #4 — test en échec', stages: ['Build', 'Test'] }, dit: 'Si un test échoue, on voit lequel, et pourquoi.' },
  ...run('Build', jStage('Build', mvnPackage())),
  ...run('Test', jStage('Test', [...mvnTestKo(), '[Pipeline] junit', 'Recording test results']), { ok: false }),
  { popup: { type: 'rapport', titre: 'Test Result — 1 échec', lignes: ['fr.demo.AppTest.messageDAccueil  ❌', 'expected: <Bonjour> but was: <Hello from demo>'] }, statut: 'FAILURE', dit: 'Le rapport est publié même en échec, grâce à post always : on lit directement la valeur attendue et la valeur obtenue.' },
  { fermer: true },
  { scène: { outil: 'gitlab', titre: 'Pipeline #1042', stages: ['compiler', 'tests'] }, dit: 'Dans GitLab, l\'artefact transporte le jar, et le cache garde les dépendances Maven.' },
  ...job('compiler', MVN, ['Checking cache for maven-protected...', 'Successfully extracted cache', '$ mvn -B -DskipTests package', '[INFO] BUILD SUCCESS', 'Uploading artifacts...', 'target/*.jar: found 1 matching artifact files and directories', 'Uploading artifacts as "archive" to coordinator... 201 Created']),
  ...job('tests', MVN, ['Downloading artifacts for compiler (8241)...', '$ mvn -B test', '[INFO] Tests run: 1, Failures: 0, Errors: 0, Skipped: 0', 'Uploading artifacts...', 'target/surefire-reports/TEST-*.xml: found 1 matching artifact files and directories']),
  { artefact: 'demo-1.0-SNAPSHOT.jar', statut: 'SUCCESS', dit: 'Le job tests a téléchargé l\'artefact du job compiler : c\'est ainsi que les jobs communiquent.' },
]

// ====================================================================================================
const p3 = [
  { scène: { outil: 'jenkins', titre: 'demo #5', stages: ['Build et tests', 'Analyse SonarQube', 'Quality Gate'] }, dit: 'Projet 3 : SonarQube analyse le code, puis décide si le niveau de qualité est atteint.' },
  ...run('Build et tests', jStage('Build et tests', ['+ mvn -B verify', '[INFO] Tests run: 1, Failures: 0, Errors: 0, Skipped: 0', '[INFO] BUILD SUCCESS'])),
  ...run('Analyse SonarQube', jStage('Analyse SonarQube', ['[Pipeline] withSonarQubeEnv', 'Injecting SonarQube environment variables using the configuration: sonarqube', '+ mvn -B org.sonarsource.scanner.maven:sonar-maven-plugin:sonar -Dsonar.projectKey=demo', '[INFO] Analysis report uploaded in 212ms', '[INFO] ANALYSIS SUCCESSFUL, you can find the results at: http://sonarqube:9000/dashboard?id=demo', '[INFO] More about the report processing at http://sonarqube:9000/api/ce/task?id=AZ3k…']), { dit: 'Le scanner envoie le code et les résultats des tests à SonarQube.' }),
  { stage: 'Quality Gate', état: 'cours', log: ['[Pipeline] timeout', 'Timeout set to expire in 5 min 0 sec', '[Pipeline] waitForQualityGate', 'Checking status of SonarQube task \'AZ3k…\' on server \'sonarqube\'', 'SonarQube task \'AZ3k…\' status is \'PENDING\''], dit: 'Jenkins attend le verdict…' },
  { popup: { type: 'sonar', titre: 'SonarQube · demo', lignes: ['Quality Gate : ✅ Passed', 'Bugs 0 · Vulnérabilités 0 · Duplications 0,0 %', 'Webhook envoyé à http://jenkins:8080/sonarqube-webhook/'] }, dit: '… que SonarQube lui envoie par webhook : le Quality Gate est passé.' },
  { fermer: true, log: ['SonarQube task \'AZ3k…\' status is \'SUCCESS\'', 'Quality gate is \'OK\''], stage: 'Quality Gate', état: 'ok' },
  { log: ['Finished: SUCCESS'], statut: 'SUCCESS', dit: 'Si le gate avait échoué, abortPipeline aurait arrêté le pipeline ici : c\'est ce qu\'on voit dans le projet B.' },
]

// ====================================================================================================
const p4 = [
  { scène: { outil: 'jenkins', titre: 'demo #6', stages: ['Jar', 'Image', 'Test de l\'image', 'Push'] }, dit: 'Projet 4 : construire l\'image Docker de l\'appli, la tester, puis la publier.' },
  ...run('Jar', jStage('Jar', mvnPackage('+ mvn -B package'))),
  ...run('Image', jStage('Image', ['+ docker build -t registry.gitlab.com/labo/demo:b6 .', '#1 [internal] load build definition from Dockerfile', '#5 [1/3] FROM docker.io/library/eclipse-temurin:21-jre', '#7 [3/3] COPY target/*.jar app.jar', '#8 naming to registry.gitlab.com/labo/demo:b6 done']), { dit: 'L\'image reçoit un tag traçable : le numéro du build.' }),
  ...run('Test de l\'image', jStage('Test de l\'image', ['+ docker run -d --rm --name demo-test --network ci-test registry.gitlab.com/labo/demo:b6', '9b1f…', '+ docker run --rm --network ci-test curlimages/curl:8.11.1 --retry 10 -sf http://demo-test:8080/', 'Hello from demo', '+ docker stop demo-test']), { dit: 'On démarre l\'image et on l\'interroge comme un vrai client : elle répond Hello from demo.' }),
  ...run('Push', jStage('Push', ['[Pipeline] withCredentials', 'Masking supported pattern matches of $REG_PASS', '+ docker login -u **** --password-stdin registry.gitlab.com', 'Login Succeeded', '+ docker push registry.gitlab.com/labo/demo:b6', 'b6: digest: sha256:4be1…c09a size: 1784']), { dit: 'Le mot de passe du registry reste masqué dans les logs.' }),
  { artefact: 'registry.gitlab.com/labo/demo:b6', log: ['Finished: SUCCESS'], statut: 'SUCCESS', dit: 'L\'image est dans le registry, prête à être déployée.' },
  { scène: { outil: 'gitlab', titre: 'Pipeline #1044', stages: ['jar', 'image'] }, dit: 'Côté GitLab, le job image utilise un démon Docker fourni par le service dind.' },
  ...job('jar', MVN, ['$ mvn -B package', '[INFO] BUILD SUCCESS', 'Uploading artifacts...']),
  ...job('image', 'docker:27', ['Starting service docker:27-dind ...', '$ docker login -u gitlab-ci-token --password-stdin registry.gitlab.com', 'Login Succeeded', '$ docker build -t "$IMAGE:$TAG" .', '$ docker push "$IMAGE:$TAG"', '4f2a91c3: digest: sha256:9d0e…71aa size: 1784']),
  { statut: 'SUCCESS', dit: 'Le tag est le commit : on sait toujours quel code contient l\'image.' },
]

// ====================================================================================================
const p5 = [
  { scène: { outil: 'jenkins', titre: 'demo #7', stages: ['Infos', 'Tests', 'Appel API'] }, dit: 'Projet 5 : un pipeline paramétré, et un secret qui ne fuit pas.' },
  { popup: { type: 'paramètres', titre: 'Build with Parameters', lignes: ['VERSION : 1.2.0', 'CIBLE : test ▾', 'SAUTER_TESTS : ☑'], boutons: ['Build'], clic: 0 }, dit: 'On choisit la version, l\'environnement, et on saute les tests pour cette fois.' },
  { fermer: true },
  ...run('Infos', jStage('Infos', ['App demo v1.2.0 vers test'])),
  { stage: 'Tests', état: 'ignoré', log: ['Stage "Tests" skipped due to when conditional'], dit: 'La condition when saute le stage Tests.' },
  ...run('Appel API', jStage('Appel API', ['[Pipeline] withCredentials', '+ curl -sf -H \'Authorization: Bearer ****\' https://httpbin.org/bearer', '{ "authenticated": true, "token": "****" }']), { dit: 'Le jeton est utilisé, mais remplacé par des étoiles dans les logs.' }),
  { log: ['Finished: SUCCESS'], statut: 'SUCCESS' },
  { popup: { type: 'alerte', titre: 'À éviter', lignes: ['sh "curl -H \'Authorization: Bearer ${API_TOKEN}\' …"', 'Warning: A secret was passed to "sh" using Groovy String interpolation, which is insecure.'] }, dit: 'Avec des guillemets doubles, Groovy insère le secret dans la commande : Jenkins avertit. Utilise des guillemets simples.' },
  { fermer: true, d: 400 },
]

// ====================================================================================================
const deploy = ns => ['[Pipeline] withCredentials', `+ kubectl -n ${ns} apply -f -`, 'deployment.apps/demo configured', `+ kubectl -n ${ns} rollout status deploy/demo --timeout=120s`, 'Waiting for deployment "demo" rollout to finish: 1 of 2 updated replicas are available...', 'deployment "demo" successfully rolled out']
const p6 = [
  { scène: { outil: 'jenkins', titre: 'demo/main #8', stages: ['Image', 'DEV', 'TEST', 'PROD'] }, dit: 'Projet 6 : l\'image est construite une seule fois, puis déployée en DEV, TEST et PROD.' },
  ...run('Image', jStage('Image', ['+ docker build -t registry.gitlab.com/labo/demo:b8 .', '+ docker push registry.gitlab.com/labo/demo:b8', 'b8: digest: sha256:77ac…e310'])),
  ...run('DEV', jStage('DEV', deploy('dev')), { dit: 'rollout status attend que les pods soient prêts. Si DEV échoue, on s\'arrête là.' }),
  ...run('TEST', jStage('TEST', deploy('test'))),
  ...run('PROD', jStage('PROD', deploy('prod')), { dit: 'Sur la branche main, la même image b8 arrive en production.' }),
  { log: ['Finished: SUCCESS'], statut: 'SUCCESS' },
  { scène: { outil: 'jenkins', titre: 'demo/feature-panier #3', stages: ['Image', 'DEV', 'TEST', 'PROD'] }, dit: 'Sur une branche de fonctionnalité, les conditions when ne déploient qu\'en DEV.' },
  ...run('Image', jStage('Image', ['+ docker build …', '+ docker push registry.gitlab.com/labo/demo:b3'])),
  ...run('DEV', jStage('DEV', deploy('dev'))),
  { stage: 'TEST', état: 'ignoré', log: ['Stage "TEST" skipped due to when conditional'] },
  { stage: 'PROD', état: 'ignoré', log: ['Stage "PROD" skipped due to when conditional', 'Finished: SUCCESS'], statut: 'SUCCESS', dit: 'TEST et PROD sont ignorés. Dans GitLab, les rules font la même chose, et Operate, Environments garde l\'historique.' },
]

// ====================================================================================================
const p7 = [
  { scène: { outil: 'jenkins', titre: 'demo/main #9', stages: ['Image', 'DEV', 'TEST', 'PROD'] }, dit: 'Projet 7 : une validation humaine avant la production.' },
  ...run('Image', jStage('Image', ['+ docker push registry.gitlab.com/labo/demo:b9'])),
  ...run('DEV', jStage('DEV', ['deployment "demo" successfully rolled out'])),
  ...run('TEST', jStage('TEST', ['deployment "demo" successfully rolled out'])),
  { stage: 'PROD', état: 'pause', log: ['[Pipeline] stage', '[Pipeline] { (PROD)', '[Pipeline] input', 'Déployer en production ?', 'Oui, déployer or Abort'], statut: 'EN PAUSE', dit: 'Le pipeline se met en pause. Aucun exécuteur n\'est bloqué, grâce à agent none.' },
  { popup: { type: 'validation', titre: 'Déployer en production ?', lignes: ['TICKET : CHG-2041'], boutons: ['Oui, déployer', 'Abort'], clic: 0 }, dit: 'Une personne du groupe release-managers saisit son ticket et valide.' },
  { fermer: true, log: ['Approved by Alice Martin', 'Validé par la release, ticket CHG-2041'], stage: 'PROD', état: 'cours' },
  { log: deploy('prod'), stage: 'PROD', état: 'ok' },
  { log: ['Finished: SUCCESS'], statut: 'SUCCESS', dit: 'Qui a validé, et pour quel ticket, reste écrit dans le log : c\'est la trace d\'audit.' },
  { scène: { outil: 'gitlab', titre: 'Pipeline #1047', stages: ['image', 'dev', 'test', 'prod'] }, dit: 'Dans GitLab : un job manuel avec allow_failure false bloque le pipeline.' },
  { stage: 'image', état: 'ok' }, { stage: 'dev', état: 'ok' }, { stage: 'test', état: 'ok' },
  { stage: 'prod', état: 'pause', statut: 'BLOQUÉ', popup: { type: 'manuel', titre: 'deploy-prod', lignes: ['Job manuel : en attente d\'une action'], boutons: ['▶ Run job'], clic: 0 }, dit: 'Il attend qu\'on clique sur le bouton lecture du job deploy-prod.' },
  { fermer: true, stage: 'prod', état: 'cours', job: 'prod' },
  { log: [...gJob('alpine:3.21', ['$ kubectl -n "$NS" apply -f -', 'deployment.apps/demo configured', 'deployment "demo" successfully rolled out']), ...okJob], stage: 'prod', état: 'ok', statut: 'SUCCESS' },
]

// ====================================================================================================
const p8 = [
  { scène: { outil: 'jenkins', titre: 'demo #10', stages: ['Build'] }, dit: 'Projet 8 : prévenir l\'équipe quand le pipeline échoue, et quand il est réparé.' },
  ...run('Build', jStage('Build', ['+ mvn -B verify', ...mvnTestKo('').slice(1)]), { ok: false }),
  { log: ['[Pipeline] // stage', '[Pipeline] stage', '[Pipeline] { (Declarative: Post Actions)', '[Pipeline] slackSend', 'Slack Send Pipeline step running, values are - baseUrl: <empty>, teamDomain: labo, channel: #ci, color: danger', '[Pipeline] mail', 'Finished: FAILURE'], statut: 'FAILURE' },
  { popup: { type: 'slack', titre: '#ci', lignes: ['Jenkins  APP  10:42', '❌ demo #10 en échec : http://localhost:8080/job/demo/10/'] }, dit: 'Le bloc post failure publie dans Slack et envoie un e-mail.' },
  { fermer: true },
  { scène: { outil: 'jenkins', titre: 'demo #11', stages: ['Build'] }, dit: 'On corrige le test et on relance.' },
  ...run('Build', jStage('Build', ['+ mvn -B verify', '[INFO] Tests run: 1, Failures: 0, Errors: 0, Skipped: 0', '[INFO] BUILD SUCCESS'])),
  { log: ['[Pipeline] { (Declarative: Post Actions)', '[Pipeline] slackSend', 'Finished: SUCCESS'], statut: 'SUCCESS' },
  { popup: { type: 'slack', titre: '#ci', lignes: ['Jenkins  APP  10:51', '✅ demo est réparé (#11)'] }, dit: 'La condition fixed annonce la réparation. Pas de message à chaque réussite : une alerte utile est une alerte rare.' },
  { fermer: true },
  { scène: { outil: 'gitlab', titre: 'Pipeline #1049', stages: ['tests', '.post'] }, dit: 'GitLab : un job dans le stage point post, avec when on failure.' },
  ...job('tests', MVN, ['$ mvn -B test', ...mvnTestKo('').slice(1, 4)], { ok: false }),
  ...job('.post', 'curlimages/curl:8.11.1', ['$ curl -sf -X POST -H "Content-Type: application/json" --data "{\\"text\\":\\"❌ demo (main) en échec : …\\"}" "$SLACK_WEBHOOK_URL"', 'ok']),
  { statut: 'FAILURE', popup: { type: 'slack', titre: '#ci', lignes: ['Incoming Webhook  APP  11:03', '❌ demo (main) en échec : https://gitlab.com/labo/demo/-/pipelines/1049'] }, dit: 'Il ne tourne que si un job précédent a échoué.' },
  { fermer: true, d: 400 },
]

// ====================================================================================================
const a = [
  { fichier: { nom: 'Jenkinsfile', code: `pipeline {\n  agent any\n  options {\n    skipDefaultCheckout()\n    buildDiscarder(logRotator(numToKeepStr: '10'))\n    timeout(time: 15, unit: 'MINUTES')\n    timestamps()\n  }\n  stages {\n    stage('Checkout') { steps { checkout scm; sh 'git log -1 --oneline' } }\n    stage('Build')    { steps { sh 'mvn -B -DskipTests clean package' } }\n    stage('Tests')    { steps { sh 'mvn -B test' }\n                        post { always { junit 'target/surefire-reports/*.xml' } } }\n    stage('Archive')  { steps { archiveArtifacts artifacts: 'target/*.jar', fingerprint: true } }\n  }\n  post { cleanup { deleteDir() } }\n}` }, dit: 'Projet A : un pipeline complet, écrit de zéro, avec des options de bonne pratique.' },
  { scène: { outil: 'jenkins', titre: 'demo #12', stages: ['Checkout', 'Build', 'Tests', 'Archive'] }, dit: 'Le checkout devient un stage visible : on voit quel commit est construit.' },
  ...run('Checkout', jStage('Checkout', ['10:58:01  [Pipeline] checkout', '10:58:01  The recommended git tool is: NONE', '10:58:02  Checking out Revision 4f2a91c3 (refs/remotes/origin/main)', '10:58:02  + git log -1 --oneline', '10:58:02  4f2a91c Ajoute le test du message d\'accueil'])),
  ...run('Build', jStage('Build', ['10:58:03  + mvn -B -DskipTests clean package', '10:58:09  [INFO] Building jar: target/demo-1.0-SNAPSHOT.jar', '10:58:09  [INFO] BUILD SUCCESS']), { dit: 'timestamps ajoute l\'heure à chaque ligne de log.' }),
  ...run('Tests', jStage('Tests', ['10:58:10  + mvn -B test', '10:58:15  [INFO] Tests run: 1, Failures: 0, Errors: 0, Skipped: 0', '10:58:15  [Pipeline] junit', '10:58:15  Recording test results'])),
  ...run('Archive', jStage('Archive', ['10:58:16  [Pipeline] archiveArtifacts', '10:58:16  Archiving artifacts', '10:58:16  Recording fingerprints'])),
  { artefact: 'demo-1.0-SNAPSHOT.jar', log: ['10:58:16  [Pipeline] { (Declarative: Post Actions)', '10:58:16  [Pipeline] deleteDir', 'Finished: SUCCESS'], statut: 'SUCCESS', dit: 'Le jar est archivé avec son empreinte, puis le workspace est vidé : aucun fichier périmé au prochain build.' },
]

// ====================================================================================================
const b = [
  { popup: { type: 'sonar', titre: 'SonarQube · Quality Gate « Strict »', lignes: ['Coverage sur tout le code < 80 % → échec', 'Bugs > 0 → échec'] }, dit: 'Projet B : on associe au projet un Quality Gate strict, avec 80 % de couverture minimum.' },
  { fermer: true },
  { scène: { outil: 'jenkins', titre: 'demo #13 — code non testé', stages: ['Build et tests', 'Analyse SonarQube', 'Quality Gate'] }, dit: 'On ajoute une méthode sans test, et on pousse.' },
  ...run('Build et tests', jStage('Build et tests', ['+ mvn -B verify', '[INFO] --- jacoco:0.8.12:report (rapport) @ demo ---', '[INFO] Loading execution data file target/jacoco.exec', '[INFO] BUILD SUCCESS']), { dit: 'JaCoCo mesure la couverture pendant les tests.' }),
  ...run('Analyse SonarQube', jStage('Analyse SonarQube', ['[INFO] Sensor JaCoCo XML Report Importer [jacoco]', '[INFO] Importing 1 report(s). Turn your logs in debug mode in order to see the exhaustive list.', '[INFO] ANALYSIS SUCCESSFUL'])),
  { stage: 'Quality Gate', état: 'cours', log: ['[Pipeline] waitForQualityGate', 'SonarQube task \'AZ4m…\' status is \'PENDING\''] },
  { popup: { type: 'sonar', titre: 'SonarQube · demo', lignes: ['Quality Gate : ❌ Failed', 'Coverage 41,2 % (seuil 80 %)'], erreur: true }, dit: 'Verdict : échec, la couverture est de 41 %.' },
  { fermer: true, stage: 'Quality Gate', état: 'ko', log: ['SonarQube task \'AZ4m…\' status is \'SUCCESS\'', 'Pipeline aborted due to quality gate failure: ERROR', 'Finished: FAILURE'], statut: 'FAILURE', dit: 'Le pipeline s\'arrête : rien n\'est livré.' },
  { scène: { outil: 'jenkins', titre: 'demo #14 — test ajouté', stages: ['Build et tests', 'Analyse SonarQube', 'Quality Gate'] }, dit: 'On écrit le test manquant, sans toucher au seuil.' },
  ...run('Build et tests', jStage('Build et tests', ['+ mvn -B verify', '[INFO] Tests run: 2, Failures: 0, Errors: 0, Skipped: 0', '[INFO] BUILD SUCCESS'])),
  ...run('Analyse SonarQube', jStage('Analyse SonarQube', ['[INFO] ANALYSIS SUCCESSFUL'])),
  { stage: 'Quality Gate', état: 'cours', popup: { type: 'sonar', titre: 'SonarQube · demo', lignes: ['Quality Gate : ✅ Passed', 'Coverage 92,6 %'] }, dit: 'La couverture remonte à 92 % : le gate passe.' },
  { fermer: true, stage: 'Quality Gate', état: 'ok', log: ['Quality gate is \'OK\'', 'Finished: SUCCESS'], statut: 'SUCCESS', dit: 'On a corrigé le code, pas le contrôle.' },
]

// ====================================================================================================
const c = [
  { scène: { outil: 'gitlab', titre: 'Pipeline #1052 — vieille image de base', stages: ['jar', 'image', 'trivy', 'harbor', 'deploy'] }, dit: 'Projet C : du code à Kubernetes, avec un scan de vulnérabilités avant la publication.' },
  ...job('jar', MVN, ['$ mvn -B package', '[INFO] BUILD SUCCESS', 'Uploading artifacts...']),
  ...job('image', 'docker:27', ['$ docker build -t "demo:$TAG" .', '#5 [1/3] FROM docker.io/library/eclipse-temurin:11.0.12_7-jre', '$ docker save "demo:$TAG" -o image.tar', 'Uploading artifacts...'], { dit: 'L\'image est sauvegardée en artefact : on scannera exactement celle-ci.' }),
  ...job('trivy', 'aquasec/trivy:0.58.1', ['$ trivy image --input image.tar --exit-code 1 --severity HIGH,CRITICAL --ignore-unfixed', 'image.tar (ubuntu 20.04)', 'Total: 37 (HIGH: 31, CRITICAL: 6)', '│ openssl  │ CVE-2022-0778 │ HIGH     │ 1.1.1f-1ubuntu2.4 │ 1.1.1f-1ubuntu2.12 │', '│ libc6    │ CVE-2021-3999 │ HIGH     │ 2.31-0ubuntu9.2   │ 2.31-0ubuntu9.7    │'], { ok: false, dit: 'Trivy trouve des failles graves dans la vieille image de base…' }),
  { stage: 'harbor', état: 'ignoré' }, { stage: 'deploy', état: 'ignoré', statut: 'FAILURE', dit: '… alors harbor et deploy ne tournent pas : l\'image vulnérable ne quitte jamais le pipeline.' },
  { scène: { outil: 'gitlab', titre: 'Pipeline #1053 — image de base à jour', stages: ['jar', 'image', 'trivy', 'harbor', 'deploy'] }, dit: 'On repasse en eclipse-temurin 21, et on relance.' },
  ...job('jar', MVN, ['$ mvn -B package', '[INFO] BUILD SUCCESS']),
  ...job('image', 'docker:27', ['#5 [1/3] FROM docker.io/library/eclipse-temurin:21-jre', '$ docker save "demo:$TAG" -o image.tar']),
  ...job('trivy', 'aquasec/trivy:0.58.1', ['$ trivy image --input image.tar --exit-code 1 --severity HIGH,CRITICAL --ignore-unfixed', 'image.tar (ubuntu 24.04)', 'Total: 0 (HIGH: 0, CRITICAL: 0)']),
  ...job('harbor', 'docker:27', ['$ docker load -i image.tar', '$ docker login "$HARBOR_HOST" -u "$HARBOR_USER" --password-stdin', 'Login Succeeded', '$ docker push "$HARBOR_IMAGE:$TAG"', '7d1c02e5: digest: sha256:aa91…4c2d size: 1784'], { dit: 'L\'image propre part dans Harbor, avec le compte robot.' }),
  ...job('deploy', 'alpine:3.21', ['$ kubectl -n prod create secret docker-registry registre … --dry-run=client -o yaml | kubectl apply -f -', 'secret/registre configured', '$ sed "s|IMAGE_A_REMPLACER|$HARBOR_IMAGE:$TAG|" k8s/deployment.yaml | kubectl -n prod apply -f -', 'deployment.apps/demo configured', 'deployment "demo" successfully rolled out'], { dit: 'Kubernetes tire l\'image depuis Harbor et la déploie, sans coupure grâce à la sonde readiness.' }),
  { artefact: 'harbor.exemple.fr/demo/demo:7d1c02e5', statut: 'SUCCESS', dit: 'Du commit à la production : construit, scanné, publié, déployé.' },
]

export const DEMOS = { labo, p1, p2, p3, p4, p5, p6, p7, p8, a, b, c }
