import { Switch, Route, Redirect } from "wouter";
import { queryClient } from "./lib/queryClient";
import { QueryClientProvider } from "@tanstack/react-query";
import { Toaster } from "@/components/ui/toaster";
import { TooltipProvider } from "@/components/ui/tooltip";
import { useAuth } from "@/hooks/use-auth";
import NotFound from "@/pages/not-found";
import AuthPage from "@/pages/auth-page";
import SuperAdminDashboard from "@/pages/super-admin/dashboard";
import AdminDashboard from "@/pages/admin/dashboard";
import MenuPage from "@/pages/admin/menu";
import InventoryPage from "@/pages/admin/inventory";
import OrderEntryPage from "@/pages/staff/order-entry";
import KitchenPage from "@/pages/staff/kitchen";
import StaffOrdersPage from "@/pages/staff/orders";
import StaffPage from "@/pages/admin/staff";
import OrdersPage from "@/pages/admin/orders";
import POSPage from "@/pages/admin/pos";
import { Loader2 } from "lucide-react";

function PrivateRoute({ 
  component: Component, 
  allowedRoles 
}: { 
  component: React.ComponentType<any>; 
  allowedRoles?: string[] 
}) {
  const { user, isLoading } = useAuth();

  if (isLoading) {
    return (
      <div className="h-screen w-screen flex items-center justify-center bg-background">
        <Loader2 className="w-10 h-10 animate-spin text-primary" />
      </div>
    );
  }

  if (!user) {
    return <Redirect to="/" />;
  }

  if (allowedRoles && !allowedRoles.includes(user.role)) {
    return <Redirect to="/" />;
  }

  return <Component />;
}

function Router() {
  return (
    <Switch>
      <Route path="/" component={AuthPage} />
      
      {/* Super Admin Routes */}
      <Route path="/dashboard">
        {() => (
          <PrivateRoute 
            component={() => {
              const { user } = useAuth();
              return user?.role === "super_admin" ? <SuperAdminDashboard /> : <AdminDashboard />;
            }} 
            allowedRoles={["super_admin", "admin"]}
          />
        )}
      </Route>

      {/* Admin Routes */}
      <Route path="/orders">
        {() => <PrivateRoute component={OrdersPage} allowedRoles={["admin"]} />}
      </Route>
      <Route path="/menu">
        {() => <PrivateRoute component={MenuPage} allowedRoles={["admin"]} />}
      </Route>
      <Route path="/inventory">
        {() => <PrivateRoute component={InventoryPage} allowedRoles={["admin"]} />}
      </Route>
      <Route path="/staff">
        {() => <PrivateRoute component={StaffPage} allowedRoles={["admin"]} />}
      </Route>
      <Route path="/pos">
        {() => <PrivateRoute component={POSPage} allowedRoles={["admin"]} />}
      </Route>

      {/* Staff Routes */}
      <Route path="/order-entry">
        {() => <PrivateRoute component={OrderEntryPage} allowedRoles={["staff", "admin"]} />}
      </Route>
      <Route path="/kitchen">
        {() => <PrivateRoute component={KitchenPage} allowedRoles={["staff", "admin"]} />}
      </Route>
      <Route path="/staff-orders">
        {() => <PrivateRoute component={StaffOrdersPage} allowedRoles={["staff", "admin"]} />}
      </Route>

      <Route component={NotFound} />
    </Switch>
  );
}

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <TooltipProvider>
        <Toaster />
        <Router />
      </TooltipProvider>
    </QueryClientProvider>
  );
}

export default App;
