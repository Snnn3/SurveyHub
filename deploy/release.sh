#!/usr/bin/env bash
set -euo pipefail

# Shared Cloud Run release path for deploy/deploy.sh and GitHub Actions.
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
source "$SCRIPT_DIR/validate-resources.sh"
DRY_RUN="${DRY_RUN:-0}"
ROLLBACK="${ROLLBACK:-false}"
CANDIDATE_TAG="${CANDIDATE_TAG:-}"

run_cmd() {
  if [[ "$DRY_RUN" == 1 ]]; then
    printf '[DRY_RUN] '
  else
    printf '+ '
  fi
  printf '%q ' "$@"
  printf '\n'
  if [[ "$DRY_RUN" != 1 ]]; then
    "$@"
  fi
}

release_main() {
  : "${PROJECT_ID:?Required}" "${REGION:?Required}" "${TEAM_PREFIX:?Required}" "${IMAGE_TAG:?Required}"
  [[ "$DRY_RUN" == 0 || "$DRY_RUN" == 1 ]] || { echo 'DRY_RUN must be 0 or 1.' >&2; return 1; }
  [[ "$ROLLBACK" == true || "$ROLLBACK" == false ]] || { echo 'Invalid rollback mode.' >&2; return 1; }
  [[ "$IMAGE_TAG" =~ ^[0-9a-f]{40}$ ]] || { echo 'Use a full commit SHA.' >&2; return 1; }

  IMAGE_BASE="$REGION-docker.pkg.dev/$PROJECT_ID/$ARTIFACT_REPOSITORY/$IMAGE_NAME"
  IMAGE_URI="$IMAGE_BASE:$IMAGE_TAG"
  if [[ "$DRY_RUN" == 1 ]]; then
    run_cmd gcloud artifacts docker images describe "$IMAGE_URI" --project "$PROJECT_ID" --format='value(image_summary.fully_qualified_digest)'
    DIGEST_IMAGE="$IMAGE_BASE@sha256:<resolved-at-deploy>"
  else
    DIGEST_IMAGE="$(gcloud artifacts docker images describe "$IMAGE_URI" --project "$PROJECT_ID" --format='value(image_summary.fully_qualified_digest)')"
    [[ "$DIGEST_IMAGE" == "$IMAGE_BASE@sha256:"* ]] || { echo 'Image digest not found.' >&2; return 1; }
  fi

  if [[ "$ROLLBACK" == false ]]; then
    assert_portal_config jobs "$MIGRATION_JOB_NAME"
  fi
  assert_portal_config services "$SERVICE_NAME"

  if [[ "$ROLLBACK" == false ]]; then
    # 10. Create/Update & Execute Cloud Run Job for Migration
    run_cmd gcloud run jobs update "$MIGRATION_JOB_NAME" \
      --image "$DIGEST_IMAGE" \
      --remove-env-vars DATABASE_URL \
      --update-secrets "DATABASE_URL=$DATABASE_URL_SECRET:latest" \
      --command npm \
      --args run,db:migrate:deploy \
      --project "$PROJECT_ID" --region "$REGION" --quiet
    if ! run_cmd gcloud run jobs execute "$MIGRATION_JOB_NAME" \
      --wait --project "$PROJECT_ID" --region "$REGION" --quiet; then
      printf '%s\n' "ERROR: Cloud Run migration job '$MIGRATION_JOB_NAME' failed. Aborting service deployment." >&2
      printf '%s\n' "View job logs with:" >&2
      printf '%s\n' "  gcloud logging read \"resource.type=cloud_run_job AND resource.labels.job_name=$MIGRATION_JOB_NAME\" --project \"$PROJECT_ID\" --limit 50 --format=\"value(textPayload)\"" >&2
      return 1
    fi
  else
    echo 'Rollback requested; switching the service image without running migrations.'
  fi

  # 11. Deploy Cloud Run Service
  if [[ "$ROLLBACK" == true ]]; then
    run_cmd gcloud run services update "$SERVICE_NAME" \
      --image "$DIGEST_IMAGE" \
      --project "$PROJECT_ID" --region "$REGION" --quiet
  else
    run_cmd gcloud run services update "$SERVICE_NAME" \
      --image "$DIGEST_IMAGE" \
      --remove-env-vars DATABASE_URL,JWT_SECRET \
      --update-secrets "DATABASE_URL=$DATABASE_URL_SECRET:latest,JWT_SECRET=$JWT_SECRET_NAME:latest" \
      --update-env-vars NODE_ENV=production \
      --port 4000 \
      --project "$PROJECT_ID" --region "$REGION" --quiet
  fi
  run_cmd gcloud run services update-traffic "$SERVICE_NAME" \
    --to-latest --project "$PROJECT_ID" --region "$REGION" --quiet

  if [[ "$DRY_RUN" == 1 ]]; then
    run_cmd gcloud run services describe "$SERVICE_NAME" --project "$PROJECT_ID" --region "$REGION" \
      --format='value(status.url,status.latestReadyRevisionName)'
    SERVICE_URL="https://$SERVICE_NAME-<hash>-as.a.run.app"
    DEPLOYED_REVISION='<dry-run>'
  else
    IFS=$'\t' read -r SERVICE_URL DEPLOYED_REVISION < <(
      gcloud run services describe "$SERVICE_NAME" --project "$PROJECT_ID" --region "$REGION" \
        --format='value(status.url,status.latestReadyRevisionName)'
    )
    [[ -n "$SERVICE_URL" && -n "$DEPLOYED_REVISION" ]] || { echo 'Cloud Run did not return a ready revision.' >&2; return 1; }
  fi

  echo "Service URL: $SERVICE_URL"
  echo "Deployed revision: $DEPLOYED_REVISION"
  if [[ -n "${GITHUB_ENV:-}" ]]; then
    printf 'SERVICE_URL=%s\nDEPLOYED_IMAGE=%s\nDEPLOYED_REVISION=%s\n' \
      "$SERVICE_URL" "$DIGEST_IMAGE" "$DEPLOYED_REVISION" >> "$GITHUB_ENV"
  fi
}

redeploy_candidate() {
  : "${PROJECT_ID:?Required}" "${REGION:?Required}" "${TEAM_PREFIX:?Required}" "${IMAGE_TAG:?Required}" "${CANDIDATE_TAG:?Required}"
  [[ "$DRY_RUN" == 0 || "$DRY_RUN" == 1 ]] || { echo 'DRY_RUN must be 0 or 1.' >&2; return 1; }
  [[ "$ROLLBACK" == false ]] || { echo 'Candidate redeploy and rollback modes cannot be combined.' >&2; return 1; }
  [[ "$IMAGE_TAG" =~ ^[0-9a-f]{40}$ ]] || { echo 'Use a full commit SHA.' >&2; return 1; }
  [[ "$CANDIDATE_TAG" =~ ^[a-z]([a-z0-9-]{0,61}[a-z0-9])?$ ]] || {
    echo 'Candidate tag must be 1–63 lowercase letters, digits, or hyphens, start with a letter, and end with a letter or digit.' >&2
    return 1
  }

  IMAGE_BASE="$REGION-docker.pkg.dev/$PROJECT_ID/$ARTIFACT_REPOSITORY/$IMAGE_NAME"
  IMAGE_URI="$IMAGE_BASE:$IMAGE_TAG"
  REVISION_SUFFIX="uat-$(date -u +'%y%m%d%H%M%S')-${RANDOM}"
  if [[ "$DRY_RUN" == 1 ]]; then
    run_cmd gcloud artifacts docker images describe "$IMAGE_URI" --project "$PROJECT_ID" --format='value(image_summary.fully_qualified_digest)'
    DIGEST_IMAGE="$IMAGE_BASE@sha256:<resolved-at-deploy>"
    assert_portal_config services "$SERVICE_NAME"
    OLD_REVISION='<read-from-current-service>'
    MAIN_TRAFFIC_BEFORE='<read-from-current-service>'
    MAIN_TRAFFIC_AFTER='<unchanged-by-no-traffic>'
    DEPLOYED_REVISION='<created-by-cloud-run>'
    CANDIDATE_PERCENT=0
    DEPLOYED_REVISION_IMAGE="$DIGEST_IMAGE"
    SERVICE_URL="https://$CANDIDATE_TAG---$SERVICE_NAME-<hash>-as.a.run.app"
    DEPLOYED_AT_UTC='<set-at-deploy>'
    run_cmd gcloud run services update "$SERVICE_NAME" \
      --image "$DIGEST_IMAGE" --revision-suffix "$REVISION_SUFFIX" \
      --no-traffic --tag "$CANDIDATE_TAG" \
      --project "$PROJECT_ID" --region "$REGION" --quiet
  else
    DIGEST_IMAGE="$(gcloud artifacts docker images describe "$IMAGE_URI" --project "$PROJECT_ID" --format='value(image_summary.fully_qualified_digest)')"
    [[ "$DIGEST_IMAGE" == "$IMAGE_BASE@sha256:"* ]] || { echo 'Image digest not found.' >&2; return 1; }

    SERVICE_BEFORE="$(gcloud run services describe "$SERVICE_NAME" --project "$PROJECT_ID" --region "$REGION" --format=json)"
    assert_portal_config services "$SERVICE_NAME" "$SERVICE_BEFORE"
    BEFORE_DATA="$(printf '%s' "$SERVICE_BEFORE" | python3 -c '
import json, sys
service = json.load(sys.stdin)
status = service.get("status", {})
tag = sys.argv[1]
traffic = status.get("traffic", [])
targets = []
for target in traffic:
    if target.get("tag"):
        continue
    revision = target.get("revisionName")
    if not revision and target.get("latestRevision"):
        revision = status.get("latestReadyRevisionName")
    targets.append({"revision": revision, "percent": target.get("percent", 0) or 0})
targets.sort(key=lambda item: (item["revision"] or "", item["percent"]))
tag_exists = any(target.get("tag") == tag for target in traffic)
print(chr(9).join((status.get("latestReadyRevisionName", ""), json.dumps(targets, separators=(",", ":")), str(tag_exists).lower())))
' "$CANDIDATE_TAG")"
    IFS=$'\t' read -r OLD_REVISION MAIN_TRAFFIC_BEFORE TAG_IN_USE <<< "$BEFORE_DATA"
    [[ -n "$OLD_REVISION" ]] || { echo 'Cloud Run has no ready revision to record before redeploy.' >&2; return 1; }
    [[ "$TAG_IN_USE" == false ]] || { echo "Candidate tag '$CANDIDATE_TAG' is already assigned on this service; choose a new tag." >&2; return 1; }

    run_cmd gcloud run services update "$SERVICE_NAME" \
      --image "$DIGEST_IMAGE" --revision-suffix "$REVISION_SUFFIX" \
      --no-traffic --tag "$CANDIDATE_TAG" \
      --project "$PROJECT_ID" --region "$REGION" --quiet

    SERVICE_AFTER="$(gcloud run services describe "$SERVICE_NAME" --project "$PROJECT_ID" --region "$REGION" --format=json)"
    assert_portal_config services "$SERVICE_NAME" "$SERVICE_AFTER"
    AFTER_DATA="$(printf '%s' "$SERVICE_AFTER" | python3 -c '
import json, sys
service = json.load(sys.stdin)
status = service.get("status", {})
tag = sys.argv[1]
traffic = status.get("traffic", [])
targets = []
for target in traffic:
    if target.get("tag"):
        continue
    revision = target.get("revisionName")
    if not revision and target.get("latestRevision"):
        revision = status.get("latestReadyRevisionName")
    targets.append({"revision": revision, "percent": target.get("percent", 0) or 0})
targets.sort(key=lambda item: (item["revision"] or "", item["percent"]))
candidate = next((target for target in traffic if target.get("tag") == tag), {})
print(chr(9).join((candidate.get("revisionName", ""), candidate.get("url", ""), str(candidate.get("percent", 0) or 0), json.dumps(targets, separators=(",", ":")))))
' "$CANDIDATE_TAG")"
    IFS=$'\t' read -r DEPLOYED_REVISION SERVICE_URL CANDIDATE_PERCENT MAIN_TRAFFIC_AFTER <<< "$AFTER_DATA"
    DEPLOYED_AT_UTC="$(date -u +'%Y-%m-%dT%H:%M:%SZ')"
    REVISION_CONFIG="$(gcloud run revisions describe "$DEPLOYED_REVISION" --project "$PROJECT_ID" --region "$REGION" --format=json || true)"
    DEPLOYED_REVISION_IMAGE="$(printf '%s' "$REVISION_CONFIG" | python3 -c '
import json, sys
revision = json.load(sys.stdin)
containers = revision.get("spec", {}).get("containers") or revision.get("containers") or revision.get("template", {}).get("containers") or revision.get("spec", {}).get("template", {}).get("spec", {}).get("containers") or []
print(containers[0].get("image", "") if containers else "")
' || true)"

    if [[ -n "${GITHUB_ENV:-}" ]]; then
      {
        printf 'OLD_REVISION=%s\n' "$OLD_REVISION"
        printf 'DEPLOYED_REVISION=%s\n' "$DEPLOYED_REVISION"
        printf 'SERVICE_URL=%s\n' "$SERVICE_URL"
        printf 'DEPLOYED_AT_UTC=%s\n' "$DEPLOYED_AT_UTC"
        printf 'MAIN_TRAFFIC_BEFORE=%s\n' "$MAIN_TRAFFIC_BEFORE"
        printf 'MAIN_TRAFFIC_AFTER=%s\n' "$MAIN_TRAFFIC_AFTER"
        printf 'CANDIDATE_PERCENT=%s\n' "$CANDIDATE_PERCENT"
        printf 'DEPLOYED_IMAGE=%s\n' "$DIGEST_IMAGE"
        printf 'DEPLOYED_REVISION_IMAGE=%s\n' "$DEPLOYED_REVISION_IMAGE"
        printf 'IMAGE_TAG=%s\n' "$IMAGE_TAG"
        printf 'CANDIDATE_TAG=%s\n' "$CANDIDATE_TAG"
      } >> "$GITHUB_ENV"
    fi

    [[ -n "$DEPLOYED_REVISION" && -n "$SERVICE_URL" ]] || { echo 'Cloud Run did not return the tagged candidate revision and URL.' >&2; return 1; }
    [[ "$DEPLOYED_REVISION" != "$OLD_REVISION" ]] || { echo 'Cloud Run did not create a new revision.' >&2; return 1; }
    [[ "$DEPLOYED_REVISION_IMAGE" == "$DIGEST_IMAGE" ]] || { echo 'New revision image does not match the selected immutable image digest.' >&2; return 1; }
    [[ "$CANDIDATE_PERCENT" == 0 ]] || { echo "Candidate tag reports $CANDIDATE_PERCENT% traffic; expected 0%." >&2; return 1; }
    [[ "$MAIN_TRAFFIC_BEFORE" == "$MAIN_TRAFFIC_AFTER" ]] || {
      echo 'Main traffic allocation changed during candidate redeploy; inspect the recorded service state before continuing UAT.' >&2
      return 1
    }
  fi

  echo "Image commit: $IMAGE_TAG"
  echo "Resolved image: $DIGEST_IMAGE"
  echo "Previous ready revision: $OLD_REVISION"
  echo "Candidate tag: $CANDIDATE_TAG"
  echo "Candidate revision: $DEPLOYED_REVISION"
  echo "Candidate revision image: $DEPLOYED_REVISION_IMAGE"
  echo "Candidate URL: $SERVICE_URL"
  echo "Operation time (UTC): $DEPLOYED_AT_UTC"
  echo "Main traffic before: $MAIN_TRAFFIC_BEFORE"
  echo "Main traffic after: $MAIN_TRAFFIC_AFTER"
  echo "Candidate tag traffic allocation: ${CANDIDATE_PERCENT}%"

}

if [[ "${BASH_SOURCE[0]}" == "$0" ]]; then
  if [[ -n "$CANDIDATE_TAG" ]]; then
    redeploy_candidate "$@"
  else
    release_main "$@"
  fi
fi
