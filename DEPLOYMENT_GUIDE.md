# Vercel Deployment Guide

## Prerequisites

1. **GitHub Repository**: You'll need to push this project to a GitHub repository
2. **Vercel Account**: Ensure you have a Vercel account linked to your GitHub account
3. **Environment Variables**: Have all required environment variables ready (see below)

## Step 1: Push to GitHub

```bash
# If you don't have a GitHub repo yet, create one first on GitHub.com
# Then add the remote and push:
git remote add origin https://github.com/YOUR_USERNAME/YOUR_REPO_NAME.git
git branch -M main
git push -u origin main
```

## Step 2: Connect to Vercel

1. Go to [vercel.com](https://vercel.com) and sign in
2. Click "Add New Project"
3. Import from your GitHub repository
4. Vercel will detect it's a Next.js project automatically

## Step 3: Configure Environment Variables in Vercel

In your Vercel project settings, add these environment variables:

### Required Variables

| Variable | Description | Source |
|----------|-------------|----------|
| `NEXT_PUBLIC_SUPABASE_URL` | Your Supabase project URL | `.env.local` |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Your Supabase anon key | `.env.local` |

### Optional Variables (Recommended)

| Variable | Description | Source |
|----------|-------------|----------|
| `SUPABASE_SERVICE_ROLE_KEY` | Supabase service role key (server-side operations) | Supabase Dashboard > Settings > API |
| `GHL_PIT_TOKEN` | GoHighLevel Private Integration Token | `.env.local` |
| `GHL_LOCATION_ID` | GHL Location ID (for PIT fallback) | `.env.local` |
| `OPENAI_API_KEY` | OpenAI API key for AI features | Your OpenAI account |

### OAuth Variables (if using GHL OAuth instead of PIT)

| Variable | Description | Example |
|----------|-------------|----------|
| `GHL_CLIENT_ID` | GHL OAuth Client ID | Your GHL app |
| `GHL_CLIENT_SECRET` | GHL OAuth Client Secret | Your GHL app |
| `GHL_OAUTH_REDIRECT_URI` | OAuth redirect URL | `https://your-app.vercel.app/api/auth/ghl/callback` |
| `GHL_OAUTH_COOKIE_SECRET` | Cookie signing secret (min 16 chars) | Generate a secure random string |

### Twilio Variables (Optional - for SMS notifications)

| Variable | Description |
|----------|-------------|
| `TWILIO_ACCOUNT_SID` | Twilio account SID |
| `TWILIO_AUTH_TOKEN` | Twilio auth token |
| `TWILIO_PHONE_NUMBER` | Twilio phone number |

## Step 4: Update Supabase Redirect URLs

After deployment, update your Supabase dashboard:

1. Go to [Supabase Dashboard](https://supabase.com/dashboard) → Your Project → Authentication → URL Configuration
2. Update **Site URL** to your Vercel deployment URL: `https://your-app.vercel.app`
3. Add to **Redirect URLs**:
   - `https://your-app.vercel.app/auth/callback`

## Step 5: Update GoHighLevel OAuth (if using OAuth)

If using GHL OAuth instead of PIT token:

1. Go to your GHL Marketplace app or OAuth app settings
2. Update **Redirect URI** to: `https://your-app.vercel.app/api/auth/ghl/callback`

## Deployment Settings

The project uses `vercel.json` for configuration:

```json
{
  "framework": "nextjs",
  "buildCommand": "npm run build",
  "devCommand": "npm run dev",
  "installCommand": "npm install"
}
```

No additional configuration needed - Vercel auto-detects Next.js.

## Post-Deployment Checklist

- [ ] Project deployed successfully on Vercel
- [ ] All environment variables configured
- [ ] Supabase redirect URLs updated
- [ ] GHL OAuth redirect URI updated (if using OAuth)
- [ ] Test landing page loads
- [ ] Test login (Google/GitHub)
- [ ] Test GHL connection flow
- [ ] Test dashboard loads
- [ ] Test social planner
- [ ] Test workflows
- [ ] Test opportunities Kanban
- [ ] Test conversations
- [ ] Test settings

## Troubleshooting

### Build Failures

If the build fails:
1. Check the Vercel build logs
2. Ensure all dependencies are in `package.json`
3. Verify environment variables are set correctly
4. Check for TypeScript errors

### Environment Variables Not Working

If environment variables aren't available:
1. Verify variable names match exactly (case-sensitive)
2. Check that required variables are set
3. Try redeploying after updating variables

### Auth Redirect Issues

If authentication redirects aren't working:
1. Verify Supabase redirect URLs match your Vercel domain
2. Check that Site URL is set correctly in Supabase
3. Ensure you're using the correct callback URL format

### GHL Connection Failing

If GHL connection fails:
1. Check that `GHL_PIT_TOKEN` is valid (if using PIT)
2. If using OAuth, verify redirect URI matches Vercel URL
3. Check Vercel logs for specific error messages

## Current Status

The application is **ready for deployment** with:
- All 10 implementation tasks completed
- Local build passes ✓
- Linting passes (with minor warnings) ✓
- Unit tests pass ✓
- Git repository initialized ✓
- Initial commit created ✓

Next: Push to GitHub and deploy to Vercel.
