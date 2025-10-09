# 🔧 Fix Railway Deployment - Step by Step

Your code is fixed and pushed to GitHub! Now you need to update Railway's configuration.

## 🎯 The Issue

Railway is running the **wrong startup command**. It's using `start.sh` (local development) instead of the proper container command.

---

## ✅ Fix in 3 Steps

### Step 1: Go to Railway Dashboard

1. Open [railway.app](https://railway.app)
2. Sign in
3. Go to your **restaurant-finder** project
4. Click on your **backend service**

---

### Step 2: Update Settings

Click **"Settings"** tab, then check/update these:

#### ⚠️ CRITICAL: Root Directory

```
Root Directory: backend/python
```

**Why:** This tells Railway where your backend code is. Without this, it can't find `railway.json`!

#### ⚠️ CRITICAL: Start Command

Find **"Start Command"** or **"Custom Start Command"**

**Delete any existing command** and enter:

```bash
cd api && uvicorn main:app --host 0.0.0.0 --port $PORT
```

**OR** if you see an option to "Use railway.json", select that!

#### Build Command (Optional)

Should be:

```bash
pip install -r requirements.txt && playwright install --with-deps chromium
```

(This might already be set from `railway.json`)

---

### Step 3: Redeploy

1. Go to **"Deployments"** tab
2. Click **"Deploy"** or **"Redeploy"** button
3. Watch the build logs

**Look for:**

```
✅ Installing dependencies...
✅ Installing Playwright...
✅ Starting uvicorn...
✅ Deployment successful
```

**You should NOT see:**

```
❌ Virtual environment not found...  # If you see this, settings are wrong!
```

---

## 🧪 Test Your Deployment

After deployment succeeds, test:

```bash
# Replace with YOUR Railway URL
curl https://your-app.railway.app/

# Expected:
{"message":"Restaurant Finder API is running","status":"healthy"}
```

✅ If you see this: **YOU'RE LIVE!**

---

## 📋 Environment Variables

Make sure these are set in Railway **Variables** tab:

```bash
SUPABASE_URL=https://your-project.supabase.co
SUPABASE_KEY=your-supabase-anon-key
GOOGLE_MAPS_API_KEY=your-google-maps-api-key
ALLOWED_ORIGINS=http://localhost:3000,https://your-app.vercel.app
PORT=8000
```

---

## 🐛 Still Getting venv Error?

If you still see "Virtual environment not found" after following these steps:

### Check 1: Root Directory

- **Must be:** `backend/python`
- **NOT:** empty or `/` or `backend` or anything else

### Check 2: Start Command

- **Must be:** `cd api && uvicorn main:app --host 0.0.0.0 --port $PORT`
- **NOT:** `./start.sh` or `start.sh` or anything else

### Check 3: Railway.json

Railway should detect and use `backend/python/railway.json` automatically if:

- Root Directory is set to `backend/python` ✅
- The file exists in GitHub ✅ (it does - you just pushed it!)

---

## 📸 Visual Guide

### What Your Settings Should Look Like:

```
Service Settings:
├── Root Directory:  backend/python          ← MUST BE SET!
├── Build Command:   (from railway.json)     ← Auto-detected
├── Start Command:   cd api && uvicorn...    ← MUST BE THIS!
└── Environment Variables:
    ├── SUPABASE_URL
    ├── SUPABASE_KEY
    ├── GOOGLE_MAPS_API_KEY
    ├── ALLOWED_ORIGINS
    └── PORT
```

---

## 💡 Why This Happens

**Railway's default behavior:**

1. Looks at repository root
2. Finds `start.sh` (your local dev script)
3. Runs it ❌

**What we need Railway to do:**

1. Look at `backend/python/` (Root Directory)
2. Find `railway.json`
3. Use the startCommand from there ✅

---

## 🚀 Alternative: Create Nixpacks Config

If Railway isn't picking up `railway.json`, create this file:

**File:** `backend/python/nixpacks.toml`

```toml
[phases.setup]
nixPkgs = ["python311", "playwright-driver"]

[phases.install]
cmds = ["pip install -r requirements.txt", "playwright install chromium"]

[start]
cmd = "cd api && uvicorn main:app --host 0.0.0.0 --port $PORT"
```

Then push to GitHub:

```bash
git add backend/python/nixpacks.toml
git commit -m "Add nixpacks config for Railway"
git push origin main
```

Railway will auto-detect this!

---

## ✅ Success Checklist

After fixing Railway settings:

- [ ] Root Directory set to `backend/python`
- [ ] Start Command is correct (no start.sh!)
- [ ] All environment variables added
- [ ] Redeployed
- [ ] Build logs show success
- [ ] Health check passes (curl test)
- [ ] No venv error messages
- [ ] API docs accessible at `/docs`

**All checked?** 🎉 **You're deployed!**

---

## 🎯 Quick Summary

| What         | Current (Broken)         | Fixed                     |
| ------------ | ------------------------ | ------------------------- |
| **Command**  | `start.sh` ❌            | `cd api && uvicorn...` ✅ |
| **Root Dir** | Not set / wrong ❌       | `backend/python` ✅       |
| **Error**    | Virtual env not found ❌ | Runs successfully ✅      |

---

## 📞 Need Help?

If you're still stuck:

1. **Screenshot** your Railway Settings page
2. **Copy** the full build log from Railway
3. **Check** that Root Directory shows `backend/python`

The issue is 100% in Railway's configuration, not your code! The code is correct now.

---

**Go fix those Railway settings and you'll be live in 2 minutes!** 🚀
