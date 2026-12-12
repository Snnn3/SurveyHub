#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
DEPLOY_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
TMP_DIR="$(mktemp -d)"
trap 'rm -rf "$TMP_DIR"' EXIT

REAL_PYTHON="$(command -v python3)"
STUB_BIN="$TMP_DIR/bin"
STUB_LOG="$TMP_DIR/calls.log"
mkdir -p "$STUB_BIN"

cat >"$STUB_BIN/gcloud" <<'EOF'
#!/usr/bin/env bash
printf 'gcloud %s\n' "$*" >>"$STUB_LOG"
if [[ "$*" == *"run services describe"*--format=json* && -n "${CANDIDATE_CASE:-}" ]]; then
  python3 - <<'PY_STUB'
import json, os
from pathlib import Path

env = os.environ
case = env["CANDIDATE_CASE"]
prefix = env["TEAM_PREFIX"]
old = prefix + "-old"
revision_file = Path(env["STUB_LOG"] + ".revision")
new = revision_file.read_text() if revision_file.exists() else ""
traffic = [{"revisionName": old, "percent": 100, "tag": "live"}]
if new or case == "tag-in-use":
    traffic.append({
        "tag": env["CANDIDATE_TAG"],
        "revisionName": "" if case == "missing-revision" else new or old,
        "url": "" if case == "missing-url" else "https://candidate.example",
    })
if new and case in {"nonzero", "changed-traffic"}:
    traffic[0]["percent"] = 90
    if case == "nonzero":
        traffic.append({"revisionName": new, "percent": 10})
    else:
        traffic.append({"revisionName": prefix + "-other", "percent": 10, "tag": "canary"})
print(json.dumps({
    "status": {"latestReadyRevisionName": new or ("" if case == "missing-old" else old), "traffic": traffic},
    "portal": [f'{env["PROJECT_ID"]}:{env["REGION"]}:{prefix}-pg',
               f'{prefix}-runner@{env["PROJECT_ID"]}.iam.gserviceaccount.com'],
}))
PY_STUB
  exit
fi
case "$*" in
  *"artifacts docker images describe"*)
    echo "${REGION}-docker.pkg.dev/${PROJECT_ID}/${ARTIFACT_REPOSITORY}/${IMAGE_NAME}@sha256:$(printf 'a%.0s' {1..64})"
    ;;
  *"status.url,status.latestReadyRevisionName"*)
    printf 'https://%s.a.run.app\t%s-00001-abc\n' "$SERVICE_NAME" "$SERVICE_NAME"
    ;;
  *"run services update "*--no-traffic*)
    while [[ "$1" != --revision-suffix ]]; do shift; done
    printf '%s-%s' "$SERVICE_NAME" "$2" > "$STUB_LOG.revision"
    ;;
  *"run revisions describe"*)
    [[ "${CANDIDATE_CASE:-}" != describe-error ]] || exit 1
    digit=a
    [[ "${CANDIDATE_CASE:-}" != wrong-image ]] || digit=b
    printf '%s-docker.pkg.dev/%s/%s/%s@sha256:%s\n' "$REGION" "$PROJECT_ID" "$ARTIFACT_REPOSITORY" "$IMAGE_NAME" "$(printf '%064d' 0 | tr 0 "$digit")"
    ;;
  *"run jobs describe"*|*"run services describe"*)
    if [[ "${STUB_MISSING_CLOUDSQL:-0}" == "1" ]]; then
      echo "${TEAM_PREFIX}-runner@${PROJECT_ID}.iam.gserviceaccount.com"
    elif [[ "${STUB_MISSING_RUNTIME:-0}" == "1" ]]; then
      echo "${PROJECT_ID}:${REGION}:${TEAM_PREFIX}-pg"
    else
      echo "${PROJECT_ID}:${REGION}:${TEAM_PREFIX}-pg ${TEAM_PREFIX}-runner@${PROJECT_ID}.iam.gserviceaccount.com"
    fi
    ;;
  *"run jobs execute"*)
    if [[ "${STUB_FAIL_MIGRATE:-0}" == "1" ]]; then
      exit 1
    fi
    ;;
esac
EOF

cat >"$STUB_BIN/docker" <<'EOF'
#!/usr/bin/env bash
printf 'docker %s\n' "$*" >>"$STUB_LOG"
EOF

cat >"$STUB_BIN/python3" <<'EOF'
#!/usr/bin/env bash
if [[ "${1:-}" == - || "${1:-}" == -c ]]; then
  exec "$REAL_PYTHON" "$@"
fi
printf 'python3 %s\n' "$*" >>"$STUB_LOG"
EOF

chmod +x "$STUB_BIN/gcloud" "$STUB_BIN/docker" "$STUB_BIN/python3"

REPO_COPY="$TMP_DIR/repo"
mkdir -p "$REPO_COPY/deploy/tests"
cp "$DEPLOY_DIR/deploy.sh" "$DEPLOY_DIR/release.sh" "$DEPLOY_DIR/validate-resources.sh" "$DEPLOY_DIR/smoke_test.py" "$REPO_COPY/deploy/"
git -C "$REPO_COPY" init -b main -q
git -C "$REPO_COPY" config user.email "ci@example.com"
git -C "$REPO_COPY" config user.name "CI Test"
git -C "$REPO_COPY" add deploy/
git -C "$REPO_COPY" commit -qm "deploy test fixture"
HEAD_SHA="$(git -C "$REPO_COPY" rev-parse HEAD)"

# Team scope comes from portal configuration, not team-specific literals in scripts.
! grep -q 's7c512824' "$REPO_COPY/deploy/deploy.sh" "$REPO_COPY/deploy/validate-resources.sh"
! grep -q 's7c512824' "$DEPLOY_DIR/../.github/workflows/deploy.yml"
grep -Eq '^[[:space:]]*TEAM_PREFIX:[[:space:]]*\$\{\{[[:space:]]*vars\.TEAM_PREFIX[[:space:]]*\}\}[[:space:]]*$' \
  "$DEPLOY_DIR/../.github/workflows/deploy.yml"

BASE_ENV=(
  "PATH=$STUB_BIN:$PATH"
  "STUB_LOG=$STUB_LOG"
  "REAL_PYTHON=$REAL_PYTHON"
  "PROJECT_ID=cpe-se-course-2026"
  "REGION=asia-southeast1"
  "TEAM_PREFIX=s7c512824"
  "ARTIFACT_REPOSITORY=s7c512824"
  "IMAGE_NAME=s7c512824"
  "SERVICE_NAME=s7c512824"
  "MIGRATION_JOB_NAME=s7c512824-migrate"
  "DATABASE_URL_SECRET=s7c512824-database-url"
  "JWT_SECRET_NAME=s7c512824-app-secret-1"
  "WIF_SERVICE_ACCOUNT=s7c512824-deployer@cpe-se-course-2026.iam.gserviceaccount.com"
)

assert_fails() {
  local label="$1"
  shift
  if "$@" >/dev/null 2>&1; then
    echo "FAIL ($label): expected failure, got success" >&2
    exit 1
  fi
}

# Real manual deploys reject stale image tags and dirty checkouts before calling external tools.
: >"$STUB_LOG"
OTHER_SHA="0000000000000000000000000000000000000000"
assert_fails "mismatched IMAGE_TAG" \
  env "${BASE_ENV[@]}" DRY_RUN=0 IMAGE_TAG="$OTHER_SHA" bash "$REPO_COPY/deploy/deploy.sh"
[[ ! -s "$STUB_LOG" ]] || { echo "FAIL (mismatched IMAGE_TAG): stubs were called" >&2; exit 1; }
touch "$REPO_COPY/untracked.txt"
assert_fails "dirty checkout" \
  env "${BASE_ENV[@]}" DRY_RUN=0 IMAGE_TAG="$HEAD_SHA" bash "$REPO_COPY/deploy/deploy.sh"
rm -f "$REPO_COPY/untracked.txt"
[[ ! -s "$STUB_LOG" ]] || { echo "FAIL (dirty checkout): stubs were called" >&2; exit 1; }

# Wrong-team overrides fail before any cloud command is called.
: >"$STUB_LOG"
assert_fails "out-of-team service" \
  env "${BASE_ENV[@]}" SERVICE_NAME=other-team bash -c 'source "$1" && exit 0' _ "$REPO_COPY/deploy/validate-resources.sh"
assert_fails "service prefix boundary" \
  env "${BASE_ENV[@]}" SERVICE_NAME=s7c512824evil bash -c 'source "$1" && exit 0' _ "$REPO_COPY/deploy/validate-resources.sh"
assert_fails "WIF identity prefix mismatch" \
  env "${BASE_ENV[@]}" WIF_SERVICE_ACCOUNT=otherteam-deployer@cpe-se-course-2026.iam.gserviceaccount.com \
  bash -c 'source "$1" && exit 0' _ "$REPO_COPY/deploy/validate-resources.sh"
env "${BASE_ENV[@]}" SERVICE_NAME=s7c512824-api bash -c 'source "$1" && exit 0' _ "$REPO_COPY/deploy/validate-resources.sh"
env PROJECT_ID=cpe-se-course-2026 REGION=asia-southeast1 TEAM_PREFIX=sample-team \
  bash -c 'source "$1" && [[ "$SERVICE_NAME" == sample-team ]]' _ "$REPO_COPY/deploy/validate-resources.sh"
assert_fails "missing team prefix" env -u TEAM_PREFIX bash "$REPO_COPY/deploy/deploy.sh"
[[ ! -s "$STUB_LOG" ]] || { echo "FAIL (resource guard): cloud command was called" >&2; exit 1; }

# A failed migration must stop before the live service is changed.
: >"$STUB_LOG"
assert_fails "failed migration stops release" \
  env "${BASE_ENV[@]}" IMAGE_TAG="$HEAD_SHA" STUB_FAIL_MIGRATE=1 bash "$REPO_COPY/deploy/release.sh"
grep -q "run jobs execute s7c512824-migrate" "$STUB_LOG"
! grep -q "run services update s7c512824" "$STUB_LOG"

# Missing portal Cloud SQL configuration stops before updating the migration job or service.
: >"$STUB_LOG"
assert_fails "missing Cloud SQL attachment stops release" \
  env "${BASE_ENV[@]}" IMAGE_TAG="$HEAD_SHA" STUB_MISSING_CLOUDSQL=1 bash "$REPO_COPY/deploy/release.sh"
grep -q "run jobs describe s7c512824-migrate" "$STUB_LOG"
! grep -q "run jobs update" "$STUB_LOG"
! grep -q "run services update s7c512824" "$STUB_LOG"

# A wrong runtime identity also stops before updating either resource.
: >"$STUB_LOG"
assert_fails "wrong runtime identity stops release" \
  env "${BASE_ENV[@]}" IMAGE_TAG="$HEAD_SHA" STUB_MISSING_RUNTIME=1 bash "$REPO_COPY/deploy/release.sh"
grep -q "run jobs describe s7c512824-migrate" "$STUB_LOG"
! grep -q "run jobs update" "$STUB_LOG"
! grep -q "run services update s7c512824" "$STUB_LOG"

# A release pins one digest, updates only the required secrets, and records its revision.
: >"$STUB_LOG"
GITHUB_ENV_FILE="$TMP_DIR/github.env"
: >"$GITHUB_ENV_FILE"
env "${BASE_ENV[@]}" IMAGE_TAG="$HEAD_SHA" GITHUB_ENV="$GITHUB_ENV_FILE" \
  bash "$REPO_COPY/deploy/release.sh" >/dev/null
grep -q -- "--args run,db:migrate:deploy" "$STUB_LOG"
grep -q -- "--remove-env-vars DATABASE_URL" "$STUB_LOG"
grep -q -- "DATABASE_URL=s7c512824-database-url:latest" "$STUB_LOG"
grep -q -- "JWT_SECRET=s7c512824-app-secret-1:latest" "$STUB_LOG"
grep -q -- "--remove-env-vars DATABASE_URL,JWT_SECRET" "$STUB_LOG"
grep -q -- "--port 4000" "$STUB_LOG"
grep -q "DEPLOYED_REVISION=s7c512824-00001-abc" "$GITHUB_ENV_FILE"
grep -q "SERVICE_URL=https://s7c512824.a.run.app" "$GITHUB_ENV_FILE"
grep -q "DEPLOYED_IMAGE=.*@sha256:" "$GITHUB_ENV_FILE"
! grep -q -- "--service-account" "$STUB_LOG"
! grep -q -- "--add-cloudsql-instances" "$STUB_LOG"
! grep -q -- "--set-cloudsql-instances" "$STUB_LOG"
MIGRATE_LINE="$(grep -n -m1 "run jobs execute" "$STUB_LOG" | cut -d: -f1)"
SERVICE_LINE="$(grep -n -m1 "run services update s7c512824" "$STUB_LOG" | cut -d: -f1)"
[[ "$MIGRATE_LINE" -lt "$SERVICE_LINE" ]]

# Rollback does not inspect or execute the migration job and only changes the service image.
: >"$STUB_LOG"
env "${BASE_ENV[@]}" IMAGE_TAG="$HEAD_SHA" ROLLBACK=true STUB_FAIL_MIGRATE=1 \
  bash "$REPO_COPY/deploy/release.sh" >/dev/null
! grep -q "run jobs" "$STUB_LOG"
grep -q "run services update s7c512824 --image .*@sha256:" "$STUB_LOG"
! grep -q -- "--update-secrets" "$STUB_LOG"
! grep -q -- "--update-env-vars" "$STUB_LOG"

# The manual entry point defaults to a dry run and never invokes cloud/Docker tools.
: >"$STUB_LOG"
DRY_RUN_OUTPUT="$(env "${BASE_ENV[@]}" bash "$REPO_COPY/deploy/deploy.sh")"
[[ ! -s "$STUB_LOG" ]] || { echo "FAIL (dry run): external command was called" >&2; exit 1; }
grep -q "\[DRY_RUN\]" <<<"$DRY_RUN_OUTPUT"
grep -q "db:migrate:deploy" <<<"$DRY_RUN_OUTPUT"
grep -q "run jobs execute s7c512824-migrate" <<<"$DRY_RUN_OUTPUT"
grep -q "run services update s7c512824" <<<"$DRY_RUN_OUTPUT"
grep -q "JWT_SECRET=s7c512824-app-secret-1:latest" <<<"$DRY_RUN_OUTPUT"
grep -q -- "--port 4000" <<<"$DRY_RUN_OUTPUT"

# A real manual run from a clean main checkout orders migration before service update and smoke-checks.
: >"$STUB_LOG"
env "${BASE_ENV[@]}" DRY_RUN=0 bash "$REPO_COPY/deploy/deploy.sh" >/dev/null
MIGRATE_LINE="$(grep -n -m1 "run jobs execute" "$STUB_LOG" | cut -d: -f1)"
SERVICE_LINE="$(grep -n -m1 "run services update s7c512824" "$STUB_LOG" | cut -d: -f1)"
[[ "$MIGRATE_LINE" -lt "$SERVICE_LINE" ]]
grep -q "docker build --platform linux/amd64" "$STUB_LOG"
grep -q "run jobs update s7c512824-migrate" "$STUB_LOG"
[[ "$(grep -c "run jobs describe s7c512824-migrate .*--format=json" "$STUB_LOG")" -eq 1 ]]
[[ "$(grep -c "run services describe s7c512824 .*--format=json" "$STUB_LOG")" -eq 1 ]]
! grep -q -- "--service-account" "$STUB_LOG"
! grep -q -- "--add-cloudsql-instances" "$STUB_LOG"
! grep -q -- "--set-cloudsql-instances" "$STUB_LOG"
grep -q "python3 .*deploy/smoke_test.py" "$STUB_LOG"

candidate_env=("${BASE_ENV[@]}" "IMAGE_TAG=$HEAD_SHA" "CANDIDATE_TAG=uat-new" "GITHUB_ENV=$GITHUB_ENV_FILE")
: >"$STUB_LOG"
assert_fails "invalid candidate tag" env "${candidate_env[@]}" CANDIDATE_TAG=Bad bash "$REPO_COPY/deploy/release.sh"
assert_fails "candidate with rollback" env "${candidate_env[@]}" ROLLBACK=true bash "$REPO_COPY/deploy/release.sh"
[[ ! -s "$STUB_LOG" ]]
for scenario in tag-in-use missing-old; do
  assert_fails "$scenario" env "${candidate_env[@]}" CANDIDATE_CASE="$scenario" bash "$REPO_COPY/deploy/release.sh"
done
! grep -q 'run services update' "$STUB_LOG"

for scenario in success missing-revision missing-url changed-traffic nonzero wrong-image describe-error; do
  rm -f "$STUB_LOG.revision"
  : >"$STUB_LOG"
  : >"$GITHUB_ENV_FILE"
  if [[ "$scenario" == success ]]; then
    env "${candidate_env[@]}" CANDIDATE_CASE="$scenario" bash "$REPO_COPY/deploy/release.sh" >/dev/null
    grep -q '^SERVICE_URL=https://candidate.example$' "$GITHUB_ENV_FILE"
    grep -q '^CANDIDATE_PERCENT=0$' "$GITHUB_ENV_FILE"
  else
    assert_fails "$scenario" env "${candidate_env[@]}" CANDIDATE_CASE="$scenario" bash "$REPO_COPY/deploy/release.sh"
  fi
  grep -Eq 'run services update .*--revision-suffix uat-.* --no-traffic --tag uat-new' "$STUB_LOG"
  ! grep -Eq 'run jobs|update-traffic|^docker' "$STUB_LOG"
  if [[ "$scenario" == missing-revision || "$scenario" == missing-url ]]; then
    ! grep -q 'run revisions describe' "$STUB_LOG"
    [[ ! -s "$GITHUB_ENV_FILE" ]]
  fi
done

: >"$STUB_LOG"
preview="$(env "${candidate_env[@]}" DRY_RUN=1 bash "$REPO_COPY/deploy/release.sh")"
[[ ! -s "$STUB_LOG" ]]
grep -q -- '--no-traffic --tag uat-new' <<<"$preview"

echo "PASS deploy safety tests"
