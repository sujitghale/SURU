# Smart Café Management System

A complete web-based café management system built for academic final-year/major project. Features intelligent order prioritization, demand forecasting, and comprehensive role-based management.

## 🚀 Tech Stack

### Frontend
- **React** (TypeScript)
- **Vite**
- **Tailwind CSS**
- **Recharts** (for analytics)
- **Wouter** (routing)
- **React Query** (data fetching)

### Backend
- **Node.js**
- **Express.js**
- **TypeScript**

### Database & Auth
- **Supabase** (PostgreSQL + Supabase Auth)
- **Drizzle ORM**

## 📋 Prerequisites

- Node.js 18+ and npm
- Supabase account and project
- PostgreSQL database (via Supabase)

## 🛠️ Setup Instructions

### 1. Clone and Install

```bash
cd User-Portal
npm install
```

### 2. Configure Environment Variables

Create a `.env` file in the root directory:

```env
NODE_ENV=development
PORT=5000

# Supabase Configuration
# Get these from Supabase Dashboard > Settings > API
SUPABASE_URL=https://idvuadzakblmgsipiwnw.supabase.co
SUPABASE_ANON_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImlkdnVhZHpha2JsbWdzaXBpd253Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjYyNDc4MTMsImV4cCI6MjA4MTgyMzgxM30.ll_U-TropYagEVMSxwJOEanD15T44jVc2qL_mfr7Yok
SUPABASE_SERVICE_KEY=eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6ImlkdnVhZHpha2JsbWdzaXBpd253Iiwicm9sZSI6InNlcnZpY2Vfcm9sZSIsImlhdCI6MTc2NjI0NzgxMywiZXhwIjoyMDgxODIzODEzfQ.LrI_Jm7vuBB4fX6rYXjMyrkMdDCjaiJFRiyTV8-4KCE

# Database Connection (Supabase PostgreSQL)
# Get this from Supabase Dashboard > Settings > Database > Connection string
# Format: postgresql://postgres:[YOUR-PASSWORD]@db.[PROJECT-REF].supabase.co:5432/postgres
DATABASE_URL=postgresql://postgres:[YOUR-PASSWORD]@db.idvuadzakblmgsipiwnw.supabase.co:5432/postgres

# JWT Configuration
JWT_SECRET=my-super-secret-jwt-key-change-this-in-production
JWT_EXPIRES_IN=7d

# CORS Configuration
ALLOWED_ORIGINS=http://localhost:5173,http://localhost:3000
```

**Important:** Replace `[YOUR-PASSWORD]` in `DATABASE_URL` with your actual Supabase database password.

### 3. Set Up Database Schema

Run the database migrations:

```bash
npm run db:push
```

This will create all necessary tables in your Supabase PostgreSQL database.

### 4. Create Initial Users in Supabase Auth

You need to manually create users in Supabase Auth Dashboard:

1. Go to Supabase Dashboard > Authentication > Users
2. Create these users:
   - **Super Admin**: `super@admin.com` / `admin123`
   - **Admin**: `manager@cafe.com` / `admin123`
   - **Staff**: `staff@cafe.com` / `admin123`

**Note:** The seed data in `server/routes.ts` will automatically create corresponding records in your database tables when you first start the server (if no organizations exist).

### 5. Run the Application

```bash
npm run dev
```

The application will be available at:
- **Frontend**: http://localhost:5173
- **Backend API**: http://localhost:5000

## 👥 User Roles

### 1. Super Admin
- Create and manage organizations
- View system-wide analytics
- Platform owner capabilities

### 2. Admin (Café Owner/Manager)
- Manage menu items
- Manage inventory
- Create and manage staff
- View analytics and reports
- View all orders

### 3. Staff
- Create new orders
- Manage kitchen queue
- Update order status
- Check in/out for attendance

## 🔐 Authentication Flow

1. **Frontend**: User logs in via email/password
2. **Backend**: Verifies credentials with Supabase Auth
3. **Backend**: Returns JWT access token
4. **Frontend**: Stores token and includes in all API requests
5. **Backend**: Verifies JWT token on each request
6. **Backend**: Checks user role and permissions

## 📊 Key Features

### Order Prioritization (Heap Algorithm)
- Implements a **Priority Queue using Max-Heap**
- Prioritizes orders based on:
  - Order priority (high/normal)
  - Order age (waiting time)
- **Time Complexity**: O(log n) for insert/get operations
- **File**: `server/algorithms/orderPriorityHeap.ts`

### Demand Forecasting (Linear Regression)
- Uses **Simple Linear Regression** to predict demand
- Analyzes historical order patterns per hour
- Provides 24-hour demand forecast
- **Formula**: y = mx + c (where x = hour, y = demand)
- **File**: `server/algorithms/demandForecast.ts`

### Role-Based Access Control
- All API endpoints protected with role-based middleware
- Frontend routes protected with role checks
- Organization-level data isolation

## 📁 Project Structure

```
User-Portal/
├── client/              # React frontend
│   └── src/
│       ├── components/  # UI components
│       ├── hooks/       # React hooks
│       ├── pages/       # Page components
│       └── lib/         # Utilities
├── server/              # Express backend
│   ├── algorithms/      # Core algorithms
│   ├── routes.ts        # API routes
│   ├── auth.ts          # Authentication middleware
│   └── storage.ts       # Database operations
├── shared/              # Shared code
│   ├── routes.ts        # API contract definitions
│   └── schema.ts        # Database schema
└── package.json
```

## 🔌 API Endpoints

### Authentication
- `POST /api/login` - Login with email/password
- `POST /api/logout` - Logout
- `GET /api/user` - Get current user

### Organizations (Super Admin)
- `GET /api/organizations` - List organizations
- `POST /api/organizations` - Create organization

### Menu (Admin)
- `GET /api/menu-items?orgId=X` - List menu items
- `POST /api/menu-items` - Create menu item

### Inventory (Admin)
- `GET /api/inventory?orgId=X` - List inventory
- `POST /api/inventory` - Update inventory

### Orders (Admin/Staff)
- `GET /api/orders?orgId=X` - List orders
- `POST /api/orders` - Create order
- `PATCH /api/orders/:id/status` - Update order status
- `GET /api/orders/next-priority?orgId=X` - Get next priority order

### Staff Management (Admin)
- `GET /api/staff?orgId=X` - List staff
- `POST /api/staff` - Create staff member

### Attendance (Staff/Admin)
- `GET /api/attendance?userId=X` - Get attendance records
- `POST /api/attendance/check-in` - Check in
- `POST /api/attendance/check-out` - Check out

### Analytics (Admin/Super Admin)
- `GET /api/analytics/demand-forecast?orgId=X` - Get demand forecast

## 🧪 Testing Credentials

After setting up users in Supabase Auth:

- **Super Admin**: `super@admin.com` / `admin123`
- **Admin**: `manager@cafe.com` / `admin123`
- **Staff**: `staff@cafe.com` / `admin123`

## 📝 Database Schema

- `users` - User accounts with roles
- `organizations` - Café organizations
- `menu_items` - Menu items
- `orders` - Orders
- `order_items` - Order line items
- `inventory` - Inventory items
- `attendance` - Staff attendance records

## 🎯 Algorithm Explanations

### Order Priority Heap
- **Why Heap?** Provides O(log n) insertion and O(1) peek, perfect for real-time order management
- **Priority Score**: `(priority === 'high' ? 1000 : 0) + ageInMinutes`
- **Benefit**: Ensures high-priority and older orders are processed first

### Demand Forecasting
- **Method**: Simple Linear Regression
- **Input**: Historical order counts per hour (0-23)
- **Output**: Predicted demand for each hour
- **Use Case**: Staff scheduling, inventory planning, peak hour identification

## 🚨 Troubleshooting

### Database Connection Issues
- Verify `DATABASE_URL` is correct
- Ensure Supabase project is active
- Check database password is correct

### Authentication Issues
- Verify users exist in Supabase Auth Dashboard
- Check `SUPABASE_URL` and `SUPABASE_SERVICE_KEY` are correct
- Ensure JWT tokens are being sent in Authorization header

### CORS Issues
- Verify `ALLOWED_ORIGINS` includes your frontend URL
- Check browser console for CORS errors

## 📄 License

MIT License - Academic Project

## 👨‍💻 Development

```bash
# Development mode
npm run dev

# Type checking
npm run check

# Build for production
npm run build
```

---

**Built with ❤️ for academic excellence**

