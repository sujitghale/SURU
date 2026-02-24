import { db } from "./db";
import {
  users, organizations, menuItems, inventory, orders, orderItems, attendance,
  type User, type InsertUser, type Organization, type InsertOrganization,
  type MenuItem, type InsertMenuItem, type Inventory, type InsertInventory,
  type Order, type InsertOrder, type InsertOrderItem, type Attendance
} from "@shared/schema";
import { or } from "drizzle-orm";
import { eq, and, desc, sql, inArray } from "drizzle-orm";

export interface IStorage {
  // Users
  getUser(id: string): Promise<User | undefined>; // UUID is string
  getUserByUsername(username: string): Promise<User | undefined>;
  createUser(user: InsertUser): Promise<User>;
  getUsersByOrg(orgId: string): Promise<User[]>; // UUID is string

  // Orgs
  getOrganizations(): Promise<Organization[]>;
  createOrganization(org: InsertOrganization): Promise<Organization>;

  // Menu
  getMenuItems(orgId: string): Promise<MenuItem[]>; // UUID is string
  createMenuItem(item: InsertMenuItem): Promise<MenuItem>;
  getMenuItem(id: string): Promise<MenuItem | undefined>; // Changed to string for UUID
  updateMenuItem(id: string, item: Partial<InsertMenuItem>): Promise<MenuItem>; // Changed to string for UUID
  deleteMenuItem(id: string): Promise<void>; // Changed to string for UUID

  // Inventory
  getInventory(orgId: string): Promise<Inventory[]>; // UUID is string
  updateInventory(item: InsertInventory): Promise<Inventory>;

  // Orders
  getOrders(orgId: string): Promise<(Order & { items: (typeof orderItems.$inferSelect & { menuItem: MenuItem })[] })[]>; // UUID is string
  createOrder(order: InsertOrder, items: { menuItemId: string; quantity: number }[]): Promise<Order>; // Changed menuItemId to string for UUID
  updateOrderStatus(id: number, status: string): Promise<Order | undefined>;
  getOrder(id: number): Promise<Order | undefined>;
  
  // Analytics helpers
  getOrderHistory(orgId: string): Promise<{ hour: number; count: number }[]>; // UUID is string
  
  // Attendance
  getAttendance(userId?: string, orgId?: string): Promise<Attendance[]>; // UUIDs are strings
  checkIn(userId: string): Promise<Attendance>;
  checkOut(userId: string): Promise<Attendance>;
}

export class DatabaseStorage implements IStorage {
  async getUser(id: string): Promise<User | undefined> {
    // Select all columns except password (which may not exist in DB yet)
    const [user] = await db.select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      phone: users.phone,
      active: users.active,
      orgId: users.orgId,
      createdAt: users.createdAt,
    }).from(users).where(eq(users.id, id));
    return user as User | undefined;
  }

  async getUserByUsername(username: string): Promise<User | undefined> {
    // Select all columns except password (which may not exist in DB yet)
    const [user] = await db.select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      phone: users.phone,
      active: users.active,
      orgId: users.orgId,
      createdAt: users.createdAt,
    }).from(users).where(eq(users.email, username)); // using email as username
    return user as User | undefined;
  }

  async createUser(user: InsertUser): Promise<User> {
    // Remove password if not provided (Supabase handles auth)
    // Also handle case where password column doesn't exist in DB yet
    const userData: any = { ...user };
    if (!userData.password) {
      delete userData.password;
    }
    // Handle empty phone string - convert to null
    // Also handle case where phone column might not exist in DB yet
    if (userData.phone === "" || userData.phone === undefined || userData.phone === null) {
      userData.phone = null;
    }
    console.log("createUser - userData.phone:", userData.phone);
    
    // Select specific columns on return to avoid password column issues
    const [newUser] = await db.insert(users).values(userData).returning({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      phone: users.phone,
      active: users.active,
      orgId: users.orgId,
      createdAt: users.createdAt,
    });
    return newUser as User;
  }

  async getUsersByOrg(orgId: string): Promise<User[]> {
    return db.select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      phone: users.phone,
      active: users.active,
      orgId: users.orgId,
      createdAt: users.createdAt,
    }).from(users).where(eq(users.orgId, orgId)) as Promise<User[]>;
  }

  async getTotalUsersCount(): Promise<number> {
    const result = await db.select({ count: sql<number>`count(*)::int` }).from(users);
    return result[0]?.count || 0;
  }

  async getOrganizations(): Promise<Organization[]> {
    return db.select().from(organizations);
  }

  async getOrganization(id: string): Promise<Organization | undefined> {
    const [org] = await db.select().from(organizations).where(eq(organizations.id, id));
    return org;
  }

  async createOrganization(org: InsertOrganization): Promise<Organization> {
    const [newOrg] = await db.insert(organizations).values(org).returning();
    return newOrg;
  }

  async updateOrganization(id: string, org: Partial<InsertOrganization>): Promise<Organization> {
    const [updatedOrg] = await db.update(organizations)
      .set(org)
      .where(eq(organizations.id, id))
      .returning();
    if (!updatedOrg) throw new Error("Organization not found");
    return updatedOrg;
  }

  async deleteOrganization(id: string): Promise<void> {
    console.log("deleteOrganization called with id:", id);
    
    // Delete related records first to avoid foreign key constraint errors
    // Note: Order matters - delete child records before parent
    
    try {
      // Delete order items first (they reference orders)
      const orgOrders = await db.select({ id: orders.id }).from(orders).where(eq(orders.orgId, id));
      console.log("Found orders to delete:", orgOrders.length);
      if (orgOrders.length > 0) {
        const orderIds = orgOrders.map(o => o.id);
        const deletedOrderItems = await db.delete(orderItems).where(inArray(orderItems.orderId, orderIds));
        console.log("Deleted order items");
      }
      
      // Delete orders
      const deletedOrders = await db.delete(orders).where(eq(orders.orgId, id));
      console.log("Deleted orders");
      
      // Delete menu items
      const deletedMenuItems = await db.delete(menuItems).where(eq(menuItems.orgId, id));
      console.log("Deleted menu items");
      
      // Delete inventory
      const deletedInventory = await db.delete(inventory).where(eq(inventory.orgId, id));
      console.log("Deleted inventory");
      
      // Delete attendance records (they reference users)
      const orgUsers = await db.select({ id: users.id }).from(users).where(eq(users.orgId, id));
      console.log("Found users to delete:", orgUsers.length);
      if (orgUsers.length > 0) {
        const userIds = orgUsers.map(u => u.id);
        const deletedAttendance = await db.delete(attendance).where(inArray(attendance.userId, userIds));
        console.log("Deleted attendance records");
      }
      
      // Delete users (except we'll handle admin separately in the route)
      const deletedUsers = await db.delete(users).where(eq(users.orgId, id));
      console.log("Deleted users");
      
      // Finally, delete the organization
      const deletedOrg = await db.delete(organizations).where(eq(organizations.id, id));
      console.log("Deleted organization from database");
      
      // Verify deletion
      const [remaining] = await db.select().from(organizations).where(eq(organizations.id, id));
      if (remaining) {
        console.error("ERROR: Organization still exists after deletion!", remaining);
        throw new Error("Failed to delete organization - it still exists in database");
      } else {
        console.log("Verified: Organization successfully deleted");
      }
    } catch (error: any) {
      console.error("Error in deleteOrganization:", error);
      throw error;
    }
  }

  async getAdminByOrgId(orgId: string): Promise<User | undefined> {
    const [admin] = await db.select({
      id: users.id,
      name: users.name,
      email: users.email,
      role: users.role,
      phone: users.phone,
      active: users.active,
      orgId: users.orgId,
      createdAt: users.createdAt,
    }).from(users).where(and(eq(users.orgId, orgId), eq(users.role, "admin")));
    return admin as User | undefined;
  }

  async updateUser(id: string, user: Partial<InsertUser>): Promise<User> {
    const userData: any = { ...user };
    if (!userData.password) {
      delete userData.password;
    }
    const [updatedUser] = await db.update(users)
      .set(userData)
      .where(eq(users.id, id))
      .returning({
        id: users.id,
        name: users.name,
        email: users.email,
        role: users.role,
        phone: users.phone,
        active: users.active,
        orgId: users.orgId,
        createdAt: users.createdAt,
      });
    if (!updatedUser) throw new Error("User not found");
    return updatedUser as User;
  }

  async getMenuItems(orgId: string): Promise<MenuItem[]> {
    return db.select().from(menuItems).where(eq(menuItems.orgId, orgId));
  }

  async createMenuItem(item: InsertMenuItem): Promise<MenuItem> {
    const [newItem] = await db.insert(menuItems).values(item).returning();
    return newItem;
  }
  
  async getMenuItem(id: string): Promise<MenuItem | undefined> {
      const [item] = await db.select().from(menuItems).where(eq(menuItems.id, id));
      return item;
  }

  async updateMenuItem(id: string, item: Partial<InsertMenuItem>): Promise<MenuItem> {
      // Explicitly exclude orgId and only allow specific fields
      const allowedFields = ['name', 'category', 'price', 'available'];
      const cleanedData: any = {};
      
      for (const key of allowedFields) {
        if (key in item && item[key as keyof typeof item] !== undefined) {
          const value = item[key as keyof typeof item];
          // Skip null, undefined, NaN values
          if (value === null || value === undefined) continue;
          if (typeof value === 'number' && isNaN(value)) continue;
          if (typeof value === 'string') {
            const strValue = value.trim();
            if (strValue === '' || strValue.toLowerCase() === 'nan') continue;
            cleanedData[key] = strValue;
          } else {
            cleanedData[key] = value;
          }
        }
      }
      
      // Explicitly ensure orgId is NEVER in the update
      delete cleanedData.orgId;
      delete cleanedData.org_id;
      
      console.log("Storage updateMenuItem - input:", item);
      console.log("Storage updateMenuItem - cleaned data:", cleanedData);
      console.log("Storage updateMenuItem - cleaned data keys:", Object.keys(cleanedData));
      
      if (Object.keys(cleanedData).length === 0) {
        throw new Error("No valid fields to update");
      }
      
      const [updated] = await db.update(menuItems)
          .set(cleanedData)
          .where(eq(menuItems.id, id))
          .returning();
      if (!updated) throw new Error("Menu item not found");
      return updated;
  }

  async deleteMenuItem(id: string): Promise<void> {
      await db.delete(menuItems).where(eq(menuItems.id, id));
  }

  async getInventory(orgId: string): Promise<Inventory[]> {
    return db.select().from(inventory).where(eq(inventory.orgId, orgId));
  }

  async updateInventory(item: InsertInventory): Promise<Inventory> {
    const [existing] = await db.select().from(inventory)
        .where(and(eq(inventory.orgId, item.orgId), eq(inventory.itemName, item.itemName)));
    
    if (existing) {
        const [updated] = await db.update(inventory)
            .set({ 
              quantity: item.quantity,
              lowStockThreshold: item.lowStockThreshold,
              unit: item.unit,
            })
            .where(eq(inventory.id, existing.id))
            .returning();
        return updated;
    } else {
        const [newItem] = await db.insert(inventory).values(item).returning();
        return newItem;
    }
  }

  async getOrders(orgId: string): Promise<(Order & { items: (typeof orderItems.$inferSelect & { menuItem: MenuItem })[] })[]> {
    const allOrders = await db.select().from(orders)
        .where(eq(orders.orgId, orgId))
        .orderBy(desc(orders.createdAt));
    
    // Fetch items for each order - keeping it simple (n+1 but acceptable for small scale)
    // Better: join query
    const result = [];
    for (const order of allOrders) {
        const items = await db.select({
            id: orderItems.id,
            orderId: orderItems.orderId,
            menuItemId: orderItems.menuItemId,
            quantity: orderItems.quantity,
            menuItem: menuItems
        })
        .from(orderItems)
        .innerJoin(menuItems, eq(orderItems.menuItemId, menuItems.id))
        .where(eq(orderItems.orderId, order.id));
        
        result.push({ ...order, items });
    }
    return result;
  }

  async createOrder(order: InsertOrder, items: { menuItemId: string; quantity: number }[]): Promise<Order> { // Changed menuItemId to string for UUID
    return await db.transaction(async (tx) => {
        const [newOrder] = await tx.insert(orders).values(order).returning();
        
        // Fetch menu items to get their prices
        const menuItemIds = items.map(item => item.menuItemId);
        const menuItemsData = await tx.select().from(menuItems).where(inArray(menuItems.id, menuItemIds));
        const menuItemsMap = new Map(menuItemsData.map(item => [item.id, item]));
        
        for (const item of items) {
            const menuItem = menuItemsMap.get(item.menuItemId);
            if (!menuItem) {
                throw new Error(`Menu item ${item.menuItemId} not found`);
            }
            
            const unitPrice = parseFloat(menuItem.price);
            const subtotal = (unitPrice * item.quantity).toFixed(2);
            
            await tx.insert(orderItems).values({
                orderId: newOrder.id,
                menuItemId: item.menuItemId,
                quantity: item.quantity,
                unitPrice: menuItem.price, // Store the price at time of order
                subtotal: subtotal // Calculate subtotal: unitPrice * quantity
            });
        }
        return newOrder;
    });
  }

  async updateOrderStatus(id: string | number, status: string): Promise<Order | undefined> {
    // Handle both UUID string and integer ID
    const orderId = typeof id === 'number' ? String(id) : id;
    if (!orderId || (typeof orderId === 'string' && orderId.trim() === '')) {
      throw new Error(`Invalid order ID: ${id}`);
    }
    console.log("Updating order status:", { id, orderId, status, idType: typeof id });
    const [updated] = await db.update(orders)
        .set({ status: status as any })
        .where(eq(orders.id, orderId))
        .returning();
    return updated;
  }

  async getOrder(id: string | number): Promise<Order | undefined> {
      // Handle both UUID string and integer ID
      const orderId = typeof id === 'number' ? String(id) : id;
      const [order] = await db.select().from(orders).where(eq(orders.id, orderId));
      return order;
  }

  async getOrderHistory(orgId: string): Promise<{ hour: number; count: number }[]> {
      // Return count of orders per hour of day (0-23)
      // For new cafes, use all available orders (not just last 30 days)
      // This ensures the algorithm works even with limited data
      const result = await db.execute(sql`
          SELECT EXTRACT(HOUR FROM created_at)::int as hour, COUNT(*)::int as count
          FROM orders
          WHERE org_id = ${orgId}
          GROUP BY EXTRACT(HOUR FROM created_at)
          ORDER BY hour ASC
      `);
      return result.rows.map(row => ({ hour: Number(row.hour), count: Number(row.count) }));
  }

  async getAttendance(userId?: string, orgId?: string): Promise<Attendance[]> {
      if (userId) {
          return db.select()
              .from(attendance)
              .where(eq(attendance.userId, userId))
              .orderBy(desc(attendance.date));
      } else if (orgId) {
          // Get attendance for all users in org
          const orgUsers = await db.select({ id: users.id }).from(users).where(eq(users.orgId, orgId));
          const userIds = orgUsers.map(u => u.id);
          if (userIds.length === 0) {
              return [];
          }
          return db.select()
              .from(attendance)
              .where(inArray(attendance.userId, userIds))
              .orderBy(desc(attendance.date));
      }
      
      return [];
  }

  async checkIn(userId: string): Promise<Attendance> {
      // Check if there's an open attendance record for today
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);
      
      const existing = await db.select()
          .from(attendance)
          .where(
              and(
                  eq(attendance.userId, userId),
                  sql`${attendance.date} >= ${today}`,
                  sql`${attendance.date} < ${tomorrow}`
              )
          );
      
      if (existing.length > 0 && !existing[0].checkIn) {
          // Update existing record
          const [updated] = await db.update(attendance)
              .set({ checkIn: new Date() })
              .where(eq(attendance.id, existing[0].id))
              .returning();
          return updated;
      } else if (existing.length === 0) {
          // Create new record
          const [newRecord] = await db.insert(attendance)
              .values({ userId, checkIn: new Date() })
              .returning();
          return newRecord;
      }
      
      return existing[0];
  }

  async checkOut(userId: string): Promise<Attendance> {
      // Find today's attendance record
      const today = new Date();
      today.setHours(0, 0, 0, 0);
      const tomorrow = new Date(today);
      tomorrow.setDate(tomorrow.getDate() + 1);
      
      const existing = await db.select()
          .from(attendance)
          .where(
              and(
                  eq(attendance.userId, userId),
                  sql`${attendance.date} >= ${today}`,
                  sql`${attendance.date} < ${tomorrow}`
              )
          )
          .limit(1);
      
      if (existing.length === 0) {
          throw new Error("No check-in record found for today");
      }
      
      const [updated] = await db.update(attendance)
          .set({ checkOut: new Date() })
          .where(eq(attendance.id, existing[0].id))
          .returning();
      
      return updated;
  }
}

export const storage = new DatabaseStorage();
