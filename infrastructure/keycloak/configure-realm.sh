#!/usr/bin/env bash
set -euo pipefail

# Idempotently configures and reconciles the RoadRescue Keycloak realm.
# Works cleanly against both fresh databases and existing persisted Keycloak volumes.

KCADM="/opt/keycloak/bin/kcadm.sh"
KC_SERVER="${KEYCLOAK_INTERNAL_URL:-http://keycloak:8080}"
REALM="${KEYCLOAK_REALM:-roadrescue}"
ADMIN_USER="${KEYCLOAK_ADMIN:?KEYCLOAK_ADMIN is required}"
ADMIN_PASSWORD="${KEYCLOAK_ADMIN_PASSWORD:?KEYCLOAK_ADMIN_PASSWORD is required}"
BACKEND_ADMIN_CLIENT_SECRET="${KEYCLOAK_BACKEND_CLIENT_SECRET:?KEYCLOAK_BACKEND_CLIENT_SECRET is required}"
SMTP_HOST="${KEYCLOAK_SMTP_HOST:-mailpit}"
SMTP_PORT="${KEYCLOAK_SMTP_PORT:-1025}"
SMTP_FROM="${KEYCLOAK_SMTP_FROM:-no-reply@roadrescue.local}"

echo "Authenticating kcadm against ${KC_SERVER}..."
for attempt in $(seq 1 20); do
  if "${KCADM}" config credentials \
    --server "${KC_SERVER}" \
    --realm master \
    --user "${ADMIN_USER}" \
    --password "${ADMIN_PASSWORD}" >/dev/null 2>&1; then
    break
  fi
  if [ "${attempt}" -eq 20 ]; then
    echo "Failed to authenticate with Keycloak Admin API." >&2
    exit 1
  fi
  sleep 2
done

if ! "${KCADM}" get "realms/${REALM}" >/dev/null 2>&1; then
  echo "Creating realm ${REALM}..."
  "${KCADM}" create realms -s "realm=${REALM}" -s enabled=true
fi

echo "Updating realm ${REALM} authentication, theme and SMTP settings..."
"${KCADM}" update "realms/${REALM}" \
  -s displayName="RoadRescue" \
  -s enabled=true \
  -s sslRequired="external" \
  -s registrationAllowed=true \
  -s registrationEmailAsUsername=true \
  -s loginWithEmailAllowed=true \
  -s duplicateEmailsAllowed=false \
  -s resetPasswordAllowed=true \
  -s verifyEmail=true \
  -s editUsernameAllowed=false \
  -s bruteForceProtected=true \
  -s loginTheme="roadrescue" \
  -s 'smtpServer.host="'"${SMTP_HOST}"'"' \
  -s 'smtpServer.port="'"${SMTP_PORT}"'"' \
  -s 'smtpServer.from="'"${SMTP_FROM}"'"' \
  -s 'smtpServer.fromDisplayName="RoadRescue"' \
  -s 'smtpServer.ssl="false"' \
  -s 'smtpServer.starttls="false"' \
  -s 'smtpServer.auth="false"'

echo "Ensuring required realm roles exist..."
ensure_role() {
  local role_name="$1"
  local description="$2"
  if ! "${KCADM}" get "realms/${REALM}/roles/${role_name}" >/dev/null 2>&1; then
    "${KCADM}" create "realms/${REALM}/roles" -s "name=${role_name}" -s "description=${description}"
  else
    "${KCADM}" update "realms/${REALM}/roles/${role_name}" -s "description=${description}"
  fi
}

ensure_role "CUSTOMER" "Vehicle owner requesting roadside assistance or emergency fuel delivery"
ensure_role "MECHANIC" "Verified mobile or garage mechanic provider"
ensure_role "TOWING_PROVIDER" "Verified roadside towing service provider"
ensure_role "FUEL_SUPPLIER" "Verified emergency fuel delivery provider"
ensure_role "ADMIN" "Platform administrator (never assignable via public self-registration)"

echo "Ensuring roadrescue-web public PKCE SPA client configuration..."
WEB_CLIENT_UUID=$("${KCADM}" get clients -r "${REALM}" -q clientId=roadrescue-web --fields id --format csv --noquotes | head -n 1 || true)
if [ -z "${WEB_CLIENT_UUID}" ]; then
  WEB_CLIENT_UUID=$("${KCADM}" create clients -r "${REALM}" -i -s clientId=roadrescue-web)
fi

"${KCADM}" update "clients/${WEB_CLIENT_UUID}" -r "${REALM}" \
  -s clientId=roadrescue-web \
  -s name="RoadRescue Web SPA" \
  -s enabled=true \
  -s publicClient=true \
  -s standardFlowEnabled=true \
  -s implicitFlowEnabled=false \
  -s directAccessGrantsEnabled=false \
  -s serviceAccountsEnabled=false \
  -s fullScopeAllowed=false \
  -s 'redirectUris=["http://localhost:5173/*","http://localhost:3000/*","http://localhost:3001/*"]' \
  -s 'webOrigins=["http://localhost:5173","http://localhost:3000","http://localhost:3001"]' \
  -s 'attributes."pkce.code.challenge.method"="S256"' \
  -s 'attributes."post.logout.redirect.uris"="http://localhost:5173/*##http://localhost:3000/*##http://localhost:3001/*"'

for biz_role in CUSTOMER MECHANIC TOWING_PROVIDER FUEL_SUPPLIER ADMIN; do
  BIZ_ROLE_JSON=$("${KCADM}" get "roles/${biz_role}" -r "${REALM}" || true)
  if [ -n "${BIZ_ROLE_JSON}" ]; then
    "${KCADM}" create "clients/${WEB_CLIENT_UUID}/scope-mappings/realm" -r "${REALM}" -f - <<<"[${BIZ_ROLE_JSON}]" >/dev/null 2>&1 || true
  fi
done

EXISTING_AUD_MAPPER=""
while IFS=, read -r mapper_id mapper_name; do
  if [ "${mapper_name}" = "roadrescue-api-audience" ]; then
    EXISTING_AUD_MAPPER="${mapper_id}"
    break
  fi
done < <("${KCADM}" get "clients/${WEB_CLIENT_UUID}/protocol-mappers/models" -r "${REALM}" --fields id,name --format csv --noquotes || true)

if [ -z "${EXISTING_AUD_MAPPER}" ]; then
  "${KCADM}" create "clients/${WEB_CLIENT_UUID}/protocol-mappers/models" -r "${REALM}" \
    -s name=roadrescue-api-audience \
    -s protocol=openid-connect \
    -s protocolMapper=oidc-audience-mapper \
    -s consentRequired=false \
    -s 'config."included.client.audience"=roadrescue-api' \
    -s 'config."id.token.claim"=false' \
    -s 'config."access.token.claim"=true'
fi

echo "Ensuring roadrescue-api bearer-only resource server client..."
API_CLIENT_UUID=$("${KCADM}" get clients -r "${REALM}" -q clientId=roadrescue-api --fields id --format csv --noquotes | head -n 1 || true)
if [ -z "${API_CLIENT_UUID}" ]; then
  API_CLIENT_UUID=$("${KCADM}" create clients -r "${REALM}" -i -s clientId=roadrescue-api)
fi
"${KCADM}" update "clients/${API_CLIENT_UUID}" -r "${REALM}" \
  -s clientId=roadrescue-api \
  -s name="RoadRescue Backend API" \
  -s enabled=true \
  -s bearerOnly=true \
  -s publicClient=false \
  -s standardFlowEnabled=false \
  -s implicitFlowEnabled=false \
  -s directAccessGrantsEnabled=false \
  -s serviceAccountsEnabled=false

echo "Ensuring least-privilege roadrescue-backend-admin service account client..."
BACKEND_ADMIN_UUID=$("${KCADM}" get clients -r "${REALM}" -q clientId=roadrescue-backend-admin --fields id --format csv --noquotes | head -n 1 || true)
if [ -z "${BACKEND_ADMIN_UUID}" ]; then
  BACKEND_ADMIN_UUID=$("${KCADM}" create clients -r "${REALM}" -i -s clientId=roadrescue-backend-admin)
fi
"${KCADM}" update "clients/${BACKEND_ADMIN_UUID}" -r "${REALM}" \
  -s clientId=roadrescue-backend-admin \
  -s name="RoadRescue Backend Identity Sync Client" \
  -s enabled=true \
  -s publicClient=false \
  -s standardFlowEnabled=false \
  -s implicitFlowEnabled=false \
  -s directAccessGrantsEnabled=false \
  -s serviceAccountsEnabled=true \
  -s fullScopeAllowed=false \
  -s "secret=${BACKEND_ADMIN_CLIENT_SECRET}"

RM_UUID=$("${KCADM}" get clients -r "${REALM}" -q clientId=realm-management --fields id --format csv --noquotes | head -n 1)

KC_ADMIN_SCOPE_ID=""
while IFS=, read -r scope_id scope_name; do
  if [ "${scope_name}" = "kc-admin-api" ]; then
    KC_ADMIN_SCOPE_ID="${scope_id}"
    break
  fi
done < <("${KCADM}" get client-scopes -r "${REALM}" --fields id,name --format csv --noquotes || true)

if [ -n "${KC_ADMIN_SCOPE_ID}" ]; then
  "${KCADM}" update "clients/${BACKEND_ADMIN_UUID}/default-client-scopes/${KC_ADMIN_SCOPE_ID}" -r "${REALM}" >/dev/null
fi

for sa_role in view-users query-users manage-users view-realm; do
  "${KCADM}" add-roles -r "${REALM}" \
    --uusername service-account-roadrescue-backend-admin \
    --cclientid realm-management \
    --rolename "${sa_role}" >/dev/null 2>&1 || true

  ROLE_JSON=$("${KCADM}" get "clients/${RM_UUID}/roles/${sa_role}" -r "${REALM}")
  "${KCADM}" create "clients/${BACKEND_ADMIN_UUID}/scope-mappings/clients/${RM_UUID}" -r "${REALM}" -f - <<<"[${ROLE_JSON}]" >/dev/null 2>&1 || true
done

echo "Keycloak realm ${REALM} configuration reconciled successfully."
