#!/usr/bin/env bash
# One-time cluster setup: creates the namespace, pulls the RDS connection string
# out of Secrets Manager into a Kubernetes Secret, applies the manifests and
# waits for the migration Job.
#
#   AWS_REGION=us-east-1 DB_SECRET_ID=edks/database deploy/aws/bootstrap.sh
set -euo pipefail

region="${AWS_REGION:-us-east-1}"
secret="${DB_SECRET_ID:-edks/database}"

dsn=$(aws secretsmanager get-secret-value \
        --secret-id "$secret" --region "$region" \
        --query SecretString --output text)

kubectl create namespace edks --dry-run=client -o yaml | kubectl apply -f -

# --dry-run | apply keeps this idempotent and keeps the DSN off the shell history
# and out of the manifests.
kubectl create secret generic edks-db \
  --namespace edks \
  --from-literal=DATABASE_URL="$dsn" \
  --dry-run=client -o yaml | kubectl apply -f -

kubectl apply -k deploy/k8s/overlays/aws

kubectl wait --namespace edks --for=condition=complete job/migrate --timeout=300s
kubectl rollout status --namespace edks deployment/api --timeout=600s
kubectl rollout status --namespace edks deployment/web --timeout=300s

echo
echo "ALB address (may take a minute to provision):"
kubectl get ingress web --namespace edks -o jsonpath='{.status.loadBalancer.ingress[0].hostname}'
echo
