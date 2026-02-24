import { z } from "zod";
import { insertUserSchema, insertOrganizationSchema, insertMenuItemSchema, insertInventorySchema, insertOrderSchema, insertOrderItemSchema, users, organizations, menuItems, inventory, orders, orderItems, attendance } from "./schema";

export const errorSchemas = {
  validation: z.object({
    message: z.string(),
    field: z.string().optional(),
  }),
  notFound: z.object({
    message: z.string(),
  }),
  internal: z.object({
    message: z.string(),
  }),
  unauthorized: z.object({
    message: z.string(),
  }),
};

export const api = {
  auth: {
    login: {
      method: "POST" as const,
      path: "/api/login",
      input: z.object({
        email: z.string().email(),
        password: z.string(),
      }),
      responses: {
        200: z.custom<typeof users.$inferSelect & { accessToken?: string }>(),
        401: errorSchemas.unauthorized,
      },
    },
    logout: {
      method: "POST" as const,
      path: "/api/logout",
      responses: {
        200: z.object({ message: z.string() }),
      },
    },
    me: {
      method: "GET" as const,
      path: "/api/user",
      responses: {
        200: z.custom<typeof users.$inferSelect>(),
        401: errorSchemas.unauthorized,
      },
    },
  },
  organizations: {
    list: {
      method: "GET" as const,
      path: "/api/organizations",
      responses: {
        200: z.array(z.custom<typeof organizations.$inferSelect>()),
      },
    },
    get: {
      method: "GET" as const,
      path: "/api/organizations/:id",
      responses: {
        200: z.custom<typeof organizations.$inferSelect>(),
        404: errorSchemas.notFound,
      },
    },
    create: {
      method: "POST" as const,
      path: "/api/organizations",
      input: insertOrganizationSchema.extend({
        adminEmail: z.string().email("Invalid email address"),
        adminPassword: z.string().min(6, "Password must be at least 6 characters"),
        adminName: z.string().min(1, "Admin name is required"),
        phone: z.string()
          .regex(/^9[78]\d{8}$/, "Phone number must be 10 digits starting with 98 or 97")
          .optional(),
      }),
      responses: {
        201: z.custom<typeof organizations.$inferSelect>(),
      },
    },
    update: {
      method: "PATCH" as const,
      path: "/api/organizations/:id",
      input: insertOrganizationSchema.partial().extend({
        phone: z.string()
          .regex(/^9[78]\d{8}$/, "Phone number must be 10 digits starting with 98 or 97")
          .optional()
          .nullable(),
      }),
      responses: {
        200: z.custom<typeof organizations.$inferSelect>(),
      },
    },
    delete: {
      method: "DELETE" as const,
      path: "/api/organizations/:id",
      responses: {
        200: z.object({ message: z.string() }),
      },
    },
    getAdmin: {
      method: "GET" as const,
      path: "/api/organizations/:id/admin",
      responses: {
        200: z.custom<typeof users.$inferSelect>(),
        404: errorSchemas.notFound,
      },
    },
    updateAdmin: {
      method: "PATCH" as const,
      path: "/api/organizations/:id/admin",
      input: z.object({
        name: z.string().min(1).optional(),
        email: z.string().email().optional(),
        password: z.string().min(6).optional(),
      }),
      responses: {
        200: z.custom<typeof users.$inferSelect>(),
      },
    },
  },
  menuItems: {
    list: {
      method: "GET" as const,
      path: "/api/menu-items",
      input: z.object({ orgId: z.string().uuid().optional() }).optional(),
      responses: {
        200: z.array(z.custom<typeof menuItems.$inferSelect>()),
      },
    },
    create: {
      method: "POST" as const,
      path: "/api/menu-items",
      input: insertMenuItemSchema,
      responses: {
        201: z.custom<typeof menuItems.$inferSelect>(),
      },
    },
    update: {
      method: "PATCH" as const,
      path: "/api/menu-items/:id",
      input: z.object({
        name: z.string().optional(),
        category: z.string().optional(),
        price: z.string().optional(),
        available: z.boolean().optional(),
      }),
      responses: {
        200: z.custom<typeof menuItems.$inferSelect>(),
      },
    },
    delete: {
      method: "DELETE" as const,
      path: "/api/menu-items/:id",
      responses: {
        200: z.object({ message: z.string() }),
      },
    },
  },
  orders: {
    list: {
      method: "GET" as const,
      path: "/api/orders",
      input: z.object({ orgId: z.string().uuid().optional() }).optional(),
      responses: {
        200: z.array(z.custom<typeof orders.$inferSelect & { items: (typeof orderItems.$inferSelect & { menuItem: typeof menuItems.$inferSelect })[] }>()),
      },
    },
    create: {
      method: "POST" as const,
      path: "/api/orders",
      input: z.object({
        order: insertOrderSchema,
        items: z.array(z.object({
          menuItemId: z.string().uuid(), // Changed to UUID string
          quantity: z.number(),
        })),
      }),
      responses: {
        201: z.custom<typeof orders.$inferSelect>(),
      },
    },
    updateStatus: {
      method: "PATCH" as const,
      path: "/api/orders/:id/status",
      input: z.object({ status: z.enum(["created", "preparing", "ready", "served", "paid"]) }),
      responses: {
        200: z.custom<typeof orders.$inferSelect>(),
      },
    },
    nextPriority: {
        method: "GET" as const,
        path: "/api/orders/next-priority",
        input: z.object({ orgId: z.string().uuid() }),
        responses: {
            200: z.custom<typeof orders.$inferSelect | null>(),
        }
    }
  },
  inventory: {
      list: {
          method: "GET" as const,
          path: "/api/inventory",
          input: z.object({ orgId: z.string().uuid().optional() }).optional(),
          responses: {
              200: z.array(z.custom<typeof inventory.$inferSelect>()),
          }
      },
      update: {
          method: "POST" as const,
          path: "/api/inventory",
          input: z.object({
              itemName: z.string().min(1, "Item name is required"),
              quantity: z.number().int().min(0, "Quantity must be 0 or greater"),
              lowStockThreshold: z.number().int().min(0, "Threshold must be 0 or greater").default(10),
              unit: z.string().min(1, "Unit is required"),
          }),
          responses: {
              201: z.custom<typeof inventory.$inferSelect>(),
          }
      }
  },
  analytics: {
      demandForecast: {
          method: "GET" as const,
          path: "/api/analytics/demand-forecast",
          input: z.object({ orgId: z.string().uuid() }),
          responses: {
              200: z.object({
                  slope: z.number(),
                  intercept: z.number(),
                  forecast: z.array(z.object({ hour: z.number(), predictedDemand: z.number() }))
              })
          }
      },
      totalUsers: {
          method: "GET" as const,
          path: "/api/analytics/total-users",
          responses: {
              200: z.object({ count: z.number() }),
          },
      },
  },
  validation: {
    email: {
      method: "POST" as const,
      path: "/api/validation/email",
      input: z.object({
        email: z.string().email(),
      }),
      responses: {
        200: z.object({
          valid: z.boolean(),
          message: z.string(),
          details: z.object({
            format: z.boolean(),
            domain: z.boolean(),
            mxRecords: z.boolean(),
          }).optional(),
        }),
      },
    },
  },
  attendance: {
      list: {
          method: "GET" as const,
          path: "/api/attendance",
          input: z.object({ userId: z.coerce.number().optional(), orgId: z.coerce.number().optional() }),
          responses: {
              200: z.array(z.custom<typeof attendance.$inferSelect>())
          }
      },
      checkIn: {
          method: "POST" as const,
          path: "/api/attendance/check-in",
          responses: {
              201: z.custom<typeof attendance.$inferSelect>()
          }
      },
      checkOut: {
          method: "POST" as const,
          path: "/api/attendance/check-out",
          responses: {
              200: z.custom<typeof attendance.$inferSelect>()
          }
      }
  },
  staff: {
      list: {
          method: "GET" as const,
          path: "/api/staff",
          input: z.object({ orgId: z.string().uuid() }),
          responses: {
              200: z.array(z.custom<typeof users.$inferSelect>())
          }
      },
      create: {
          method: "POST" as const,
          path: "/api/staff",
          input: z.object({
              name: z.string().min(1, "Name is required"),
              email: z.string().email("Invalid email address"),
              password: z.string().min(6, "Password must be at least 6 characters"),
              role: z.literal("staff").optional().default("staff"),
              phone: z.string().optional(),
          }),
          responses: {
              201: z.custom<typeof users.$inferSelect>()
          }
      },
      delete: {
          method: "DELETE" as const,
          path: "/api/staff/:id",
          responses: {
              200: z.object({ message: z.string() }),
          },
      },
      updateStatus: {
          method: "PATCH" as const,
          path: "/api/staff/:id/status",
          input: z.object({
              active: z.boolean(),
          }),
          responses: {
              200: z.custom<typeof users.$inferSelect>(),
          },
      }
  }
};

export function buildUrl(path: string, params?: Record<string, string | number>): string {
  let url = path;
  if (params) {
    Object.entries(params).forEach(([key, value]) => {
      if (url.includes(`:${key}`)) {
        url = url.replace(`:${key}`, String(value));
      }
    });
  }
  return url;
}
