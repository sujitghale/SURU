import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { z } from "zod";
import { createClient } from "@supabase/supabase-js";
import { verifyAuth, requireAuth, requireRole, requireOrgAccess } from "./auth";
import { OrderPriorityHeap } from "./algorithms/orderPriorityHeap";
import { calculateLinearRegression, predictDemand } from "./algorithms/demandForecast";
import { db } from "./db";
import { users, attendance } from "@shared/schema";
import { eq } from "drizzle-orm";
import { promises as dns } from "dns";
import { sendAdminWelcomeEmail } from "./email";

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseAnonKey = process.env.SUPABASE_ANON_KEY;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_KEY;

if (!supabaseUrl || !supabaseAnonKey || !supabaseServiceKey) {
  throw new Error("Supabase credentials must be set in environment variables");
}

const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {
  // --- API Routes ---

  // Auth Routes - Supabase handles authentication
  // Login is handled by Supabase Auth on frontend
  // Backend verifies JWT tokens
  
  app.post(api.auth.login.path, async (req, res) => {
    try {
      const { email, password } = api.auth.login.input.parse(req.body);
      
      // Use Supabase Auth to sign in
      const { data: authData, error: authError } = await supabaseAdmin.auth.signInWithPassword({
        email,
        password,
      });

      if (authError || !authData.user || !authData.session) {
        console.error("Supabase auth error:", authError?.message);
        res.status(401).json({ message: authError?.message || "Invalid credentials" });
        return;
      }

      // Get user from our database
      const dbUser = await storage.getUserByUsername(email);
      if (!dbUser) {
        console.error(`User ${email} authenticated in Supabase but not found in database`);
        res.status(401).json({ 
          message: "User not found in system. Please contact administrator to create your account." 
        });
        return;
      }

      // Return user data and access token
      res.json({
        ...dbUser,
        accessToken: authData.session.access_token,
      });
    } catch (error) {
      console.error("Login error:", error);
      res.status(500).json({ message: "Login failed" });
    }
  });

  app.post(api.auth.logout.path, async (req, res) => {
    // Logout is handled by Supabase on frontend
    // Backend doesn't need to do anything for stateless JWT
      res.json({ message: "Logged out" });
    });

  app.get(api.auth.me.path, verifyAuth, (req, res) => {
    if (!req.user) {
      res.status(401).json({ message: "Not authenticated" });
      return;
    }
    res.json(req.user);
  });

  // Organizations
  app.get(api.organizations.list.path, verifyAuth, requireRole("super_admin", "admin"), async (req, res) => {
    try {
    const orgs = await storage.getOrganizations();
      console.log("Fetching organizations:", orgs.length, "organizations found");
    res.json(orgs);
    } catch (error: any) {
      console.error("Error fetching organizations:", error);
      res.status(500).json({ message: error.message || "Failed to fetch organizations" });
    }
  });

  app.get(api.organizations.get.path, verifyAuth, async (req, res) => {
    try {
      const id = req.params.id;
      const user = req.user;
      
      // Allow access if:
      // 1. User is super_admin (can access any org)
      // 2. User belongs to this organization
      if (user?.role !== "super_admin" && user?.orgId !== id) {
        return res.status(403).json({ message: "Access denied to this organization" });
      }
      
      const org = await storage.getOrganization(id);
      if (!org) {
        return res.status(404).json({ message: "Organization not found" });
      }
      res.json(org);
    } catch (error: any) {
      console.error("Error fetching organization:", error);
      res.status(500).json({ message: error.message || "Failed to fetch organization" });
    }
  });

  app.post(api.organizations.create.path, verifyAuth, requireRole("super_admin"), async (req, res) => {
    let org: any = null;
    let authUserId: string | null = null;
    
    try {
      const input = api.organizations.create.input.parse(req.body);
      const { adminEmail, adminPassword, adminName, ...orgData } = input;
      
      console.log("Creating organization with admin:", { orgData, adminEmail, adminName });
      
      // Create organization first - include admin email in organization data
      org = await storage.createOrganization({
        ...orgData,
        email: adminEmail, // Save admin email to organization
      });
      console.log("Organization created:", org.id);
      
      // Create admin user in Supabase Auth
      const { data: authUser, error: authError } = await supabaseAdmin.auth.admin.createUser({
        email: adminEmail,
        password: adminPassword,
        email_confirm: true, // Auto-confirm email
      });
      
      if (authError || !authUser.user) {
        console.error("Failed to create admin user in Supabase Auth:", authError);
        // Rollback: delete organization if user creation fails
        if (org) {
          try {
            await storage.deleteOrganization(org.id);
            console.log("Rolled back: deleted organization", org.id);
          } catch (rollbackError) {
            console.error("Failed to rollback organization deletion:", rollbackError);
          }
        }
        res.status(400).json({ 
          message: `Failed to create admin user: ${authError?.message || "Unknown error"}` 
        });
        return;
      }
      
      authUserId = authUser.user.id;
      console.log("Admin user created in Supabase Auth:", authUserId);
      
      // Create admin user in our database
      try {
        const adminUser = await storage.createUser({
          id: authUserId, // Use Supabase Auth UUID
          name: adminName,
          email: adminEmail,
          role: "admin",
          orgId: org.id,
        });
        
        console.log("Admin user created in database:", adminUser.id);
        
        // Send welcome email to admin
        try {
          const dashboardUrl = process.env.FRONTEND_URL || `${req.protocol}://${req.get('host')}`;
          await sendAdminWelcomeEmail({
            adminName: adminName,
            cafeName: org.name,
            cafeAddress: org.address,
            phoneNumber: org.phone || undefined,
            adminEmail: adminEmail,
            temporaryPassword: adminPassword,
            dashboardUrl: dashboardUrl,
          });
          console.log("Welcome email sent to admin:", adminEmail);
        } catch (emailError: any) {
          // Log error but don't fail organization creation if email fails
          console.error("Failed to send welcome email:", emailError);
          // Organization creation still succeeds even if email fails
        }
        
        res.status(201).json(org);
      } catch (dbError: any) {
        console.error("Failed to create admin user in database:", dbError);
        // Rollback: delete auth user and organization
        if (authUserId) {
          try {
            await supabaseAdmin.auth.admin.deleteUser(authUserId);
            console.log("Rolled back: deleted auth user", authUserId);
          } catch (authRollbackError) {
            console.error("Failed to rollback auth user deletion:", authRollbackError);
          }
        }
        if (org) {
          try {
            await storage.deleteOrganization(org.id);
            console.log("Rolled back: deleted organization", org.id);
          } catch (orgRollbackError) {
            console.error("Failed to rollback organization deletion:", orgRollbackError);
          }
        }
        res.status(500).json({ 
          message: `Failed to create admin user in database: ${dbError.message}` 
        });
      }
    } catch (error: any) {
      console.error("Error creating organization:", error);
      
      // Cleanup on any error
      if (authUserId) {
        try {
          await supabaseAdmin.auth.admin.deleteUser(authUserId);
          console.log("Rolled back: deleted auth user", authUserId);
        } catch (authRollbackError) {
          console.error("Failed to rollback auth user deletion:", authRollbackError);
        }
      }
      if (org) {
        try {
          await storage.deleteOrganization(org.id);
          console.log("Rolled back: deleted organization", org.id);
        } catch (orgRollbackError) {
          console.error("Failed to rollback organization deletion:", orgRollbackError);
        }
      }
      
      if (error.name === 'ZodError') {
        const errorDetails = error.errors.map((e: any) => `${e.path.join('.')}: ${e.message}`).join(", ");
        res.status(400).json({ message: `Validation error: ${errorDetails}` });
      } else {
        res.status(500).json({ message: error.message || "Failed to create organization" });
      }
    }
  });

  app.patch(api.organizations.update.path, verifyAuth, requireRole("super_admin"), async (req, res) => {
    try {
      const id = req.params.id;
      const input = api.organizations.update.input.parse(req.body);
      const org = await storage.updateOrganization(id, input);
      res.json(org);
    } catch (error: any) {
      console.error("Error updating organization:", error);
      if (error.name === 'ZodError') {
        const errorDetails = error.errors.map((e: any) => `${e.path.join('.')}: ${e.message}`).join(", ");
        res.status(400).json({ message: `Validation error: ${errorDetails}` });
      } else {
        res.status(500).json({ message: error.message || "Failed to update organization" });
      }
    }
  });

  app.delete(api.organizations.delete.path, verifyAuth, requireRole("super_admin"), async (req, res) => {
    try {
      const id = req.params.id;
      console.log("=== DELETE ORGANIZATION REQUEST ===");
      console.log("Organization ID:", id);
      console.log("User:", req.user?.email);
      
      if (!id) {
        console.error("ERROR: No organization ID provided");
        return res.status(400).json({ message: "Organization ID is required" });
      }
      
      // Verify organization exists before deletion
      const orgs = await storage.getOrganizations();
      const orgExists = orgs.find(o => o.id === id);
      console.log("Organization exists before deletion:", orgExists ? "YES" : "NO");
      if (orgExists) {
        console.log("Organization details:", orgExists);
      }
      
      // Get admin user for this organization
      const admin = await storage.getAdminByOrgId(id);
      console.log("Found admin user:", admin ? admin.email : "none");
      
      // Delete organization (this will cascade delete related data)
      console.log("Calling storage.deleteOrganization...");
      await storage.deleteOrganization(id);
      console.log("Storage delete completed");
      
      // Verify organization is actually deleted
      const orgsAfter = await storage.getOrganizations();
      const stillExists = orgsAfter.find(o => o.id === id);
      if (stillExists) {
        console.error("ERROR: Organization still exists after deletion!");
        return res.status(500).json({ message: "Failed to delete organization - it still exists" });
      }
      console.log("Verified: Organization successfully deleted from database");
      
      // Delete admin user from Supabase Auth if exists
      if (admin) {
        try {
          await supabaseAdmin.auth.admin.deleteUser(admin.id);
          console.log("Admin user deleted from Supabase Auth:", admin.id);
        } catch (authError: any) {
          console.error("Error deleting admin user from Supabase Auth:", authError);
          // Continue even if auth deletion fails
        }
      }
      
      console.log("=== DELETE SUCCESSFUL ===");
      res.json({ message: "Organization deleted successfully" });
    } catch (error: any) {
      console.error("=== DELETE ERROR ===");
      console.error("Error deleting organization:", error);
      const errorMessage = error.message || "Failed to delete organization";
      console.error("Error details:", { message: errorMessage, stack: error.stack });
      res.status(500).json({ message: errorMessage });
    }
  });

  app.get(api.organizations.getAdmin.path, verifyAuth, requireRole("super_admin"), async (req, res) => {
    try {
      const orgId = req.params.id;
      const admin = await storage.getAdminByOrgId(orgId);
      if (!admin) {
        return res.status(404).json({ message: "Admin user not found for this organization" });
      }
      res.json(admin);
    } catch (error: any) {
      console.error("Error fetching admin user:", error);
      res.status(500).json({ message: error.message || "Failed to fetch admin user" });
    }
  });

  app.patch(api.organizations.updateAdmin.path, verifyAuth, requireRole("super_admin"), async (req, res) => {
    try {
      const orgId = req.params.id;
      const input = api.organizations.updateAdmin.input.parse(req.body);
      
      // Get admin user for this organization
      const admin = await storage.getAdminByOrgId(orgId);
      if (!admin) {
        return res.status(404).json({ message: "Admin user not found for this organization" });
      }
      
      // Update user in database
      const updateData: any = {};
      if (input.name) updateData.name = input.name;
      if (input.email) updateData.email = input.email;
      
      const updatedUser = await storage.updateUser(admin.id, updateData);
      
      // Update user in Supabase Auth if email or password changed
      if (input.email || input.password) {
        const authUpdate: any = {};
        if (input.email) authUpdate.email = input.email;
        if (input.password) authUpdate.password = input.password;
        
        const { error: authError } = await supabaseAdmin.auth.admin.updateUserById(admin.id, authUpdate);
        if (authError) {
          console.error("Error updating admin user in Supabase Auth:", authError);
          // Continue even if auth update fails, database update succeeded
        } else {
          console.log("Admin user updated in Supabase Auth:", admin.id);
        }
      }
      
      res.json(updatedUser);
    } catch (error: any) {
      console.error("Error updating admin user:", error);
      if (error.name === 'ZodError') {
        const errorDetails = error.errors.map((e: any) => `${e.path.join('.')}: ${e.message}`).join(", ");
        res.status(400).json({ message: `Validation error: ${errorDetails}` });
      } else {
        res.status(500).json({ message: error.message || "Failed to update admin user" });
      }
    }
  });

  // Menu Items
  app.get(api.menuItems.list.path, verifyAuth, requireOrgAccess, async (req, res) => {
    const orgId = (req.query.orgId as string) || (req.user!.orgId as any);
    if (!orgId) return res.status(400).json({ message: "Org ID required" });
    const items = await storage.getMenuItems(orgId);
    res.json(items);
  });

  app.post(api.menuItems.create.path, verifyAuth, requireRole("admin"), requireOrgAccess, async (req, res) => {
    const input = api.menuItems.create.input.parse(req.body);
    const item = await storage.createMenuItem(input);
    res.status(201).json(item);
  });

  app.patch(api.menuItems.update.path, verifyAuth, requireRole("admin"), requireOrgAccess, async (req, res) => {
    try {
      // Menu item ID is UUID (string)
      const id = req.params.id;
      console.log("Update menu item request:", { id, body: req.body });
      
      // Clean the body - remove orgId and any invalid values
      const cleanedBody: any = {};
      const allowedFields = ['name', 'category', 'price', 'available'];
      
      for (const key of allowedFields) {
        if (req.body[key] !== undefined && req.body[key] !== null) {
          // Skip NaN values
          if (typeof req.body[key] === 'number' && isNaN(req.body[key])) {
            continue;
          }
          // Skip "NaN" strings
          if (typeof req.body[key] === 'string' && req.body[key].toLowerCase() === 'nan') {
            continue;
          }
          cleanedBody[key] = req.body[key];
        }
      }
      
      console.log("Cleaned body:", cleanedBody);
      console.log("Cleaned body keys:", Object.keys(cleanedBody));
      console.log("orgId in cleanedBody?", 'orgId' in cleanedBody, cleanedBody.orgId);
      
      // Validate the input
      const input = api.menuItems.update.input.parse(cleanedBody);
      console.log("Parsed input:", input);
      console.log("Parsed input keys:", Object.keys(input));
      console.log("orgId in parsed input?", 'orgId' in input, (input as any).orgId);
      
      // Double-check: remove orgId if it somehow got through validation
      const finalInput: any = { ...input };
      delete finalInput.orgId;
      delete finalInput.org_id;
      console.log("Final input to storage:", finalInput);
      console.log("Final input keys:", Object.keys(finalInput));
      
      const item = await storage.updateMenuItem(id, finalInput);
      res.json(item);
    } catch (error: any) {
      console.error("Error updating menu item:", error);
      if (error.name === 'ZodError') {
        const errorDetails = error.errors.map((e: any) => `${e.path.join('.')}: ${e.message}`).join(", ");
        console.error("Validation errors:", error.errors);
        res.status(400).json({ message: `Validation error: ${errorDetails}` });
      } else {
        res.status(500).json({ message: error.message || "Failed to update menu item" });
      }
    }
  });

  app.delete(api.menuItems.delete.path, verifyAuth, requireRole("admin"), requireOrgAccess, async (req, res) => {
    try {
      // Menu item ID is UUID (string)
      const id = req.params.id;
      await storage.deleteMenuItem(id);
      res.json({ message: "Menu item deleted successfully" });
    } catch (error: any) {
      console.error("Error deleting menu item:", error);
      res.status(500).json({ message: error.message || "Failed to delete menu item" });
    }
  });

  // Inventory
  app.get(api.inventory.list.path, verifyAuth, requireOrgAccess, async (req, res) => {
      const orgId = (req.query.orgId as string) || (req.user!.orgId as any);
      if (!orgId) return res.status(400).json({ message: "Org ID required" });
      const items = await storage.getInventory(orgId);
      res.json(items);
  });

  app.post(api.inventory.update.path, verifyAuth, requireRole("admin"), requireOrgAccess, async (req, res) => {
      try {
      const input = api.inventory.update.input.parse(req.body);
          // Set orgId from authenticated user
          const inventoryData = {
              ...input,
              orgId: req.user!.orgId!,
          };
          const item = await storage.updateInventory(inventoryData);
      res.status(201).json(item);
      } catch (error: any) {
          console.error("Error updating inventory:", error);
          if (error.name === 'ZodError') {
              const errorDetails = error.errors.map((e: any) => `${e.path.join('.')}: ${e.message}`).join(", ");
              res.status(400).json({ message: `Validation error: ${errorDetails}` });
          } else {
              res.status(500).json({ message: error.message || "Failed to update inventory" });
          }
      }
  });

  // Orders — normalize to camelCase so dashboard Today's Sales and clients get consistent shape
  app.get(api.orders.list.path, verifyAuth, requireOrgAccess, async (req, res) => {
      const orgId = (req.query.orgId as string) || (req.user!.orgId as any);
      if (!orgId) return res.status(400).json({ message: "Org ID required" });
      const raw = await storage.getOrders(orgId);
      const orders = raw.map((o: any) => ({
        ...o,
        createdAt: o.createdAt ?? o.created_at,
        created_at: undefined,
        orgId: o.orgId ?? o.org_id,
        org_id: undefined,
        tableNumber: o.tableNumber ?? o.table_number,
        table_number: undefined,
        paymentMethod: o.paymentMethod ?? o.payment_method,
        payment_method: undefined,
        items: (o.items || []).map((it: any) => ({
          ...it,
          orderId: it.orderId ?? it.order_id,
          order_id: undefined,
          menuItemId: it.menuItemId ?? it.menu_item_id,
          menu_item_id: undefined,
          unitPrice: it.unitPrice ?? it.unit_price,
          unit_price: undefined,
          menuItem: it.menuItem ?? it.menu_item,
          menu_item: undefined,
        })),
      }));
      res.json(orders);
  });

  app.post(api.orders.create.path, verifyAuth, requireRole("admin", "staff"), requireOrgAccess, async (req, res) => {
      try {
          console.log("Order creation request:", { body: req.body, user: req.user });
      const input = api.orders.create.input.parse(req.body);
          console.log("Parsed input:", input);
      const order = await storage.createOrder(input.order, input.items);
          console.log("Order created successfully:", order);
      res.status(201).json(order);
      } catch (error: any) {
     
        console.error("Error creating order:", error);
          if (error.name === 'ZodError') {
              const errorDetails = error.errors.map((e: any) => `${e.path.join('.')}: ${e.message}`).join(", ");
              console.error("Validation errors:", error.errors);
              res.status(400).json({ message: `Validation error: ${errorDetails}` });
          } else {
              res.status(500).json({ message: error.message || "Failed to create order" });
          }
      }
  });

  app.patch(api.orders.updateStatus.path, verifyAuth, requireRole("admin", "staff"), async (req, res) => {
      try {
        // Order ID can be UUID (string) or integer
        const id = req.params.id;
        if (!id || id.trim() === '') {
          return res.status(400).json({ message: `Invalid order ID: ${id}` });
        }
      const { status } = api.orders.updateStatus.input.parse(req.body);
      const updated = await storage.updateOrderStatus(id, status);
        if (!updated) {
          return res.status(404).json({ message: "Order not found" });
        }
      res.json(updated);
      } catch (error: any) {
        console.error("Error updating order status:", error);
        res.status(500).json({ message: error.message || "Failed to update order status" });
      }
  });

  // Algorithms
  app.get(api.orders.nextPriority.path, verifyAuth, requireRole("admin", "staff"), requireOrgAccess, async (req, res) => {
      const orgId = (req.query.orgId as string) || (req.user!.orgId as any);
      const orders = await storage.getOrders(orgId);
      const activeOrders = orders.filter(o => ['created', 'preparing'].includes(o.status));
      
      const heap = new OrderPriorityHeap();
      activeOrders.forEach(o => heap.insertOrder(o));
      
      const next = heap.getNextOrder();
      res.json(next || null);
  });

  app.get(api.analytics.demandForecast.path, verifyAuth, requireRole("super_admin", "admin"), requireOrgAccess, async (req, res) => {
      try {
          const orgId = (req.query.orgId as string) || (req.user!.orgId as any);
          const history = await storage.getOrderHistory(orgId);
          
          console.log(`[Demand Forecast] OrgId: ${orgId}, History data points: ${history.length}`, history);
          
          // If no historical data, return a default forecast
          if (history.length === 0) {
              console.log(`[Demand Forecast] No historical data for org ${orgId}, returning default forecast`);
              const defaultForecast = [];
              for(let i=0; i<24; i++) {
                  defaultForecast.push({ hour: i, predictedDemand: 1 }); // Default to 1 order per hour
              }
              return res.json({ slope: 0, intercept: 1, forecast: defaultForecast });
          }
          
          // If only one data point, create a flat forecast
          if (history.length === 1) {
              const singlePoint = history[0];
              const forecast = [];
              for(let i=0; i<24; i++) {
                  forecast.push({ hour: i, predictedDemand: singlePoint.count });
              }
              return res.json({ slope: 0, intercept: singlePoint.count, forecast });
          }
          
          const dataPoints = history.map(h => ({ x: h.hour, y: h.count }));
          const { slope, intercept } = calculateLinearRegression(dataPoints);
          
          const forecast = [];
          for(let i=0; i<24; i++) {
              forecast.push({ hour: i, predictedDemand: Math.max(0, predictDemand(slope, intercept, i)) });
          }
          
          console.log(`[Demand Forecast] Calculated forecast - Slope: ${slope}, Intercept: ${intercept}`);
          res.json({ slope, intercept, forecast });
      } catch (error: any) {
          console.error("Error in demand forecast:", error);
          res.status(500).json({ message: error.message || "Failed to calculate demand forecast" });
      }
  });

  // Attendance APIs
  app.get(api.attendance.list.path, verifyAuth, async (req, res) => {
      const userId = req.query.userId ? Number(req.query.userId) : undefined;
      const orgId = req.query.orgId ? Number(req.query.orgId) : req.user?.orgId;
      
      // Staff can only see their own attendance
      if (req.user?.role === "staff" && userId !== Number(req.user.id)) {
          res.status(403).json({ message: "Access denied" });
          return;
      }
      
      const records = await storage.getAttendance(userId, orgId);
      res.json(records);
  });

  app.post(api.attendance.checkIn.path, verifyAuth, requireRole("staff", "admin"), async (req, res) => {
      const userId = Number(req.user!.id);
      const record = await storage.checkIn(userId);
      res.status(201).json(record);
  });

  app.post(api.attendance.checkOut.path, verifyAuth, requireRole("staff", "admin"), async (req, res) => {
      const userId = Number(req.user!.id);
      const record = await storage.checkOut(userId);
      res.json(record);
  });

  // Staff Management APIs (Admin only)
  app.get(api.staff.list.path, verifyAuth, requireRole("admin"), requireOrgAccess, async (req, res) => {
      try {
        const orgId = (req.query.orgId as string) || req.user!.orgId!;
        const staff = await storage.getUsersByOrg(orgId);
        // Include both staff and admin (but not super_admin)
        const staffAndAdmin = staff.filter(u => u.role === "staff" || u.role === "admin");
        console.log("Fetched staff and admin:", staffAndAdmin.length, "members");
        console.log("Sample member:", staffAndAdmin[0] ? JSON.stringify(staffAndAdmin[0], null, 2) : "none");
        res.json(staffAndAdmin);
      } catch (error: any) {
        console.error("Error fetching staff:", error);
        res.status(500).json({ message: error.message || "Failed to fetch staff" });
      }
  });

  app.post(api.staff.create.path, verifyAuth, requireRole("admin"), requireOrgAccess, async (req, res) => {
      try {
          console.log("Creating staff - request body:", req.body);
          const input = api.staff.create.input.parse(req.body);
          console.log("Parsed input:", input);
          
          // Create user in Supabase Auth first
          const { data: authUser, error: authError } = await supabaseAdmin.auth.admin.createUser({
              email: input.email,
              password: input.password,
              email_confirm: true,
          });

          if (authError || !authUser.user) {
              const errorMessage = authError?.message || "Failed to create user in auth system";
              console.error("Auth error creating staff:", authError);
              res.status(400).json({ message: errorMessage });
              return;
          }

          // Ensure staff is created for admin's org, using the auth user's ID
          // Remove id and orgId from input if present, we set them explicitly
          const { id, orgId, ...inputWithoutIds } = input as any;
          const staffData = {
              ...inputWithoutIds,
              id: authUser.user.id, // Use the UUID from Supabase Auth
              orgId: req.user!.orgId!,
              role: "staff" as const,
          };
          
          // Create user in our database
          console.log("Creating user in database with data:", JSON.stringify(staffData, null, 2));
          const dbUser = await storage.createUser(staffData);
          console.log("User created in database:", JSON.stringify(dbUser, null, 2));
          res.status(201).json(dbUser);
      } catch (error: any) {
          console.error("Error creating staff:", error);
          if (error.name === 'ZodError') {
              const errorDetails = error.errors.map((e: any) => `${e.path.join('.')}: ${e.message}`).join(", ");
              console.error("Validation errors:", error.errors);
              res.status(400).json({ message: `Validation error: ${errorDetails}` });
          } else {
              res.status(500).json({ message: error.message || "Failed to create staff member" });
          }
      }
  });

  app.delete(api.staff.delete.path, verifyAuth, requireRole("admin"), requireOrgAccess, async (req, res) => {
      try {
          const staffId = req.params.id;
          console.log("Deleting staff member:", staffId);
          
          if (!staffId) {
              return res.status(400).json({ message: "Staff ID is required" });
          }
          
          // Verify the staff member exists and belongs to the admin's organization
          const staffMember = await storage.getUser(staffId);
          if (!staffMember) {
              return res.status(404).json({ message: "Staff member not found" });
          }
          
          // Verify the staff member belongs to the admin's organization
          if (staffMember.orgId !== req.user!.orgId) {
              return res.status(403).json({ message: "Access denied to this staff member" });
          }
          
          // Verify it's actually a staff member (not admin)
          if (staffMember.role !== "staff") {
              return res.status(400).json({ message: "Cannot delete non-staff members through this endpoint" });
          }
          
          // Delete attendance records first
          try {
              await db.delete(attendance).where(eq(attendance.userId, staffId));
              console.log("Deleted attendance records for staff:", staffId);
          } catch (attendanceError: any) {
              console.error("Error deleting attendance records:", attendanceError);
              // Continue even if attendance deletion fails
          }
          
          // Delete user from database
          await db.delete(users).where(eq(users.id, staffId));
          console.log("Deleted staff member from database:", staffId);
          
          // Delete user from Supabase Auth
          try {
              await supabaseAdmin.auth.admin.deleteUser(staffId);
              console.log("Deleted staff member from Supabase Auth:", staffId);
          } catch (authError: any) {
              console.error("Error deleting staff member from Supabase Auth:", authError);
              // Continue even if auth deletion fails
          }
          
          res.json({ message: "Staff member deleted successfully" });
      } catch (error: any) {
          console.error("Error deleting staff member:", error);
          res.status(500).json({ message: error.message || "Failed to delete staff member" });
      }
  });

  app.patch(api.staff.updateStatus.path, verifyAuth, requireRole("admin"), async (req, res) => {
      try {
          const staffId = req.params.id;
          const input = api.staff.updateStatus.input.parse(req.body);
          
          console.log("Updating staff status:", staffId, "to", input.active);
          
          if (!staffId) {
              return res.status(400).json({ message: "Staff ID is required" });
          }
          
          // Verify the staff member exists and belongs to the admin's organization
          const staffMember = await storage.getUser(staffId);
          if (!staffMember) {
              return res.status(404).json({ message: "Staff member not found" });
          }
          
          // Verify the staff member belongs to the admin's organization
          if (staffMember.orgId !== req.user!.orgId) {
              return res.status(403).json({ message: "Access denied to this staff member" });
          }
          
          // Update user status
          const updatedUser = await storage.updateUser(staffId, { active: input.active });
          console.log("Updated staff status:", updatedUser);
          
          res.json(updatedUser);
      } catch (error: any) {
          console.error("Error updating staff status:", error);
          if (error.name === 'ZodError') {
              const errorDetails = error.errors.map((e: any) => `${e.path.join('.')}: ${e.message}`).join(", ");
              res.status(400).json({ message: `Validation error: ${errorDetails}` });
          } else {
              res.status(500).json({ message: error.message || "Failed to update staff status" });
          }
      }
  });

  // Seed Data
  if (process.env.NODE_ENV !== 'production') {
      const orgs = await storage.getOrganizations();
      let org = orgs[0] || null;
      
      if (orgs.length === 0) {
          console.log("Seeding data...");
          org = await storage.createOrganization({ name: "Smart Cafe", address: "123 Tech St", active: true });
      }
      
      // Check and create users if they don't exist
      const usersToCreate = [
          { email: "super@admin.com", password: "admin123", name: "Super Admin", role: "super_admin" as const, orgId: null },
          { email: "manager@cafe.com", password: "admin123", name: "Manager", role: "admin" as const, orgId: org?.id || null },
          { email: "staff@cafe.com", password: "admin123", name: "Staff", role: "staff" as const, orgId: org?.id || null },
      ];
      
      for (const userData of usersToCreate) {
          // Check if user exists in database
          const existingDbUser = await storage.getUserByUsername(userData.email);
          
          if (!existingDbUser) {
              console.log(`Creating user: ${userData.email}`);
              
              // Create in Supabase Auth first
              const authResult = await supabaseAdmin.auth.admin.createUser({
                  email: userData.email,
                  password: userData.password,
                  email_confirm: true,
              });
              
              if (authResult.error) {
                  // User might already exist in Auth - create DB record anyway
                  const errorMsg = authResult.error.message.toLowerCase();
                  if (errorMsg.includes("already registered") || 
                      errorMsg.includes("already exists") ||
                      errorMsg.includes("user already") ||
                      errorMsg.includes("email address has already")) {
                      console.log(`User ${userData.email} already exists in Auth, creating DB record...`);
                      try {
                          // Get the existing user from Supabase Auth to get their ID
                          // List users and find by email
                          const { data: usersList, error: listError } = await supabaseAdmin.auth.admin.listUsers();
                          const existingAuthUser = usersList?.users?.find(u => u.email === userData.email);
                          
                          if (existingAuthUser?.id) {
                              await storage.createUser({
                                  id: existingAuthUser.id,
                                  name: userData.name,
                                  email: userData.email,
                                  password: userData.password,
                                  role: userData.role,
                                  orgId: userData.orgId,
                              });
                              console.log(`✓ Created DB record for existing Auth user: ${userData.email}`);
                          } else {
                              console.error(`Could not find existing Auth user for ${userData.email}`);
                          }
                      } catch (dbError: any) {
                          // Check if it's a duplicate key error (user already in DB)
                          const dbErrorMsg = (dbError.message || "").toLowerCase();
                          if (dbErrorMsg.includes("duplicate") || 
                              dbError.code === "23505" ||
                              dbErrorMsg.includes("already exists") ||
                              dbErrorMsg.includes("unique constraint")) {
                              console.log(`User ${userData.email} already exists in database`);
                          } else {
                              console.error(`Failed to create DB record for ${userData.email}:`, dbError.message);
                          }
                      }
                  } else {
                      console.error(`Failed to create user ${userData.email} in Auth:`, authResult.error.message);
                  }
              } else if (authResult.data.user) {
                  // Create in database with the Auth user ID
                  await storage.createUser({
                      id: authResult.data.user.id,
                      name: userData.name,
                      email: userData.email,
                      password: userData.password,
                      role: userData.role,
                      orgId: userData.orgId,
                  });
                  console.log(`✓ Created user: ${userData.email}`);
              }
          } else {
              console.log(`User ${userData.email} already exists in database`);
          }
      }
      
      // Seed menu items and orders only if org was just created
      if (orgs.length === 0 && org) {
          const burger = await storage.createMenuItem({ orgId: org.id, name: "Burger", category: "Food", price: "12.99", available: true });
          const coffee = await storage.createMenuItem({ orgId: org.id, name: "Coffee", category: "Drink", price: "4.99", available: true });
          
          await storage.updateInventory({ orgId: org.id, itemName: "Coffee Beans", quantity: 100, lowStockThreshold: 20 });
          
          // Seed some orders for analytics
          await storage.createOrder({ orgId: org.id, tableNumber: 1, priority: "normal", status: "served", total: "17.98" }, [{ menuItemId: burger.id, quantity: 1 }, { menuItemId: coffee.id, quantity: 1 }]);
          await storage.createOrder({ orgId: org.id, tableNumber: 2, priority: "high", status: "created", total: "4.99" }, [{ menuItemId: coffee.id, quantity: 1 }]);
      }
  }

  // Analytics: Total Users (Super Admin only)
  app.get(api.analytics.totalUsers.path, verifyAuth, requireRole("super_admin"), async (req, res) => {
    try {
      const count = await storage.getTotalUsersCount();
      res.json({ count });
    } catch (error: any) {
      console.error("Error fetching total users count:", error);
      res.status(500).json({ message: error.message || "Failed to fetch total users count" });
    }
  });

  // Email Validation
  app.post(api.validation.email.path, verifyAuth, async (req, res) => {
    try {
      // Ensure we always return JSON, even on validation errors
      const { email } = api.validation.email.input.parse(req.body);
      
      // Basic format validation (already done by Zod, but double-check)
      const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
      if (!emailRegex.test(email)) {
        return res.json({
          valid: false,
          message: "Invalid email format",
          details: {
            format: false,
            domain: false,
            mxRecords: false,
          }
        });
      }

      // Extract domain from email
      const domain = email.split('@')[1];
      
      // Check if domain has MX records (can receive emails)
      let hasMxRecords = false;
      let domainValid = false;
      
      try {
        // Resolve MX records for the domain
        const mxRecords = await dns.resolveMx(domain);
        hasMxRecords = mxRecords.length > 0;
        domainValid = true;
      } catch (dnsError: any) {
        // If MX lookup fails, try A record as fallback
        try {
          await dns.resolve4(domain);
          domainValid = true;
          // Some domains use A records for mail, but MX is preferred
        } catch {
          domainValid = false;
        }
      }

      // Check for disposable email domains (common ones)
      const disposableDomains = [
        'tempmail.com', '10minutemail.com', 'guerrillamail.com', 'mailinator.com',
        'throwaway.email', 'temp-mail.org', 'getnada.com', 'mohmal.com'
      ];
      const isDisposable = disposableDomains.some(d => domain.toLowerCase().includes(d));

      const isValid = domainValid && hasMxRecords && !isDisposable;
      
      res.json({
        valid: isValid,
        message: isValid 
          ? "Email appears to be valid" 
          : isDisposable 
            ? "Disposable email addresses are not allowed"
            : !domainValid
              ? "Email domain does not exist"
              : !hasMxRecords
                ? "Email domain cannot receive emails"
                : "Email validation failed",
        details: {
          format: true,
          domain: domainValid,
          mxRecords: hasMxRecords,
        }
      });
    } catch (error: any) {
      console.error("Error validating email:", error);
      res.status(500).json({ 
        valid: false,
        message: error.message || "Failed to validate email" 
      });
    }
  });

  return httpServer;
}
