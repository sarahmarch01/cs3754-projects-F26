#!/bin/bash

scripts/sign_user_up.sh admin1 TestPass123 "Admin User"
scripts/sign_user_up.sh sarah1 TestPass123 "Sarah Marchosky"
scripts/sign_user_up.sh student1 TestPass123 "John Smith"
scripts/sign_user_up.sh student2 TestPass123 "Jane Doe"
scripts/sign_user_up.sh guest1 TestPass123 "Guest Account"
scripts/sign_user_up.sh profiletest TestPass123 "Profile Test"

echo "Test user registration requests complete."

