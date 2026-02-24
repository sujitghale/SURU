import { pgTable, text, serial, integer, boolean, timestamp, uuid, decimal, pgEnum } from "drizzle-orm/pg-core";
import { createInsertSchema } from "drizzle-zod";
import { z } from "zod";
import { relations } from "drizzle-orm";

export const roleEnum = pgEnum("role", ["super_admin", "admin", "staff"]);
export const orderPriorityEnum = pgEnum("order_priority", ["normal", "high"]);
export const orderStatusEnum = pgEnum("order_status", ["created", "preparing", "ready", "served", "paid"]);
export const paymentMethodEnum = pgEnum("payment_method", ["cash", "khalti"]);

export const organizations = pgTable("organizations", {
  // In Supabase this is a UUID; we model it as such to match the DB
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  address: text("address").notNull(),
  phone: text("phone"),
  email: text("email"),
  active: boolean("active").default(true).notNull(),
});

export const users = pgTable("users", {
  // In Supabase this is a UUID (matches auth.users.id); we model it as such to match the DB
  id: uuid("id").primaryKey(),
  name: text("name").notNull(),
  email: text("email").notNull().unique(),
  password: text("password"), // Optional - Supabase handles auth, but we keep it for compatibility
  role: roleEnum("role").notNull(),
  phone: text("phone"), // Optional phone number
  active: boolean("active").default(true).notNull(), // User active status
  // org_id is UUID in the database
  orgId: uuid("org_id").references(() => organizations.id),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const menuItems = pgTable("menu_items", {
  id: uuid("id").primaryKey().defaultRandom(), // Changed to UUID to match database
  // org_id is UUID in the database
  orgId: uuid("org_id").references(() => organizations.id).notNull(),
  name: text("name").notNull(),
  category: text("category").notNull(),
  price: decimal("price").notNull(), // Using decimal/numeric string for price
  available: boolean("available").default(true).notNull(),
});

export const inventory = pgTable("inventory", {
  id: serial("id").primaryKey(),
  // org_id is UUID in the database
  orgId: uuid("org_id").references(() => organizations.id).notNull(),
  itemName: text("item_name").notNull(),
  quantity: integer("quantity").notNull(),
  lowStockThreshold: integer("low_stock_threshold").default(10).notNull(),
  unit: text("unit").notNull(), // Unit of measurement (e.g., "kg", "liters", "pieces", "boxes")
});

export const orders = pgTable("orders", {
  id: uuid("id").primaryKey().defaultRandom(), // Changed to UUID to match database
  // org_id is UUID in the database
  orgId: uuid("org_id").references(() => organizations.id).notNull(),
  tableNumber: integer("table_number").notNull(),
  priority: orderPriorityEnum("priority").default("normal").notNull(),
  status: orderStatusEnum("status").default("created").notNull(),
  total: decimal("total").notNull(),
  paymentMethod: paymentMethodEnum("payment_method"),
  createdAt: timestamp("created_at").defaultNow().notNull(),
});

export const orderItems = pgTable("order_items", {
  id: serial("id").primaryKey(),
  orderId: uuid("order_id").references(() => orders.id).notNull(), // Changed to UUID to match orders.id
  menuItemId: uuid("menu_item_id").references(() => menuItems.id).notNull(), // Changed to UUID to match menuItems.id
  quantity: integer("quantity").notNull(),
  unitPrice: decimal("unit_price").notNull(), // Price at time of order (snapshot)
  subtotal: decimal("subtotal").notNull(), // unitPrice * quantity
});

export const attendance = pgTable("attendance", {
  id: serial("id").primaryKey(),
  userId: uuid("user_id").references(() => users.id).notNull(), // UUID to match users.id
  date: timestamp("date").defaultNow().notNull(),
  checkIn: timestamp("check_in"),
  checkOut: timestamp("check_out"),
});

// Relations
export const organizationsRelations = relations(organizations, ({ many }) => ({
  users: many(users),
  menuItems: many(menuItems),
  inventory: many(inventory),
  orders: many(orders),
}));

export const usersRelations = relations(users, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [users.orgId],
    references: [organizations.id],
  }),
  attendance: many(attendance),
}));

export const menuItemsRelations = relations(menuItems, ({ one }) => ({
  organization: one(organizations, {
    fields: [menuItems.orgId],
    references: [organizations.id],
  }),
}));

export const ordersRelations = relations(orders, ({ one, many }) => ({
  organization: one(organizations, {
    fields: [orders.orgId],
    references: [organizations.id],
  }),
  items: many(orderItems),
}));

export const orderItemsRelations = relations(orderItems, ({ one }) => ({
  order: one(orders, {
    fields: [orderItems.orderId],
    references: [orders.id],
  }),
  menuItem: one(menuItems, {
    fields: [orderItems.menuItemId],
    references: [menuItems.id],
  }),
}));

// Schemas
export const insertUserSchema = createInsertSchema(users).omit({ createdAt: true }); // Allow id to be passed (for Supabase Auth UUID)
export const insertOrganizationSchema = createInsertSchema(organizations).omit({ id: true });
export const insertMenuItemSchema = createInsertSchema(menuItems).omit({ id: true });
export const insertInventorySchema = createInsertSchema(inventory).omit({ id: true });
export const insertOrderSchema = createInsertSchema(orders).omit({ id: true, createdAt: true, paymentMethod: true }).extend({
  paymentMethod: z.enum(["cash", "khalti"]).optional().nullable(),
});
export const insertOrderItemSchema = createInsertSchema(orderItems).omit({ id: true });
export const insertAttendanceSchema = createInsertSchema(attendance).omit({ id: true, date: true });

// Types
export type User = typeof users.$inferSelect;
export type Organization = typeof organizations.$inferSelect;
export type MenuItem = typeof menuItems.$inferSelect;
export type Inventory = typeof inventory.$inferSelect;
export type Order = typeof orders.$inferSelect;
export type OrderItem = typeof orderItems.$inferSelect;
export type Attendance = typeof attendance.$inferSelect;

export type InsertUser = z.infer<typeof insertUserSchema>;
export type InsertOrganization = z.infer<typeof insertOrganizationSchema>;
export type InsertMenuItem = z.infer<typeof insertMenuItemSchema>;
export type InsertInventory = z.infer<typeof insertInventorySchema>;
export type InsertOrder = z.infer<typeof insertOrderSchema>;
export type InsertOrderItem = z.infer<typeof insertOrderItemSchema>;
