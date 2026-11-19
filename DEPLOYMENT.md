# Deployment

Two artefacts: the API (`server/dist`, run with Node) and the frontend
(`dist/`, static files). The recommended layout serves both from one origin so
the session cookie stays same-site and no CORS exception is needed.

## 1. Build

```sh
# API
cd server
npm ci
npm run build          # → server/dist

# Frontend (from the repository root)
npm ci
npm run build          # → dist/
```

If the frontend will be served from a different origin than the API, set
`VITE_API_BASE_URL` to the API's public URL **before** building — Vite inlines it
at build time.

## 2. Configure the API

Copy `server/.env.example` to `.env` on the server and set:

```ini
NODE_ENV=production
PORT=4000
CORS_ORIGINS=https://intranet.yourcompany.com

MONGODB_URI=mongodb://user:password@host:27017/intranet?authSource=admin

JWT_ACCESS_SECRET=<48 random bytes, hex>
JWT_REFRESH_SECRET=<48 random bytes, different>
ACCESS_TOKEN_TTL=15m
REFRESH_TOKEN_TTL=7d

# Required behind HTTPS
COOKIE_SECURE=true
COOKIE_SAMESITE=lax
BCRYPT_ROUNDS=12

STORAGE_DRIVER=local
STORAGE_LOCAL_DIR=/var/lib/intranet/uploads
PUBLIC_BASE_URL=https://intranet.yourcompany.com
MAX_UPLOAD_SIZE_MB=8
```

Generate each secret with:

```sh
node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"
```

The API refuses to start if a required variable is missing or malformed, and the
message names the variable — a failed boot is intentional rather than a server
running with a default secret.

`PUBLIC_BASE_URL` is stored in each media record's URL, so set it to the public
origin before uploading anything. If it changes later, existing media URLs need
rewriting.

### Checklist

- `COOKIE_SECURE=true` behind HTTPS, and terminate TLS at the proxy.
- `CORS_ORIGINS` lists only origins you control. It is an allow-list; `*` is not
  accepted with credentials.
- `SUPER_ADMIN_PASSWORD` is only read by the seed script. Remove it from the
  environment once the first administrator exists.
- Keep `.env` out of version control (it is already in `server/.gitignore`).
- `STORAGE_LOCAL_DIR` must be writable, backed up, and outside the deploy
  directory so a release does not wipe uploads.

## 3. Seed the first administrator

Once, against the production database:

```sh
cd server
SUPER_ADMIN_EMAIL=admin@yourcompany.com \
SUPER_ADMIN_PASSWORD='<a strong password>' \
node dist/seed/index.js
```

This writes the permission catalog, the five system roles, the super admin and
the portal options. It is safe to re-run after an upgrade that adds permissions —
it never resets an existing administrator's password. Add `--demo` only if you
want the sample content.

## 4. Run the API

```sh
cd server && node dist/server.js
```

Under systemd:

```ini
[Unit]
Description=Urbaser Connect API
After=network.target mongod.service

[Service]
Type=simple
User=intranet
WorkingDirectory=/srv/intranet/server
EnvironmentFile=/srv/intranet/server/.env
ExecStart=/usr/bin/node dist/server.js
Restart=always
RestartSec=5
NoNewPrivileges=true
ProtectSystem=strict
ReadWritePaths=/var/lib/intranet/uploads

[Install]
WantedBy=multi-user.target
```

The process handles `SIGTERM` by draining in-flight requests before closing the
database connection, so a rolling restart does not cut off a request.

## 5. Serve the frontend and proxy the API

nginx, single origin:

```nginx
server {
  listen 443 ssl http2;
  server_name intranet.yourcompany.com;

  ssl_certificate     /etc/letsencrypt/live/intranet.yourcompany.com/fullchain.pem;
  ssl_certificate_key /etc/letsencrypt/live/intranet.yourcompany.com/privkey.pem;

  client_max_body_size 10m;      # at least MAX_UPLOAD_SIZE_MB

  root /srv/intranet/dist;

  # Hashed assets are immutable; index.html must not be cached or a deploy
  # leaves browsers on a stale bundle.
  location /assets/ {
    expires 1y;
    add_header Cache-Control "public, immutable";
  }

  location = /index.html {
    add_header Cache-Control "no-cache";
  }

  location /api/ {
    proxy_pass http://127.0.0.1:4000;
    proxy_http_version 1.1;
    proxy_set_header Host              $host;
    proxy_set_header X-Real-IP         $remote_addr;
    proxy_set_header X-Forwarded-For   $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
  }

  location /uploads/ {
    proxy_pass http://127.0.0.1:4000;
    proxy_set_header Host $host;
  }

  # Client-side routing: /admin/... and /login are app routes, not files.
  location / {
    try_files $uri $uri/ /index.html;
  }
}
```

The API sets `trust proxy`, so it reads the client address from
`X-Forwarded-For` — without that header the rate limiters would see every request
as coming from the proxy.

Two things that break sign-in if missed: the SPA fallback (`try_files … /index.html`),
without which a refresh on `/admin/users` 404s, and forwarding `/uploads/`, without
which media appears broken.

## 6. MongoDB

- Enable authentication and give the application its own user with
  `readWrite` on the database only.
- Indexes are created from the schemas on connection. For a large deployment,
  run with `autoIndex: false` and create them in a migration step instead.
- Back up with `mongodump`, and back up the uploads directory alongside it —
  media metadata in MongoDB and the files on disk must be restored together.

## 7. After deploying

```sh
curl -s https://intranet.yourcompany.com/api/health
```

Then check:

- the portal renders news, applications and documents;
- `/login` signs in and lands on `/admin`;
- a refresh on an admin page keeps the session;
- an image uploaded in Media Library appears in the portal.

## Upgrades

```sh
git pull
cd server && npm ci && npm run build && node dist/seed/index.js   # picks up new permissions
cd .. && npm ci && npm run build
systemctl restart intranet-api
```

Run `npm test` in `server/` against a scratch database before promoting a build;
it needs `MONGODB_URI_TEST` and will drop the collections in that database.
