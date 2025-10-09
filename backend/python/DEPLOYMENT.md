# 🚀 Backend Deployment Guide

This guide covers deploying the Restaurant Finder API to various platforms.

## 📋 Prerequisites

Before deploying, make sure you have:

1. ✅ **Supabase account** with database set up
2. ✅ **Google Maps API Key** (for geocoding)
3. ✅ **Environment variables** ready:
   - `SUPABASE_URL`
   - `SUPABASE_KEY`
   - `GOOGLE_MAPS_API_KEY`

---

## 🐳 Docker Deployment

### Build and Run Locally

```bash
# Navigate to backend/python directory
cd backend/python

# Build the Docker image
docker build -t restaurant-finder-api .

# Run the container
docker run -p 8000:8000 \
  -e SUPABASE_URL="your-supabase-url" \
  -e SUPABASE_KEY="your-supabase-key" \
  -e GOOGLE_MAPS_API_KEY="your-google-maps-key" \
  restaurant-finder-api
```

### Test the API

```bash
curl http://localhost:8000/
# Expected: {"message":"Restaurant Finder API is running","status":"healthy"}
```

---

## 🚂 Railway Deployment (Recommended)

Railway offers the easiest deployment with free tier.

### Option 1: Deploy via Dashboard

1. Go to [railway.app](https://railway.app)
2. Sign in with GitHub
3. Click **"New Project"** → **"Deploy from GitHub repo"**
4. Select your repository
5. Configure the service:

   - **Root Directory**: `backend/python`
   - **Start Command**: `./start-container.sh` (or use default from railway.json)

6. Add environment variables:

   ```
   SUPABASE_URL=https://xxxxx.supabase.co
   SUPABASE_KEY=your-anon-key
   GOOGLE_MAPS_API_KEY=your-key
   PORT=8000
   ```

7. Click **Deploy**

### Option 2: Deploy via CLI

```bash
# Install Railway CLI
npm install -g @railway/cli

# Login
railway login

# Link to your project (or create new)
railway link

# Navigate to backend
cd backend/python

# Deploy
railway up
```

### Railway Configuration

The `railway.json` file is already configured:

```json
{
  "build": {
    "builder": "NIXPACKS",
    "buildCommand": "pip install -r requirements.txt && playwright install --with-deps chromium"
  },
  "deploy": {
    "startCommand": "cd api && uvicorn main:app --host 0.0.0.0 --port $PORT",
    "healthcheckPath": "/",
    "healthcheckTimeout": 100,
    "restartPolicyType": "ON_FAILURE",
    "restartPolicyMaxRetries": 10
  }
}
```

---

## 🎨 Render Deployment

### Deploy to Render

1. Go to [render.com](https://render.com)
2. Click **"New +"** → **"Web Service"**
3. Connect your GitHub repository
4. Configure:

   - **Name**: `restaurant-finder-api`
   - **Runtime**: `Python 3`
   - **Build Command**:
     ```bash
     pip install -r requirements.txt && playwright install --with-deps chromium
     ```
   - **Start Command**:
     ```bash
     cd api && uvicorn main:app --host 0.0.0.0 --port $PORT
     ```
   - **Root Directory**: `backend/python`

5. Add environment variables (same as Railway)
6. Choose **Free** plan
7. Click **Create Web Service**

### Render Configuration

The `render.yaml` file is already configured:

```yaml
services:
  - type: web
    name: restaurant-finder-api
    runtime: python
    plan: free
    buildCommand: pip install -r requirements.txt && playwright install --with-deps chromium
    startCommand: cd api && uvicorn main:app --host 0.0.0.0 --port $PORT
```

---

## ✈️ Fly.io Deployment

Fly.io offers always-on free tier with better performance.

### Prerequisites

```bash
# Install flyctl
curl -L https://fly.io/install.sh | sh

# Login
flyctl auth login
```

### Deploy

```bash
# Navigate to project root (where fly.toml is)
cd /path/to/restaurant-finder

# Create app (first time only)
flyctl launch --no-deploy

# Set environment variables
flyctl secrets set SUPABASE_URL="your-url"
flyctl secrets set SUPABASE_KEY="your-key"
flyctl secrets set GOOGLE_MAPS_API_KEY="your-key"

# Deploy
flyctl deploy
```

### Fly.io Configuration

The `fly.toml` file is already configured at project root.

---

## ☁️ Google Cloud Run

### Deploy to Cloud Run

```bash
# Install gcloud CLI
# https://cloud.google.com/sdk/docs/install

# Authenticate
gcloud auth login

# Set project
gcloud config set project YOUR_PROJECT_ID

# Navigate to backend
cd backend/python

# Build and deploy
gcloud run deploy restaurant-finder-api \
  --source . \
  --platform managed \
  --region us-central1 \
  --allow-unauthenticated \
  --set-env-vars SUPABASE_URL=your-url,SUPABASE_KEY=your-key,GOOGLE_MAPS_API_KEY=your-key
```

---

## 🐘 Heroku (Not Free Anymore)

Heroku discontinued their free tier but here's how to deploy if you want to use it:

### Create Procfile

Already created at `backend/python/Procfile`:

```
web: cd api && uvicorn main:app --host 0.0.0.0 --port $PORT
```

### Deploy

```bash
# Install Heroku CLI
# https://devcenter.heroku.com/articles/heroku-cli

# Login
heroku login

# Create app
heroku create restaurant-finder-api

# Add Python buildpack
heroku buildpacks:add heroku/python

# Set environment variables
heroku config:set SUPABASE_URL="your-url"
heroku config:set SUPABASE_KEY="your-key"
heroku config:set GOOGLE_MAPS_API_KEY="your-key"

# Deploy
git push heroku main
```

---

## 🔧 Post-Deployment Configuration

### 1. Update CORS Settings

After deploying, update `backend/python/api/main.py` to include your frontend URL:

```python
# Add your frontend URL to ALLOWED_ORIGINS environment variable
allowed_origins_str = os.getenv(
    "ALLOWED_ORIGINS",
    "http://localhost:3000,https://your-frontend.vercel.app"
)
```

Or set the `ALLOWED_ORIGINS` environment variable in your deployment platform:

```
ALLOWED_ORIGINS=http://localhost:3000,https://your-frontend.vercel.app
```

### 2. Test the Deployment

```bash
# Health check
curl https://your-api-url.com/

# Test restaurants endpoint
curl https://your-api-url.com/api/restaurants

# Test API docs
# Visit: https://your-api-url.com/docs
```

### 3. Update Frontend

Update your frontend's `NEXT_PUBLIC_API_URL` environment variable:

```bash
NEXT_PUBLIC_API_URL=https://your-api-url.com
```

---

## 🐛 Troubleshooting

### Issue: Playwright fails in container

**Solution**: Make sure Playwright is installed with dependencies:

```bash
playwright install --with-deps chromium
```

### Issue: Module not found errors

**Solution**: Ensure `requirements.txt` includes all dependencies and paths are correct.

### Issue: Port binding errors

**Solution**: Make sure you're using the `PORT` environment variable provided by the platform:

```python
port = int(os.getenv("PORT", 8000))
```

### Issue: CORS errors from frontend

**Solution**: Add your frontend URL to CORS allowed origins (see Post-Deployment Configuration above).

### Issue: Database connection fails

**Solution**:

1. Verify environment variables are set correctly
2. Check Supabase URL and key
3. Ensure Supabase project is not paused

### Issue: Cold starts (Railway/Render free tier)

**Solution**:

- Accept it for free tier (30-60 second delay after inactivity)
- Upgrade to paid tier ($5-7/month) for always-on
- Use Fly.io instead (free tier doesn't sleep)
- Implement a health check ping service (e.g., Uptime Robot)

---

## 💰 Cost Comparison

| Platform             | Free Tier       | Paid Tier | Cold Starts | Recommended           |
| -------------------- | --------------- | --------- | ----------- | --------------------- |
| **Railway**          | $5 credit/month | $5/month  | Yes (free)  | ⭐ Best for beginners |
| **Render**           | 750 hrs/month   | $7/month  | Yes         | Good alternative      |
| **Fly.io**           | 3 VMs, 160GB    | $3/month  | No          | ⭐ Best performance   |
| **Google Cloud Run** | 2M requests     | Pay-as-go | Yes         | Best for scale        |
| **Heroku**           | ❌ None         | $7/month  | No          | Not recommended       |

---

## 📊 Monitoring

### Railway

- Dashboard shows CPU, memory, and network usage
- View logs in real-time
- Set up alerts for downtime

### Render

- Metrics tab shows resource usage
- Logs available in dashboard
- Email notifications for issues

### Fly.io

- Use `flyctl status` to check app status
- Use `flyctl logs` to view logs
- Metrics available in dashboard

---

## 🔐 Security Best Practices

1. **Never commit secrets** - Use environment variables
2. **Use HTTPS only** - All platforms provide SSL by default
3. **Restrict CORS** - Only allow your frontend domains
4. **Monitor API usage** - Set up alerts for unusual activity
5. **Keep dependencies updated** - Regularly update `requirements.txt`

---

## 🎯 Quick Start Summary

**Fastest deployment (Railway):**

```bash
1. Go to railway.app
2. Deploy from GitHub
3. Set root directory: backend/python
4. Add environment variables
5. Deploy!
```

**Your API will be live at**: `https://your-app.railway.app`

**Next**: Update your frontend's `NEXT_PUBLIC_API_URL` and redeploy.

---

## 📚 Additional Resources

- [Railway Docs](https://docs.railway.app)
- [Render Docs](https://render.com/docs)
- [Fly.io Docs](https://fly.io/docs)
- [FastAPI Deployment](https://fastapi.tiangolo.com/deployment/)
- [Docker Best Practices](https://docs.docker.com/develop/dev-best-practices/)
