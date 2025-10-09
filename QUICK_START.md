# ⚡ Quick Start Deployment Guide

## 🎯 Goal

Deploy your Restaurant Finder app for **$0-5/month**

## 📦 What You'll Deploy

1. **Frontend** on Vercel (FREE ✅)
2. **Backend** on Railway (FREE with $5 credit ✅)
3. **Database** on Supabase (FREE tier ✅)

---

## 🚀 Step-by-Step Deployment (30 minutes)

### STEP 1: Setup Supabase (5 min)

1. Go to [supabase.com](https://supabase.com)
2. Create a free account
3. Click "New Project"
4. Fill in:
   - Name: `restaurant-finder`
   - Database Password: (generate and save it)
   - Region: Choose closest to you
5. Wait for project to be created
6. Go to Settings → API
7. Copy these values (you'll need them):

   - `Project URL` (e.g., https://xxxxx.supabase.co)
   - `anon public key` (starts with eyJ...)

8. Go to SQL Editor
9. Run the schema from `backend/python/etl/schema.sql`
10. Run any migrations from `backend/python/etl/migrations/`

✅ **Supabase is ready!**

---

### STEP 2: Deploy Backend to Railway (10 min)

1. Go to [railway.app](https://railway.app)
2. Sign in with GitHub
3. Click "New Project"
4. Choose "Deploy from GitHub repo"
5. Select your `restaurant-finder` repository
6. Click "Add variables"
7. Add these environment variables:

```
SUPABASE_URL=<paste your Supabase URL>
SUPABASE_KEY=<paste your Supabase anon key>
PORT=8000
```

8. Go to Settings:

   - **Root Directory:** `backend/python`
   - **Build Command:** `pip install -r requirements.txt && playwright install chromium`
   - **Start Command:** `cd api && uvicorn main:app --host 0.0.0.0 --port $PORT`

9. Click "Deploy"
10. Wait for deployment (2-3 minutes)
11. Copy your Railway URL (e.g., `https://restaurant-finder-production.up.railway.app`)

12. Test it:

```bash
curl https://your-railway-url.railway.app/
# Should return: {"message": "Restaurant Finder API is running", "status": "healthy"}
```

✅ **Backend is live!**

---

### STEP 3: Deploy Frontend to Vercel (10 min)

1. Go to [vercel.com](https://vercel.com)
2. Sign in with GitHub
3. Click "Add New Project"
4. Import your `restaurant-finder` repository
5. **IMPORTANT:** Configure the Root Directory:

   - Click "Edit" next to Root Directory
   - Set it to: **`frontend`** ⚠️ (This is critical!)
   - Framework Preset will auto-detect as Next.js
   - Build Command: `npm run build` (default)
   - Output Directory: `.next` (default)

6. Click "Environment Variables"
7. Add:

   ```
   NEXT_PUBLIC_API_URL=<paste your Railway URL>
   ```

   (Leave this blank for now if backend isn't deployed yet - you can add it later)

8. Click "Deploy"
9. Wait for deployment (2-3 minutes)
10. Vercel will give you a URL (e.g., `https://restaurant-finder.vercel.app`)

✅ **Frontend is live!**

---

### STEP 4: Update CORS Settings (5 min)

1. Go to your Railway dashboard
2. Click on your service
3. Go to "Variables"
4. Add new variable:

   ```
   ALLOWED_ORIGINS=https://your-app.vercel.app,http://localhost:3000
   ```

5. **OR** Update the code directly in `backend/python/api/main.py`:

```python
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://127.0.0.1:3000",
        "https://your-app.vercel.app",  # Add your Vercel URL here
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)
```

6. Commit and push changes (Railway will auto-redeploy)

✅ **CORS configured!**

---

### STEP 5: Test Everything (5 min)

1. Visit your Vercel URL: `https://your-app.vercel.app`

2. Check that:

   - [ ] Page loads ✅
   - [ ] Restaurants display ✅
   - [ ] Filters work ✅
   - [ ] Business search works ✅
   - [ ] No CORS errors in browser console ✅

3. Open browser console (F12) and check for any errors

✅ **All working!**

---

## 🎉 You're Done!

Your app is now live at:

- **Frontend:** https://your-app.vercel.app
- **Backend:** https://your-api.railway.app
- **Database:** Supabase

**Monthly Cost:** $0 (on free tiers) 🎊

---

## 📊 Free Tier Limits

### Vercel (Frontend)

- ✅ Unlimited bandwidth
- ✅ 100GB hours
- ✅ Automatic SSL
- ✅ Custom domains

### Railway (Backend)

- ✅ $5 credit/month
- ✅ ~500 hours runtime
- ⚠️ Sleeps after inactivity
- 💡 Wakes up in ~1-2 seconds

### Supabase (Database)

- ✅ 500MB database
- ✅ 2GB bandwidth
- ✅ 50MB file storage
- ✅ 50,000 monthly active users

---

## 🚨 Troubleshooting

### Frontend shows "Failed to fetch"

**Solution:** Check CORS settings in backend. Make sure your Vercel URL is in allowed origins.

### Backend crashes on Railway

**Solution:** Check logs in Railway dashboard. Usually a missing environment variable.

### Supabase connection fails

**Solution:** Verify `SUPABASE_URL` and `SUPABASE_KEY` in Railway variables.

### "Playwright browser not found"

**Solution:** Make sure build command includes `playwright install chromium`.

---

## 💰 When You Outgrow Free Tier

### Option 1: Railway Pro ($5/month)

- No sleep/cold starts
- Better performance
- More included hours

### Option 2: Vercel Pro ($20/month)

- Usually not needed for frontend
- Free tier is very generous

### Option 3: Supabase Pro ($25/month)

- 8GB database
- 50GB bandwidth
- Only needed if you have lots of data

---

## 🔄 Future Updates

To update your deployment:

1. Make changes to your code
2. Commit and push to GitHub:
   ```bash
   git add .
   git commit -m "Your update message"
   git push
   ```
3. Railway and Vercel will auto-deploy! 🎉

---

## 📚 More Help

- See `DEPLOYMENT_GUIDE.md` for detailed information
- Check Railway logs: Dashboard → Service → Logs
- Check Vercel logs: Dashboard → Project → Deployments → Logs

---

**Questions?** Open an issue or check the full deployment guide!
