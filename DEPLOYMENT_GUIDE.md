# 🚀 Deployment Guide

## Frontend Deployment - Vercel (FREE)

### Step 1: Prepare Your Repository

1. **Push code to GitHub** (if not already done):

```bash
git init
git add .
git commit -m "Initial commit"
git remote add origin <your-github-repo-url>
git push -u origin main
```

### Step 2: Deploy to Vercel

1. **Go to [Vercel](https://vercel.com)** and sign in with GitHub
2. **Click "Add New Project"**
3. **Import your GitHub repository**
4. **Configure the project:**

   - **IMPORTANT:** Click "Edit" next to "Root Directory"
   - Set Root Directory to: **`frontend`** ⚠️ (This is critical - Vercel must look in the frontend folder!)
   - Framework Preset: **Next.js** (will auto-detect after setting root directory)
   - Build Command: `npm run build` (default - leave as is)
   - Output Directory: `.next` (default - leave as is)

5. **Add Environment Variables:**

   - Click "Environment Variables"
   - Add: `NEXT_PUBLIC_API_URL` = `<your-backend-url>` (e.g., `https://your-app.railway.app`)
   - Add: `NEXT_PUBLIC_MAPBOX_TOKEN` = `<your-mapbox-token>` (if using Mapbox)

6. **Click "Deploy"** ✅

### Step 3: Configure Custom Domain (Optional)

- Go to Project Settings → Domains
- Add your custom domain or use the free `.vercel.app` domain

---

## Backend Deployment - Cost Analysis & Options

### 🏆 RECOMMENDED: Railway (FREE Tier Available)

**Cost:** $0 - $5/month

- ✅ **Free tier:** 500 hours/month ($5 credit)
- ✅ **Easy deployment** from GitHub
- ✅ **Supports Python & Playwright**
- ✅ **Auto-scaling**
- ✅ **PostgreSQL support** (though you're using Supabase)
- ✅ **Environment variables** management
- ⚠️ **Sleep after inactivity** on free tier

**Monthly estimate:** $0-5 depending on usage

### Deploy to Railway:

1. Go to [railway.app](https://railway.app)
2. Sign in with GitHub
3. Click "New Project" → "Deploy from GitHub repo"
4. Select your repository
5. Configure:

   - **Root Directory:** `backend/python/api`
   - **Start Command:** `uvicorn main:app --host 0.0.0.0 --port $PORT`
   - **Build Command:** `pip install -r ../../requirements.txt && playwright install chromium`

6. Add Environment Variables:

   ```
   SUPABASE_URL=<your-supabase-url>
   SUPABASE_KEY=<your-supabase-key>
   GOOGLE_MAPS_API_KEY=<your-google-maps-key>
   PORT=8000
   ```

7. Deploy! 🎉

---

### Option 2: Render (FREE Tier Available)

**Cost:** $0 - $7/month

- ✅ **Free tier:** 750 hours/month
- ✅ **Easy deployment**
- ✅ **PostgreSQL included** (512MB)
- ⚠️ **Spins down after 15 min inactivity**
- ⚠️ **Cold start:** 30-60 seconds

**Monthly estimate:** $0-7

### Deploy to Render:

1. Go to [render.com](https://render.com)
2. Click "New +" → "Web Service"
3. Connect your GitHub repository
4. Configure:

   - **Name:** restaurant-finder-api
   - **Runtime:** Python 3
   - **Build Command:** `pip install -r backend/python/requirements.txt && playwright install chromium`
   - **Start Command:** `cd backend/python/api && uvicorn main:app --host 0.0.0.0 --port $PORT`

5. Add Environment Variables (same as Railway)
6. Choose "Free" plan
7. Create Web Service

---

### Option 3: Fly.io (Generous FREE Tier)

**Cost:** $0 - $3/month

- ✅ **Free tier:** 3 shared VMs, 160GB bandwidth
- ✅ **No sleep/cold starts**
- ✅ **Better performance**
- ⚠️ **Requires Docker knowledge**
- ⚠️ **Credit card required** (won't charge without approval)

**Monthly estimate:** $0-3

See `fly.io deployment` section below for details.

---

### Option 4: Google Cloud Run (PAY AS YOU GO)

**Cost:** ~$0 - $5/month

- ✅ **First 2 million requests free**
- ✅ **180,000 vCPU-seconds free**
- ✅ **360,000 GiB-seconds free**
- ✅ **Auto-scaling**
- ⚠️ **Cold starts** (can be mitigated)
- ⚠️ **Requires Docker**

**Monthly estimate:** $0-5 for low traffic

---

### Option 5: AWS Lightsail (CHEAPEST ALWAYS-ON)

**Cost:** $3.50 - $5/month

- ✅ **Always-on** (no cold starts)
- ✅ **1GB RAM, 2 vCPUs**
- ✅ **1TB bandwidth**
- ✅ **Predictable pricing**
- ⚠️ **Manual setup** required
- ⚠️ **No auto-scaling**

**Monthly estimate:** $3.50-5 (fixed)

---

### ❌ NOT RECOMMENDED Options

**Heroku Free Tier:** ❌ Discontinued (now starts at $7/month)

**PythonAnywhere:** ❌ Free tier doesn't support async/ASGI

**AWS Lambda/Azure Functions:** ❌ Playwright doesn't work well in serverless

---

## 🏆 RECOMMENDATION SUMMARY

### For Minimum Cost (True $0 budget):

**Railway or Render Free Tier**

- Both offer free tiers
- Railway is slightly better for Python/Playwright
- Accept cold starts for true $0 cost

### For Best Experience ($3-5/month):

**Railway Pro or Fly.io**

- No cold starts
- Better performance
- Worth the small cost for production use

### My Personal Recommendation:

**Railway** (Start free, upgrade if needed)

1. Free $5 credit monthly
2. Best Python/Playwright support
3. Easy GitHub integration
4. Simple environment variable management
5. Upgrade path if needed

---

## Environment Variables Needed

### Backend (.env):

```bash
# Supabase
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_KEY=your-supabase-anon-key

# Google Maps (for geocoding)
GOOGLE_MAPS_API_KEY=your-google-maps-api-key

# Optional
PORT=8000
```

### Frontend (.env.local):

```bash
# Backend API URL (after deploying backend)
NEXT_PUBLIC_API_URL=https://your-backend-url.railway.app

# Mapbox (if using map features)
NEXT_PUBLIC_MAPBOX_TOKEN=your-mapbox-token
```

---

## Post-Deployment Steps

### 1. Update CORS Settings

After deploying backend, update `backend/python/api/main.py`:

```python
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "https://your-frontend.vercel.app",  # Add your Vercel URL
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
```

### 2. Test API Connection

```bash
curl https://your-backend-url.railway.app/
# Should return: {"message": "Restaurant Finder API is running", "status": "healthy"}
```

### 3. Test Frontend

Visit your Vercel URL and check:

- [ ] Restaurants load correctly
- [ ] Filters work
- [ ] Map displays (if enabled)
- [ ] Business search works

---

## Troubleshooting

### Frontend can't connect to backend:

1. Check `NEXT_PUBLIC_API_URL` in Vercel environment variables
2. Verify backend CORS settings include your Vercel URL
3. Check backend health: `curl https://your-backend-url/`

### Backend crashes on Playwright:

1. Ensure Playwright is installed: `playwright install chromium`
2. Add to Railway/Render build command
3. Check platform supports headless browsers

### Supabase connection fails:

1. Verify environment variables are set
2. Check Supabase URL and key are correct
3. Ensure Supabase project is not paused

### Cold starts too slow:

1. Upgrade to paid tier (Railway Pro: $5/month)
2. Use Fly.io (always-on free tier)
3. Implement health check pings (Uptime Robot)

---

## Cost Optimization Tips

### 1. Use Railway Free Tier Smart:

- $5 credit = ~500 hours
- Keep service running 24/7 for ~20 days
- Or use 6-8 hours/day for full month

### 2. Implement Caching:

- Cache expensive operations (CA SOS searches)
- Reduce database queries
- Lower compute costs

### 3. Optimize Docker Image:

- Use slim Python base image
- Only install needed Playwright browsers
- Multi-stage builds

### 4. Monitor Usage:

- Set up billing alerts
- Monitor Railway/Render dashboards
- Track API call volumes

---

## Next Steps

1. ✅ Deploy frontend to Vercel
2. ✅ Deploy backend to Railway (recommended)
3. ✅ Update CORS settings
4. ✅ Test end-to-end
5. ✅ Set up custom domains (optional)
6. ✅ Monitor costs and performance
7. ✅ Upgrade if needed

**Total Cost Estimate:**

- **Frontend (Vercel):** $0 (free forever)
- **Backend (Railway):** $0-5/month
- **Database (Supabase):** $0 (free tier: 500MB, 2GB bandwidth)
- **TOTAL:** $0-5/month 🎉

---

## Additional Resources

- [Vercel Documentation](https://vercel.com/docs)
- [Railway Documentation](https://docs.railway.app)
- [Render Documentation](https://render.com/docs)
- [Fly.io Documentation](https://fly.io/docs)
- [Supabase Documentation](https://supabase.com/docs)
