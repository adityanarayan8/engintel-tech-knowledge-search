#!/usr/bin/env bash
# Builds the three images and pushes them to ECR, then points the aws overlay at
# the pushed tags. Run from the repository root.
#
#   AWS_ACCOUNT_ID=123456789012 AWS_REGION=us-east-1 deploy/aws/build-and-push.sh
set -euo pipefail

account="${AWS_ACCOUNT_ID:?set AWS_ACCOUNT_ID}"
region="${AWS_REGION:-us-east-1}"
tag="${IMAGE_TAG:-$(git rev-parse --short HEAD)}"
registry="${account}.dkr.ecr.${region}.amazonaws.com"

aws ecr get-login-password --region "$region" \
  | docker login --username AWS --password-stdin "$registry"

for repo in edks-api edks-web edks-tools; do
  aws ecr describe-repositories --repository-names "$repo" --region "$region" >/dev/null 2>&1 \
    || aws ecr create-repository --repository-name "$repo" --region "$region" >/dev/null
done

# EKS nodes are x86_64; a Mac would otherwise produce arm64 images that fail to
# start with "exec format error".
platform="${TARGET_PLATFORM:-linux/amd64}"

docker buildx build --platform "$platform" -t "$registry/edks-api:$tag"   -f api/Dockerfile api --push
docker buildx build --platform "$platform" -t "$registry/edks-web:$tag"   -f web/Dockerfile --target runtime . --push
docker buildx build --platform "$platform" -t "$registry/edks-tools:$tag" -f web/Dockerfile --target tools   . --push

cd deploy/k8s/overlays/aws
for image in edks-api edks-web edks-tools; do
  kustomize edit set image "$image=$registry/$image:$tag"
done

echo "pushed $tag to $registry and updated the aws overlay"
