
#!/bin/bash

# SETUP
BASE="http://127.0.0.1:3000"
PASSWORD="DemoPass123"
SUFFIX=$(date +%s)
REGULAR_USER="demo_student_$SUFFIX"
ADMIN_USER="demo_admin_$SUFFIX"


# create reg user
curl -sS -X POST "$BASE/api/user" \
  -H "Content-Type: application/json" \
  -d "{\"username\":\"$REGULAR_USER\",\"password\":\"$PASSWORD\",\"fullname\":\"Demo Student\",\"email\":\"$REGULAR_USER@example.com\"}" | jq


# create admin user
curl -sS -X POST "$BASE/api/user" \
  -H "Content-Type: application/json" \
  -d "{\"username\":\"$ADMIN_USER\",\"password\":\"$PASSWORD\",\"fullname\":\"Demo Admin\",\"email\":\"$ADMIN_USER@example.com\"}" | jq


# make user admin
npx tsx scripts/make_user_admin.ts "$ADMIN_USER"


# login users
USER_TOKEN=$(curl -sS -X POST "$BASE/api/user/login" \
  -H "Content-Type: application/json" \
  -d "{\"username\":\"$REGULAR_USER\",\"password\":\"$PASSWORD\"}" | jq -r '.accessToken')

ADMIN_TOKEN=$(curl -sS -X POST "$BASE/api/user/login" \
  -H "Content-Type: application/json" \
  -d "{\"username\":\"$ADMIN_USER\",\"password\":\"$PASSWORD\"}" | jq -r '.accessToken')


# list users
curl -sS "$BASE/api/user" \
  -H "Authorization: Bearer $ADMIN_TOKEN" | jq


# get user id
USER_ID=$(curl -sS "$BASE/api/user" \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  | jq -r --arg name "$REGULAR_USER" '.users // . | .[] | select(.username == $name) | .id')

echo "User ID: $USER_ID"


# update
curl -sS -X PUT "$BASE/api/user/$USER_ID" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $USER_TOKEN" \
  -d '{"fullname":"Updated Demo Student"}' | jq


# user update
curl -sS "$BASE/api/user/$USER_ID" \
  -H "Authorization: Bearer $USER_TOKEN" | jq


# create question
CREATE_RESPONSE=$(curl -sS -X POST "$BASE/api/question" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -d '{"question":"Favorite programming language?","description":"Choose one","choices":["Python","Java","C++"]}')

echo "$CREATE_RESPONSE" | jq
QID=$(echo "$CREATE_RESPONSE" | jq -r '.id')


# get question
curl -sS "$BASE/api/question/$QID" \
  -H "Authorization: Bearer $USER_TOKEN" | jq


# update question and answers
curl -sS -X PUT "$BASE/api/question/$QID" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $ADMIN_TOKEN" \
  -d '{"question":"Which language do you prefer?","description":"Updated survey","choices":["Python","Java","C++","JavaScript"]}' | jq


# question update
curl -sS "$BASE/api/question/$QID" \
  -H "Authorization: Bearer $USER_TOKEN" | jq


# get choice id
CHOICE_ID=$(curl -sS "$BASE/api/question/$QID" \
  -H "Authorization: Bearer $USER_TOKEN" \
  | jq -r '.choices[] | select(.description == "Python") | .id')


# vote choice
curl -sS -X POST "$BASE/api/question/$QID/vote" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $USER_TOKEN" \
  -d "{\"choice\":$CHOICE_ID}" | jq


# get users vote
curl -sS "$BASE/api/question/$QID/vote" \
  -H "Authorization: Bearer $USER_TOKEN" | jq


# voting results
curl -sS "$BASE/api/question/$QID/results" \
  -H "Authorization: Bearer $USER_TOKEN" | jq


# change vote
CHOICE_ID=$(curl -sS "$BASE/api/question/$QID" \
  -H "Authorization: Bearer $USER_TOKEN" \
  | jq -r '.choices[] | select(.description == "JavaScript") | .id')

curl -sS -X POST "$BASE/api/question/$QID/vote" \
  -H "Content-Type: application/json" \
  -H "Authorization: Bearer $USER_TOKEN" \
  -d "{\"choice\":$CHOICE_ID}" | jq


# new vote res
curl -sS "$BASE/api/question/$QID/results" \
  -H "Authorization: Bearer $USER_TOKEN" | jq


# test error
curl -sS -i -X DELETE "$BASE/api/question/$QID" \
  -H "Authorization: Bearer $USER_TOKEN"


# delete question
curl -sS -X DELETE "$BASE/api/question/$QID" \
  -H "Authorization: Bearer $ADMIN_TOKEN" | jq


# delete question check
curl -sS -i "$BASE/api/question/$QID" \
  -H "Authorization: Bearer $USER_TOKEN"


# delete user
curl -sS -X DELETE "$BASE/api/user/$USER_ID" \
  -H "Authorization: Bearer $ADMIN_TOKEN" | jq


# check user delete
curl -sS -i "$BASE/api/user/$USER_ID" \
  -H "Authorization: Bearer $ADMIN_TOKEN"
