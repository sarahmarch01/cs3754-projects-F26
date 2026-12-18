#!/bin/bash

# Run from the exercise4 directory
# Read each test user from the input file

file="${1:-test_users.txt}"

while IFS='|' read -r username password fullname; do

    # Skip empty lines
    if [[ -z "$username" ]]; then
        continue
    fi

    echo "Registering $username..."

    scripts/sign_user_up.sh "$username" "$password" "$fullname"

done < "$file"
