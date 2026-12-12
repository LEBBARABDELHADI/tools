// Chart d'exemple de l'outil Helm : un site web « boutique » (Deployment, Service, Ingress) avec ses helpers
export const EXEMPLE_CHART = `apiVersion: v2
name: boutique
description: Site web de la boutique
version: 0.1.0
appVersion: "1.27.0"`

export const EXEMPLE_VALUES = `replicaCount: 2

image:
  repository: nginx
  tag: ""            # vide : on prend appVersion du Chart.yaml
  pullPolicy: IfNotPresent

service:
  type: ClusterIP
  port: 80

env:
  LOG_LEVEL: info
  REGION: eu-west-3

resources: {}

ingress:
  enabled: true
  host: boutique.exemple.fr

nodeSelector: {}
oubliee: "jamais utilisée"`

export const EXEMPLE_TEMPLATES = `# fichier: templates/_helpers.tpl
{{- define "boutique.fullname" -}}
{{- printf "%s-%s" .Release.Name .Chart.Name | trunc 63 | trimSuffix "-" -}}
{{- end -}}

{{- define "boutique.labels" -}}
app.kubernetes.io/name: {{ .Chart.Name }}
app.kubernetes.io/instance: {{ .Release.Name }}
app.kubernetes.io/version: {{ .Chart.AppVersion | quote }}
{{- end -}}

# fichier: templates/deployment.yaml
apiVersion: apps/v1
kind: Deployment
metadata:
  name: {{ include "boutique.fullname" . }}
  labels:
    {{- include "boutique.labels" . | nindent 4 }}
spec:
  replicas: {{ .Values.replicaCount }}
  selector:
    matchLabels:
      app.kubernetes.io/name: {{ .Chart.Name }}
      app.kubernetes.io/instance: {{ .Release.Name }}
  template:
    metadata:
      labels:
        {{- include "boutique.labels" . | nindent 8 }}
    spec:
      containers:
        - name: web
          image: "{{ .Values.image.repository }}:{{ .Values.image.tag | default .Chart.AppVersion }}"
          imagePullPolicy: {{ .Values.image.pullPolicy }}
          ports:
            - name: http
              containerPort: 80
          env:
            {{- range $nom, $valeur := .Values.env }}
            - name: {{ $nom }}
              value: {{ $valeur | quote }}
            {{- end }}
          {{- with .Values.resources }}
          resources:
            {{- toYaml . | nindent 12 }}
          {{- end }}
      {{- with .Values.nodeSelector }}
      nodeSelector:
        {{- toYaml . | nindent 8 }}
      {{- end }}

# fichier: templates/service.yaml
apiVersion: v1
kind: Service
metadata:
  name: {{ include "boutique.fullname" . }}
  labels:
    {{- include "boutique.labels" . | nindent 4 }}
spec:
  type: {{ .Values.service.type }}
  selector:
    app.kubernetes.io/name: {{ .Chart.Name }}
    app.kubernetes.io/instance: {{ .Release.Name }}
  ports:
    - port: {{ .Values.service.port }}
      targetPort: http

# fichier: templates/ingress.yaml
{{- if .Values.ingress.enabled }}
apiVersion: networking.k8s.io/v1
kind: Ingress
metadata:
  name: {{ include "boutique.fullname" . }}
spec:
  rules:
    - host: {{ .Values.ingress.host | quote }}
      http:
        paths:
          - path: /
            pathType: Prefix
            backend:
              service:
                name: {{ include "boutique.fullname" . }}
                port:
                  number: {{ .Values.service.port }}
{{- end }}`
