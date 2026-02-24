import { Link, useLocation } from "wouter";
import { useAuth } from "@/hooks/use-auth";
import { useQuery } from "@tanstack/react-query";
import { api, buildUrl } from "@shared/routes";
import { getAuthHeaders } from "@/hooks/use-auth";
import { 
  Coffee, 
  LayoutDashboard, 
  UtensilsCrossed, 
  Package, 
  Users, 
  LogOut,
  ChefHat,
  ClipboardList,
  FileText,
  ShoppingCart
} from "lucide-react";
import { cn } from "@/lib/utils";

export function Sidebar() {
  const [location] = useLocation();
  const { user, logout } = useAuth();

  // Fetch organization details if user has an orgId
  const { data: organization, isLoading: isLoadingOrg } = useQuery({
    queryKey: ["organization", user?.orgId],
    queryFn: async () => {
      if (!user?.orgId) return null;
      try {
        const headers = await getAuthHeaders();
        const url = buildUrl(api.organizations.get.path, { id: user.orgId });
        console.log("Fetching organization:", url, "for orgId:", user.orgId);
        const res = await fetch(url, { headers });
        if (!res.ok) {
          console.error("Failed to fetch organization:", res.status, res.statusText);
          return null;
        }
        const data = await res.json();
        console.log("Organization fetched:", data);
        return api.organizations.get.responses[200].parse(data);
      } catch (error) {
        console.error("Error fetching organization:", error);
        return null;
      }
    },
    enabled: !!user?.orgId && user.role !== "super_admin",
  });

  if (!user) return null;

  // Determine what to display in the header
  const displayName = user.role === "super_admin" 
    ? "SmartCafé" 
    : (isLoadingOrg ? "Loading..." : (organization?.name || "SmartCafé"));
  const displaySubtitle = "Management System";

  const NavItem = ({ href, icon: Icon, children }: { href: string; icon: any; children: React.ReactNode }) => {
    const isActive = location === href;
    return (
      <Link href={href} className={cn(
        "flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 group",
        isActive 
          ? "bg-primary text-primary-foreground shadow-lg shadow-primary/20" 
          : "text-muted-foreground hover:bg-secondary hover:text-foreground"
      )}>
        <Icon className={cn("w-5 h-5", isActive ? "text-primary-foreground" : "text-primary")} />
        <span className="font-medium">{children}</span>
      </Link>
    );
  };

  return (
    <div className="w-64 h-screen bg-card border-r border-border flex flex-col fixed left-0 top-0">
      <div className="p-6">
        <div className="flex items-center gap-2 mb-8">
          <div className="bg-primary p-2 rounded-lg">
            <Coffee className="w-6 h-6 text-primary-foreground" />
          </div>
          <div>
            <h1 className="font-display font-bold text-xl leading-none">{displayName}</h1>
            <p className="text-xs text-muted-foreground">{displaySubtitle}</p>
          </div>
        </div>

        <div className="space-y-1">
          {user.role === "super_admin" && (
            <NavItem href="/dashboard" icon={LayoutDashboard}>Overview</NavItem>
          )}

          {user.role === "admin" && (
            <>
              <NavItem href="/dashboard" icon={LayoutDashboard}>Analytics</NavItem>
              <NavItem href="/pos" icon={ShoppingCart}>Point of Sale</NavItem>
              <NavItem href="/orders" icon={FileText}>Orders</NavItem>
              <NavItem href="/menu" icon={UtensilsCrossed}>Menu Management</NavItem>
              <NavItem href="/inventory" icon={Package}>Inventory</NavItem>
              <NavItem href="/staff" icon={Users}>Staff</NavItem>
            </>
          )}

          {user.role === "staff" && (
            <>
              <NavItem href="/order-entry" icon={ClipboardList}>New Order</NavItem>
              <NavItem href="/staff-orders" icon={FileText}>My Orders</NavItem>
              <NavItem href="/kitchen" icon={ChefHat}>Kitchen Queue</NavItem>
            </>
          )}
        </div>
      </div>

      <div className="mt-auto p-6 border-t border-border">
        <div className="flex items-center gap-3 mb-4">
          <div className="w-10 h-10 rounded-full bg-secondary flex items-center justify-center text-primary font-bold">
            {user.name.charAt(0)}
          </div>
          <div className="overflow-hidden">
            <p className="font-medium truncate">{user.name}</p>
            <p className="text-xs text-muted-foreground capitalize">{user.role.replace("_", " ")}</p>
          </div>
        </div>
        <button 
          onClick={() => logout()}
          className="w-full flex items-center gap-2 px-4 py-2 rounded-lg text-sm font-medium text-destructive hover:bg-destructive/10 transition-colors"
        >
          <LogOut className="w-4 h-4" />
          Sign Out
        </button>
      </div>
    </div>
  );
}
