# Quick Setup Guide

## Step-by-Step Setup

### 1. Install Dependencies
```bash
npm install
```

### 2. Create `.env` File
Create a `.env` file in the root directory (`User-Portal/`) with the following content:

```env
NODE_ENV=development
PORT=5000

SUPABASE_URL=https://idvuadzakblmgsipiwnw.supabase.co
SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImlkdnVhZHpha2JsbWdzaXBpd253Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjYyNDc4MTMsImV4cCI6MjA4MTgyMzgxM30.ll_U-TropYagEVMSxwJOEanD15T44jVc2qL_mfr7Yok
SUPABASE_SERVICE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImlkdnVhZHpha2JsbWdzaXBpd253Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2NjI0NzgxMywiZXhwIjoyMDgxODIzODEzfQ.LrI_Jm7vuBB4fX6rYXjMyrkMdDCjaiJFRiyTV8-4KCE

# IMPORTANT: Replace [YOUR-PASSWORD] with your actual Supabase database password
DATABASE_URL=postgresql://postgres:[YOUR-PASSWORD]@db.idvuadzakblmgsipiwnw.supabase.co:5432/postgres

JWT_SECRET=my-super-secret-jwt-key-change-this-in-production
JWT_EXPIRES_IN=7d

ALLOWED_ORIGINS=http://localhost:5173,http://localhost:3000
```

**To get your DATABASE_URL:**
1. Go to Supabase Dashboard
2. Settings > Database
3. Copy the "Connection string" under "Connection pooling"
4. Replace `[YOUR-PASSWORD]` with your database password

### 3. Push Database Schema
```bash
npm run db:push
```

This creates all tables in your Supabase database.

### 4. Create Users in Supabase Auth

Go to Supabase Dashboard > Authentication > Users and create these users:

1. **Super Admin**
   - Email: `super@admin.com`
   - Password: `admin123`
   - Email confirmed: ✅

2. **Admin**
   - Email: `manager@cafe.com`
   - Password: `admin123`
   - Email confirmed: ✅

3. **Staff**
   - Email: `staff@cafe.com`
   - Password: `admin123`
   - Email confirmed: ✅

**Note:** The seed script will automatically create database records for these users when you start the server (if no organizations exist).

### 5. Start the Application
```bash
npm run dev
```

### 6. Access the Application
- Frontend: http://localhost:5173
- Backend API: http://localhost:5000

## Login Credentials

- **Super Admin**: `super@admin.com` / `admin123`
- **Admin**: `manager@cafe.com` / `admin123`
- **Staff**: `staff@cafe.com` / `admin123`

## Troubleshooting

### "Database connection failed"
- Check your `DATABASE_URL` is correct
- Verify your Supabase project is active
- Ensure password is correct (no brackets)

### "User not found in system"
- Make sure users exist in Supabase Auth Dashboard
- Check email addresses match exactly
- Run seed script by restarting server (if no orgs exist)

### "Authentication failed"
- Verify `SUPABASE_URL` and `SUPABASE_SERVICE_KEY` are correct
- Check users are created in Supabase Auth
- Ensure email confirmation is enabled

## Next Steps

1. Log in as Super Admin to create organizations
2. Log in as Admin to manage menu and inventory
3. Log in as Staff to create orders and manage kitchen

Enjoy your Smart Café Management System! ☕

