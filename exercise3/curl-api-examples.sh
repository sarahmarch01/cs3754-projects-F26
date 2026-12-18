#!/bin/bash

#
# Some example uses to see how to talk to the API
#

API=http://localhost:3000/api/user

echo deleting user database...
curl -4 -s -X DELETE ${API} | json_pp -

echo creating user jdoe...
curl -4 -s --header "Content-Type: application/json" \
    -d '{"name":"jdoe","password":"passw0rd","fullname":"Jane Doe"}' \
    -X POST ${API} | json_pp -

echo getting information about user 0...
curl -4 -s --header "Content-Type: application/json" \
    -X GET ${API}/0 | json_pp -

echo get list of all users
curl -4 -s --header "Content-Type: application/json" \
    -X GET ${API} | json_pp -
