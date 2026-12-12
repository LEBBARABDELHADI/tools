// « Watch the demo » scenarios for Jenkins Basics (English, like the course). The console text reuses the real
// outputs of the course lab (Jenkins 2.580.2 LTS) where they exist; screens are SIMULATED (not screenshots).
import { BASICS_FAIL, BASICS_TESTS, BASICS_SECRET } from './basics.js'

const HELLO_PIPELINE = `pipeline {
    agent any
    stages {
        stage('Build')   { steps { echo "Building version 1.0.\${env.BUILD_NUMBER}"
                                   sh 'echo "app version 1.0.\${BUILD_NUMBER}" > version.txt' } }
        stage('Test')    { steps { sh 'test -s version.txt && echo "tests passed"' } }
        stage('Package') { steps { archiveArtifacts artifacts: 'version.txt' } }
    }
}`
const stg = (nom, lignes) => ['[Pipeline] stage', `[Pipeline] { (${nom})`, ...lignes, '[Pipeline] }', '[Pipeline] // stage']
const run = (stage, lignes, { ok = true, état, dit } = {}) => [{ stage, état: 'cours', dit }, { log: lignes }, { stage, état: état ?? (ok ? 'ok' : 'ko') }]

const b1 = [
  { scène: { outil: 'jenkins', titre: 'CI/CD in one picture', stages: ['Commit', 'Build', 'Test', 'Deliver'] }, dit: 'Jenkins automates what happens after a developer pushes code.' },
  ...run('Commit', ['git push origin main', 'Jenkins receives the change and queues a build']),
  ...run('Build', ['Compile the code, create the package'], { dit: 'It builds the code, runs the tests, and delivers the result: this is continuous integration and delivery.' }),
  ...run('Test', ['Run the automated tests']),
  ...run('Deliver', ['Archive or deploy the result']),
  { statut: 'SUCCESS', log: ['Finished: SUCCESS'] },
  { popup: { type: 'rapport', titre: 'How Jenkins is organized', lignes: ['Controller: the web UI, the jobs, the schedule', 'Agents: the machines that run the builds', 'Executor: one slot to run one build at a time'] }, dit: 'The controller plans the work; agents do it, one build per executor.' },
  { popup: { type: 'rapport', titre: 'The words of Jenkins', lignes: ['Job: what to do', 'Build: one run of a job, with a number, a log and a result', 'Pipeline: a job written as code, in a Jenkinsfile', 'Plugin: adds a feature (Git, Docker, JUnit…)'] }, dit: 'A job says what to do; each run is a build, with its own log and result.' },
  { fermer: true, d: 400 },
]

const b2 = [
  { fichier: { nom: 'docker-compose.yml', code: `services:\n  jenkins:\n    image: jenkins/jenkins:2.580.2-lts-jdk21\n    container_name: jenkins\n    ports:\n      - "8080:8080"\n      - "50000:50000"\n    volumes:\n      - jenkins_home:/var/jenkins_home\nvolumes:\n  jenkins_home:` }, dit: 'One Compose file: the official Jenkins image, port 8080, and a volume that keeps your data.' },
  { terminal: { titre: 'Start Jenkins' }, dit: 'One command starts Jenkins.' },
  { tape: 'docker compose up -d' },
  { sortie: ['[+] up 3/3', ' ✔ Network jenkins-lab_default     Created   0.0s', ' ✔ Volume jenkins-lab_jenkins_home Created   0.0s', ' ✔ Container jenkins               Started   0.2s'] },
  { tape: 'docker compose exec jenkins cat /var/jenkins_home/secrets/initialAdminPassword', dit: 'The first screen asks for a password that Jenkins wrote in its home folder.' },
  { sortie: ['858c5f7b0369476184253f9bd2c7700a'] },
  { popup: { type: 'paramètres', titre: 'Unlock Jenkins', lignes: ['Administrator password', '858c5f7b0369476184253f9bd2c7700a'], boutons: ['Continue'], clic: 0 }, dit: 'Paste it on http://localhost:8080 to unlock Jenkins.' },
  { popup: { type: 'paramètres', titre: 'Customize Jenkins', lignes: ['Install suggested plugins', 'Select plugins to install'], boutons: ['Install suggested plugins'], clic: 0 }, dit: 'Install the suggested plugins, then create your administrator account.' },
  { popup: { type: 'paramètres', titre: 'Create First Admin User', lignes: ['Username: admin', 'Password: ••••••••', 'Full name: Lab Admin'], boutons: ['Save and Continue'], clic: 0 } },
  { popup: { type: 'rapport', titre: 'Jenkins is ready!', lignes: ['Jenkins URL: http://localhost:8080/', 'Your Jenkins setup is complete.'] }, dit: 'Your own Jenkins is ready.' },
  { fermer: true, d: 400 },
]

const b3 = [
  { tableau: { titre: 'Dashboard', menu: ['+ New Item', 'Build History', 'Manage Jenkins', 'My Views'], lignes: [{ statut: 'ok', météo: '☀️', nom: 'hello-jenkins', dernier: 'Success · #3 · 2 min' }, { statut: 'ko', météo: '⛅', nom: 'hello-pipeline', dernier: 'Failure · #2 · 5 min' }, { statut: 'unstable', météo: '🌦️', nom: 'basics-tests', dernier: 'Unstable · #1 · 1 h' }], file: 'empty', exécuteurs: '2 idle' }, dit: 'The dashboard lists your jobs. The ball is the result of the last build; the weather sums up the recent ones.' },
  { surligne: 1, dit: 'Red means the last build failed. A cloudy sky means some recent builds failed.' },
  { surligne: 2, dit: 'Yellow means unstable: the build finished, but some tests failed.' },
  { surligne: 'm0', dit: 'New Item creates a job or a pipeline.' },
  { surligne: 'm2', dit: 'Manage Jenkins holds the settings: plugins, nodes, credentials and security.' },
  { popup: { type: 'rapport', titre: 'Manage Jenkins', lignes: ['System Configuration: System, Tools, Plugins, Nodes', 'Security: Security, Credentials, Users', 'Status Information: System Information, System Log'] } },
  { fermer: true, tableau: { titre: 'Queue and executors', menu: ['+ New Item', 'Build History', 'Manage Jenkins', 'My Views'], lignes: [{ statut: 'ok', météo: '☀️', nom: 'hello-jenkins', dernier: 'Success · #3 · 2 min' }, { statut: 'ko', météo: '⛅', nom: 'hello-pipeline', dernier: 'Failure · #2 · 5 min' }, { statut: 'unstable', météo: '🌦️', nom: 'basics-tests', dernier: 'Unstable · #1 · 1 h' }], file: '1 waiting', exécuteurs: '1 busy, 1 idle' }, dit: 'At the bottom: the build queue and the executors, busy or idle.' },
]

const b4 = [
  { popup: { type: 'paramètres', titre: 'New Item', lignes: ['Item name: hello-jenkins', '◉ Freestyle project', '○ Pipeline'], boutons: ['OK'], clic: 0 }, dit: 'New Item, a name without spaces, Freestyle project.' },
  { fichier: { nom: 'hello-jenkins → Configure → Build Steps → Execute shell', code: 'echo "Hello from Jenkins!"\necho "Job: $JOB_NAME - build #$BUILD_NUMBER"\necho "Node: $NODE_NAME - workspace: $WORKSPACE"\njava -version\ndate -u +%Y-%m-%dT%H:%M:%SZ > build-info.txt\necho "Build $BUILD_NUMBER of $JOB_NAME" >> build-info.txt' }, dit: 'One Execute shell step. Jenkins gives the script variables like the job name and the build number.' },
  { scène: { outil: 'jenkins', titre: 'hello-jenkins #1', stages: ['Execute shell'] }, dit: 'Build Now: the build gets number one and a console output.' },
  ...run('Execute shell', ['Started by user Lab Admin', 'Running as SYSTEM', 'Building in workspace /var/jenkins_home/workspace/hello-jenkins', '[hello-jenkins] $ /bin/sh -xe /tmp/jenkins9533770793498756700.sh', '+ echo Hello from Jenkins!', 'Hello from Jenkins!', '+ echo Job: hello-jenkins - build #1', 'Job: hello-jenkins - build #1', '+ java -version', 'openjdk version "21.0.13" 2026-10-20 LTS', '+ date -u +%Y-%m-%dT%H:%M:%SZ', '+ echo Build 1 of hello-jenkins']),
  { log: ['Finished: SUCCESS'], statut: 'SUCCESS', dit: 'Lines starting with a plus sign are the commands; the others are their output.' },
  { terminal: { titre: 'The workspace' }, dit: 'The file the job wrote stays in its workspace.' },
  { tape: 'docker compose exec jenkins cat /var/jenkins_home/workspace/hello-jenkins/build-info.txt' },
  { sortie: ['2026-11-17T10:05:30Z', 'Build 1 of hello-jenkins'] },
  { scène: { outil: 'jenkins', titre: 'basics-freestyle-fail #1', stages: ['Execute shell'] }, dit: 'If a command fails, the build fails at that line: Jenkins runs the script with sh dash e.' },
  ...run('Execute shell', ['+ echo Hello from basics-freestyle-fail', 'Hello from basics-freestyle-fail', '+ ls missing-file.txt', 'ls: cannot access \'missing-file.txt\': No such file or directory', 'Build step \'Execute shell\' marked build as failure'], { ok: false }),
  { log: ['Finished: FAILURE'], statut: 'FAILURE' },
]

const b5 = [
  { fichier: { nom: 'hello-pipeline → Pipeline script', code: HELLO_PIPELINE }, dit: 'A pipeline is a job written as code: a Jenkinsfile with stages, and steps inside each stage.' },
  { scène: { outil: 'jenkins', titre: 'hello-pipeline #1', stages: ['Build', 'Test', 'Package'] }, dit: 'Build Now: the stages run in order, and the Stages view draws each one.' },
  { log: ['Started by user Lab Admin', '[Pipeline] Start of Pipeline', '[Pipeline] node', 'Running on Jenkins in /var/jenkins_home/workspace/hello-pipeline'] },
  ...run('Build', stg('Build', ['[Pipeline] echo', 'Building version 1.0.1', '[Pipeline] sh', '+ echo app version 1.0.1'])),
  ...run('Test', stg('Test', ['[Pipeline] sh', '+ test -s version.txt', '+ echo tests passed', 'tests passed'])),
  ...run('Package', stg('Package', ['[Pipeline] archiveArtifacts', 'Archiving artifacts', 'Recording fingerprints'])),
  { artefact: 'version.txt', log: ['[Pipeline] End of Pipeline', 'Finished: SUCCESS'], statut: 'SUCCESS', dit: 'Three green stages, and version dot t x t is archived.' },
  { fichier: { nom: 'hello-pipeline → Test stage changed', code: BASICS_FAIL }, dit: 'Now the Test stage checks a file that does not exist.' },
  { scène: { outil: 'jenkins', titre: 'hello-pipeline #2', stages: ['Build', 'Test', 'Package'] } },
  ...run('Build', ['Started by user Lab Admin', 'Building version 1.0.1', '+ echo app version 1.0.1']),
  ...run('Test', ['+ test -s release-notes.txt'], { ok: false, dit: 'Test fails…' }),
  { stage: 'Package', état: 'ignoré', log: ['Stage "Package" skipped due to earlier failure(s)', 'Pipeline failed: read the console output.', 'ERROR: script returned exit code 1', 'Finished: FAILURE'], statut: 'FAILURE', dit: '… so Package is skipped, and the post failure block prints its message.' },
]

const b6 = [
  { popup: { type: 'paramètres', titre: 'hello-pipeline → Configure → Pipeline', lignes: ['Definition: Pipeline script from SCM', 'SCM: Git', 'Repository URL: http://gitea:3000/lab/hello-pipeline.git', 'Branch: */main', 'Script Path: Jenkinsfile'], boutons: ['Save'], clic: 0 }, dit: 'In a real project, the Jenkinsfile lives in the Git repository. The job only says where the repository is.' },
  { terminal: { titre: 'A push starts a build' }, dit: 'With a webhook, the Git server calls Jenkins on every push.' },
  { tape: 'git commit -am "Bump version" && git push origin main' },
  { sortie: ['[main 4f2a91c] Bump version', ' 1 file changed, 1 insertion(+), 1 deletion(-)', 'To http://gitea:3000/lab/hello-pipeline.git', '   9c1e2b0..4f2a91c  main -> main'] },
  { scène: { outil: 'jenkins', titre: 'hello-pipeline #3', stages: ['Checkout', 'Build', 'Test', 'Package'] }, dit: 'A few seconds later, a build starts by itself, from the new commit.' },
  ...run('Checkout', ['Started by an SCM change', 'Obtained Jenkinsfile from git http://gitea:3000/lab/hello-pipeline.git', 'Checking out Revision 4f2a91c (refs/remotes/origin/main)', 'Commit message: "Bump version"']),
  ...run('Build', ['Building version 1.0.3']),
  ...run('Test', ['tests passed']),
  ...run('Package', ['Archiving artifacts']),
  { log: ['Finished: SUCCESS'], statut: 'SUCCESS', dit: 'No click needed: every push is built and tested.' },
]

const b7 = [
  { fichier: { nom: 'basics-tests → Pipeline script', code: BASICS_TESTS }, dit: 'This pipeline publishes test results with junit, and keeps the deliverable with archiveArtifacts.' },
  { scène: { outil: 'jenkins', titre: 'basics-tests #1', stages: ['Test', 'Package'] } },
  ...run('Test', ['Started by user Lab Admin', 'Running on Jenkins in /var/jenkins_home/workspace/basics-tests', '+ mkdir -p reports', '+ printf %s\\n <testsuite name="inventory" tests="3" failures="1"> …', 'Post stage', 'Recording test results'], { état: 'instable', dit: 'One test out of three fails. The junit step records it…' }),
  ...run('Package', ['+ echo inventory 1.0.1', 'Archiving artifacts', 'Recording fingerprints'], { dit: '… and marks the build unstable instead of failed: Package still runs, and the artifact is archived.' }),
  { artefact: 'inventory-1.0.1.txt', log: ['Finished: UNSTABLE'], statut: 'UNSTABLE' },
  { popup: { type: 'rapport', titre: 'Test Result — 1 failure', lignes: ['3 tests · 1 failure', 'inventory.rejects_negative_stock  ❌', 'negative stock was accepted'] }, dit: 'The Test Result page names the failing test and its message.' },
  { popup: { type: 'rapport', titre: 'Build results', lignes: ['SUCCESS: everything passed', 'UNSTABLE: finished, but tests failed', 'FAILURE: a step failed', 'ABORTED: stopped by someone or a timeout'] }, dit: 'Four results to know: success, unstable, failure, aborted.' },
  { fermer: true, d: 400 },
]

const b8 = [
  { popup: { type: 'paramètres', titre: 'Manage Jenkins → Credentials → Add Credentials', lignes: ['Kind: Secret text', 'Secret: ••••••••••••', 'ID: api-token'], boutons: ['Create'], clic: 0 }, dit: 'The secret goes into Jenkins, not into the code: a Secret text with the ID api-token.' },
  { fichier: { nom: 'basics-secret → Pipeline script', code: BASICS_SECRET }, dit: 'The pipeline asks for it by its ID, with credentials or withCredentials.' },
  { scène: { outil: 'jenkins', titre: 'basics-secret #1', stages: ['Call the API'] } },
  ...run('Call the API', ['Started by user Lab Admin', 'Running on Jenkins in /var/jenkins_home/workspace/basics-secret', 'Masking supported pattern matches of $API_TOKEN', '+ test -n ****', '+ echo token received', 'token received', '+ echo Token: ****', 'Token: ****'], { dit: 'Jenkins replaces the secret by four stars in the console, even when the script prints it.' }),
  { log: ['Finished: SUCCESS'], statut: 'SUCCESS' },
  { popup: { type: 'alerte', titre: 'Masking has limits', lignes: ['Masked: the exact value in the console', 'Not masked: a transformed value (reversed, cut, base64 of a part)', 'Not masked: files you archive'] }, dit: 'Masking only hides the exact value: never transform a secret, and never write it to an archived file.' },
  { fermer: true, d: 400 },
]

const b9 = [
  { tableau: { titre: 'What you built', menu: ['+ New Item', 'Build History', 'Manage Jenkins'], lignes: [{ statut: 'ok', météo: '☀️', nom: 'hello-jenkins', dernier: 'Freestyle · Success' }, { statut: 'ok', météo: '⛅', nom: 'hello-pipeline', dernier: 'Pipeline from Git · Success' }, { statut: 'unstable', météo: '🌦️', nom: 'basics-tests', dernier: 'JUnit + artifact · Unstable' }, { statut: 'ok', météo: '☀️', nom: 'basics-secret', dernier: 'Credentials · Success' }], file: 'empty', exécuteurs: '2 idle' }, dit: 'In two hours: a Freestyle job, a pipeline from Git, test reports, an artifact, and a secret.' },
  { surligne: 0 }, { surligne: 1, d: 700 }, { surligne: 2, d: 700 }, { surligne: 3, d: 700 },
  { terminal: { titre: 'Stop and restart the lab' }, dit: 'Your lab stops and starts with Docker Compose; the volume keeps everything.' },
  { tape: 'docker compose stop' },
  { sortie: ['[+] stop 1/1', ' ✔ Container jenkins Stopped   0.3s'] },
  { tape: 'docker compose start' },
  { sortie: ['[+] start 1/1', ' ✔ Container jenkins Started   0.1s'], dit: 'Next step: the full Learning Jenkins course, with agents, Docker and Kubernetes.' },
]

export const DEMOS_BASICS = { b1, b2, b3, b4, b5, b6, b7, b8, b9 }
