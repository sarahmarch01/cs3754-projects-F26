#!/usr/bin/env bash
set -euo pipefail

# Default: Kubernetes port-forward on 3100. BASE can override the URL (without /api).
BASE="${BASE:-http://127.0.0.1:3100}"
BASE="${BASE%/}/api"
NODE=node
if command -v node.exe >/dev/null 2>&1; then NODE=node.exe; fi
for cmd in curl "$NODE"; do
  command -v "$cmd" >/dev/null || { echo "Missing command: $cmd" >&2; exit 1; }
done
printf 'Target API: %s\n' "$BASE"
if [[ "$BASE" == http://* && "$BASE" != http://localhost:* && "$BASE" != http://127.0.0.1:* ]]; then
  echo 'Warning: HTTP is unencrypted. Use only disposable course test credentials on a trusted network, or use HTTPS if available.' >&2
fi
read -rp 'Administrator username: ' ADMIN
read -rsp 'Administrator password: ' PASSWORD
printf '\n'
TMP=$(mktemp)
trap 'rm -f "$TMP"; unset PASSWORD TOKEN' EXIT
TOKEN=''
SURVEY_ID=''
LOGIN_TIME=0

json() {
  "$NODE" -e 'let v=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")); for(const k of process.argv[2].split(".")) v=v?.[k]; if(v===undefined||v===null) process.exit(1); console.log(typeof v==="object"?JSON.stringify(v):v)' "$TMP" "$1"
}
request() {
  local expected=$1 method=$2 path=$3 body=${4:-} status
  local args=(-sS --connect-timeout 10 --max-time 30 -o "$TMP" -w '%{http_code}' -X "$method")
  if [[ "$path" != /user/login ]]; then
    if (( SECONDS - LOGIN_TIME >= 90 )); then login; fi
    args+=(-H "Authorization: Bearer $TOKEN")
  fi
  if [[ -n "$body" ]]; then args+=(-H 'Content-Type: application/json' --data-binary "$body"); fi
  status=$(curl "${args[@]}" "$BASE$path")
  if [[ "$status" != "$expected" ]]; then
    printf 'FAILED: %s %s (HTTP %s; expected %s)\n' "$method" "$path" "$status" "$expected" >&2
    if [[ "$path" != /user/login ]]; then cat "$TMP" >&2; echo >&2; fi
    if [[ -n "$SURVEY_ID" ]]; then echo "Partial draft may remain: survey $SURVEY_ID" >&2; fi
    exit 1
  fi
  printf 'OK: %s %s (%s)\n' "$method" "$path" "$status" >&2
}
login() {
  local body
  body=$(ADMIN="$ADMIN" PASSWORD="$PASSWORD" "$NODE" -e 'console.log(JSON.stringify({username:process.env.ADMIN,password:process.env.PASSWORD}))')
  request 200 POST /user/login "$body"
  TOKEN=$(json accessToken)
  LOGIN_TIME=$SECONDS
}

login
request 201 POST /survey '{"title":"Campus Transportation and Commuting Survey","description":"An adaptive survey about commuting habits, transportation barriers and campus accessibility."}'
SURVEY_ID=$(json id)
echo "Created draft survey ID: $SURVEY_ID"

question() {
  local body
  body=$("$NODE" -e 'console.log(JSON.stringify({question:process.argv[1],description:"Select one answer"}))' "$1")
  request 201 POST "/survey/$SURVEY_ID/question" "$body"
  QUESTION_ID=$(json id)
}
choices() {
  local q=$1; shift
  local body
  body=$("$NODE" -e 'console.log(JSON.stringify({choices:process.argv.slice(1)}))' "$@")
  request 201 POST "/survey/$SURVEY_ID/question/$q/answer" "$body"
  ANSWERS=()
  local i
  for ((i=0;i<$#;i++)); do ANSWERS+=("$(json "$i.id")"); done
}
branch() {
  request 200 PUT "/survey/$SURVEY_ID/branch/$1" "{\"nextQuestionId\":$2}"
}

question 'How do you usually travel to campus?'; Q1=$QUESTION_ID
question 'Where do you usually park?'; Q2=$QUESTION_ID
question 'How reliable is your bus service?'; Q3=$QUESTION_ID
question 'How long is your usual commute?'; Q4=$QUESTION_ID
question 'Do you encounter accessibility or transportation barriers?'; Q5=$QUESTION_ID
question 'What is your biggest transportation barrier?'; Q6=$QUESTION_ID
question 'What alternative transportation would you consider?'; Q7=$QUESTION_ID
question 'How satisfied are you with campus transportation?'; Q8=$QUESTION_ID

choices "$Q1" 'Car' 'Bus' 'Walk or bicycle'; A1=("${ANSWERS[@]}")
choices "$Q2" 'On campus' 'Off campus' 'Park and ride'; A2=("${ANSWERS[@]}")
choices "$Q3" 'Very reliable' 'Sometimes unreliable' 'Often unreliable'; A3=("${ANSWERS[@]}")
choices "$Q4" 'Under 15 minutes' '15 to 30 minutes' 'Over 30 minutes'
choices "$Q5" 'Yes' 'No'; A5=("${ANSWERS[@]}")
choices "$Q6" 'Cost' 'Limited service' 'Accessibility' 'Safety'; A6=("${ANSWERS[@]}")
choices "$Q7" 'Bus' 'Carpool' 'Bicycle' 'None'; A7=("${ANSWERS[@]}")
choices "$Q8" 'Very satisfied' 'Satisfied' 'Neutral' 'Dissatisfied'; A8=("${ANSWERS[@]}")

branch "${A1[0]}" "$Q2"
branch "${A1[1]}" "$Q3"
branch "${A1[2]}" "$Q4"
for a in "${A2[@]}" "${A3[@]}"; do branch "$a" "$Q4"; done
# Q4 defaults to Q5.
branch "${A5[0]}" "$Q6"
branch "${A5[1]}" "$Q7"
for a in "${A6[@]}" "${A7[@]}"; do branch "$a" "$Q8"; done
for a in "${A8[@]}"; do branch "$a" null; done

request 200 POST "/survey/$SURVEY_ID/validate"
if [[ "$(json valid)" != true ]]; then
  echo "Validation failed; draft $SURVEY_ID remains unpublished." >&2
  cat "$TMP" >&2; exit 1
fi
request 200 GET "/survey/$SURVEY_ID"
"$NODE" -e 'const s=JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")); if(s.status!=="draft"||s.questions?.length!==8) throw Error("Expected draft with 8 questions"); console.log(JSON.stringify({id:s.id,title:s.title,status:s.status,questions:s.questions.length},null,2))' "$TMP"
printf '\nSUCCESS: Survey %s created and validated as a draft.\n' "$SURVEY_ID"
printf 'Edit: %s/surveys/%s/edit\n' "${BASE%/api}" "$SURVEY_ID"
