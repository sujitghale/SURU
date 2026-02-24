# 🔧 Database Connection Fix Guide

## Current Error
You're getting `ETIMEDOUT` on port 5432 because you're using the **direct connection** instead of the **connection pooler**.

## ✅ Solution: Use Connection Pooler

### Step 1: Get Connection Pooler String

1. Go to: **https://supabase.com/dashboard/project/idvuadzakblmgsipiwnw/settings/database**

2. Scroll down to **"Connection string"** section

3. Under **"Connection pooling"**, click on **"URI"** tab (NOT "Direct connection")

4. Copy the **entire connection string** - it should look like:
   ```
   postgresql://postgres.[PROJECT-REF]:[PASSWORD]@aws-0-[region].pooler.supabase.com:6543/postgres
   ```

### Step 2: Update Your .env File

Open `User-Portal/.env` file and replace the `DATABASE_URL` line:

**❌ WRONG (Direct connection - causes timeout):**
```env
DATABASE_URL=postgresql://postgres:sujit9827110969@db.idvuadzakblmgsipiwnw.supabase.co:5432/postgres
```

**✅ CORRECT (Connection pooler - works reliably):**
```env
DATABASE_URL=postgresql://postgres.[REF]:sujit9827110969@aws-0-[region].pooler.supabase.com:6543/postgres
```

### Key Differences:
- ✅ Port **6543** (pooler) instead of **5432** (direct)
- ✅ Hostname contains **`.pooler.`** or **`pooler.supabase.com`**
- ✅ No square brackets `[]` around password
- ✅ Format: `postgres.[REF]:password@pooler-host:6543/postgres`

### Step 3: Verify Your .env File

Make sure your `.env` file looks like this:

```env
NODE_ENV=development
PORT=5000

SUPABASE_URL=https://idvuadzakblmgsipiwnw.supabase.co
SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...
SUPABASE_SERVICE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9...

# Use Connection Pooler (port 6543) - NOT direct connection (port 5432)
DATABASE_URL=postgresql://postgres.[REF]:sujit9827110969@aws-0-[region].pooler.supabase.com:6543/postgres

JWT_SECRET=my-super-secret-jwt-key-change-this-in-production
JWT_EXPIRES_IN=7d

ALLOWED_ORIGINS=http://localhost:5173,http://localhost:3000
```

### Step 4: Test Connection

After updating, save the file and run:
```bash
npm run dev
```

## 🚨 Still Having Issues?

If you still get timeout errors:

1. **Double-check** you copied the **Connection Pooler** string (not Direct connection)
2. **Verify** the port is **6543** (not 5432)
3. **Check** there are **no brackets** `[]` around the password
4. **Ensure** no extra spaces around the `=` sign
5. **Try** restarting your terminal/IDE after saving `.env`

## 📝 Quick Checklist

- [ ] Using Connection Pooler URI (not Direct connection)
- [ ] Port is 6543 (not 5432)
- [ ] No brackets around password
- [ ] No spaces around `=` sign
- [ ] File saved as `.env` (not `.env.txt`)
- [ ] File is in `User-Portal/` directory (same as package.json)

---

**Need help?** Share the first part of your DATABASE_URL (hide password):
```
DATABASE_URL=postgresql://postgres.xxxxx:...
```

