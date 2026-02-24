/**
 * Authentication & Authorization Middleware
 * 
 * This module handles JWT verification from Supabase Auth
 * and provides role-based authorization middleware.
 */

import { Request, Response, NextFunction } from "express";
import { createClient } from "@supabase/supabase-js";
import { storage } from "./storage";

const supabaseUrl = process.env.SUPABASE_URL;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_KEY;

if (!supabaseUrl || !supabaseServiceKey) {
  throw new Error("SUPABASE_URL and SUPABASE_SERVICE_KEY must be set");
}

// Create Supabase admin client for server-side operations
const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

// Extend Express Request type to include user
declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email: string;
        role: "super_admin" | "admin" | "staff";
        orgId: string | null; // UUID is string
        name: string;
      };
    }
  }
}

/**
 * Middleware to verify JWT token from Supabase Auth
 * Extracts user info from token and attaches to request
 */
export async function verifyAuth(
  req: Request,
  res: Response,
  next: NextFunction
): Promise<void> {
  try {
    const authHeader = req.headers.authorization;
    
    if (!authHeader || !authHeader.startsWith("Bearer ")) {
      console.log("No token provided in request to:", req.path);
      res.status(401).json({ message: "No token provided" });
      return;
    }

    const token = authHeader.substring(7); // Remove "Bearer " prefix

    // Verify token with Supabase
    const { data: { user: authUser }, error: authError } = await supabaseAdmin.auth.getUser(token);

    if (authError) {
      console.error("Supabase auth error:", authError.message);
      res.status(401).json({ message: `Invalid or expired token: ${authError.message}` });
      return;
    }

    if (!authUser) {
      console.error("No user returned from Supabase");
      res.status(401).json({ message: "Invalid or expired token" });
      return;
    }

    // Get user from our database (matching by email)
    if (!authUser.email) {
      console.error("User from Supabase has no email");
      res.status(401).json({ message: "User email not found" });
      return;
    }

    const dbUser = await storage.getUserByUsername(authUser.email);

    if (!dbUser) {
      console.error(`User ${authUser.email} not found in database`);
      res.status(401).json({ message: "User not found in system" });
      return;
    }

    // Attach user to request
    req.user = {
      id: String(dbUser.id),
      email: dbUser.email,
      role: dbUser.role as "super_admin" | "admin" | "staff",
      orgId: dbUser.orgId,
      name: dbUser.name,
    };

    next();
  } catch (error) {
    console.error("Auth verification error:", error);
    res.status(500).json({ message: "Authentication error" });
  }
}

/**
 * Middleware to require authentication
 */
export function requireAuth(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    res.status(401).json({ message: "Authentication required" });
    return;
  }
  next();
}

/**
 * Middleware to require specific roles
 */
export function requireRole(...allowedRoles: ("super_admin" | "admin" | "staff")[]) {
  return (req: Request, res: Response, next: NextFunction): void => {
    if (!req.user) {
      res.status(401).json({ message: "Authentication required" });
      return;
    }

    if (!allowedRoles.includes(req.user.role)) {
      res.status(403).json({ message: "Insufficient permissions" });
      return;
    }

    next();
  };
}

/**
 * Helper to check if user belongs to organization
 */
export function requireOrgAccess(
  req: Request,
  res: Response,
  next: NextFunction
): void {
  if (!req.user) {
    res.status(401).json({ message: "Authentication required" });
    return;
  }

  // Super admin can access all orgs
  if (req.user.role === "super_admin") {
    next();
    return;
  }

  // Admin and staff can only access their own org (UUID)
  const queryOrgId = (req.query.orgId as string) || undefined;
  const orgId = queryOrgId ?? (req.user.orgId as any);

  if (!orgId || orgId !== (req.user.orgId as any)) {
    res.status(403).json({ message: "Access denied to this organization" });
    return;
  }

  next();
}

