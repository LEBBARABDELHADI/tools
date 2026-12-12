// 🚑 Fiches d'incident AWS : vérifications dans l'ordre, commandes AWS CLI à copier (variables <…> remplies par le profil
// du coffre de commandes), ce qu'il faut regarder dans le résultat, causes fréquentes et corrections.
// Dates : syntaxe GNU (Linux, CloudShell) ; sur macOS remplace date -d '-1 hour' par date -v-1H.

const PÉRIODE = "--start-time $(date -u -d '-1 hour' +%FT%TZ) --end-time $(date -u +%FT%TZ)"
const métrique = (ns, nom, dim, stat = 'Sum', période = 300) => `aws cloudwatch get-metric-statistics --namespace ${ns} --metric-name ${nom} --dimensions ${dim} ${PÉRIODE} --period ${période} --statistics ${stat} --query 'sort_by(Datapoints,&Timestamp)[].[Timestamp,${stat}]' --output text`

export const FICHES = [
  {
    id: 'alb-5xx', icône: '🟧', titre: 'L\'ALB renvoie des erreurs 5xx', service: 'ELB', gravité: 'élevée',
    symptômes: ['Pages en erreur 502, 503 ou 504', 'Alarme sur HTTPCode_ELB_5XX_Count ou HTTPCode_Target_5XX_Count'],
    étapes: [
      { titre: 'Qui produit l\'erreur : l\'ALB ou l\'application ?', pourquoi: 'L\'ALB compte séparément ses propres erreurs (aucune cible saine, cible injoignable) et celles renvoyées par ton application.', commandes: [
        { titre: 'Erreurs 5xx générées par l\'ALB', commande: métrique('AWS/ApplicationELB', 'HTTPCode_ELB_5XX_Count', 'Name=LoadBalancer,Value=<alb-dimension>'), regarder: '<alb-dimension> = fin de l\'ARN de l\'ALB, ex. app/boutique-alb/50dc6c495c0c9188. Beaucoup ici : problème entre l\'ALB et les cibles.' },
        { titre: 'Erreurs 5xx renvoyées par l\'application', commande: métrique('AWS/ApplicationELB', 'HTTPCode_Target_5XX_Count', 'Name=LoadBalancer,Value=<alb-dimension>'), regarder: 'Beaucoup ici : c\'est ton code qui répond 500 ; va voir les logs de l\'application.' },
      ] },
      { titre: 'Les cibles sont-elles saines ?', pourquoi: 'Un 503 de l\'ALB veut dire qu\'aucune cible n\'est en bonne santé.', commandes: [
        { titre: 'Santé des cibles', commande: 'aws elbv2 describe-target-health --target-group-arn <tg-arn> --query \'TargetHealthDescriptions[].{cible:Target.Id,port:Target.Port,etat:TargetHealth.State,raison:TargetHealth.Reason,detail:TargetHealth.Description}\' --output table', regarder: 'Target.FailedHealthChecks ou Target.ResponseCodeMismatch : le chemin de santé ne renvoie pas le bon code. Target.Timeout : la cible ne répond pas (groupe de sécurité, application arrêtée).' },
        { titre: 'Réglages du contrôle de santé', commande: 'aws elbv2 describe-target-groups --target-group-arns <tg-arn> --query \'TargetGroups[].{chemin:HealthCheckPath,port:HealthCheckPort,codes:Matcher.HttpCode,intervalle:HealthCheckIntervalSeconds,seuil_ko:UnhealthyThresholdCount}\' --output table', regarder: 'Le chemin doit répondre 200 sans authentification ni redirection (une redirection 301 vers HTTPS donne ResponseCodeMismatch).' },
      ] },
      { titre: 'Lire les logs d\'accès de l\'ALB', pourquoi: 'Ils disent, requête par requête, quelle cible a échoué et en combien de temps.', commandes: [
        { titre: 'Où sont les logs, et le délai d\'inactivité', commande: 'aws elbv2 describe-load-balancer-attributes --load-balancer-arn <alb-arn> --query "Attributes[?starts_with(Key,\'access_logs\') || Key==\'idle_timeout.timeout_seconds\']" --output table', regarder: 'access_logs.s3.enabled doit valoir true ; idle_timeout : délai au-delà duquel l\'ALB renvoie 504.' },
        { titre: 'Télécharger les logs du jour', commande: 'aws s3 cp s3://<bucket-logs>/AWSLogs/<account-id>/elasticloadbalancing/<region>/$(date -u +%Y/%m/%d)/ ./logs-alb --recursive', regarder: 'Puis ouvre les fichiers .gz dans 🧠 Analyse de logs : il sépare les 5xx de l\'ALB de ceux de l\'application et montre la cible en cause.' },
      ] },
      { titre: 'Regarder l\'application', pourquoi: 'Une cible qui redémarre ou manque de mémoire provoque des 502 et 503.', commandes: [
        { titre: 'Événements du service ECS', commande: 'aws ecs describe-services --cluster <cluster> --services <service> --query \'services[0].events[:8].[createdAt,message]\' --output text', regarder: '« failed ELB health checks », « unable to place a task », tâches qui s\'arrêtent en boucle.' },
        { titre: 'Erreurs dans les logs de l\'application', commande: 'aws logs tail <log-group> --since 30m --filter-pattern ERROR', regarder: 'Les erreurs au même moment que les 5xx.' },
      ] },
    ],
    causes: [['Le chemin de santé renvoie 404 ou 301', 'Corrige HealthCheckPath ou le code attendu (Matcher).'], ['Le groupe de sécurité de la cible n\'autorise pas celui de l\'ALB', 'Règle d\'entrée sur le port de l\'application depuis le groupe de l\'ALB (outil 🛡️ Réseau AWS).'], ['502 intermittents : keep-alive de l\'application plus court que l\'idle timeout de l\'ALB', 'Keep-alive de l\'application > 60 s (Node.js : server.keepAliveTimeout = 65000).'], ['504 : requêtes plus longues que l\'idle timeout', 'Optimise la requête, ou augmente idle_timeout.timeout_seconds.'], ['Tâches ou pods qui redémarrent (mémoire)', 'Voir la fiche ECS ou EKS ; augmente la mémoire.']],
    outils: [['analyse', '🧠 Analyse de logs'], ['reseau', '🛡️ Réseau AWS'], ['insights', '📈 Logs Insights']],
  },
  {
    id: 'ec2-injoignable', icône: '🖥️', titre: 'Instance EC2 injoignable', service: 'EC2', gravité: 'élevée',
    symptômes: ['SSH ou HTTP ne répond plus', 'Contrôle d\'état 1/2 ou 0/2 dans la console'],
    étapes: [
      { titre: 'État et contrôles de l\'instance', pourquoi: 'AWS distingue une panne de l\'hôte physique (système) d\'un problème dans ton système d\'exploitation (instance).', commandes: [
        { titre: 'Contrôles d\'état', commande: 'aws ec2 describe-instance-status --instance-ids <instance-id> --include-all-instances --query \'InstanceStatuses[].{etat:InstanceState.Name,systeme:SystemStatus.Status,instance:InstanceStatus.Status}\' --output table', regarder: 'systeme = impaired : panne côté AWS, un arrêt puis démarrage déplace l\'instance. instance = impaired : disque plein, noyau, réseau de l\'OS.' },
      ] },
      { titre: 'Ce que dit le démarrage', pourquoi: 'La sortie console montre les erreurs de démarrage même sans accès réseau.', commandes: [
        { titre: 'Sortie console', commande: 'aws ec2 get-console-output --instance-id <instance-id> --latest --output text | tail -50', regarder: 'Kernel panic, « No space left on device », échec de montage (/etc/fstab), fsck.' },
        { titre: 'Capture d\'écran de la console', commande: 'aws ec2 get-console-screenshot --instance-id <instance-id> --query ImageData --output text | base64 -d > ecran.jpg', regarder: 'Utile pour Windows ou un démarrage bloqué.' },
      ] },
      { titre: 'Le réseau laisse-t-il passer ?', pourquoi: 'Une IP publique, une route vers la passerelle Internet, un groupe de sécurité et une NACL ouverts sont tous nécessaires.', commandes: [
        { titre: 'Adresses, sous-réseau et groupes', commande: 'aws ec2 describe-instances --instance-ids <instance-id> --query \'Reservations[].Instances[].{ip_publique:PublicIpAddress,ip_privee:PrivateIpAddress,sous_reseau:SubnetId,groupes:SecurityGroups[].GroupId}\' --output table', regarder: 'Pas d\'IP publique : injoignable depuis Internet (passe par SSM ou un bastion).' },
        { titre: 'Règles des groupes de sécurité', commande: 'aws ec2 describe-security-groups --group-ids <sg-id>', regarder: 'Colle le résultat dans 🛡️ Réseau AWS et pose la question « Internet → instance, port 22 ».' },
        { titre: 'Tester le port depuis ton poste', commande: 'nc -zv -w 5 <ip> 22', regarder: '« timed out » : bloqué par le réseau ; « refused » : la machine répond mais rien n\'écoute.' },
      ] },
      { titre: 'Entrer sans SSH', pourquoi: 'Session Manager passe par l\'agent SSM, sans port ouvert.', commandes: [
        { titre: 'L\'agent SSM est-il connecté ?', commande: 'aws ssm describe-instance-information --filters Key=InstanceIds,Values=<instance-id> --query \'InstanceInformationList[].{ping:PingStatus,agent:AgentVersion,os:PlatformName}\' --output table', regarder: 'Online : tu peux ouvrir une session. Vide : rôle AmazonSSMManagedInstanceCore manquant ou pas d\'accès au service SSM.' },
        { titre: 'Ouvrir une session', commande: 'aws ssm start-session --target <instance-id>', regarder: 'Puis df -h, systemctl status, journalctl -xe.' },
      ] },
      { titre: 'Dernier recours', pourquoi: 'Redémarrer règle un OS bloqué ; arrêter puis démarrer change d\'hôte physique.', commandes: [
        { titre: 'Redémarrer', commande: 'aws ec2 reboot-instances --instance-ids <instance-id>', regarder: 'Garde la même IP et le même hôte.' },
        { titre: 'Arrêter (puis start-instances)', commande: 'aws ec2 stop-instances --instance-ids <instance-id>', regarder: 'Attention : l\'IP publique change (sauf IP élastique) et les disques « instance store » sont effacés.' },
      ] },
    ],
    causes: [['Groupe de sécurité sans règle pour ton IP', 'Ajoute ton IP en /32, ou utilise Session Manager.'], ['Instance dans un sous-réseau privé', 'Passe par SSM, un bastion ou un VPN.'], ['Disque plein', 'Voir la fiche « Disque EBS plein ».'], ['Agent SSM absent', 'Attache le rôle AmazonSSMManagedInstanceCore et vérifie l\'accès au service SSM (NAT ou points de terminaison VPC).']],
    outils: [['reseau', '🛡️ Réseau AWS']],
  },
  {
    id: 'rds-saturee', icône: '🐘', titre: 'Base RDS saturée', service: 'RDS', gravité: 'élevée',
    symptômes: ['Application lente, délais dépassés vers la base', 'CPU à 100 %, « too many connections », stockage plein'],
    étapes: [
      { titre: 'État de l\'instance', pourquoi: 'Une base en « storage-full » ou en maintenance explique tout de suite le problème.', commandes: [
        { titre: 'Résumé de la base', commande: 'aws rds describe-db-instances --db-instance-identifier <db-id> --query \'DBInstances[0].{etat:DBInstanceStatus,classe:DBInstanceClass,stockage_go:AllocatedStorage,max_go:MaxAllocatedStorage,multi_az:MultiAZ,moteur:Engine}\' --output table', regarder: 'etat différent de available ; max_go vide = pas d\'agrandissement automatique du stockage.' },
      ] },
      { titre: 'Les métriques de la dernière heure', pourquoi: 'Elles montrent quelle ressource sature.', commandes: [
        { titre: 'CPU', commande: métrique('AWS/RDS', 'CPUUtilization', 'Name=DBInstanceIdentifier,Value=<db-id>', 'Maximum'), regarder: 'Plus de 90 % longtemps : requêtes lourdes ou classe trop petite. Classe t3/t4g : regarde aussi CPUCreditBalance.' },
        { titre: 'Connexions', commande: métrique('AWS/RDS', 'DatabaseConnections', 'Name=DBInstanceIdentifier,Value=<db-id>', 'Maximum'), regarder: 'Proche de max_connections : pool trop grand ou connexions non rendues.' },
        { titre: 'Stockage libre (octets)', commande: métrique('AWS/RDS', 'FreeStorageSpace', 'Name=DBInstanceIdentifier,Value=<db-id>', 'Minimum'), regarder: 'Qui descend vers 0 : agrandis avant le blocage.' },
      ] },
      { titre: 'Événements récents', pourquoi: 'Bascule Multi-AZ, redémarrage, maintenance, stockage plein…', commandes: [
        { titre: 'Événements des dernières 24 h', commande: 'aws rds describe-events --source-identifier <db-id> --source-type db-instance --duration 1440 --query \'Events[].[Date,Message]\' --output text', regarder: 'Un événement au moment du problème donne souvent la réponse.' },
      ] },
      { titre: 'Ce qui tourne dans la base (PostgreSQL)', pourquoi: 'Les requêtes les plus longues sont souvent la cause.', commandes: [
        { titre: 'Requêtes en cours, les plus longues d\'abord', commande: 'psql -h <db-endpoint> -U <db-user> -d <db-name> -c "SELECT pid, now() - query_start AS duree, state, left(query, 80) AS requete FROM pg_stat_activity WHERE state <> \'idle\' ORDER BY duree DESC LIMIT 10;"', regarder: 'Une requête de plusieurs minutes, ou « idle in transaction » qui bloque.' },
        { titre: 'Connexions par application', commande: 'psql -h <db-endpoint> -U <db-user> -d <db-name> -c "SELECT usename, application_name, client_addr, count(*) FROM pg_stat_activity GROUP BY 1, 2, 3 ORDER BY 4 DESC;"', regarder: 'Quelle application consomme les connexions.' },
        { titre: 'Arrêter une requête bloquante', commande: 'psql -h <db-endpoint> -U <db-user> -d <db-name> -c "SELECT pg_cancel_backend(<pid>);"', regarder: 'Annule la requête sans couper la connexion (pg_terminate_backend coupe la connexion).' },
      ] },
    ],
    causes: [['Requête sans index', 'EXPLAIN ANALYZE puis index adapté ; Performance Insights montre les requêtes les plus coûteuses.'], ['Trop de connexions (pool × nombre de réplicas)', 'Réduis le pool ou ajoute RDS Proxy.'], ['Stockage plein', 'aws rds modify-db-instance --db-instance-identifier <db-id> --max-allocated-storage <max-go> --apply-immediately'], ['Crédits CPU épuisés (t3 / t4g)', 'Passe en mode unlimited ou à une classe m / r.']],
    outils: [['insights', '📈 Logs Insights']],
  },
  {
    id: 'lambda', icône: 'λ', titre: 'Lambda en erreur, lente ou limitée', service: 'Lambda', gravité: 'moyenne',
    symptômes: ['Erreurs ou « Task timed out »', 'Erreurs 429 / Rate exceeded (throttling)'],
    étapes: [
      { titre: 'Configuration de la fonction', pourquoi: 'Délai, mémoire et VPC expliquent la plupart des problèmes.', commandes: [
        { titre: 'Délai, mémoire, état', commande: 'aws lambda get-function-configuration --function-name <function> --query \'{runtime:Runtime,memoire:MemorySize,timeout:Timeout,etat:State,maj:LastUpdateStatus,sous_reseaux:VpcConfig.SubnetIds}\'', regarder: 'Dans un VPC (sous_reseaux non vides) : sans NAT ni point de terminaison, pas d\'accès à Internet ni aux API AWS.' },
      ] },
      { titre: 'Les erreurs', pourquoi: 'Les logs donnent le message exact.', commandes: [
        { titre: 'Erreurs des 30 dernières minutes', commande: 'aws logs tail /aws/lambda/<function> --since 30m --filter-pattern \'?ERROR ?Exception ?"Task timed out"\'', regarder: '« Task timed out after X seconds » : délai trop court ou appel externe bloqué.' },
        { titre: 'Nombre d\'erreurs', commande: métrique('AWS/Lambda', 'Errors', 'Name=FunctionName,Value=<function>'), regarder: 'À comparer à Invocations.' },
        { titre: 'Limitations (throttles)', commande: métrique('AWS/Lambda', 'Throttles', 'Name=FunctionName,Value=<function>'), regarder: 'Non nul : limite de concurrence atteinte.' },
      ] },
      { titre: 'Concurrence', pourquoi: 'Une concurrence réservée à 0 bloque tout ; la limite du compte est partagée entre les fonctions.', commandes: [
        { titre: 'Concurrence réservée', commande: 'aws lambda get-function-concurrency --function-name <function>', regarder: 'ReservedConcurrentExecutions = 0 : la fonction est désactivée.' },
        { titre: 'Limite du compte', commande: 'aws lambda get-account-settings --query AccountLimit', regarder: 'ConcurrentExecutions : limite de la région (1 000 par défaut).' },
      ] },
    ],
    causes: [['Délai trop court', 'Augmente Timeout, ou rends l\'appel lent asynchrone.'], ['Mémoire insuffisante (aussi moins de CPU)', 'Augmente MemorySize ; vérifie avec la recette « Mémoire allouée vs utilisée » de 📈 Logs Insights.'], ['Lambda dans un VPC sans NAT', 'Ajoute une passerelle NAT ou des points de terminaison VPC.'], ['Droits du rôle d\'exécution', 'AccessDenied dans les logs : outil 🔑 Règle IAM.']],
    outils: [['insights', '📈 Logs Insights'], ['iam', '🔑 Règle IAM']],
  },
  {
    id: 'ecs-taches', icône: '🐳', titre: 'ECS : tâches qui s\'arrêtent ou ne démarrent pas', service: 'ECS', gravité: 'élevée',
    symptômes: ['runningCount inférieur à desiredCount', 'Déploiement bloqué ou qui revient en arrière'],
    étapes: [
      { titre: 'Événements et déploiements du service', pourquoi: 'ECS écrit la raison des échecs dans les événements du service.', commandes: [
        { titre: 'Derniers événements', commande: 'aws ecs describe-services --cluster <cluster> --services <service> --query \'services[0].events[:8].[createdAt,message]\' --output text', regarder: '« unable to place a task », « failed ELB health checks », « (task …) has stopped ».' },
        { titre: 'Déploiements en cours', commande: 'aws ecs describe-services --cluster <cluster> --services <service> --query \'services[0].deployments[].{statut:status,etat:rolloutState,raison:rolloutStateReason,voulues:desiredCount,en_cours:runningCount,definition:taskDefinition}\' --output table', regarder: 'rolloutState FAILED : le disjoncteur de déploiement est revenu en arrière.' },
      ] },
      { titre: 'Pourquoi les tâches s\'arrêtent', pourquoi: 'stoppedReason et exitCode donnent la cause exacte.', commandes: [
        { titre: 'Dernières tâches arrêtées', commande: 'aws ecs list-tasks --cluster <cluster> --service-name <service> --desired-status STOPPED --query \'taskArns[:5]\' --output text', regarder: 'Copie un ARN pour la commande suivante.' },
        { titre: 'Raison de l\'arrêt', commande: 'aws ecs describe-tasks --cluster <cluster> --tasks <task-arn> --query \'tasks[0].{raison:stoppedReason,code:stopCode,conteneurs:containers[].{nom:name,sortie:exitCode,raison:reason}}\'', regarder: 'exitCode 137 : tuée (mémoire). CannotPullContainerError : image, ECR ou NAT. ResourceInitializationError … secrets : rôle d\'exécution ou accès à Secrets Manager / SSM.' },
      ] },
      { titre: 'Logs du conteneur', pourquoi: 'L\'application dit souvent pourquoi elle s\'arrête.', commandes: [
        { titre: 'Logs des 30 dernières minutes', commande: 'aws logs tail <log-group> --since 30m', regarder: 'Variable d\'environnement manquante, connexion à la base refusée, port déjà utilisé…' },
      ] },
      { titre: 'Relancer', pourquoi: 'Après correction, relance les tâches avec la même définition.', commandes: [
        { titre: 'Nouveau déploiement', commande: 'aws ecs update-service --cluster <cluster> --service <service> --force-new-deployment', regarder: 'Suis ensuite les événements du service.' },
      ] },
    ],
    causes: [['Mémoire insuffisante (exit 137)', 'Augmente memory dans la définition de tâche.'], ['Image introuvable ou ECR injoignable', 'Vérifie le tag ; sous-réseau privé : NAT ou points de terminaison ecr.api, ecr.dkr et s3.'], ['Secrets non lisibles', 'Le rôle d\'exécution (executionRoleArn) doit pouvoir lire Secrets Manager / SSM (et kms:Decrypt).'], ['Contrôle de santé de l\'ALB en échec', 'Voir la fiche ALB 5xx ; augmente healthCheckGracePeriodSeconds si l\'application démarre lentement.']],
    outils: [['analyse', '🧠 Analyse de logs'], ['iam', '🔑 Règle IAM']],
  },
  {
    id: 'eks-pods', icône: '☸️', titre: 'EKS : pods Pending ou en CrashLoopBackOff', service: 'EKS', gravité: 'élevée',
    symptômes: ['Pods Pending, CrashLoopBackOff, ImagePullBackOff', 'Nœuds NotReady'],
    étapes: [
      { titre: 'Repérer les pods malades', pourquoi: 'L\'état du pod oriente le diagnostic.', commandes: [
        { titre: 'Pods qui ne sont pas Running', commande: 'kubectl get pods -n <namespace> -o wide | grep -v Running', regarder: 'Pending : planification ; CrashLoopBackOff : l\'application plante ; ImagePullBackOff : image.' },
        { titre: 'Événements du pod', commande: 'kubectl describe pod <pod> -n <namespace> | tail -30', regarder: 'Insufficient cpu / memory, FailedScheduling, failed to assign an IP address, Back-off pulling image.' },
        { titre: 'Logs du conteneur avant son plantage', commande: 'kubectl logs <pod> -n <namespace> --previous --tail=100', regarder: 'La dernière erreur avant l\'arrêt ; OOMKilled dans describe = mémoire.' },
      ] },
      { titre: 'Les nœuds', pourquoi: 'Un pod Pending attend souvent de la place sur un nœud.', commandes: [
        { titre: 'État des nœuds', commande: 'kubectl get nodes -o wide', regarder: 'NotReady : problème du nœud (disque, kubelet, réseau).' },
        { titre: 'Ressources réservées sur un nœud', commande: 'kubectl describe node <node> | grep -A8 "Allocated resources"', regarder: 'Requests proches de 100 % : plus de place.' },
        { titre: 'Groupe de nœuds', commande: 'aws eks describe-nodegroup --cluster-name <cluster> --nodegroup-name <nodegroup> --query \'nodegroup.{etat:status,taille:scalingConfig,problemes:health.issues}\'', regarder: 'Taille max atteinte, ou problèmes signalés par EKS.' },
      ] },
    ],
    causes: [['Requests trop élevées ou nœuds pleins', 'Réduis les requests ou laisse Cluster Autoscaler / Karpenter ajouter des nœuds.'], ['Plus d\'adresses IP dans les sous-réseaux (VPC CNI)', 'Sous-réseaux plus grands, prefix delegation, ou CIDR secondaire.'], ['OOMKilled', 'Augmente limits.memory.'], ['Sonde liveness trop stricte', 'Augmente initialDelaySeconds / failureThreshold (outil ☸️ YAML Kubernetes).']],
    outils: [['k8s', '☸️ YAML Kubernetes'], ['analyse', '🧠 Analyse de logs']],
  },
  {
    id: 's3-403', icône: '🪣', titre: 'S3 : AccessDenied (403)', service: 'S3', gravité: 'moyenne',
    symptômes: ['An error occurred (AccessDenied) when calling the GetObject operation', 'Fichiers d\'un bucket inaccessibles pour une application'],
    étapes: [
      { titre: 'Qui appelle ?', pourquoi: 'On se trompe souvent de profil ou de rôle.', commandes: [
        { titre: 'Identité utilisée', commande: 'aws sts get-caller-identity', regarder: 'Arn : le rôle ou l\'utilisateur réellement utilisé.' },
        { titre: 'Tester l\'accès à l\'objet', commande: 'aws s3api head-object --bucket <bucket> --key <cle>', regarder: '403 sur head-object : droit manquant. 404 : l\'objet n\'existe pas (ou s3:ListBucket manque).' },
      ] },
      { titre: 'Ce que dit le bucket', pourquoi: 'Un Deny dans la politique du bucket l\'emporte sur tout Allow.', commandes: [
        { titre: 'Politique du bucket', commande: 'aws s3api get-bucket-policy --bucket <bucket> --query Policy --output text | jq .', regarder: 'Les Deny avec conditions (aws:SecureTransport, aws:SourceVpce, aws:PrincipalOrgID).' },
        { titre: 'Blocage de l\'accès public', commande: 'aws s3api get-public-access-block --bucket <bucket>', regarder: 'Normal qu\'il soit à true partout, sauf pour un vrai site public.' },
        { titre: 'Chiffrement', commande: 'aws s3api get-bucket-encryption --bucket <bucket>', regarder: 'aws:kms : il faut aussi kms:Decrypt sur la clé.' },
      ] },
      { titre: 'Simuler la décision IAM', pourquoi: 'Le simulateur dit si la politique du rôle autorise l\'action.', commandes: [
        { titre: 'Simulation pour le rôle', commande: 'aws iam simulate-principal-policy --policy-source-arn <role-arn> --action-names s3:GetObject --resource-arns arn:aws:s3:::<bucket>/<cle> --query \'EvaluationResults[].{action:EvalActionName,decision:EvalDecision}\' --output table', regarder: 'implicitDeny : aucune règle n\'autorise ; colle l\'erreur dans 🔑 Règle IAM pour obtenir la règle à ajouter.' },
      ] },
    ],
    causes: [['Règle IAM sans s3:GetObject sur arn:aws:s3:::bucket/*', 'Attention : ListBucket se donne sur le bucket, GetObject sur bucket/*.'], ['Deny explicite dans la politique du bucket', 'Ajuste la condition (HTTPS, point de terminaison VPC…).'], ['Clé KMS', 'Ajoute kms:Decrypt dans la politique du rôle et de la clé.'], ['Objet écrit par un autre compte', 'Object Ownership = BucketOwnerEnforced.'], ['SCP ou limite de permissions', 'Vérifie dans AWS Organizations.']],
    outils: [['iam', '🔑 Règle IAM'], ['analyse', '🧠 Analyse de logs']],
  },
  {
    id: 'facture', icône: '💸', titre: 'La facture AWS augmente', service: 'Coûts', gravité: 'moyenne',
    symptômes: ['Facture ou prévision plus élevée que d\'habitude', 'Alerte AWS Budgets'],
    étapes: [
      { titre: 'Quel service coûte ?', pourquoi: 'Cost Explorer répond en une commande.', commandes: [
        { titre: 'Coût d\'hier par service', commande: 'aws ce get-cost-and-usage --time-period Start=$(date -d \'-1 day\' +%F),End=$(date +%F) --granularity DAILY --metrics UnblendedCost --group-by Type=DIMENSION,Key=SERVICE --query \'ResultsByTime[0].Groups[].[Keys[0],Metrics.UnblendedCost.Amount]\' --output text | sort -t$\'\\t\' -k2 -nr | head -15', regarder: 'Compare avec la même commande sur une semaine plus tôt.' },
        { titre: 'Détail d\'un service par type d\'usage', commande: 'aws ce get-cost-and-usage --time-period Start=$(date -d \'-7 days\' +%F),End=$(date +%F) --granularity DAILY --metrics UnblendedCost --filter \'{"Dimensions":{"Key":"SERVICE","Values":["<service-ce>"]}}\' --group-by Type=DIMENSION,Key=USAGE_TYPE --output json', regarder: '<service-ce> : nom exact vu dans la commande précédente, ex. « EC2 - Other ». NatGateway-Bytes, DataTransfer-Out, EBS:VolumeUsage…' },
      ] },
      { titre: 'Chasser le gaspillage', pourquoi: 'Ces ressources coûtent sans servir.', commandes: [
        { titre: 'Volumes EBS non attachés', commande: 'aws ec2 describe-volumes --filters Name=status,Values=available --query \'Volumes[].{id:VolumeId,go:Size,type:VolumeType,cree:CreateTime}\' --output table', regarder: 'Supprime-les après un instantané si besoin.' },
        { titre: 'IP élastiques libres', commande: 'aws ec2 describe-addresses --query \'Addresses[?AssociationId==null].[PublicIp,AllocationId]\' --output text', regarder: 'Toute IPv4 publique est facturée, encore plus inutilisée.' },
        { titre: 'Groupes de logs sans durée de conservation', commande: 'aws logs describe-log-groups --query \'logGroups[?retentionInDays==null].[logGroupName,storedBytes]\' --output text', regarder: 'Conservés pour toujours par défaut.' },
        { titre: 'Instantanés de plus de 90 jours', commande: 'aws ec2 describe-snapshots --owner-ids self --query "Snapshots[?StartTime<=\'$(date -d \'-90 days\' +%F)\'].[SnapshotId,VolumeSize,StartTime]" --output text', regarder: 'Garde ceux qu\'une politique de sauvegarde exige.' },
      ] },
      { titre: 'Corriger', pourquoi: 'Deux corrections rapides et sans risque.', commandes: [
        { titre: 'Conserver les logs 30 jours', commande: 'aws logs put-retention-policy --log-group-name <log-group> --retention-in-days 30', regarder: 'Les logs plus anciens sont supprimés.' },
        { titre: 'Passer un volume en gp3', commande: 'aws ec2 modify-volume --volume-id <volume-id> --volume-type gp3', regarder: 'Sans arrêt de l\'instance ; environ 20 % moins cher que gp2.' },
      ] },
    ],
    causes: [['Trafic par la passerelle NAT', 'Points de terminaison VPC (gateway) pour S3 et DynamoDB, gratuits.'], ['Logs CloudWatch sans conservation', 'put-retention-policy sur chaque groupe.'], ['Instances ou bases oubliées', 'Tags Owner / Env obligatoires et revue mensuelle.'], ['Transfert de données sortant', 'CloudFront devant S3 / ALB, compression.']],
    outils: [['analyse', '🧠 Analyse de logs']],
  },
  {
    id: 'prive-internet', icône: '🌐', titre: 'Une instance privée n\'accède pas à Internet', service: 'VPC', gravité: 'moyenne',
    symptômes: ['apt / yum / pip / docker pull qui expirent', 'Appels à des API externes en timeout'],
    étapes: [
      { titre: 'La route par défaut', pourquoi: 'Un sous-réseau privé sort par une passerelle NAT (0.0.0.0/0 → nat-…).', commandes: [
        { titre: 'Routes du sous-réseau', commande: 'aws ec2 describe-route-tables --filters Name=association.subnet-id,Values=<subnet-id> --query \'RouteTables[].Routes[].[DestinationCidrBlock,GatewayId,NatGatewayId,State]\' --output table', regarder: 'Vide : le sous-réseau utilise la table principale (filtre Name=association.main,Values=true). Pas de 0.0.0.0/0 → nat- : pas de sortie.' },
        { titre: 'État de la passerelle NAT', commande: 'aws ec2 describe-nat-gateways --nat-gateway-ids <nat-id> --query \'NatGateways[].{etat:State,sous_reseau:SubnetId,ip:NatGatewayAddresses[0].PublicIp}\' --output table', regarder: 'La NAT doit être dans un sous-réseau PUBLIC (route vers igw-).' },
      ] },
      { titre: 'Les règles réseau', pourquoi: 'Le retour de la réponse doit aussi être autorisé par la NACL (ports éphémères).', commandes: [
        { titre: 'NACL du sous-réseau', commande: 'aws ec2 describe-network-acls --filters Name=association.subnet-id,Values=<subnet-id>', regarder: 'Colle le résultat (avec groupes et interfaces) dans 🛡️ Réseau AWS.' },
      ] },
      { titre: 'Tester depuis l\'instance (Session Manager)', pourquoi: 'Sépare le DNS de la connexion.', commandes: [
        { titre: 'Résolution DNS', commande: 'dig +short aws.amazon.com', regarder: 'Vide : DNS du VPC (enableDnsSupport) ou /etc/resolv.conf.' },
        { titre: 'Connexion HTTPS', commande: 'curl -sS -m 5 -o /dev/null -w \'%{http_code}\\n\' https://aws.amazon.com', regarder: 'Timeout : route, NAT, NACL ou groupe de sécurité en sortie.' },
      ] },
    ],
    causes: [['Pas de route 0.0.0.0/0 vers une NAT', 'Ajoute-la à la table du sous-réseau.'], ['NAT placée dans un sous-réseau privé', 'Recrée-la dans un sous-réseau public.'], ['NACL sans retour sur 1024-65535', 'Règle d\'entrée ALLOW 1024-65535 depuis 0.0.0.0/0.'], ['Groupe de sécurité qui restreint la sortie', 'Autorise 443 en sortie.']],
    outils: [['reseau', '🛡️ Réseau AWS'], ['cidr', '🌐 CIDR']],
  },
  {
    id: 'certificat', icône: '🔒', titre: 'HTTPS : certificat expiré ou invalide', service: 'ACM', gravité: 'élevée',
    symptômes: ['Le navigateur affiche « Votre connexion n\'est pas privée »', 'Erreurs x509 / certificate has expired dans les logs'],
    étapes: [
      { titre: 'Ce que présente le site', pourquoi: 'Vérifie le certificat réellement servi.', commandes: [
        { titre: 'Certificat du site', commande: 'echo | openssl s_client -connect <domaine>:443 -servername <domaine> 2>/dev/null | openssl x509 -noout -subject -issuer -dates -ext subjectAltName', regarder: 'notAfter dépassé ; le nom absent de subjectAltName.' },
      ] },
      { titre: 'Le certificat dans ACM', pourquoi: 'ACM renouvelle seul s\'il peut encore valider le domaine.', commandes: [
        { titre: 'État et renouvellement', commande: 'aws acm describe-certificate --certificate-arn <cert-arn> --query \'Certificate.{etat:Status,expire:NotAfter,renouvellement:RenewalSummary.RenewalStatus,eligible:RenewalEligibility,type:Type}\' --output table', regarder: 'renouvellement PENDING_VALIDATION : l\'enregistrement DNS de validation manque. Type IMPORTED : pas de renouvellement automatique.' },
        { titre: 'Enregistrement DNS de validation attendu', commande: 'aws acm describe-certificate --certificate-arn <cert-arn> --query \'Certificate.DomainValidationOptions[].ResourceRecord\' --output table', regarder: 'Ce CNAME doit exister dans ta zone DNS.' },
        { titre: 'Certificats et dates d\'expiration', commande: 'aws acm list-certificates --certificate-statuses ISSUED EXPIRED --query \'CertificateSummaryList[].[DomainName,NotAfter,Status]\' --output table', regarder: 'Repère ceux qui expirent bientôt.' },
      ] },
    ],
    causes: [['CNAME de validation supprimé', 'Recrée-le : ACM renouvellera.'], ['Certificat importé', 'Remplace-le par un certificat ACM, ou réimporte le nouveau.'], ['Mauvais certificat sur l\'écouteur', 'aws elbv2 describe-listeners --load-balancer-arn <alb-arn>'], ['Nom absent du certificat', 'Nouveau certificat avec le bon nom (ou *.domaine).']],
    outils: [['dns', '🌍 DNS (dig)']],
  },
  {
    id: 'dns', icône: '🌍', titre: 'Un nom de domaine ne résout pas', service: 'Route 53', gravité: 'moyenne',
    symptômes: ['NXDOMAIN ou SERVFAIL', 'Le nom marche chez certains et pas chez d\'autres'],
    étapes: [
      { titre: 'Interroger le DNS', pourquoi: 'Compare ton résolveur et un résolveur public.', commandes: [
        { titre: 'Réponse courte', commande: 'dig +short <domaine>', regarder: 'Vide : pas d\'enregistrement ou NXDOMAIN ; colle la sortie complète dans 🌍 DNS (dig).' },
        { titre: 'Via un résolveur public', commande: 'dig <domaine> @1.1.1.1', regarder: 'Différent de chez toi : cache (TTL) ou zone privée.' },
      ] },
      { titre: 'La délégation', pourquoi: 'Les serveurs NS déclarés chez le registrar doivent être ceux de la zone Route 53.', commandes: [
        { titre: 'NS vus sur Internet', commande: 'dig NS <domaine-racine> +short', regarder: 'À comparer à la commande suivante.' },
        { titre: 'NS de la zone Route 53', commande: 'aws route53 get-hosted-zone --id <zone-id> --query DelegationSet.NameServers', regarder: 'Différents : mets à jour les NS chez le registrar.' },
      ] },
      { titre: 'L\'enregistrement dans Route 53', pourquoi: 'Vérifie qu\'il existe et ce que Route 53 répond.', commandes: [
        { titre: 'Enregistrements du nom', commande: 'aws route53 list-resource-record-sets --hosted-zone-id <zone-id> --query "ResourceRecordSets[?Name==\'<domaine>.\']"', regarder: 'Alias vers un ALB / CloudFront supprimé : plus de réponse.' },
        { titre: 'Réponse de Route 53', commande: 'aws route53 test-dns-answer --hosted-zone-id <zone-id> --record-name <domaine> --record-type A', regarder: 'ResponseCode NOERROR et la bonne adresse.' },
      ] },
    ],
    causes: [['NS du registrar différents de la zone', 'Corrige la délégation chez le registrar.'], ['Enregistrement absent ou dans une zone privée', 'Crée-le dans la bonne zone (publique).'], ['TTL long après un changement', 'Attends la fin du TTL, baisse-le avant les migrations.']],
    outils: [['dns', '🌍 DNS (dig)']],
  },
  {
    id: 'disque-plein', icône: '💽', titre: 'Disque EBS plein', service: 'EC2', gravité: 'moyenne',
    symptômes: ['« No space left on device »', 'Application ou base qui n\'écrit plus'],
    étapes: [
      { titre: 'Ce qui occupe la place (sur l\'instance)', pourquoi: 'Trouve le dossier qui grossit.', commandes: [
        { titre: 'Espace par système de fichiers', commande: 'df -h', regarder: 'Le point de montage à 100 %.' },
        { titre: 'Les plus gros dossiers', commande: 'sudo du -xh / --max-depth=2 2>/dev/null | sort -h | tail -15', regarder: 'Souvent /var/log, /var/lib/docker, /tmp.' },
        { titre: 'Inodes', commande: 'df -i', regarder: '100 % d\'inodes : des millions de petits fichiers.' },
      ] },
      { titre: 'Libérer de la place', pourquoi: 'Nettoyage rapide et sûr d\'abord.', commandes: [
        { titre: 'Réduire le journal système', commande: 'sudo journalctl --vacuum-size=200M', regarder: 'Garde 200 Mo de journaux.' },
        { titre: 'Nettoyer Docker', commande: 'sudo docker system prune -af', regarder: 'Supprime images et conteneurs arrêtés : ne garde que ce qui tourne.' },
      ] },
      { titre: 'Agrandir le volume (sans arrêt)', pourquoi: 'EBS s\'agrandit à chaud, puis on étend la partition.', commandes: [
        { titre: 'Volumes de l\'instance', commande: 'aws ec2 describe-volumes --filters Name=attachment.instance-id,Values=<instance-id> --query \'Volumes[].{id:VolumeId,go:Size,type:VolumeType,peripherique:Attachments[0].Device}\' --output table', regarder: 'Repère le volume concerné.' },
        { titre: 'Agrandir', commande: 'aws ec2 modify-volume --volume-id <volume-id> --size <taille-go>', regarder: 'Une seule modification toutes les 6 heures par volume.' },
        { titre: 'Étendre la partition et le système de fichiers', commande: 'lsblk && sudo growpart /dev/nvme0n1 1 && (sudo resize2fs /dev/nvme0n1p1 || sudo xfs_growfs -d /)', regarder: 'Adapte le nom du disque à ce qu\'affiche lsblk ; resize2fs pour ext4, xfs_growfs pour XFS.' },
      ] },
    ],
    causes: [['Logs sans rotation', 'logrotate, et envoi vers CloudWatch avec conservation.'], ['Images Docker accumulées', 'docker image prune planifié.'], ['Volume trop petit', 'Alarme CloudWatch (agent) sur disk_used_percent.']],
    outils: [['cron', '⏰ Cron']],
  },
]

export const toutesCommandes = f => f.étapes.flatMap(e => e.commandes.map(c => ({ ...c, étape: e.titre })))
export const variablesFiche = (f, variablesDe) => [...new Set(toutesCommandes(f).flatMap(c => variablesDe(c.commande)))]
