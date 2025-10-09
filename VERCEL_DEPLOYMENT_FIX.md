# 🔧 Vercel Deployment Fix

## Issue: "No Next.js version detected"

### ✅ Solution: Set the Root Directory

When deploying to Vercel, you **must** set the Root Directory to `frontend` because your Next.js app is not in the root of your repository.

---

## 📋 Step-by-Step Fix

### Option 1: Fix in Vercel Dashboard (Recommended)

1. **Go to your Vercel project** (if already created)

   - Or start new deployment at [vercel.com](https://vercel.com)

2. **Find the Root Directory setting:**

   - If deploying new: Look for "Root Directory" in the configuration screen
   - If already deployed: Go to Project Settings → General → Root Directory

3. **Click "Edit" next to Root Directory**

4. **Enter:** `frontend` ⚠️

5. **Save and Redeploy**

### Option 2: Deploy via Vercel CLI

```bash
# Install Vercel CLI
npm install -g vercel

# Navigate to frontend directory
cd frontend

# Deploy from there
vercel --prod
```

This way Vercel automatically detects it's in the right directory!

---

## 🎯 Complete Deployment Steps

### Method 1: Vercel Dashboard (Easiest)

1. Go to [vercel.com](https://vercel.com)
2. Sign in with GitHub
3. Click "Add New Project"
4. Select your `restaurant-finder` repository
5. **Configuration screen will appear:**

   **⚠️ CRITICAL STEP:**

   - Look for "Root Directory"
   - Click "Edit"
   - Type: **`frontend`**
   - Click "Continue"

6. Framework will auto-detect as Next.js ✅
7. Build settings will populate automatically ✅
8. Add environment variables:
   ```
   NEXT_PUBLIC_API_URL=<your-railway-backend-url>
   ```
9. Click "Deploy"
10. Wait 2-3 minutes
11. Your app is live! 🎉

---

### Method 2: Vercel CLI (Alternative)

```bash
# Step 1: Install Vercel CLI
npm install -g vercel

# Step 2: Navigate to frontend
cd frontend

# Step 3: Login to Vercel
vercel login

# Step 4: Deploy
vercel --prod

# Follow the prompts:
# - Set up and deploy? Yes
# - Which scope? (select your account)
# - Link to existing project? No
# - What's your project name? restaurant-finder
# - In which directory is your code? ./ (current directory is frontend)
# - Auto-detected Next.js, continue? Yes
# - Override settings? No
```

---

## 🔍 Why This Happens

Your project structure is:

```
restaurant-finder/          ← Root of repository
├── frontend/               ← Next.js app is HERE
│   ├── package.json        ← package.json with "next" is HERE
│   ├── src/
│   └── ...
├── backend/
└── ...
```

**Vercel by default looks at the repository root** and doesn't find `package.json` with Next.js.

**Solution:** Tell Vercel to look in the `frontend/` directory instead!

---

## ✅ Verification Checklist

After setting Root Directory to `frontend`, you should see:

- [ ] Framework detected as "Next.js" ✅
- [ ] Build Command shows: `npm run build` ✅
- [ ] Output Directory shows: `.next` ✅
- [ ] Install Command shows: `npm install` ✅

If you see all these, you're good to deploy!

---

## 🚨 Common Mistakes

### ❌ Wrong:

```
Root Directory: (empty or /)
```

**Error:** "No Next.js version detected"

### ✅ Correct:

```
Root Directory: frontend
```

**Success:** "Next.js detected"

---

## 📸 Visual Guide

### What You Should See:

1. **Project Configuration Screen:**

   ```
   Root Directory: [Edit]  <-- Click here
   ```

2. **After clicking Edit:**

   ```
   Root Directory: [frontend]  <-- Type this
   Framework Preset: Next.js ✅
   ```

3. **Build Settings (auto-populated):**
   ```
   Build Command: npm run build
   Output Directory: .next
   Install Command: npm install
   ```

If you see this, you're ready to deploy! ✅

---

## 🔄 If Already Deployed (Failed)

1. **Go to your Vercel project**
2. **Click Settings**
3. **Scroll to "Root Directory"**
4. **Click "Edit"**
5. **Enter: `frontend`**
6. **Save**
7. **Go to Deployments tab**
8. **Click "..." on latest deployment**
9. **Click "Redeploy"**
10. **Should succeed now!** ✅

---

## 💡 Pro Tips

### Tip 1: Use vercel.json in frontend/

The `frontend/vercel.json` file has been created for you. This helps Vercel auto-configure when it's in the right directory.

### Tip 2: Deploy backend first

If you haven't deployed the backend yet, you can:

- Deploy frontend first (will build successfully)
- Add `NEXT_PUBLIC_API_URL` environment variable later
- Redeploy to pick up the env var

### Tip 3: Check build logs

If deployment fails:

- Click on the failed deployment
- Read the build logs
- Usually shows exactly what's missing

---

## 🆘 Still Having Issues?

### Error: "No Next.js version detected"

**Solution:** Double-check Root Directory is set to `frontend`

### Error: "Build failed" (other reason)

**Check:**

1. Is `frontend/package.json` committed to git? ✅
2. Is `frontend/package-lock.json` committed? ✅
3. Are there any errors in build logs?

### Error: "Module not found"

**Solution:** Make sure all dependencies are in `frontend/package.json`

### Environment variable issues

**Solution:**

- Can deploy without `NEXT_PUBLIC_API_URL` first
- Add it later in Project Settings → Environment Variables
- Redeploy

---

## ✨ Success!

Once deployed successfully, you'll get:

- ✅ Live URL: `https://your-app.vercel.app`
- ✅ Automatic SSL certificate
- ✅ CDN distribution
- ✅ Auto-deploy on git push

---

## 🎯 Quick Reference

**Root Directory:** `frontend` ⚠️ **MUST BE SET**

**Environment Variables:**

```bash
NEXT_PUBLIC_API_URL=https://your-backend.railway.app
NEXT_PUBLIC_MAPBOX_TOKEN=pk.xxxx (optional)
```

**Build Settings (auto):**

```bash
Build Command: npm run build
Output Directory: .next
Install Command: npm install
```

---

## 📞 Need More Help?

- Check the main [QUICK_START.md](./QUICK_START.md) guide
- Review [DEPLOYMENT_GUIDE.md](./DEPLOYMENT_GUIDE.md)
- Vercel documentation: [vercel.com/docs](https://vercel.com/docs)

---

**Bottom line:** Set Root Directory to `frontend` and it will work! 🚀
