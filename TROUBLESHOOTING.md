# 🔧 Troubleshooting Login Issues

## Problem: Cannot Sign In After Creating Users

If you're having trouble logging in, follow these steps:

### Step 1: Verify Users Exist in Supabase Auth

1. Go to: **https://supabase.com/dashboard/project/idvuadzakblmgsipiwnw/auth/users**
2. Check if these users exist:
   - `super@admin.com`
   - `manager@cafe.com`
   - `staff@cafe.com`

**If users don't exist:**
- The seed script should create them automatically when you start the server
- Check the server console for any error messages
- Users are created when you first start the server (if no organizations exist)

### Step 2: Verify Users Exist in Database

The seed script creates users in both Supabase Auth AND your database. Check the server console when you run `npm run dev` - you should see messages like:
```
Creating user: super@admin.com
✓ Created user: super@admin.com
```

### Step 3: Check Server Console for Errors

When you start the server, look for:
- ✅ `Creating user: ...` messages
- ✅ `✓ Created user: ...` messages
- ❌ Any error messages about user creation

### Step 4: Manual User Creation (If Needed)

If users weren't created automatically, you can create them manually:

#### Option A: Via Supabase Dashboard
1. Go to: **Supabase Dashboard > Authentication > Users**
2. Click **"Add User"**
3. Create each user:
   - **Email**: `super@admin.com`
   - **Password**: `admin123`
   - **Auto Confirm User**: ✅ Checked

Repeat for:
- `manager@cafe.com` / `admin123`
- `staff@cafe.com` / `admin123`

#### Option B: Via API (Run this in your terminal)

You can also trigger the seed script by restarting your server. The seed script will:
- Check if users exist in database
- Create missing users in Supabase Auth
- Create missing users in database

### Step 5: Test Login

Try logging in with:
- **Email**: `super@admin.com`
- **Password**: `admin123`

### Step 6: Check Browser Console

Open browser DevTools (F12) and check:
1. **Console tab** - Look for any error messages
2. **Network tab** - Check the `/api/login` request:
   - Status should be `200` (success)
   - If `401`, check the response message

### Common Issues

#### Issue 1: "User not found in system"
**Cause**: User exists in Supabase Auth but not in database  
**Fix**: Restart the server - seed script will create database record

#### Issue 2: "Invalid credentials"
**Cause**: Wrong email/password or user doesn't exist in Supabase Auth  
**Fix**: 
- Verify user exists in Supabase Dashboard > Auth > Users
- Check password is correct (`admin123`)
- Try resetting password in Supabase Dashboard

#### Issue 3: "Email not confirmed"
**Cause**: User created but email not confirmed  
**Fix**: In Supabase Dashboard > Auth > Users, ensure "Email Confirmed" is checked

### Step 7: Reset Everything (Last Resort)

If nothing works, you can reset:

1. **Delete users from Supabase Auth:**
   - Go to Supabase Dashboard > Auth > Users
   - Delete: `super@admin.com`, `manager@cafe.com`, `staff@cafe.com`

2. **Delete organization from database:**
   - Go to Supabase Dashboard > Table Editor > `organizations`
   - Delete the "Smart Cafe" organization

3. **Restart server:**
   ```bash
   npm run dev
   ```
   - This will trigger the seed script to recreate everything

### Still Having Issues?

Check the server logs when you try to login. The error message will tell you exactly what's wrong:
- `Invalid credentials` → Wrong password or user doesn't exist in Auth
- `User not found in system` → User exists in Auth but not in database
- `Login failed` → Check server console for detailed error

---

**Quick Test:**
1. Start server: `npm run dev`
2. Check console for user creation messages
3. Try login: `super@admin.com` / `admin123`
4. Check browser console for errors

