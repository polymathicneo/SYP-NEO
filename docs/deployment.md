# Deployment Guide

## Prerequisites

- Node.js 18+
- MySQL 8.0+ (optional - in-memory fallback available)
- Python 3.8+ (for prototype server)

## Quick Start

### Option 1: One-Click Launchers (Windows)

```bash
# Batch file
run_app.bat

# PowerShell
.\run_app.ps1
```

### Option 2: Command Line

```bash
# Install dependencies
npm install

# Start development server
npm run dev

# Or production
npm start
```

### Option 3: Docker (Recommended for Production)

```bash
# Start MySQL + App
docker-compose up -d

# View logs
docker-compose logs -f
```

## Environment Configuration

Copy `.env.example` to `.env` and configure:

```env
# Server
PORT=5000
NODE_ENV=production

# MySQL (optional)
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=your_password
DB_NAME=bus_transit_db
DB_PORT=3306

# Hardware
DEMO_DEVICE_IMEI=864201040001234
```

## Database Setup

### Automatic (In-Memory)

No setup required - works out of the box.

### MySQL

```bash
# Create database and tables
mysql -u root -p < database/schema.sql

# Or use npm script
npm run db:reset
```

## Production Considerations

### Process Management

Use PM2 for production:

```bash
npm install -g pm2
pm2 start server.js --name "smart-transit"
pm2 save
pm2 startup
```

### Reverse Proxy (Nginx)

```nginx
server {
    listen 80;
    server_name your-domain.com;

    location / {
        proxy_pass http://localhost:5000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection 'upgrade';
        proxy_set_header Host $host;
        proxy_cache_bypass $http_upgrade;
    }
}
```

### SSL/TLS

Use Let's Encrypt with Certbot:

```bash
sudo certbot --nginx -d your-domain.com
```

### Environment Variables for Production

```env
NODE_ENV=production
LOG_LEVEL=warn
DB_HOST=your-db-host
DB_USER=your-db-user
DB_PASSWORD=secure-password
# Payment gateways
STRIPE_SECRET_KEY=sk_live_...
RAZORPAY_KEY_ID=rzp_live_...
RAZORPAY_KEY_SECRET=...
```

## Monitoring

- Health check: `GET /api/health` (add to routes)
- Logs: PM2 logs or Docker logs
- Metrics: Add Prometheus client if needed

## Backup Strategy

```bash
# Database backup
mysqldump -u root -p bus_transit_db > backup_$(date +%F).sql

# Automated daily backup (cron)
0 2 * * * /usr/bin/mysqldump -u root -p$DB_PASS bus_transit_db > /backups/backup_$(date +%F).sql
```

## Troubleshooting

| Issue | Solution |
|-------|----------|
| Port 5000 in use | Change PORT in .env or kill process |
| MySQL connection failed | Check credentials, ensure MySQL running |
| Socket.IO not connecting | Check CORS, firewall, proxy config |
| Frontend not loading | Ensure `npm run build` if using build step |

## Prototype Server

For hardware-in-the-loop testing without Node.js:

```bash
npm run prototype
# Or directly:
python prototype/prototype_server.py
```

Runs on port 5000 with SQLite database.