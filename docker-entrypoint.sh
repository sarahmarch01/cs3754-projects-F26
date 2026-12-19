#!/bin/sh
set -e

echo "Creating or updating the database tables..."
npx drizzle-kit push --force

echo "Starting server..."
# --options loads the options exported by src/app.ts, as `npm start` does.
# -a 0.0.0.0 listens on all interfaces, not just inside the container.
exec node node_modules/.bin/fastify start --options -l info -a 0.0.0.0 dist/app.js
