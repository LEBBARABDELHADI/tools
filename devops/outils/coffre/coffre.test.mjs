import { test } from 'node:test'
import assert from 'node:assert/strict'
import { catégorieAuto, titreAuto, risque, variabiliser, trouverSecrets, masquerSecrets, lireHistorique, rechercher, versScript, versFonctions, versMarkdown, docUrl, décomposer } from '../../src/lib/coffre.js'

test('catégories automatiques', () => {
  assert.equal(catégorieAuto('aws ec2 describe-instances'), 'AWS/EC2')
  assert.equal(catégorieAuto('AWS_PROFILE=dev aws s3api list-buckets'), 'AWS/S3')
  assert.equal(catégorieAuto('sudo kubectl get pods'), 'Kubernetes')
  assert.equal(catégorieAuto('helm upgrade api ./chart'), 'Kubernetes/Helm')
  assert.equal(catégorieAuto('terraform plan'), 'Terraform')
  assert.equal(catégorieAuto('dig +short exemple.fr'), 'Réseau')
  assert.equal(catégorieAuto('foo bar'), 'Divers')
})

test('titres automatiques', () => {
  assert.equal(titreAuto('aws ecs update-service --cluster c --service s'), 'ECS · update-service')
  assert.equal(titreAuto('kubectl get pods -n x'), 'kubectl get pods')
  assert.equal(titreAuto('mysql -h db.interne -u admin boutique'), 'mysql boutique')
  assert.equal(titreAuto('curl -s https://api.exemple.fr/sante'), 'curl api.exemple.fr/sante')
})

test('niveau de risque', () => {
  assert.equal(risque('aws ec2 describe-instances').niveau, 'lecture')
  assert.equal(risque('aws ec2 terminate-instances --instance-ids <id>').niveau, 'destructrice')
  assert.equal(risque('aws s3 rm s3://b --recursive').niveau, 'destructrice')
  assert.equal(risque('kubectl delete pod x').niveau, 'destructrice')
  assert.equal(risque('terraform apply -auto-approve').niveau, 'destructrice')
  assert.equal(risque('terraform apply').niveau, 'modification')
  assert.equal(risque('kubectl rollout restart deploy/x').niveau, 'modification')
  assert.equal(risque('aws ecs update-service --force-new-deployment').niveau, 'modification')
  assert.equal(risque('git push --force').niveau, 'destructrice')
  assert.equal(risque('kubectl get pods').niveau, 'lecture')
})

test('variabilisation : identifiants, ARN nommés selon l\'option, mêmes valeurs → même variable', () => {
  const v = variabiliser('aws ec2 describe-instances --instance-ids i-0a1b2c3d4e5f60001 i-0a1b2c3d4e5f60002 --region eu-west-3 --profile prod')
  assert.equal(v.commande, 'aws ec2 describe-instances --instance-ids <instance-id> <instance-id-2> --region <region> --profile <aws-profile>')
  assert.equal(v.remplacements.find(r => r.variable === 'aws-profile').valeur, 'prod')
  assert.equal(variabiliser('aws elbv2 describe-target-health --target-group-arn arn:aws:elasticloadbalancing:eu-west-3:123456789012:targetgroup/t/1').commande, 'aws elbv2 describe-target-health --target-group-arn <tg-arn>')
  assert.equal(variabiliser('aws s3 ls s3://mon-bucket/logs/').commande, 'aws s3 ls s3://<bucket>/logs/')
  assert.equal(variabiliser('kubectl logs deploy/api -n prod-ns').commande, 'kubectl logs deploy/<deployment> -n <namespace>')
  assert.equal(variabiliser('aws ssm start-session --target <instance-id>').remplacements.length, 0, 'les variables existantes restent')
  assert.equal(variabiliser('nc -zv 10.0.3.12 5432').commande, 'nc -zv <ip> 5432')
})

test('secrets détectés et masqués', () => {
  assert.deepEqual(trouverSecrets('aws configure set aws_access_key_id AKIAIOSFODNN7EXAMPLE'), ['clé d\'accès AWS'])
  assert.equal(masquerSecrets('mysql -u admin -pSuperSecret123 db'), 'mysql -u admin -p<mot-de-passe> db')
  assert.equal(masquerSecrets('curl -H "Authorization: Bearer abcdefghijklmnopqrstuvwxyz"'), 'curl -H "Authorization: Bearer <token>"')
  assert.equal(masquerSecrets('psql postgres://app:motdepasse@db:5432/x'), 'psql postgres://app:<mot-de-passe>@db:5432/x')
  assert.equal(masquerSecrets('git clone https://oauth2:glpat-abcdefghijklmnopqrstu@gitlab.com/x.git'), 'git clone https://oauth2:<gitlab-token>@gitlab.com/x.git')
  assert.equal(trouverSecrets('aws ec2 describe-instances').length, 0)
})

test('import d\'historique bash et zsh : dédoublonné, trivial ignoré, regroupé par forme', () => {
  const h = lireHistorique('  1  ls -la\n  2  aws ec2 describe-instances --instance-ids i-0a1b2c3d4e5f60001\n  3  aws ec2 describe-instances --instance-ids i-0a1b2c3d4e5f60002\n: 1700000000:0;kubectl get pods -n boutique\n  4  cd /tmp\n  5  mysql -u root -pSecret1234 base')
  assert.equal(h.length, 3)
  assert.equal(h[0].nb, 2); assert.equal(h[0].forme, 'aws ec2 describe-instances --instance-ids <instance-id>')
  assert.ok(h.some(x => x.secrets.length && /<mot-de-passe>/.test(x.exemple)))
})

test('recherche : texte, #étiquette, cat:, risque:, var:', () => {
  const c = [
    { id: 1, titre: 'Session SSM', commande: 'aws ssm start-session --target <instance-id>', tags: ['aws'] },
    { id: 2, titre: 'Supprimer un pod', commande: 'kubectl delete pod <pod>', tags: ['k8s'] },
    { id: 3, titre: 'Logs Lambda', commande: 'aws logs tail /aws/lambda/<function> --follow', tags: ['aws', 'logs'] },
  ]
  assert.deepEqual(rechercher(c, 'session').map(x => x.id), [1])
  assert.deepEqual(rechercher(c, '#logs').map(x => x.id), [3])
  assert.deepEqual(rechercher(c, 'cat:kubernetes').map(x => x.id), [2])
  assert.deepEqual(rechercher(c, 'risque:destructrice').map(x => x.id), [2])
  assert.deepEqual(rechercher(c, 'var:instance').map(x => x.id), [1])
  assert.deepEqual(rechercher(c, 'lamda').map(x => x.id), [3], 'tolère une faute (lettres dans l\'ordre)')
  assert.equal(rechercher(c, '').length, 3)
})

test('exports : script avec confirmation, fonctions, Markdown', () => {
  const s = versScript([{ titre: 'Purge', commande: 'aws s3 rm s3://<bucket> --recursive' }], { bucket: 'b1' }, 'Nettoyage')
  assert.match(s, /^#!\/usr\/bin\/env bash/); assert.match(s, /set -euo pipefail/); assert.match(s, /BUCKET="\$\{BUCKET:-b1\}"/); assert.match(s, /read -r -p/); assert.match(s, /aws s3 rm s3:\/\/\$\{BUCKET\} --recursive/)
  const f = versFonctions([{ titre: 'Logs Lambda', commande: 'aws logs tail /aws/lambda/<function> --follow' }])
  assert.match(f, /c_logs_lambda\(\) \{\n {2}local function="\$\{1:\?function manquant\}"/)
  assert.match(versMarkdown([{ titre: 'T', commande: 'kubectl get pods' }]), /## Kubernetes\n\n### T 🟢\n```bash\nkubectl get pods\n```/)
})

test('documentation et décomposition', () => {
  assert.equal(docUrl('aws ec2 describe-instances --region x'), 'https://awscli.amazonaws.com/v2/documentation/api/latest/reference/ec2/describe-instances.html')
  assert.equal(docUrl('kubectl get pods'), 'https://kubernetes.io/docs/reference/kubectl/generated/kubectl_get/')
  const d = décomposer('aws ec2 describe-instances --region eu-west-3 --query "Reservations[].Instances[].InstanceId" --output text')
  assert.deepEqual(d.map(x => x.sens).slice(0, 3), ['programme', 'service', 'opération'])
  assert.equal(d[4].partie, '--query Reservations[].Instances[].InstanceId')
})

test('ajout sans doublon et recette', async () => {
  const { ajouterCommandes } = await import('../../src/lib/coffre.js')
  const d0 = { commandes: [{ id: 'a', titre: 'x', commande: 'aws ec2 describe-instances --instance-ids <instance-id>' }], recettes: [], profils: [], profilActif: '' }
  const r = ajouterCommandes(d0, [{ commande: 'aws ec2 describe-instances --instance-ids i-0a1b2c3d4e5f60001' }, { commande: 'kubectl get pods', note: 'voir les pods' }], { recette: { titre: 'Diag' } })
  assert.equal(r.ajoutées, 1); assert.equal(r.existantes, 1)
  assert.equal(r.data.recettes[0].étapes.length, 2); assert.equal(r.data.recettes[0].étapes[0].commandeId, 'a'); assert.equal(r.data.recettes[0].étapes[1].note, 'voir les pods')
})
