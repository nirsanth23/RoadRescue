#!/usr/bin/env bash
set -euo pipefail

# Secure out-of-band administrator provisioning script for RoadRescue.
# Public APIs and registration screens never permit creating ADMIN accounts.
# Usage:
#   ADMIN_EMAIL=admin@roadrescue.local ADMIN_FULL_NAME="Platform Admin" \
#   KEYCLOAK_ADMIN=kc_admin KEYCLOAK_ADMIN_PASSWORD=... \
#   ./scripts/provision-admin.sh

ADMIN_EMAIL="${ADMIN_EMAIL:?ADMIN_EMAIL is required}"
ADMIN_FULL_NAME="${ADMIN_FULL_NAME:?ADMIN_FULL_NAME is required}"
ADMIN_PASSWORD="${ADMIN_PASSWORD:-}"

if [ -z "${ADMIN_PASSWORD}" ]; then
  read -r -s -p "Enter initial password for admin (${ADMIN_EMAIL}): " ADMIN_PASSWORD
  echo
fi

if [ "${#ADMIN_PASSWORD}" -lt 12 ]; then
  echo "Admin password must be at least 12 characters." >&2
  exit 1
fi

KC_CONTAINER="${KEYCLOAK_CONTAINER:-roadrescue-keycloak}"
KC_ADMIN_USER="${KEYCLOAK_ADMIN:?KEYCLOAK_ADMIN is required}"
KC_ADMIN_PASS="${KEYCLOAK_ADMIN_PASSWORD:?KEYCLOAK_ADMIN_PASSWORD is required}"
REALM="${KEYCLOAK_REALM:-roadrescue}"
KCADM="/opt/keycloak/bin/kcadm.sh"

FIRST_NAME="${ADMIN_FULL_NAME%% *}"
LAST_NAME="${ADMIN_FULL_NAME#* }"
if [ "${LAST_NAME}" = "${ADMIN_FULL_NAME}" ]; then
  LAST_NAME="Admin"
fi

docker exec -e KCADM_USER="${KC_ADMIN_USER}" -e KCADM_PASS="${KC_ADMIN_PASS}" \
  -e TARGET_EMAIL="${ADMIN_EMAIL}" -e TARGET_PASS="${ADMIN_PASSWORD}" \
  -e TARGET_FIRST="${FIRST_NAME}" -e TARGET_LAST="${LAST_NAME}" \
  "${KC_CONTAINER}" /bin/bash -euo pipefail -c '
    /opt/keycloak/bin/kcadm.sh config credentials \
      --server http://127.0.0.1:8080 \
      --realm master \
      --user "${KCADM_USER}" \
      --password "${KCADM_PASS}" >/dev/null

    USER_ID=$(/opt/keycloak/bin/kcadm.sh get users -r "'"${REALM}"'" -q "email=${TARGET_EMAIL}" -q exact=true --fields id --format csv --noquotes | head -n 1 || true)
    if [ -z "${USER_ID}" ]; then
      USER_ID=$(/opt/keycloak/bin/kcadm.sh create users -r "'"${REALM}"'" -i \
        -s "username=${TARGET_EMAIL}" \
        -s "email=${TARGET_EMAIL}" \
        -s "firstName=${TARGET_FIRST}" \
        -s "lastName=${TARGET_LAST}" \
        -s enabled=true \
        -s emailVerified=true)
    fi

    /opt/keycloak/bin/kcadm.sh set-password -r "'"${REALM}"'" --userid "${USER_ID}" --new-password "${TARGET_PASS}"
    /opt/keycloak/bin/kcadm.sh add-roles -r "'"${REALM}"'" --uid "${USER_ID}" --rolename ADMIN
    echo "Provisioned ADMIN user in Keycloak with subject: ${USER_ID}"
  '
