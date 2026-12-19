# Creates uniquely named local test users and a survey on each run.
set -euo pipefail
BASE="${BASE:-http://localhost:3000/api}"
DB_CONTAINER="${DB_CONTAINER:-appdb-db}"
DB_NAME="${DB_NAME:-finalprojectdb}"
DB_USER="${DB_USER:-appuser}"
SUFFIX="$(date +%s)_$RANDOM"
ADMIN="adaptive_admin_$SUFFIX"
STUDENT="adaptive_student_$SUFFIX"
OTHER="adaptive_other_$SUFFIX"
PASSWORD='LocalTestPassword123!'
for cmd in curl node docker; do command -v "$cmd" >/dev/null || { echo "Missing command: $cmd" >&2; exit 1; }; done
TMP=$(mktemp)
trap 'rm -f "$TMP"' EXIT
request() {
  local expected=$1 method=$2 path=$3 token=${4:-} data=${5:-} status
  local args=(-sS --connect-timeout 5 --max-time 30 -o "$TMP" -w '%{http_code}' -X "$method")
  if [[ -n "$token" ]]; then args+=(-H "Authorization: Bearer $token"); fi
  if [[ -n "$data" ]]; then args+=(-H 'Content-Type: application/json' -d "$data"); fi
  status=$(curl "${args[@]}" "$BASE$path")
  if [[ "$status" != "$expected" ]]; then
    printf 'FAIL %s %s: expected %s, got %s\n' "$method" "$path" "$expected" "$status" >&2
    # Avoid printing login tokens or passwords.
    if [[ "$path" != /user/login && "$path" != /user ]]; then cat "$TMP" >&2; echo >&2; fi
    exit 1
  fi
  printf 'PASS %s %s (%s)\n' "$method" "$path" "$status" >&2
}
json() { node -e 'const fs=require("fs"); let v=JSON.parse(fs.readFileSync(process.argv[1],"utf8")); for(const k of process.argv[2].split(".")) v=v?.[k]; if(v===undefined || v===null) process.exit(1); console.log(typeof v==="object"?JSON.stringify(v):v)' "$TMP" "$1"; }
assert_json() { node -e 'const fs=require("fs"),assert=require("assert/strict"); let v=JSON.parse(fs.readFileSync(process.argv[1],"utf8")); for(const k of process.argv[2].split(".")) v=v?.[k]; assert.deepStrictEqual(v,JSON.parse(process.argv[3]));' "$TMP" "$1" "$2"; }
show() { node -e 'console.log(JSON.stringify(JSON.parse(require("fs").readFileSync(process.argv[1],"utf8")),null,2))' "$TMP"; }
register() {
  request 201 POST /user '' "{\"username\":\"$1\",\"password\":\"$PASSWORD\",\"fullname\":\"Adaptive Test User\",\"email\":\"$1@example.com\"}"
}
login() { request 200 POST /user/login '' "{\"username\":\"$1\",\"password\":\"$PASSWORD\"}"; json accessToken; }
# Use non-interactive docker exec so Git Bash does not need winpty.
psql_local() { MSYS_NO_PATHCONV=1 docker exec "$DB_CONTAINER" psql -X -v ON_ERROR_STOP=1 -U "$DB_USER" -d "$DB_NAME" "$@"; }
echo '=== 1. Authentication and local test accounts ==='
request 401 GET /survey
register "$ADMIN"
register "$STUDENT"
register "$OTHER"
# Only promote the newly created account, in the explicitly selected local database.
# If it is missing, the API may be connected to a different database. Stop.
PROMOTED=$(psql_local -At -c "UPDATE users SET admin=true WHERE username='$ADMIN' RETURNING username;" )
if ! grep -Fxq "$ADMIN" <<< "$PROMOTED"; then echo "Admin not found in $DB_NAME. Check backend database configuration." >&2; exit 1; fi
ADMIN_TOKEN=$(login "$ADMIN")
USER_TOKEN=$(login "$STUDENT")
OTHER_TOKEN=$(login "$OTHER")
echo '=== 2. Create draft survey, questions and answers ==='
request 403 POST /survey "$USER_TOKEN" '{"title":"Unauthorized","description":""}'
request 201 POST /survey "$ADMIN_TOKEN" '{"title":"Student Experience API Test","description":"Conditional branching smoke test"}'
S=$(json id)
request 200 GET "/survey/$S" "$ADMIN_TOKEN"
assert_json status '"draft"'
request 404 POST "/survey/$S/start" "$USER_TOKEN"
request 403 GET "/survey/$S" "$USER_TOKEN"
create_question() { request 201 POST "/survey/$S/question" "$ADMIN_TOKEN" "{\"question\":\"$1\",\"description\":\"\"}"; json id; }
Q1=$(create_question 'Are you a CS major?')
Q2=$(create_question 'Favorite programming language?')
Q3=$(create_question 'What is your major?')
Q4=$(create_question 'What year are you?')
request 201 POST "/survey/$S/question/$Q1/answer" "$ADMIN_TOKEN" '{"choices":["Yes","No"]}'
YES=$(json 0.id); NO=$(json 1.id)
request 201 POST "/survey/$S/question/$Q2/answer" "$ADMIN_TOKEN" '{"choices":["Python","Java"]}'
PYTHON=$(json 0.id); JAVA=$(json 1.id)
request 201 POST "/survey/$S/question/$Q3/answer" "$ADMIN_TOKEN" '{"choices":["Engineering","Other"]}'
ENGINEERING=$(json 0.id)
request 201 POST "/survey/$S/question/$Q4/answer" "$ADMIN_TOKEN" '{"choices":["Junior","Senior"]}'
SENIOR=$(json 1.id)
echo '=== 3. Edit draft and configure branching ==='
request 200 PUT "/survey/$S" "$ADMIN_TOKEN" '{"title":"Student Experience API Test","description":"Updated description"}'
request 200 PUT "/survey/$S/question/$Q2" "$ADMIN_TOKEN" '{"question":"Favorite programming language?","description":"Select one"}'
request 200 PUT "/survey/$S/answer/$JAVA" "$ADMIN_TOKEN" '{"description":"Java"}'
# Test deletion on temporary draft content.
TEMP_Q=$(create_question 'Temporary question')
request 201 POST "/survey/$S/question/$TEMP_Q/answer" "$ADMIN_TOKEN" '{"choices":["Temporary"]}'
TEMP_A=$(json 0.id)
request 200 DELETE "/survey/$S/answer/$TEMP_A" "$ADMIN_TOKEN"
request 200 DELETE "/survey/$S/question/$TEMP_Q" "$ADMIN_TOKEN"
branch() { request 200 PUT "/survey/$S/branch/$1" "$ADMIN_TOKEN" "{\"nextQuestionId\":$2}"; }
branch "$YES" "$Q2"
branch "$NO" "$Q3"
branch "$PYTHON" "$Q4"
branch "$JAVA" "$Q4"
request 200 GET "/survey/$S" "$ADMIN_TOKEN"
show
request 200 POST "/survey/$S/validate" "$ADMIN_TOKEN"
assert_json valid true
# Introduce a cycle, verify rejection, then restore default navigation.
branch "$SENIOR" "$Q1"
request 200 POST "/survey/$S/validate" "$ADMIN_TOKEN"
assert_json valid false
show
request 400 POST "/survey/$S/publish" "$ADMIN_TOKEN"
request 200 DELETE "/survey/$S/branch/$SENIOR" "$ADMIN_TOKEN"
request 200 POST "/survey/$S/validate" "$ADMIN_TOKEN"
assert_json valid true
request 200 POST "/survey/$S/publish" "$ADMIN_TOKEN"
assert_json success true
assert_json survey.status '"published"'
request 200 GET /survey "$USER_TOKEN"
request 409 PUT "/survey/$S" "$ADMIN_TOKEN" '{"title":"Forbidden edit","description":""}'
echo '=== 4. Participant one: Yes -> Python -> Senior ==='
request 200 POST "/survey/$S/start" "$USER_TOKEN"
ATTEMPT=$(json attempt.id)
request 200 GET "/survey/attempt/$ATTEMPT/question" "$USER_TOKEN"
assert_json question.id "$Q1"
request 404 GET "/survey/attempt/$ATTEMPT" "$ADMIN_TOKEN"
request 404 GET "/survey/attempt/$ATTEMPT/responses" "$OTHER_TOKEN"
answer() { request "$1" POST "/survey/attempt/$2/answer" "$3" "{\"questionId\":$4,\"answerId\":$5}"; }
answer 409 "$ATTEMPT" "$USER_TOKEN" "$Q2" "$PYTHON"
answer 400 "$ATTEMPT" "$USER_TOKEN" "$Q1" "$PYTHON"
answer 200 "$ATTEMPT" "$USER_TOKEN" "$Q1" "$YES"
assert_json nextQuestion.id "$Q2"
request 200 POST "/survey/$S/start" "$USER_TOKEN"
assert_json attempt.id "$ATTEMPT"
assert_json attempt.currentQuestionId "$Q2"
assert_json resumed true
answer 200 "$ATTEMPT" "$USER_TOKEN" "$Q2" "$PYTHON"
assert_json nextQuestion.id "$Q4"
answer 200 "$ATTEMPT" "$USER_TOKEN" "$Q4" "$SENIOR"
assert_json completed true
assert_json nextQuestion null
request 200 GET "/survey/attempt/$ATTEMPT/responses" "$USER_TOKEN"
assert_json length 3
assert_json 0.questionId "$Q1"
assert_json 1.questionId "$Q2"
assert_json 2.questionId "$Q4"
show
answer 409 "$ATTEMPT" "$USER_TOKEN" "$Q4" "$SENIOR"
request 200 GET /survey/attempts "$USER_TOKEN"
echo '=== 5. Participant two: No -> Engineering -> Senior ==='
request 200 POST "/survey/$S/start" "$OTHER_TOKEN"
ATTEMPT2=$(json attempt.id)
answer 200 "$ATTEMPT2" "$OTHER_TOKEN" "$Q1" "$NO"
assert_json nextQuestion.id "$Q3"
answer 200 "$ATTEMPT2" "$OTHER_TOKEN" "$Q3" "$ENGINEERING"
assert_json nextQuestion.id "$Q4"
answer 200 "$ATTEMPT2" "$OTHER_TOKEN" "$Q4" "$SENIOR"
assert_json completed true
request 200 GET "/survey/attempt/$ATTEMPT2/responses" "$OTHER_TOKEN"
assert_json length 3
assert_json 1.questionId "$Q3"
show
echo '=== 6. Close survey and test draft deletion ==='
request 200 POST "/survey/$S/close" "$ADMIN_TOKEN"
assert_json survey.status '"closed"'
request 409 POST "/survey/$S/start" "$ADMIN_TOKEN"
request 201 POST /survey "$ADMIN_TOKEN" '{"title":"Temporary draft","description":"Deletion test"}'
DRAFT=$(json id)
request 200 DELETE "/survey/$DRAFT" "$ADMIN_TOKEN"
request 404 GET "/survey/$DRAFT" "$ADMIN_TOKEN"
echo '=== 7. Verify persisted responses ==='
psql_local -c "SELECT sr.attempt_id, sr.sequence, aq.question, aa.description AS selected_answer FROM survey_response sr JOIN adaptive_question aq ON sr.question_id=aq.id JOIN adaptive_answer aa ON sr.answer_id=aa.id WHERE sr.attempt_id IN ($ATTEMPT,$ATTEMPT2) ORDER BY sr.attempt_id,sr.sequence;"
printf '\nALL CHECKS PASSED. Survey ID: %s; attempts: %s, %s\n' "$S" "$ATTEMPT" "$ATTEMPT2"
echo 'Test users and the closed survey remain in the local database for inspection.'

