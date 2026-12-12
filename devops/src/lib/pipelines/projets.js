// Contenu de la formation « Pipelines CI/CD par la pratique ». Chaque leçon est une liste de blocs (voir
// components/pipelines/Blocs.jsx). Le code est écrit avec la balise c`…` : texte brut (antislashs gardés), et
// « $⟨ » devient « ${ » (pour écrire les ${…} de Groovy et du shell sans les faire interpréter par JavaScript).
const c = (s, ...v) => String.raw(s, ...v).replaceAll('$⟨', '${').replace(/^\n/, '').replace(/\s+$/, '')

const IMAGE_MAVEN = 'maven:3.9-eclipse-temurin-21'

// ---------- fichiers communs ----------
const APP = c`
package fr.demo;

import com.sun.net.httpserver.HttpServer;
import java.net.InetSocketAddress;

public class App {
    public static String message() {
        return "Hello from demo";
    }

    public static void main(String[] args) throws Exception {
        HttpServer serveur = HttpServer.create(new InetSocketAddress(8080), 0);
        serveur.createContext("/", echange -> {
            byte[] reponse = message().getBytes();
            echange.sendResponseHeaders(200, reponse.length);
            echange.getResponseBody().write(reponse);
            echange.close();
        });
        serveur.start();
        System.out.println("demo écoute sur le port 8080");
    }
}`
const TEST = c`
package fr.demo;

import static org.junit.jupiter.api.Assertions.assertEquals;
import org.junit.jupiter.api.Test;

class AppTest {
    @Test
    void messageDAccueil() {
        assertEquals("Hello from demo", App.message());
    }
}`
const DOCKERFILE_JENKINS = c`
FROM jenkins/jenkins:lts-jdk21
USER root
ARG TARGETARCH
RUN apt-get update \
 && apt-get install -y --no-install-recommends docker.io maven curl \
 && curl -fsSLo /usr/local/bin/kubectl https://dl.k8s.io/release/v1.31.4/bin/linux/$⟨TARGETARCH}/kubectl \
 && chmod +x /usr/local/bin/kubectl \
 && rm -rf /var/lib/apt/lists/*
USER jenkins
RUN jenkins-plugin-cli --plugins workflow-aggregator git junit docker-workflow sonar slack pipeline-stage-view timestamper`
const COMPOSE = c`
services:
  jenkins:
    build: { context: ., dockerfile: Dockerfile.jenkins }
    ports: ["8080:8080"]
    group_add: ["$⟨DOCKER_GID:-0}"]       # droit d'utiliser le socket Docker
    volumes:
      - jenkins_home:/var/jenkins_home
      - /var/run/docker.sock:/var/run/docker.sock
  sonarqube:
    image: sonarqube:community
    ports: ["9000:9000"]
volumes:
  jenkins_home:`
const DOCKERFILE_APP = c`
FROM eclipse-temurin:21-jre
WORKDIR /app
COPY target/*.jar app.jar
EXPOSE 8080
USER 1000
CMD ["java", "-cp", "app.jar", "fr.demo.App"]`
const DEPLOIEMENT = c`
apiVersion: apps/v1
kind: Deployment
metadata:
  name: demo
spec:
  replicas: 2
  selector:
    matchLabels: { app: demo }
  template:
    metadata:
      labels: { app: demo }
    spec:
      imagePullSecrets: [{ name: registre }]   # identifiants du registry (voir les erreurs fréquentes)
      containers:
        - name: demo
          image: IMAGE_A_REMPLACER            # remplacé par le pipeline : image:tag
          ports: [{ containerPort: 8080 }]
          readinessProbe:
            httpGet: { path: /, port: 8080 }`

// Test d'une image : on la démarre, puis un conteneur curl l'interroge comme un vrai client.
const TEST_IMAGE_SH = c`
docker network create ci-test 2>/dev/null || true
docker run -d --rm --name demo-test --network ci-test "$IMAGE:$TAG"
docker run --rm --network ci-test curlimages/curl:8.11.1 \
  --retry 10 --retry-connrefused --retry-delay 1 -sf http://demo-test:8080/
docker stop demo-test`

const quiz = (...questions) => ({ t: 'quiz', questions: questions.map(([q, choix, bonne, pourquoi]) => ({ q, choix, bonne, pourquoi })) })

// ====================================================================================================
const labo = [
  { t: 'but', text: 'Avoir, sur ta machine, tout ce qu\'il faut pour les 11 projets : un Jenkins qui sait lancer Maven, Docker et kubectl, un runner GitLab, et une petite appli Java avec un test.' },
  { t: 'p', text: 'Il te faut : **Docker**, **Git**, un compte **GitLab** (gitlab.com gratuit suffit) et environ 6 Go de mémoire libre. Pour les projets 6, 7 et C : **kind** (Kubernetes dans Docker).' },
  { t: 'h', id: 'projet', text: '1. Le projet démo' },
  { t: 'étapes', items: [
    { titre: 'Génère un projet Maven', texte: 'Sans Maven installé : on le lance dans un conteneur.', code: c`
docker run --rm -v "$PWD":/w -w /w ${IMAGE_MAVEN} mvn -B archetype:generate \
  -DgroupId=fr.demo -DartifactId=demo \
  -DarchetypeArtifactId=maven-archetype-quickstart -DarchetypeVersion=1.5 \
  -DinteractiveMode=false
cd demo`, lang: 'bash' },
    { titre: 'Transforme l\'appli en mini serveur web', texte: 'Remplace `src/main/java/fr/demo/App.java` : une page qui répond « Hello from demo » sur le port 8080 (utile pour Docker et Kubernetes).', code: APP, lang: 'java', fichier: 'src/main/java/fr/demo/App.java' },
    { titre: 'Écris un vrai test', texte: 'Remplace `src/test/java/fr/demo/AppTest.java` (JUnit 5).', code: TEST, lang: 'java', fichier: 'src/test/java/fr/demo/AppTest.java' },
    { titre: 'Ajoute le Dockerfile de l\'appli', texte: 'Il servira à partir du projet 4.', code: DOCKERFILE_APP, lang: 'dockerfile', fichier: 'Dockerfile' },
    { titre: 'Pousse sur GitLab', texte: 'Crée un projet vide `demo` sur GitLab, puis :', code: c`
git init -b main && git add . && git commit -m "Projet démo"
git remote add origin https://gitlab.com/<ton-groupe>/demo.git
git push -u origin main`, lang: 'bash' },
  ] },
  { t: 'h', id: 'jenkins', text: '2. Jenkins (avec Maven, Docker, kubectl) et SonarQube' },
  { t: 'étapes', items: [
    { titre: 'Crée un dossier `labo-ci` avec deux fichiers', texte: 'Une image Jenkins qui contient les outils et les plugins des projets.', code: DOCKERFILE_JENKINS, lang: 'dockerfile', fichier: 'labo-ci/Dockerfile.jenkins' },
    { titre: '', code: COMPOSE, lang: 'yaml', fichier: 'labo-ci/docker-compose.yml' },
    { titre: 'Démarre', texte: 'Sous Linux, on donne à Jenkins le groupe du socket Docker ; avec Docker Desktop (Mac, Windows), la commande seule suffit.', code: c`
DOCKER_GID=$(stat -c '%g' /var/run/docker.sock) docker compose up -d --build   # Linux
docker compose exec jenkins cat /var/jenkins_home/secrets/initialAdminPassword`, lang: 'bash' },
    { titre: 'Termine l\'installation', texte: 'Ouvre http://localhost:8080, colle le mot de passe, « Install suggested plugins », crée ton compte administrateur.' },
  ] },
  { t: 'astuce', kind: 'attention', text: 'Monter `/var/run/docker.sock` donne à Jenkins le contrôle total du Docker de ta machine. Parfait pour un labo, **jamais en production** (on utilise alors des agents dédiés).' },
  { t: 'h', id: 'runner', text: '3. Un runner GitLab' },
  { t: 'p', text: 'Sur gitlab.com, les runners partagés peuvent suffire (compte validé). Pour tout maîtriser (et pour Docker et kind), lance ton propre runner :' },
  { t: 'étapes', items: [
    { titre: 'Crée le runner dans GitLab', texte: 'Projet › **Settings › CI/CD › Runners › New project runner** › coche « Run untagged jobs » › copie le jeton `glrt-…`.' },
    { titre: 'Lance-le et enregistre-le', texte: '`--docker-privileged` sert à construire des images (Docker dans Docker, projet 4).', code: c`
docker run -d --name gitlab-runner --restart always \
  -v /var/run/docker.sock:/var/run/docker.sock \
  -v gitlab-runner-config:/etc/gitlab-runner \
  gitlab/gitlab-runner:latest
docker exec -it gitlab-runner gitlab-runner register --non-interactive \
  --url https://gitlab.com --token <glrt-jeton> \
  --executor docker --docker-image alpine:3.21 --docker-privileged`, lang: 'bash' },
  ] },
  { t: 'h', id: 'verifier', text: '4. Vérifier que tout marche' },
  { t: 'comparer', jenkins: c`
// New Item › Pipeline › colle ce script › Build Now
pipeline {
  agent any
  stages {
    stage('Outils') {
      steps { sh 'mvn -v && docker version && kubectl version --client' }
    }
  }
}`, gitlab: c`
# .gitlab-ci.yml à la racine du dépôt, puis git push
bonjour:
  image: alpine:3.21
  script:
    - echo "Le runner répond"`, notes: ['Jenkins : la console affiche les versions de Maven, Docker et kubectl.', 'GitLab : **Build › Pipelines** montre un pipeline vert avec le job `bonjour`.'] },
  { t: 'tableau', head: ['', 'Jenkins', 'GitLab CI'], rows: [['Fichier du pipeline', '`Jenkinsfile` (Groovy)', '`.gitlab-ci.yml` (YAML)'], ['Qui exécute', 'un **agent** (ou le contrôleur)', 'un **runner**'], ['Où on regarde', 'Stage View, Console Output', 'Build › Pipelines, logs du job'], ['Déclenchement', 'Build Now, webhook, multibranche', 'chaque push, merge request, planification']] },
]

// ====================================================================================================
const p1 = [
  { t: 'but', text: 'Un pipeline **Build → Test → Package** qui tourne à chaque modification, et savoir lire ce qu\'il fait.' },
  { t: 'notions', items: ['Stage : une grande phase, exécutée dans l\'ordre', 'Job / steps : le travail fait dans un stage', 'Échec : un stage rouge arrête la suite'] },
  { t: 'comparer', jenkins: c`
pipeline {
  agent any                              // où tourner : n'importe quel agent
  stages {
    stage('Build') {
      steps {
        echo "Build n°$⟨env.BUILD_NUMBER}"
        sh 'mvn -B -DskipTests compile'
      }
    }
    stage('Test') {
      steps { sh 'mvn -B test' }
    }
    stage('Package') {
      steps { sh 'mvn -B -DskipTests package' }
    }
  }
}`, gitlab: c`
stages: [build, test, package]          # ordre des phases

default:
  image: ${IMAGE_MAVEN}   # chaque job tourne dans ce conteneur

compiler:
  stage: build
  script:
    - echo "Pipeline $CI_PIPELINE_ID"
    - mvn -B -DskipTests compile

tester:
  stage: test
  script: mvn -B test

empaqueter:
  stage: package
  script: mvn -B -DskipTests package` },
  { t: 'étapes', items: [
    { titre: 'Ajoute le fichier à la racine du dépôt et pousse', texte: '`Jenkinsfile` pour Jenkins, `.gitlab-ci.yml` pour GitLab (les deux peuvent cohabiter).' },
    { titre: 'Jenkins : crée le job', texte: '**New Item › Pipeline** › Definition : *Pipeline script from SCM* › Git › URL du dépôt (+ identifiants si privé) › Script Path : `Jenkinsfile` › **Build Now**.' },
    { titre: 'GitLab : rien à créer', texte: 'Le push déclenche le pipeline : **Build › Pipelines**.' },
    { titre: 'Lis le résultat', texte: 'Une colonne (Jenkins) ou une bulle (GitLab) par stage ; un clic ouvre les logs.' },
    { titre: 'Casse-le exprès', texte: 'Remplace `mvn -B test` par `exit 1` : le stage Test devient rouge et **Package ne s\'exécute pas**. Remets la ligne.' },
  ] },
  { t: 'flux', titre: 'Comment les étapes communiquent', items: ['**Jenkins** : tous les stages partagent le même espace de travail (workspace) : les fichiers de Build sont là pour Test.', '**GitLab** : chaque job repart d\'un clone neuf, dans un conteneur neuf : **rien ne passe** d\'un job à l\'autre sans artefact (projet 2). C\'est pour ça que chaque job recompile.'] },
  { t: 'erreurs', rows: [['`mvn: not found`', 'L\'agent n\'a pas Maven', 'Image Jenkins du labo, ou `agent { docker { image \'' + IMAGE_MAVEN + '\' } }`'], ['GitLab : « This job is stuck »', 'Aucun runner disponible', 'Vérifie le runner (Settings › CI/CD › Runners) et « Run untagged jobs »'], ['`Unknown stage section "sh"`', '`sh` posé hors de `steps { }`', 'Toute commande va dans `steps`']] },
  { t: 'défi', text: 'Ajoute un contrôle « Lint » qui tourne **en même temps** que les tests.', solution: c`
// Jenkins
stage('Vérifications') {
  parallel {
    stage('Test') { steps { sh 'mvn -B test' } }
    stage('Lint') { steps { sh 'mvn -B -q validate' } }
  }
}
# GitLab : deux jobs dans le même stage tournent en parallèle
lint:
  stage: test
  script: mvn -B -q validate`, lang: 'groovy' },
  quiz(
    ['Le stage Test échoue. Que devient Package ?', ['Il s\'exécute quand même', 'Il n\'est pas exécuté', 'Il est relancé deux fois'], 1, 'Un stage en échec arrête le pipeline (sauf réglage contraire).'],
    ['Dans GitLab, deux jobs du même stage…', ['tournent en parallèle', 'tournent l\'un après l\'autre', 'partagent leurs fichiers'], 0, 'Les jobs d\'un stage tournent en parallèle ; les stages, eux, se suivent.'],
    ['Pourquoi le job GitLab `tester` recompile-t-il ?', ['Par erreur', 'Chaque job repart d\'un clone neuf', 'Maven l\'exige'], 1, 'Sans artefact, un job ne voit rien de ce qu\'ont produit les autres.'],
  ),
]

// ====================================================================================================
const p2 = [
  { t: 'but', text: 'Lancer les tests unitaires à chaque push, **publier leurs résultats** et garder le `.jar` produit.' },
  { t: 'notions', items: ['Rapport JUnit : les résultats lisibles dans l\'interface', 'Artefact : un fichier gardé et transmis', 'Cache : des dépendances gardées pour aller plus vite'] },
  { t: 'comparer', jenkins: c`
pipeline {
  agent any
  stages {
    stage('Build') {
      steps { sh 'mvn -B -DskipTests package' }
    }
    stage('Test') {
      steps { sh 'mvn -B test' }
      post {
        always {                          // même si les tests échouent
          junit 'target/surefire-reports/*.xml'
        }
      }
    }
  }
  post {
    success {
      archiveArtifacts artifacts: 'target/*.jar', fingerprint: true
    }
  }
}`, gitlab: c`
stages: [build, test]

default:
  image: ${IMAGE_MAVEN}

variables:
  MAVEN_OPTS: "-Dmaven.repo.local=$CI_PROJECT_DIR/.m2/repository"

cache:                                  # dépendances gardées d'un pipeline à l'autre
  key: maven
  paths: [.m2/repository]

compiler:
  stage: build
  script: mvn -B -DskipTests package
  artifacts:                            # le .jar est gardé et transmis aux jobs suivants
    paths: [target/*.jar]
    expire_in: 1 week

tests:
  stage: test
  script: mvn -B test
  artifacts:
    when: always                        # même si les tests échouent
    reports:
      junit: target/surefire-reports/TEST-*.xml` },
  { t: 'étapes', items: [
    { titre: 'Lance le pipeline', texte: 'Jenkins : **Test Result** apparaît sur le build ; GitLab : onglet **Tests** du pipeline.' },
    { titre: 'Fais échouer un test', texte: 'Dans `AppTest`, attends `"Bonjour"` au lieu de `"Hello from demo"`, pousse : le test en échec est listé par son nom, avec le message attendu / obtenu.' },
    { titre: 'Répare et télécharge l\'artefact', texte: 'Jenkins : lien du `.jar` sur la page du build ; GitLab : bouton ⬇ du job `compiler`.' },
  ] },
  { t: 'astuce', kind: 'pourquoi', text: '**Artefact ou cache ?** L\'artefact transporte un résultat (le `.jar`, un rapport) : il est garanti. Le cache accélère (dépendances Maven) mais **peut être vide** : ne compte jamais dessus pour passer un fichier.' },
  { t: 'astuce', kind: 'astuce', text: 'Jenkins : avec `mvn -B test -Dmaven.test.failure.ignore=true`, des tests en échec rendent le build **UNSTABLE** (jaune) au lieu de FAILURE : le pipeline continue mais le problème reste visible.' },
  { t: 'erreurs', rows: [['« No test report files were found »', 'Mauvais chemin, ou tests non lancés', 'Vérifie `target/surefire-reports/` dans les logs'], ['GitLab : `.jar` introuvable dans un job suivant', 'Pas d\'`artifacts`, ou job dans un stage plus tôt', 'Déclare `artifacts: paths`'], ['Pipeline lent au premier passage', 'Cache vide', 'Normal ; les suivants sont plus rapides']] },
  quiz(
    ['Pourquoi publier le rapport JUnit dans `post { always }` ?', ['Pour l\'avoir aussi quand les tests échouent', 'Parce que c\'est obligatoire', 'Pour aller plus vite'], 0, 'C\'est justement quand ça échoue qu\'on veut lire le rapport.'],
    ['Quel mécanisme garantit qu\'un fichier passe au job suivant ?', ['Le cache', 'L\'artefact', 'Une variable'], 1, 'Le cache peut être vide ; l\'artefact est garanti.'],
    ['Un build Jenkins UNSTABLE signifie…', ['Le build a planté', 'Des tests ont échoué mais le pipeline a continué', 'Jenkins est surchargé'], 1, 'UNSTABLE = terminé, avec des tests en échec.'],
  ),
]

// ====================================================================================================
const p3 = [
  { t: 'but', text: 'Faire analyser le code par **SonarQube** et **bloquer le pipeline** si le niveau de qualité (Quality Gate) n\'est pas atteint.' },
  { t: 'notions', items: ['Analyse : bugs, vulnérabilités, code dupliqué, couverture', 'Quality Gate : les seuils à respecter', 'Webhook : SonarQube prévient Jenkins du verdict'] },
  { t: 'étapes', items: [
    { titre: 'Prépare SonarQube', texte: 'http://localhost:9000 (admin / admin, change-le) › **My Account › Security** › génère un jeton.' },
    { titre: 'Relie Jenkins à SonarQube', texte: 'Jenkins : **Credentials** › Secret text `sonar-token` ; **Manage Jenkins › System › SonarQube servers** › nom `sonarqube`, URL `http://sonarqube:9000`, jeton `sonar-token`.' },
    { titre: 'Relie SonarQube à Jenkins (le verdict)', texte: 'SonarQube : **Administration › Configuration › Webhooks** › `http://jenkins:8080/sonarqube-webhook/`.' },
    { titre: 'GitLab', texte: '**Settings › CI/CD › Variables** : `SONAR_HOST_URL` et `SONAR_TOKEN` (masquée). SonarQube doit être joignable par le runner (pas `localhost` depuis gitlab.com).' },
  ] },
  { t: 'comparer', jenkins: c`
pipeline {
  agent any
  stages {
    stage('Build et tests') {
      steps { sh 'mvn -B verify' }
    }
    stage('Analyse SonarQube') {
      steps {
        withSonarQubeEnv('sonarqube') {   // injecte l'URL et le jeton du serveur configuré
          sh 'mvn -B org.sonarsource.scanner.maven:sonar-maven-plugin:sonar -Dsonar.projectKey=demo'
        }
      }
    }
    stage('Quality Gate') {
      steps {
        timeout(time: 5, unit: 'MINUTES') {
          // attend le verdict envoyé par le webhook ; échec si le seuil n'est pas respecté
          waitForQualityGate abortPipeline: true
        }
      }
    }
  }
}`, gitlab: c`
sonarqube:
  stage: test
  image: ${IMAGE_MAVEN}
  variables:
    GIT_DEPTH: "0"            # historique complet : SonarQube sait ce qui est « nouveau »
  script:
    # SONAR_HOST_URL et SONAR_TOKEN viennent des variables CI/CD
    - mvn -B verify org.sonarsource.scanner.maven:sonar-maven-plugin:sonar
      -Dsonar.projectKey=demo
      -Dsonar.qualitygate.wait=true` },
  { t: 'flux', titre: 'Comment les étapes communiquent', items: ['`mvn verify` compile et teste ; le scanner envoie le code et les résultats à SonarQube.', 'SonarQube calcule ensuite, **de son côté**, le verdict du Quality Gate.', 'Jenkins : `waitForQualityGate` attend ce verdict, apporté par le **webhook**. GitLab : `sonar.qualitygate.wait=true` fait attendre le scanner lui-même, qui échoue si le gate échoue.'] },
  { t: 'erreurs', rows: [['`waitForQualityGate` attend jusqu\'au timeout', 'Webhook absent ou mauvaise URL', 'Webhook `http://jenkins:8080/sonarqube-webhook/` (avec le `/` final)'], ['`Not authorized` / 401', 'Jeton faux ou expiré', 'Régénère-le dans SonarQube'], ['« Shallow clone detected »', 'Clone partiel (GitLab)', '`GIT_DEPTH: "0"`']] },
  quiz(
    ['Qui décide si le Quality Gate passe ?', ['Jenkins', 'SonarQube', 'Maven'], 1, 'SonarQube calcule ; Jenkins attend et réagit.'],
    ['À quoi sert le webhook SonarQube → Jenkins ?', ['À lancer l\'analyse', 'À envoyer le verdict du Quality Gate', 'À installer le plugin'], 1, 'Sans lui, `waitForQualityGate` attend jusqu\'au timeout.'],
    ['`abortPipeline: true` signifie…', ['Le pipeline s\'arrête si le gate échoue', 'L\'analyse est annulée', 'Le webhook est désactivé'], 0, 'C\'est ce qui fait du gate un vrai contrôle bloquant.'],
  ),
]

// ====================================================================================================
const p4 = [
  { t: 'but', text: 'Construire l\'**image Docker** de l\'appli, **la tester**, puis la publier dans un **registry** avec un tag traçable.' },
  { t: 'notions', items: ['Image : l\'appli et son environnement, figés', 'Registry : l\'entrepôt d\'images (GitLab, Harbor, Docker Hub…)', 'Tag : la version de l\'image (numéro de build, commit)'] },
  { t: 'étapes', items: [
    { titre: 'Choisis le registry', texte: 'Le plus simple : celui de ton projet GitLab (`registry.gitlab.com/<groupe>/demo`). Pour Jenkins : **Credentials** › Username with password `registry-cred` (un jeton d\'accès GitLab avec `write_registry`).' },
    { titre: 'Lance le pipeline', texte: 'L\'image apparaît dans GitLab : **Deploy › Container Registry**.' },
  ] },
  { t: 'comparer', jenkins: c`
pipeline {
  agent any
  environment {
    IMAGE = 'registry.gitlab.com/<groupe>/demo'
    TAG   = "b$⟨env.BUILD_NUMBER}"            // tag traçable : numéro du build
  }
  stages {
    stage('Jar') {
      steps { sh 'mvn -B package' }
    }
    stage('Image') {
      steps { sh 'docker build -t "$IMAGE:$TAG" .' }
    }
    stage('Test de l\'image') {
      steps {
        sh '''
${TEST_IMAGE_SH.split('\n').map(l => `          ${l}`).join('\n')}
        '''
      }
    }
    stage('Push') {
      steps {
        withCredentials([usernamePassword(credentialsId: 'registry-cred',
                         usernameVariable: 'REG_USER', passwordVariable: 'REG_PASS')]) {
          sh '''
            echo "$REG_PASS" | docker login -u "$REG_USER" --password-stdin registry.gitlab.com
            docker push "$IMAGE:$TAG"
          '''
        }
      }
    }
  }
  post {
    always { sh 'docker logout registry.gitlab.com || true' }
  }
}`, gitlab: c`
stages: [build, image]

variables:
  IMAGE: $CI_REGISTRY_IMAGE              # registry intégré du projet
  TAG: $CI_COMMIT_SHORT_SHA              # tag traçable : le commit

jar:
  stage: build
  image: ${IMAGE_MAVEN}
  script: mvn -B package
  artifacts:
    paths: [target/*.jar]                # le jar passe au job image

image:
  stage: image
  image: docker:27
  services: [docker:27-dind]             # un démon Docker pour ce job
  variables:
    DOCKER_TLS_CERTDIR: "/certs"
  before_script:
    - echo "$CI_REGISTRY_PASSWORD" | docker login -u "$CI_REGISTRY_USER" --password-stdin "$CI_REGISTRY"
  script:
    - docker build -t "$IMAGE:$TAG" .
    - docker network create ci-test 2>/dev/null || true
    - docker run -d --rm --name demo-test --network ci-test "$IMAGE:$TAG"
    - docker run --rm --network ci-test curlimages/curl:8.11.1 --retry 10 --retry-connrefused --retry-delay 1 -sf http://demo-test:8080/
    - docker stop demo-test
    - docker push "$IMAGE:$TAG"` },
  { t: 'flux', titre: 'Comment les étapes communiquent', items: ['Le `.jar` va de Maven au `docker build` : même workspace (Jenkins), **artefact** (GitLab).', 'Le test lance l\'image sur un réseau Docker et l\'interroge avec curl : on teste **ce qui sera livré**, pas le code.', 'Le **tag** (build ou commit) relie l\'image à son origine : on sait toujours quel code tourne.'] },
  { t: 'astuce', kind: 'pourquoi', text: 'Pas de `latest` comme seule étiquette : il change à chaque build, on ne sait plus quoi déployer ni comment revenir en arrière.' },
  { t: 'erreurs', rows: [['`permission denied … docker.sock`', 'Jenkins n\'a pas le groupe Docker', '`DOCKER_GID` au démarrage du labo'], ['`Cannot connect to the Docker daemon at tcp://docker:2376`', 'Runner non privilégié ou TLS mal réglé', '`--docker-privileged` et `DOCKER_TLS_CERTDIR: "/certs"`'], ['`denied: access forbidden`', 'Mauvais identifiants ou droits', 'Jeton avec `write_registry`'], ['`COPY failed: no source files`', 'Le `.jar` n\'est pas là', 'Artefact du job `jar`']] },
  quiz(
    ['Pourquoi tagger avec le numéro de build ou le commit ?', ['C\'est plus joli', 'Pour savoir exactement quel code contient l\'image', 'Docker l\'exige'], 1, 'Traçabilité et retour arrière.'],
    ['Que teste le stage « Test de l\'image » ?', ['Le code Java', 'L\'image réellement livrée, qui doit répondre en HTTP', 'Le registry'], 1, 'On démarre l\'image et on l\'interroge comme un client.'],
    ['Dans GitLab, à quoi sert `services: [docker:27-dind]` ?', ['À fournir un démon Docker au job', 'À publier l\'image', 'À mettre en cache'], 0, 'Docker in Docker : le job construit ses images avec ce démon.'],
  ),
]

// ====================================================================================================
const p5 = [
  { t: 'but', text: 'Paramétrer un pipeline (version, environnement…) et utiliser un **secret** sans qu\'il apparaisse dans les logs.' },
  { t: 'notions', items: ['Variable : une valeur réutilisée', 'Paramètre : une valeur choisie au lancement', 'Secret : stocké hors du code, masqué dans les logs'] },
  { t: 'étapes', items: [
    { titre: 'Stocke le secret', texte: 'Jenkins : **Credentials** › Secret text `api-token`. GitLab : **Settings › CI/CD › Variables** › `API_TOKEN`, cochée **Masked** (et **Protected** pour la réserver aux branches protégées).' },
    { titre: 'Lance avec des paramètres', texte: 'Jenkins : **Build with Parameters** (après un premier build). GitLab : **Build › Pipelines › Run pipeline** : les variables décrites y sont proposées.' },
  ] },
  { t: 'comparer', jenkins: c`
pipeline {
  agent any
  parameters {
    string(name: 'VERSION', defaultValue: '1.0.0', description: 'Version à livrer')
    choice(name: 'CIBLE', choices: ['dev', 'test', 'prod'], description: 'Environnement')
    booleanParam(name: 'SAUTER_TESTS', defaultValue: false, description: 'Sauter les tests ?')
  }
  environment {
    APP       = 'demo'                          // variable simple
    API_TOKEN = credentials('api-token')        // secret : masqué (****) dans les logs
  }
  stages {
    stage('Infos') {
      steps {
        echo "App $⟨env.APP} v$⟨params.VERSION} vers $⟨params.CIBLE}"
      }
    }
    stage('Tests') {
      when { expression { !params.SAUTER_TESTS } }
      steps { sh 'mvn -B test' }
    }
    stage('Appel API') {
      steps {
        // guillemets simples : c'est le shell qui lit le secret, pas Groovy
        sh 'curl -sf -H "Authorization: Bearer $API_TOKEN" https://httpbin.org/bearer'
      }
    }
  }
}`, gitlab: c`
variables:
  APP: demo
  VERSION:
    value: "1.0.0"
    description: "Version à livrer"     # proposée dans « Run pipeline »
  CIBLE:
    value: dev
    options: [dev, test, prod]
    description: "Environnement"

infos:
  image: alpine:3.21
  script:
    - echo "App $APP v$VERSION vers $CIBLE (commit $CI_COMMIT_SHORT_SHA)"

appel-api:
  image: curlimages/curl:8.11.1
  script:
    # API_TOKEN : variable CI/CD masquée, définie dans les réglages du projet
    - curl -sf -H "Authorization: Bearer $API_TOKEN" https://httpbin.org/bearer` },
  { t: 'tableau', head: ['', 'Jenkins', 'GitLab CI'], rows: [['Variable simple', '`environment { }`', '`variables:`'], ['Choisie au lancement', '`parameters { }` → `params.X`', '`variables:` avec `description` / `options`'], ['Secret', '`credentials()`, `withCredentials`', 'Variable CI/CD **Masked** (+ Protected)'], ['Variables fournies', '`BUILD_NUMBER`, `JOB_NAME`, `BRANCH_NAME`…', '`CI_COMMIT_SHA`, `CI_PIPELINE_ID`, `CI_COMMIT_BRANCH`…']] },
  { t: 'astuce', kind: 'attention', text: 'Jenkins : `sh "curl … $⟨API_TOKEN}"` (guillemets doubles) fait insérer le secret **par Groovy** dans la commande : Jenkins avertit « A secret was passed to "sh" using Groovy String interpolation ». Écris `sh \'… $API_TOKEN …\'`.'.replaceAll('$⟨', '${') },
  { t: 'erreurs', rows: [['Paramètres absents au 1er lancement (Jenkins)', 'Jenkins lit `parameters` en exécutant le pipeline', 'Lance une fois, puis « Build with Parameters »'], ['Variable vide sur une branche (GitLab)', 'Variable **Protected**, branche non protégée', 'Protège la branche ou décoche Protected'], ['GitLab refuse de masquer', 'Valeur trop courte ou caractères interdits', '8 caractères minimum, sans espace']] },
  quiz(
    ['Où mettre un jeton d\'API ?', ['Dans le Jenkinsfile', 'Dans les credentials / variables CI/CD masquées', 'Dans un commentaire'], 1, 'Jamais dans le dépôt : il resterait dans l\'historique Git.'],
    ['`sh "…$⟨API_TOKEN}"` dans Jenkins pose problème car…'.replaceAll('$⟨', '${'), ['Groovy insère le secret dans le texte de la commande', 'Le shell ne connaît pas la variable', 'Ça ne compile pas'], 0, 'Avec des guillemets simples, le shell lit la variable et le secret reste masqué.'],
    ['Une variable GitLab Protected est vide. Pourquoi ?', ['Le pipeline tourne sur une branche non protégée', 'Elle est mal orthographiée', 'Le runner est hors ligne'], 0, 'Protected = seulement sur les branches et tags protégés.'],
  ),
]

// ====================================================================================================
const DEPLOYER_GITLAB = c`
.deployer:                               # modèle caché (commence par un point), réutilisé par extends
  image: alpine:3.21
  before_script:
    - apk add --no-cache curl
    - curl -fsSLo /usr/local/bin/kubectl https://dl.k8s.io/release/v1.31.4/bin/linux/amd64/kubectl
    - chmod +x /usr/local/bin/kubectl
  script:
    - sed "s|IMAGE_A_REMPLACER|$IMAGE:$TAG|" k8s/deployment.yaml | kubectl -n "$NS" apply -f -
    - kubectl -n "$NS" rollout status deploy/demo --timeout=120s`
const DEPLOYER_JENKINS = c`
// Déploie l'image déjà construite dans un namespace, puis attend qu'elle soit prête.
def deployer(String ns) {
  withCredentials([file(credentialsId: 'kubeconfig-ci', variable: 'KUBECONFIG')]) {
    sh """
      sed "s|IMAGE_A_REMPLACER|$⟨env.IMAGE}:$⟨env.TAG}|" k8s/deployment.yaml | kubectl -n $⟨ns} apply -f -
      kubectl -n $⟨ns} rollout status deploy/demo --timeout=120s
    """
  }
}`
const p6 = [
  { t: 'but', text: 'Construire l\'image **une seule fois**, puis la déployer en **DEV**, **TEST** et **PROD**, selon la branche.' },
  { t: 'notions', items: ['Build once, deploy many : la même image partout', 'Conditions : quels environnements pour quelle branche', 'Environnement : l\'historique des déploiements'] },
  { t: 'étapes', items: [
    { titre: 'Un cluster et trois namespaces', code: c`
kind create cluster --name ci
kubectl create namespace dev && kubectl create namespace test && kubectl create namespace prod
kind get kubeconfig --name ci --internal > kubeconfig-ci     # adresse vue depuis le réseau Docker « kind »`, lang: 'bash' },
    { titre: 'Le manifeste de l\'appli', texte: 'Ajoute-le au dépôt ; le pipeline remplace `IMAGE_A_REMPLACER` par l\'image construite.', code: DEPLOIEMENT, lang: 'yaml', fichier: 'k8s/deployment.yaml' },
    { titre: 'Le droit de tirer l\'image', texte: 'Dans chaque namespace, un secret `registre` avec un jeton `read_registry` :', code: c`
for ns in dev test prod; do
  kubectl -n $ns create secret docker-registry registre \
    --docker-server=registry.gitlab.com --docker-username=<utilisateur> --docker-password=<jeton>
done`, lang: 'bash' },
    { titre: 'Jenkins : accès au cluster', texte: '`docker network connect kind $(docker compose ps -q jenkins)` (dans `labo-ci`), puis **Credentials** › Secret file `kubeconfig-ci` avec le fichier généré. Crée un job **Multibranch Pipeline** (il connaît la branche : `when { branch }`).' },
    { titre: 'GitLab : accès au cluster', texte: 'Variable CI/CD de type **File** nommée `KUBECONFIG` (kubectl la lit tout seul). Runner local : `network_mode = "kind"` dans la section `[runners.docker]` de sa config.' },
  ] },
  { t: 'comparer', jenkins: c`
${DEPLOYER_JENKINS}

pipeline {
  agent any
  environment {
    IMAGE = 'registry.gitlab.com/<groupe>/demo'
    TAG   = "b$⟨env.BUILD_NUMBER}"
  }
  stages {
    stage('Image') {
      steps { echo 'mvn package + docker build + push : stages du projet 4' }
    }
    stage('DEV') {                             // toutes les branches
      steps { script { deployer('dev') } }
    }
    stage('TEST') {
      when { anyOf { branch 'main'; branch 'develop' } }
      steps { script { deployer('test') } }
    }
    stage('PROD') {
      when { branch 'main' }                   // seulement main
      steps { script { deployer('prod') } }
    }
  }
}`, gitlab: c`
stages: [build, image, dev, test, prod]

variables:
  IMAGE: $CI_REGISTRY_IMAGE
  TAG: $CI_COMMIT_SHORT_SHA

# jobs « jar » (stage build) et « image » (stage image) : ceux du projet 4

${DEPLOYER_GITLAB}

deploy-dev:
  extends: .deployer
  stage: dev
  variables: { NS: dev }
  environment: { name: dev }

deploy-test:
  extends: .deployer
  stage: test
  variables: { NS: test }
  environment: { name: test }
  rules:
    - if: $CI_COMMIT_BRANCH == "main" || $CI_COMMIT_BRANCH == "develop"

deploy-prod:
  extends: .deployer
  stage: prod
  variables: { NS: prod }
  environment: { name: production }
  rules:
    - if: $CI_COMMIT_BRANCH == "main"` },
  { t: 'flux', titre: 'Comment les étapes communiquent', items: ['Le **tag** est calculé une fois et réutilisé par chaque déploiement : DEV, TEST et PROD reçoivent exactement la même image.', '`rollout status` attend que les pods soient prêts : si DEV échoue, TEST et PROD ne sont pas tentés.', 'GitLab garde l\'historique dans **Operate › Environments** (avec un bouton pour redéployer une version précédente).'] },
  { t: 'astuce', kind: 'astuce', text: 'GitLab : une variable peut avoir une **portée d\'environnement**. Crée trois variables `KUBECONFIG` (dev, test, production) : chaque job reçoit celle de son environnement, sans `if` dans le YAML.' },
  { t: 'erreurs', rows: [['`ImagePullBackOff`', 'Le cluster ne peut pas tirer l\'image', 'Secret `registre` dans le namespace'], ['`dial tcp 127.0.0.1:…: connection refused`', 'kubeconfig qui pointe sur la machine hôte', '`kind get kubeconfig --internal` + réseau `kind`'], ['`when { branch }` ignoré (Jenkins)', 'Job Pipeline simple, pas multibranche', 'Utilise un Multibranch Pipeline']] },
  quiz(
    ['Pourquoi ne pas reconstruire l\'image pour la PROD ?', ['C\'est trop long', 'Pour livrer exactement ce qui a été testé', 'Kubernetes l\'interdit'], 1, 'Build once, deploy many.'],
    ['Quel job tourne sur une branche `feature/x` ?', ['DEV seulement', 'DEV et TEST', 'Tous'], 0, 'TEST : main ou develop ; PROD : main.'],
    ['À quoi sert `kubectl rollout status` ?', ['À créer le déploiement', 'À attendre que la nouvelle version soit prête (et échouer sinon)', 'À supprimer les anciens pods'], 1, 'Sans lui, le pipeline serait vert même si les pods plantent.'],
  ),
]

// ====================================================================================================
const p7 = [
  { t: 'but', text: 'Ajouter une **validation humaine** juste avant la production : le pipeline attend qu\'une personne autorisée clique.' },
  { t: 'notions', items: ['Étape manuelle : le pipeline se met en pause', 'Qui peut valider : liste de personnes ou de groupes', 'Délai : abandon automatique si personne ne répond'] },
  { t: 'comparer', jenkins: c`
pipeline {
  agent none                                 // aucun exécuteur bloqué pendant l'attente
  stages {
    // … fonction deployer() et stages Image, DEV, TEST du projet 6 (chacun avec agent any)
    stage('PROD') {
      when { branch 'main' }
      options { timeout(time: 1, unit: 'DAYS') }   // abandon si personne ne valide
      input {
        message 'Déployer en production ?'
        ok 'Oui, déployer'
        submitter 'release-managers'         // utilisateurs ou groupes autorisés
        parameters {
          string(name: 'TICKET', defaultValue: '', description: 'Ticket de changement')
        }
      }
      agent any                              // l'agent n'est pris qu'après la validation
      steps {
        echo "Validé par la release, ticket $⟨TICKET}"
        script { deployer('prod') }
      }
    }
  }
}`, gitlab: c`
deploy-prod:
  extends: .deployer
  stage: prod
  variables: { NS: prod }
  environment: { name: production }
  rules:
    - if: $CI_COMMIT_BRANCH == "main"
      when: manual          # un bouton ▶ apparaît sur le job
  allow_failure: false      # le pipeline reste « bloqué » tant que personne n'a validé` },
  { t: 'étapes', items: [
    { titre: 'Pousse sur main', texte: 'Jenkins : le stage PROD affiche « Déployer en production ? » avec **Oui, déployer** / **Abort**. GitLab : le pipeline passe à **blocked**, le job `deploy-prod` a un bouton ▶.' },
    { titre: 'Valide', texte: 'Jenkins garde qui a validé et le ticket saisi dans la console. GitLab affiche qui a lancé le job.' },
  ] },
  { t: 'astuce', kind: 'attention', text: 'GitLab : par défaut, toute personne qui peut lancer un pipeline sur `main` peut cliquer. Pour réserver la validation à certaines personnes : branche protégée, **environnements protégés** et approbations de déploiement (fonctions des offres payantes).' },
  { t: 'erreurs', rows: [['Un exécuteur Jenkins reste occupé des heures', '`agent any` en haut du pipeline', '`agent none` en haut, un agent par stage'], ['Le bouton Proceed est grisé', 'Ton compte n\'est pas dans `submitter`', 'Ajoute ton compte ou ton groupe'], ['GitLab : pipeline vert sans validation', '`allow_failure` laissé à `true` (défaut des jobs manuels)', '`allow_failure: false`']] },
  quiz(
    ['Pourquoi `agent none` en haut d\'un pipeline avec validation ?', ['Pour ne pas bloquer un exécuteur pendant l\'attente', 'Pour aller plus vite', 'C\'est obligatoire avec input'], 0, 'L\'attente peut durer des heures.'],
    ['Que fait `submitter` ?', ['Il envoie un e-mail', 'Il limite qui peut valider', 'Il valide automatiquement'], 1, 'Seules ces personnes ou groupes voient le bouton actif.'],
    ['Un job GitLab `when: manual` sans `allow_failure: false`…', ['bloque le pipeline', 'laisse le pipeline finir vert sans attendre', 'ne s\'affiche pas'], 1, 'Par défaut, un job manuel est optionnel.'],
  ),
]

// ====================================================================================================
const p8 = [
  { t: 'but', text: 'Prévenir l\'équipe (Slack, e-mail) quand un pipeline **échoue**, **réussit** ou **est réparé**.' },
  { t: 'notions', items: ['Bloc `post` : actions selon le résultat', 'Webhook entrant : une URL qui publie un message', 'Notifier les changements, pas chaque build (sinon on ne lit plus)'] },
  { t: 'étapes', items: [
    { titre: 'Slack', texte: 'Crée une app Slack avec un **Incoming Webhook** (URL `https://hooks.slack.com/services/…`) ou un jeton de bot. Jenkins : **Manage Jenkins › System › Slack** (espace de travail, jeton en credential, canal par défaut). GitLab : variable masquée `SLACK_WEBHOOK_URL`.' },
    { titre: 'E-mail (Jenkins)', texte: '**Manage Jenkins › System › E-mail Notification** : serveur SMTP. GitLab envoie déjà un e-mail sur pipeline en échec (préférences de notification de chaque utilisateur).' },
  ] },
  { t: 'comparer', jenkins: c`
pipeline {
  agent any
  stages {
    stage('Build') { steps { sh 'mvn -B verify' } }
  }
  post {
    failure {
      slackSend channel: '#ci', color: 'danger',
                message: "❌ $⟨env.JOB_NAME} #$⟨env.BUILD_NUMBER} en échec : $⟨env.BUILD_URL}"
      mail to: 'equipe@exemple.fr',
           subject: "Échec : $⟨env.JOB_NAME} #$⟨env.BUILD_NUMBER}",
           body: "Console : $⟨env.BUILD_URL}console"
    }
    fixed {                                  // réussi après un échec : bonne nouvelle à annoncer
      slackSend channel: '#ci', color: 'good',
                message: "✅ $⟨env.JOB_NAME} est réparé (#$⟨env.BUILD_NUMBER})"
    }
  }
}`, gitlab: c`
notifier-echec:
  stage: .post                     # étape spéciale, toujours en dernier
  image: curlimages/curl:8.11.1
  rules:
    - when: on_failure             # seulement si un job précédent a échoué
  script:
    - >
      curl -sf -X POST -H "Content-Type: application/json"
      --data "{\"text\":\"❌ $CI_PROJECT_NAME ($CI_COMMIT_REF_NAME) en échec : $CI_PIPELINE_URL\"}"
      "$SLACK_WEBHOOK_URL"` },
  { t: 'tableau', head: ['Condition Jenkins (`post`)', 'Quand'], rows: [['`always`', 'Toujours'], ['`success` / `failure` / `unstable`', 'Selon le résultat'], ['`fixed`', 'Réussi alors que le précédent avait échoué'], ['`regression`', 'Échoue alors que le précédent avait réussi'], ['`cleanup`', 'Tout à la fin, pour nettoyer']] },
  { t: 'erreurs', rows: [['`No such DSL method \'slackSend\'`', 'Plugin Slack absent', 'Installe « Slack Notification »'], ['Slack répond `invalid_payload`', 'JSON mal échappé', 'Teste la commande curl en local d\'abord'], ['Trop de messages, plus personne ne lit', 'Notification à chaque build', 'Seulement `failure` et `fixed`']] },
  quiz(
    ['Quelle condition annonce qu\'un pipeline est réparé ?', ['`success`', '`fixed`', '`always`'], 1, '`fixed` = réussi après un échec.'],
    ['Dans GitLab, le stage `.post`…', ['tourne en dernier', 'tourne en premier', 'n\'existe pas'], 0, '`.pre` et `.post` existent toujours.'],
    ['Pourquoi ne pas notifier chaque réussite ?', ['C\'est interdit', 'Le bruit fait ignorer les vraies alertes', 'Slack limite à 1 message'], 1, 'Une alerte utile est une alerte rare.'],
  ),
]

// ====================================================================================================
const a = [
  { t: 'but', text: 'Écrire **seul, de zéro**, un pipeline Jenkins complet et propre : checkout Git, build Maven, tests JUnit, archivage des artefacts.' },
  { t: 'étapes', items: [
    { titre: 'Checkout', texte: 'On le rend visible dans son propre stage (`skipDefaultCheckout` désactive le checkout automatique).', code: c`
stage('Checkout') {
  steps {
    checkout scm                       // le dépôt et la branche du job
    sh 'git log -1 --oneline'          // trace : quel commit est construit
  }
}`, lang: 'groovy' },
    { titre: 'Build', texte: '`clean` : on repart de zéro à chaque fois.', code: c`
stage('Build') {
  steps { sh 'mvn -B -DskipTests clean package' }
}`, lang: 'groovy' },
    { titre: 'Tests', texte: 'Le rapport est publié même en cas d\'échec.', code: c`
stage('Tests') {
  steps { sh 'mvn -B test' }
  post { always { junit 'target/surefire-reports/*.xml' } }
}`, lang: 'groovy' },
    { titre: 'Archive', texte: '`fingerprint` permet de retrouver de quel build vient un `.jar`.', code: c`
stage('Archive') {
  steps { archiveArtifacts artifacts: 'target/*.jar', fingerprint: true, onlyIfSuccessful: true }
}`, lang: 'groovy' },
  ] },
  { t: 'code', fichier: 'Jenkinsfile (complet)', lang: 'groovy', code: c`
pipeline {
  agent any
  options {
    skipDefaultCheckout()                          // checkout fait dans un stage visible
    buildDiscarder(logRotator(numToKeepStr: '10')) // garde les 10 derniers builds
    timeout(time: 15, unit: 'MINUTES')             // jamais de build bloqué à l'infini
    timestamps()                                   // heure sur chaque ligne de log
  }
  stages {
    stage('Checkout') {
      steps {
        checkout scm
        sh 'git log -1 --oneline'
      }
    }
    stage('Build') {
      steps { sh 'mvn -B -DskipTests clean package' }
    }
    stage('Tests') {
      steps { sh 'mvn -B test' }
      post { always { junit 'target/surefire-reports/*.xml' } }
    }
    stage('Archive') {
      steps { archiveArtifacts artifacts: 'target/*.jar', fingerprint: true, onlyIfSuccessful: true }
    }
  }
  post {
    cleanup { deleteDir() }                        // workspace vidé : pas de fichiers périmés
  }
}` },
  { t: 'code', fichier: '.gitlab-ci.yml (le même, pour comparer)', lang: 'yaml', code: c`
stages: [build, test]

default:
  image: ${IMAGE_MAVEN}
  timeout: 15 minutes

build:
  stage: build
  script:
    - git log -1 --oneline               # le checkout est automatique
    - mvn -B -DskipTests clean package
  artifacts:
    paths: [target/*.jar]
    expire_in: 30 days

tests:
  stage: test
  script: mvn -B test
  artifacts:
    when: always
    reports:
      junit: target/surefire-reports/TEST-*.xml` },
  { t: 'checklist', id: 'a', items: ['Le build est vert et la Stage View montre 4 stages', '« Test Result » affiche le nombre de tests', 'Le `.jar` se télécharge depuis la page du build', 'Un test cassé rend le stage Tests rouge et Archive ne tourne pas', 'Le log montre l\'heure de chaque ligne et le commit construit'] },
  quiz(
    ['Pourquoi `deleteDir()` dans `post { cleanup }` ?', ['Pour ne jamais réutiliser des fichiers d\'un ancien build', 'Pour libérer Jenkins', 'Pour supprimer le dépôt Git'], 0, 'Un workspace réutilisé peut cacher des fichiers périmés (vieux .jar).'],
    ['À quoi sert `fingerprint: true` ?', ['À signer le jar', 'À tracer d\'où vient un fichier', 'À le compresser'], 1, 'Jenkins retrouve le build qui a produit un fichier.'],
    ['`timeout` dans `options` protège contre…', ['Les tests lents à l\'infini ou un build bloqué', 'Les erreurs de syntaxe', 'Les secrets'], 0, 'Un build bloqué occupe un exécuteur pour rien.'],
  ),
]

// ====================================================================================================
const b = [
  { t: 'but', text: 'Voir un **Quality Gate bloquer pour de vrai**, comprendre pourquoi, puis le faire passer en améliorant le code (pas en baissant le seuil).' },
  { t: 'étapes', items: [
    { titre: 'Mesure la couverture des tests', texte: 'Ajoute JaCoCo au `pom.xml` (dans `<build><plugins>`) : SonarQube lit tout seul `target/site/jacoco/jacoco.xml`.', code: c`
<plugin>
  <groupId>org.jacoco</groupId>
  <artifactId>jacoco-maven-plugin</artifactId>
  <version>0.8.12</version>
  <executions>
    <execution><goals><goal>prepare-agent</goal></goals></execution>
    <execution>
      <id>rapport</id>
      <phase>verify</phase>
      <goals><goal>report</goal></goals>
    </execution>
  </executions>
</plugin>`, lang: 'xml', fichier: 'pom.xml' },
    { titre: 'Crée un Quality Gate strict', texte: 'SonarQube › **Quality Gates › Create** « Strict » › conditions sur **Overall Code** : Coverage **< 80 %** → échec ; Bugs **> 0** → échec. Puis **Projects** › associe `demo` à « Strict ».' },
    { titre: 'Lance le pipeline du projet 3', texte: 'Il passe : `message()` est couvert par le test.' },
    { titre: 'Ajoute du code non testé', texte: 'Dans `App`, ajoute une méthode sans test (par exemple un calcul de remise de 10 lignes), pousse.', code: c`
Pipeline aborted due to quality gate failure: ERROR
Finished: FAILURE`, lang: 'console' },
    { titre: 'Lis le verdict', texte: 'Dans SonarQube, le projet est **Failed** : « Coverage 41 % < 80 % ». Le pipeline s\'est arrêté au stage Quality Gate : rien n\'est livré.' },
    { titre: 'Corrige par un test', texte: 'Écris le test de la nouvelle méthode, pousse : la couverture remonte, le gate passe, le pipeline est vert.' },
  ] },
  { t: 'flux', titre: 'Ce qui se passe, dans l\'ordre', items: ['`mvn verify` : tests + rapport de couverture JaCoCo.', 'Le scanner envoie code + couverture à SonarQube.', 'SonarQube applique le gate « Strict » et calcule le verdict.', 'Webhook → Jenkins (`waitForQualityGate`) ou scanner qui attend (GitLab) → pipeline arrêté ou continué.'] },
  { t: 'astuce', kind: 'pourquoi', text: 'Par défaut (« Sonar way »), SonarQube juge surtout le **nouveau code** : on ne bloque pas une équipe à cause de l\'existant, mais tout ce qu\'on ajoute doit être propre. Le gate « Strict » de ce TP porte sur tout le code, pour voir le blocage tout de suite.' },
  { t: 'checklist', id: 'b', items: ['La couverture s\'affiche dans SonarQube', 'Le pipeline échoue au stage Quality Gate avec du code non testé', 'Le pipeline repasse au vert après l\'ajout du test, sans toucher au seuil'] },
  quiz(
    ['Le gate échoue sur la couverture. Bonne réaction ?', ['Baisser le seuil', 'Écrire les tests manquants', 'Désactiver le stage'], 1, 'Le seuil protège la qualité ; on corrige le code.'],
    ['D\'où SonarQube tire-t-il la couverture ?', ['Il exécute les tests lui-même', 'Du rapport JaCoCo produit par mvn verify', 'De Jenkins'], 1, 'SonarQube lit des rapports, il n\'exécute pas les tests.'],
  ),
]

// ====================================================================================================
const c3 = [
  { t: 'but', text: 'Un pipeline GitLab qui va du code à Kubernetes : **build Docker**, **scan de vulnérabilités Trivy**, **push vers Harbor**, **déploiement**. Une image vulnérable n\'atteint jamais le registry.' },
  { t: 'étapes', items: [
    { titre: 'Harbor', texte: 'Utilise une instance existante (ou installe Harbor). Crée un projet `demo` et un **compte robot** avec le droit push. Sans Harbor, le registry GitLab fonctionne exactement pareil (projet 4).' },
    { titre: 'Variables CI/CD', texte: '`HARBOR_HOST` (ex. `harbor.exemple.fr`), `HARBOR_USER` (le robot, ex. `robot$demo+ci`), `HARBOR_PASSWORD` (masquée), `KUBECONFIG` (type File).' },
    { titre: 'Kubernetes', texte: 'Le namespace `prod` du projet 6 ; le pipeline y crée le secret `registre` vers Harbor.' },
  ] },
  { t: 'astuce', kind: 'attention', text: 'Le nom d\'un robot Harbor contient un `$` (`robot$demo+ci`) : dans la variable GitLab, décoche **Expand variable reference**, sinon GitLab croit y voir une variable et le nom est tronqué.' },
  { t: 'code', fichier: '.gitlab-ci.yml', lang: 'yaml', code: c`
stages: [build, image, scan, push, deploy]

variables:
  HARBOR_IMAGE: $HARBOR_HOST/demo/demo
  TAG: $CI_COMMIT_SHORT_SHA

jar:
  stage: build
  image: ${IMAGE_MAVEN}
  script: mvn -B package                       # compile + tests
  artifacts: { paths: [target/*.jar], expire_in: 1 day }

image:
  stage: image
  image: docker:27
  services: [docker:27-dind]
  variables: { DOCKER_TLS_CERTDIR: "/certs" }
  script:
    - docker build -t "demo:$TAG" .
    - docker save "demo:$TAG" -o image.tar     # l'image passe aux jobs suivants comme artefact
  artifacts: { paths: [image.tar], expire_in: 1 day }

trivy:
  stage: scan
  image:
    name: aquasec/trivy:0.58.1
    entrypoint: [""]
  variables: { TRIVY_CACHE_DIR: .trivycache/ }
  cache: { key: trivy, paths: [.trivycache/] } # base de vulnérabilités gardée
  script:
    # échec (code 1) s'il reste une faille HIGH ou CRITICAL corrigeable
    - trivy image --input image.tar --exit-code 1 --severity HIGH,CRITICAL --ignore-unfixed --no-progress

harbor:
  stage: push
  image: docker:27
  services: [docker:27-dind]
  variables: { DOCKER_TLS_CERTDIR: "/certs" }
  script:
    - docker load -i image.tar
    - echo "$HARBOR_PASSWORD" | docker login "$HARBOR_HOST" -u "$HARBOR_USER" --password-stdin
    - docker tag "demo:$TAG" "$HARBOR_IMAGE:$TAG"
    - docker push "$HARBOR_IMAGE:$TAG"
  rules:
    - if: $CI_COMMIT_BRANCH == $CI_DEFAULT_BRANCH

deploy:
  stage: deploy
  image: alpine:3.21
  environment: { name: production }
  before_script:
    - apk add --no-cache curl
    - curl -fsSLo /usr/local/bin/kubectl https://dl.k8s.io/release/v1.31.4/bin/linux/amd64/kubectl
    - chmod +x /usr/local/bin/kubectl
  script:
    - kubectl -n prod create secret docker-registry registre --docker-server="$HARBOR_HOST"
      --docker-username="$HARBOR_USER" --docker-password="$HARBOR_PASSWORD"
      --dry-run=client -o yaml | kubectl apply -f -
    - sed "s|IMAGE_A_REMPLACER|$HARBOR_IMAGE:$TAG|" k8s/deployment.yaml | kubectl -n prod apply -f -
    - kubectl -n prod rollout status deploy/demo --timeout=120s
  rules:
    - if: $CI_COMMIT_BRANCH == $CI_DEFAULT_BRANCH` },
  { t: 'flux', titre: 'Comment les jobs communiquent', items: ['`jar` → `image` : le `.jar` en **artefact**.', '`image` → `trivy` → `harbor` : l\'image elle-même en **artefact** (`image.tar`) : on scanne exactement ce qu\'on va pousser.', '`trivy` en échec = `harbor` et `deploy` ne tournent pas : **l\'image vulnérable ne quitte jamais le pipeline**.', '`deploy` utilise le **tag** du commit : on sait quel code tourne en production.'] },
  { t: 'étapes', items: [
    { titre: 'Provoque un échec Trivy', texte: 'Remplace la 1re ligne du Dockerfile par une vieille image (`FROM eclipse-temurin:11.0.12_7-jre`) : Trivy liste les CVE HIGH/CRITICAL et le job échoue. Remets `21-jre`.' },
    { titre: 'Vérifie le déploiement', texte: '`kubectl -n prod get pods` : 2 pods Running, image `…/demo/demo:<commit>`. **Operate › Environments** : la version déployée.' },
  ] },
  { t: 'astuce', kind: 'astuce', text: 'Version Jenkins du scan, pour comparer : `sh \'trivy image --exit-code 1 --severity HIGH,CRITICAL "$IMAGE:$TAG"\'` dans un stage, avant le push.' },
  { t: 'erreurs', rows: [['Trivy : `failed to download vulnerability DB`', 'Pas d\'accès Internet depuis le runner', 'Autorise ghcr.io / mirror.gcr.io, ou fournis une base hors ligne'], ['`unauthorized` au push Harbor', 'Robot sans droit push, ou `$` du nom interprété', 'Droits du robot ; décoche « Expand variable reference »'], ['`x509: certificate signed by unknown authority`', 'Harbor avec un certificat interne', 'Ajoute l\'autorité au démon dind (labo : `--insecure-registry`)']] },
  quiz(
    ['Pourquoi scanner AVANT le push ?', ['C\'est plus rapide', 'Pour qu\'une image vulnérable n\'arrive jamais dans le registry', 'Harbor l\'exige'], 1, 'Le registry ne contient que des images validées.'],
    ['Comment l\'image passe-t-elle du job `image` au job `trivy` ?', ['Par le cache', 'Par un artefact `image.tar`', 'Par le registry'], 1, '`docker save` puis artefact : on scanne exactement l\'image construite.'],
    ['`--ignore-unfixed` sert à…', ['Ignorer les failles sans correctif disponible', 'Ignorer toutes les failles', 'Corriger les failles'], 0, 'On bloque sur ce qu\'on peut réellement corriger.'],
  ),
]

// ====================================================================================================
const notions = [
  { t: 'p', text: 'Les huit notions que tous les projets ont fait travailler, avec leur nom dans chaque outil.' },
  { t: 'tableau', head: ['Notion', 'En une phrase', 'Jenkins', 'GitLab CI'], rows: [
    ['**Stage**', 'Grande phase du pipeline ; les stages se suivent.', '`stage(\'Build\') { }`', '`stages:` + `stage:` sur chaque job'],
    ['**Job**', 'Tâche exécutée dans un stage.', 'Les `steps` d\'un stage (`parallel` pour plusieurs)', 'Chaque clé de premier niveau (`tests:`)'],
    ['**Runner / Agent**', 'Machine qui exécute les tâches.', '`agent any`, `agent { label \'linux\' }`', 'Runner, choisi par `tags:`'],
    ['**Artifact**', 'Fichier produit par un job, gardé et transmis.', '`archiveArtifacts`, `stash` / `unstash`', '`artifacts: paths`'],
    ['**Cache**', 'Données gardées pour accélérer (peut être vide).', 'Pas natif : workspace ou volume `~/.m2` de l\'agent', '`cache: key / paths`'],
    ['**Variables**', 'Paramètres et secrets du pipeline.', '`environment`, `parameters`, `credentials()`', '`variables:`, variables CI/CD masquées'],
    ['**Dependencies**', 'Ordre et échanges entre jobs.', 'Ordre des stages, `stash`, `build job:`', '`needs:` (ordre et artefacts), `dependencies:`'],
    ['**Rules / Conditions**', 'Quand un job s\'exécute.', '`when { branch \'main\' }`, `expression { }`', '`rules: - if:`, `when: manual`'],
  ] },
  { t: 'h', id: 'communiquer', text: 'Comment les étapes communiquent' },
  { t: 'ul', items: ['**Fichiers** : même workspace (Jenkins, sur un même agent) ; artefacts (GitLab, et Jenkins entre agents avec `stash`).', '**Valeurs** : variables d\'environnement, tags d\'image calculés une fois et réutilisés.', '**Résultat** : un stage en échec arrête la suite ; `post` (Jenkins) et `.post` / `when: on_failure` (GitLab) réagissent au résultat.', '**Systèmes externes** : webhook (SonarQube → Jenkins), registry (image), cluster (`rollout status`).'] },
  { t: 'astuce', kind: 'astuce', text: '**Le conseil** : construis chaque projet dans les deux outils. Tu verras vite les vraies différences : Jenkins garde un workspace entre stages, GitLab repart de zéro à chaque job ; Jenkins a des plugins (SonarQube, Slack), GitLab des mots-clés intégrés (`reports`, `environment`, `rules`).' },
  { t: 'h', id: 'doc', text: 'Documentation pour pratiquer' },
  { t: 'liens', items: [
    ['Jenkins Pipeline Tutorial', 'https://www.jenkins.io/doc/pipeline/tour/getting-started/', 'Le tour guidé officiel, pas à pas.'],
    ['Jenkinsfile Syntax', 'https://www.jenkins.io/doc/book/pipeline/syntax/', 'Toutes les sections : agent, stages, post, when, input, options…'],
    ['Jenkins : référence des steps', 'https://www.jenkins.io/doc/pipeline/steps/', 'sh, junit, archiveArtifacts, withCredentials, et les steps des plugins.'],
    ['GitLab CI/CD : premier pipeline', 'https://docs.gitlab.com/ci/quick_start/', 'Le tutoriel officiel de démarrage.'],
    ['GitLab CI/CD : référence YAML', 'https://docs.gitlab.com/ci/yaml/', 'stages, rules, needs, artifacts, cache, environment…'],
    ['GitLab : variables prédéfinies', 'https://docs.gitlab.com/ci/variables/predefined_variables/', 'CI_COMMIT_SHA, CI_REGISTRY_IMAGE, CI_PIPELINE_URL…'],
  ] },
  quiz(
    ['Quelle notion transmet un fichier à coup sûr ?', ['Cache', 'Artifact', 'Variable'], 1, 'Le cache peut être vide.'],
    ['Dans GitLab, quel mot-clé lance un job avant la fin de son stage précédent, dès que ses dépendances sont prêtes ?', ['`needs:`', '`rules:`', '`cache:`'], 0, '`needs` crée un graphe : le job démarre dès que ceux qu\'il attend ont fini.'],
    ['L\'équivalent Jenkins de `rules: - if: $CI_COMMIT_BRANCH == "main"` ?', ['`when { branch \'main\' }`', '`agent { label \'main\' }`', '`environment { BRANCH = \'main\' }`'], 0, 'Dans un job multibranche.'],
    ['Agent Jenkins et runner GitLab sont…', ['des plugins', 'les machines qui exécutent les tâches', 'des fichiers de configuration'], 1, 'Le contrôleur Jenkins / le serveur GitLab orchestrent ; agents et runners exécutent.'],
    ['Pourquoi un job GitLab ne voit-il pas les fichiers du job précédent ?', ['Bug du runner', 'Chaque job repart d\'un clone neuf dans un conteneur neuf', 'Les fichiers sont chiffrés'], 1, 'D\'où les artefacts.'],
  ),
]

export default { labo, p1, p2, p3, p4, p5, p6, p7, p8, a, b, c: c3, notions }
