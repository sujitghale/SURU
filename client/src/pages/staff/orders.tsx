import { useAuth } from "@/hooks/use-auth";
import { useOrders } from "@/hooks/use-orders";
import { Sidebar } from "@/components/layout/Sidebar";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { Clock, CheckCircle2, ChefHat, AlertCircle, Eye } from "lucide-react";
import { cn } from "@/lib/utils";
import { format } from "date-fns";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useState } from "react";
import { Receipt } from "@/components/Receipt";

export default function StaffOrdersPage() {
  const { user } = useAuth();
  const { orders, isLoading, updateStatus } = useOrders(user?.orgId || undefined);
  const [selectedOrder, setSelectedOrder] = useState<any>(null);
  const [showReceipt, setShowReceipt] = useState(false);

  if (!user?.orgId) return <div>Access Denied</div>;

  const getStatusBadge = (status: string) => {
    const variants: Record<string, { variant: "default" | "secondary" | "destructive" | "outline"; label: string }> = {
      created: { variant: "secondary", label: "New" },
      preparing: { variant: "default", label: "Preparing" },
      ready: { variant: "outline", label: "Ready" },
      served: { variant: "secondary", label: "Served" },
      paid: { variant: "default", label: "Paid" },
    };
    const config = variants[status] || { variant: "secondary" as const, label: status };
    return <Badge variant={config.variant}>{config.label}</Badge>;
  };

  const getPriorityBadge = (priority: string) => {
    return priority === "high" ? (
      <Badge variant="destructive" className="animate-pulse">High Priority</Badge>
    ) : (
      <Badge variant="outline">Normal</Badge>
    );
  };

  const getPaymentMethodBadge = (method: string | null) => {
    if (!method) return <span className="text-muted-foreground text-sm">-</span>;
    const icons: Record<string, string> = {
      cash: "💵",
      khalti: "📱",
    };
    const labels: Record<string, string> = {
      cash: "Cash",
      khalti: "Online",
    };
    return (
      <span className="text-sm capitalize">
        {icons[method] || ""} {labels[method] || method}
      </span>
    );
  };

  const stats = {
    total: orders?.length || 0,
    active: orders?.filter(o => !["paid", "served"].includes(o.status)).length || 0,
    today: orders?.filter(o => {
      const today = new Date().toDateString();
      return new Date(o.createdAt).toDateString() === today;
    }).length || 0,
    ready: orders?.filter(o => o.status === "ready").length || 0,
  };

  // Calculate order total from items if stored total is 0 or invalid
  const calculateOrderTotal = (order: any): number => {
    const storedTotal = Number(order.total);
    if (storedTotal > 0) {
      return storedTotal;
    }
    
    // Calculate from order items
    const items = order.items || [];
    const calculatedTotal = items.reduce((sum: number, item: any) => {
      // Use subtotal if available, otherwise calculate from unitPrice and quantity
      if (item.subtotal) {
        return sum + Number(item.subtotal);
      }
      const unitPrice = Number(item.menuItem?.price || item.unitPrice || 0);
      return sum + (unitPrice * (item.quantity || 0));
    }, 0);
    
    return calculatedTotal;
  };

  const handleViewReceipt = (order: any) => {
    // Calculate receipt data from order
    const items = order.items || [];
    const subtotal = items.reduce((sum: number, item: any) => {
      return sum + (Number(item.menuItem.price) * item.quantity);
    }, 0);
    const tax = subtotal * 0.08;
    const total = calculateOrderTotal(order);

    const receiptData = {
      id: order.id,
      tableNumber: order.tableNumber,
      items: items.map((item: any) => ({
        id: item.id,
        quantity: item.quantity,
        menuItem: {
          name: item.menuItem.name,
          price: Number(item.menuItem.price)
        }
      })),
      subtotal: subtotal,
      discount: Math.max(0, subtotal + tax - total),
      tax: tax,
      total: total,
      paymentMethod: order.paymentMethod,
      customerName: undefined,
      createdAt: order.createdAt
    };

    setSelectedOrder(receiptData);
    setShowReceipt(true);
  };

  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar />
      <main className="flex-1 ml-64 p-8">
        <div className="mb-8">
          <h1 className="text-3xl font-display text-primary">My Orders</h1>
          <p className="text-muted-foreground">View and manage orders</p>
        </div>

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-6 mb-8">
          <div className="bg-card p-6 rounded-2xl border border-border shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground mb-1">Total Orders</p>
                <p className="text-3xl font-bold">{stats.total}</p>
              </div>
              <Clock className="w-8 h-8 text-primary opacity-50" />
            </div>
          </div>
          <div className="bg-card p-6 rounded-2xl border border-border shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground mb-1">Active Orders</p>
                <p className="text-3xl font-bold text-orange-600">{stats.active}</p>
              </div>
              <ChefHat className="w-8 h-8 text-orange-600 opacity-50" />
            </div>
          </div>
          <div className="bg-card p-6 rounded-2xl border border-border shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground mb-1">Today's Orders</p>
                <p className="text-3xl font-bold text-blue-600">{stats.today}</p>
              </div>
              <CheckCircle2 className="w-8 h-8 text-blue-600 opacity-50" />
            </div>
          </div>
          <div className="bg-card p-6 rounded-2xl border border-border shadow-sm">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground mb-1">Ready to Serve</p>
                <p className="text-3xl font-bold text-green-600">{stats.ready}</p>
              </div>
              <CheckCircle2 className="w-8 h-8 text-green-600 opacity-50" />
            </div>
          </div>
        </div>

        {/* Orders Table */}
        <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden">
          <div className="p-6 border-b border-border">
            <h3 className="font-display font-semibold text-lg">All Orders</h3>
          </div>
          {isLoading ? (
            <div className="p-8 text-center text-muted-foreground">Loading orders...</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-secondary/50 border-b border-border">
                  <tr>
                    <th className="text-left p-4 font-semibold text-muted-foreground text-sm">Order ID</th>
                    <th className="text-left p-4 font-semibold text-muted-foreground text-sm">Table</th>
                    <th className="text-left p-4 font-semibold text-muted-foreground text-sm">Items</th>
                    <th className="text-left p-4 font-semibold text-muted-foreground text-sm">Priority</th>
                    <th className="text-left p-4 font-semibold text-muted-foreground text-sm">Status</th>
                    <th className="text-left p-4 font-semibold text-muted-foreground text-sm">Payment</th>
                    <th className="text-left p-4 font-semibold text-muted-foreground text-sm">Total</th>
                    <th className="text-left p-4 font-semibold text-muted-foreground text-sm">Time</th>
                    <th className="text-left p-4 font-semibold text-muted-foreground text-sm">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {orders?.map((order) => (
                    <tr key={order.id} className="hover:bg-secondary/20 transition-colors">
                      <td className="p-4 font-mono text-sm">#{order.id.slice(0, 8)}</td>
                      <td className="p-4 font-semibold">Table {order.tableNumber}</td>
                      <td className="p-4">
                        <div className="space-y-1">
                          {order.items?.slice(0, 2).map((item: any) => (
                            <div key={item.id} className="text-sm text-muted-foreground">
                              {item.quantity}x {item.menuItem.name}
                            </div>
                          ))}
                          {order.items && order.items.length > 2 && (
                            <div className="text-xs text-muted-foreground">
                              +{order.items.length - 2} more
                            </div>
                          )}
                        </div>
                      </td>
                      <td className="p-4">{getPriorityBadge(order.priority)}</td>
                      <td className="p-4">
                        <div className="flex items-center gap-2">
                          {getStatusBadge(order.status)}
                          {order.status === "ready" && (
                            <Button
                              size="sm"
                              variant="outline"
                              onClick={() => updateStatus.mutate({ id: order.id, status: "served" })}
                            >
                              Mark Served
                            </Button>
                          )}
                        </div>
                      </td>
                      <td className="p-4">
                        {getPaymentMethodBadge(order.paymentMethod)}
                      </td>
                      <td className="p-4 font-semibold">Rs. {calculateOrderTotal(order).toFixed(2)}</td>
                      <td className="p-4 text-sm text-muted-foreground">
                        {format(new Date(order.createdAt), "HH:mm")}
                      </td>
                      <td className="p-4">
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleViewReceipt(order)}
                        >
                          <Eye className="w-4 h-4 mr-1" />
                          Receipt
                        </Button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {orders?.length === 0 && (
                <div className="p-8 text-center text-muted-foreground">
                  <AlertCircle className="w-12 h-12 mx-auto mb-4 opacity-50" />
                  <p>No orders yet</p>
                </div>
              )}
            </div>
          )}
        </div>
      </main>
      {showReceipt && selectedOrder && (
        <Receipt 
          order={selectedOrder} 
          onClose={() => {
            setShowReceipt(false);
            setSelectedOrder(null);
          }} 
        />
      )}
    </div>
  );
}

