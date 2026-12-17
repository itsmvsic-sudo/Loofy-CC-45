# Loofy.cc on a VPS

These templates assume one Linux VPS, an Nginx reverse proxy, a PostgreSQL database, a root-domain web build, and the repository installed at `/opt/loofy`. Replace the example domain and paths if yours differ.

## 1. Export and install the source

Push the project to GitHub from Replit's Git pane, then clone it on the VPS. A ZIP download also works for a one-time copy. Source export does not include Replit Secrets or database rows.

Install Node.js 24, pnpm, PostgreSQL (or configure a remote PostgreSQL database), and Nginx. Create a dedicated service account and install the repository:

```sh
sudo useradd --system --home-dir /var/lib/loofy --create-home --shell /usr/sbin/nologin loofy
sudo install -d -o loofy -g loofy /opt/loofy
sudo -u loofy git clone <your-repository-url> /opt/loofy
cd /opt/loofy
sudo -u loofy pnpm install --frozen-lockfile
```

## 2. Configure secrets and PostgreSQL

Create `/etc/loofy/loofy.env` outside the repository and restrict its permissions. Do not commit this file:

```text
DATABASE_URL=postgresql://...
CLERK_SECRET_KEY=...
CLERK_PUBLISHABLE_KEY=...
SESSION_SECRET=...
NOWPAYMENTS_API_KEY=...
NOWPAYMENTS_IPN_SECRET=...
CASHAPP_RECIPIENT=...
CHIME_RECIPIENT=...
APPLE_PAY_RECIPIENT=...
ZELLE_RECIPIENT=...
```

The manual recipient environment variables are optional if the admin panel already stores those settings in PostgreSQL. Create the file as root and allow the service account to read it:

```sh
sudo install -d -o root -g loofy -m 0750 /etc/loofy
sudo chown root:loofy /etc/loofy/loofy.env
sudo chmod 0640 /etc/loofy/loofy.env
```

Set `VITE_CLERK_PUBLISHABLE_KEY` when building the web app. If you use the app's same-domain Clerk proxy, also set `VITE_CLERK_PROXY_URL` to `https://your-domain.example/api/__clerk`. Clerk must be configured to accept the VPS domain and its sign-in redirect URLs.

The database schema and data are separate from the source export. This repository currently has no versioned production migration files, and its `pnpm --filter @workspace/db run push` command is documented as development-only. For a brand-new, empty VPS database, verify the connection target before using the schema command to initialize it. Do not run that command against a populated database or Replit production. For ongoing VPS schema changes, create and review a production migration first. Existing Replit users, orders, cards, and settings need a separate database export and restore.

## 3. Build the API and web app

Run the API build and then the static web build. Set the two Vite variables to the publishable key and domain configured for the VPS:

```sh
cd /opt/loofy
sudo -u loofy pnpm --filter @workspace/api-server run build
sudo -u loofy env \
  PORT=18725 \
  BASE_PATH=/ \
  VITE_CLERK_PUBLISHABLE_KEY="your-clerk-publishable-key" \
  VITE_CLERK_PROXY_URL="https://your-domain.example/api/__clerk" \
  pnpm --filter @workspace/loofy-auth run build
```

The API listens on port `8080` under the systemd unit. The web build is served from `artifacts/loofy-auth/dist/public`.

## 4. Install and start the API service

The unit expects Node at `/usr/bin/node`. If `command -v node` returns a different path on your VPS, edit `ExecStart` in `loofy-api.service`.

```sh
sudo install -m 0644 deploy/vps/loofy-api.service /etc/systemd/system/loofy-api.service
sudo systemctl daemon-reload
sudo systemctl enable --now loofy-api
sudo systemctl status loofy-api
```

The API should stay private behind Nginx. Only expose the public HTTP/HTTPS ports in the VPS firewall.

## 5. Configure Nginx and HTTPS

Replace `your-domain.example` in `nginx-loofy.conf`, then install the site:

```sh
sudo install -m 0644 deploy/vps/nginx-loofy.conf /etc/nginx/sites-available/loofy
sudo ln -s /etc/nginx/sites-available/loofy /etc/nginx/sites-enabled/loofy
sudo nginx -t
sudo systemctl reload nginx
```

Obtain and enable a TLS certificate before accepting customer sign-ins or payments. On Ubuntu/Debian, Certbot can configure HTTPS for the Nginx site:

```sh
sudo certbot --nginx -d your-domain.example
```

Confirm the app health endpoint responds over HTTPS:

```sh
curl -fsS https://your-domain.example/api/healthz
```

## Ongoing updates

Pull the new source, reinstall dependencies if the lockfile changed, rebuild both artifacts, and restart the API service:

```sh
cd /opt/loofy
sudo -u loofy git pull
sudo -u loofy pnpm install --frozen-lockfile
sudo -u loofy pnpm --filter @workspace/api-server run build
sudo -u loofy env PORT=18725 BASE_PATH=/ \
  VITE_CLERK_PUBLISHABLE_KEY="your-clerk-publishable-key" \
  VITE_CLERK_PROXY_URL="https://your-domain.example/api/__clerk" \
  pnpm --filter @workspace/loofy-auth run build
sudo systemctl restart loofy-api
```
