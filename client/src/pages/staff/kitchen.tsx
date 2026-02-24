import { useAuth } from "@/hooks/use-auth";
import { useOrders } from "@/hooks/use-orders";
import { Sidebar } from "@/components/layout/Sidebar";
import { Button } from "@/components/ui/button";
import { Check, Clock, Bell, Coffee, User, CreditCard, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { useState, useEffect, forwardRef } from "react";

export default function KitchenPage() {
  const { user } = useAuth();
  const { orders, isLoading, updateStatus, nextPriority } = useOrders(user?.orgId);
  const [currentTime, setCurrentTime] = useState(new Date());

  // Update current time every second for elapsed time display
  useEffect(() => {
    const interval = setInterval(() => setCurrentTime(new Date()), 1000);
    return () => clearInterval(interval);
  }, []);

  if (!user?.orgId) return <div className="flex items-center justify-center min-h-screen">Access Denied</div>;

  // Filter active orders only
  const activeOrders = orders?.filter(o => o.status !== "paid" && o.status !== "served") || [];
  const preparing = activeOrders.filter(o => o.status === "preparing");
  const created = activeOrders.filter(o => o.status === "created");
  const ready = activeOrders.filter(o => o.status === "ready");

  // Calculate elapsed time in minutes
  const getElapsedTime = (createdAt: string) => {
    const created = new Date(createdAt);
    const elapsed = Math.floor((currentTime.getTime() - created.getTime()) / 1000 / 60);
    if (elapsed < 1) return "Just now";
    if (elapsed === 1) return "1 min ago";
    return `${elapsed} mins ago`;
  };

  // Get total items count
  const getTotalItems = (order: any) => {
    return order.items.reduce((sum: number, item: any) => sum + item.quantity, 0);
  };

  // Get total price
  const getTotalPrice = (order: any) => {
    return order.items.reduce((sum: number, item: any) => {
      const price = parseFloat(item.menuItem.price || "0");
      return sum + (price * item.quantity);
    }, 0);
  };

  // Payment method icons
  const getPaymentIcon = (method: string) => {
    switch (method) {
      case "cash": return "₨";
      case "khalti": return "📱";
      default: return null;
    }
  };

  const OrderCard = forwardRef<HTMLDivElement, { order: any }>(({ order }, ref) => {
    const elapsedTime = getElapsedTime(order.createdAt);
    const totalItems = getTotalItems(order);
    const totalPrice = getTotalPrice(order);
    const isHighPriority = order.priority === "high";
    const isUrgent = new Date(order.createdAt).getTime() < currentTime.getTime() - 15 * 60 * 1000; // 15+ minutes old

    return (
      <div
        ref={ref}
        className={cn(
          "bg-white rounded-lg p-4 border-2 shadow-sm flex flex-col gap-3",
          isHighPriority 
            ? "border-red-400 bg-red-50" 
            : isUrgent
            ? "border-orange-400 bg-orange-50"
            : "border-orange-200 bg-white"
        )}
      >
        {/* Header - Fixed Layout */}
        <div className="flex justify-between items-start gap-3">
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 mb-2">
              <div>
                <div className="text-xs font-semibold text-gray-600 mb-0.5">Table</div>
                <h3 className="font-bold text-2xl text-gray-900 leading-none">{order.tableNumber || "Takeaway"}</h3>
              </div>
              {(isHighPriority || isUrgent) && (
                <span className={cn(
                  "px-3 py-1 text-xs font-bold rounded-md whitespace-nowrap",
                  isHighPriority 
                    ? "bg-red-500 text-white" 
                    : "bg-orange-500 text-white"
                )}>
                  WAITING
                </span>
              )}
            </div>
            <div className="flex items-center gap-3 text-xs text-gray-600 mt-1">
              <span className="flex items-center gap-1 whitespace-nowrap">
                <Clock className="w-3 h-3" /> {elapsedTime}
              </span>
              <span className="flex items-center gap-1 whitespace-nowrap">
                <User className="w-3 h-3" /> {(order as any).customerName || "Walk-in"}
              </span>
            </div>
          </div>
          <div className="text-right flex-shrink-0 max-w-[120px]">
            <p className="text-xs text-gray-500 mb-1 font-mono truncate" title={`Order #${order.id}`}>
              #{order.id.slice(0, 8)}
            </p>
            {order.paymentMethod && (
              <div className="flex items-center justify-end gap-1 text-xs font-medium text-gray-600 whitespace-nowrap">
                {getPaymentIcon(order.paymentMethod)}
                <span className="uppercase">{order.paymentMethod === "khalti" ? "Online" : order.paymentMethod}</span>
              </div>
            )}
          </div>
        </div>

        {/* Divider */}
        <div className="border-t border-gray-200"></div>

        {/* Order Items */}
        <div className="space-y-2">
          <div className="text-xs font-semibold text-gray-600 mb-2">
            {totalItems} {totalItems === 1 ? 'item' : 'items'} • Rs. {totalPrice.toFixed(2)}
          </div>
          {order.items.map((item: any) => (
            <div key={item.id} className="flex justify-between items-center text-sm">
              <span className="flex items-center gap-2">
                <span className="font-semibold text-gray-700 bg-gray-100 px-2 py-0.5 rounded text-xs">{item.quantity}x</span>
                <span className="font-medium text-gray-900">{item.menuItem.name}</span>
              </span>
              <span className="text-gray-600">Rs. {(parseFloat(item.menuItem.price || "0") * item.quantity).toFixed(2)}</span>
            </div>
          ))}
        </div>

        {/* Action Button */}
        <div className="pt-2 mt-auto border-t border-dashed border-gray-300">
          {order.status === "created" && (
            <Button 
              size="sm" 
              className="w-full bg-blue-600 hover:bg-blue-700 text-white font-semibold" 
              onClick={() => {
                console.log("Updating order status - order.id:", order.id, "type:", typeof order.id);
                updateStatus.mutate({ id: order.id, status: "preparing" });
              }}
            >
              <Coffee className="w-4 h-4 mr-2" /> Start Preparing
            </Button>
          )}
          {order.status === "preparing" && (
            <Button 
              size="sm" 
              className="w-full bg-green-600 hover:bg-green-700 text-white font-semibold" 
              onClick={() => {
                console.log("Updating order status - order.id:", order.id, "type:", typeof order.id);
                updateStatus.mutate({ id: order.id, status: "ready" });
              }}
            >
              <Check className="w-4 h-4 mr-2" /> Mark as Ready
            </Button>
          )}
          {order.status === "ready" && (
            <Button 
              size="sm" 
              variant="outline" 
              className="w-full border-green-500 text-green-700 hover:bg-green-50 font-semibold" 
              onClick={() => {
                console.log("Updating order status - order.id:", order.id, "type:", typeof order.id);
                updateStatus.mutate({ id: order.id, status: "served" });
              }}
            >
              <Check className="w-4 h-4 mr-2" /> Mark as Served
            </Button>
          )}
        </div>
      </div>
    );
  });

  OrderCard.displayName = "OrderCard";

  OrderCard.displayName = "OrderCard";

  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar />
      <main className="flex-1 ml-64 p-6 lg:p-8">
        {/* Header */}
        <div className="flex flex-col lg:flex-row justify-between items-start lg:items-center gap-4 mb-6">
          <div>
            <h1 className="text-3xl lg:text-4xl font-bold text-foreground mb-1">Kitchen Display</h1>
            <p className="text-muted-foreground flex items-center gap-2">
              Real-time order management
              {isLoading && <Loader2 className="w-4 h-4 animate-spin" />}
            </p>
          </div>
          
          {nextPriority && (
            <div className="bg-gradient-to-r from-red-500 to-red-600 text-white rounded-xl p-4 flex items-center gap-4 shadow-lg border-2 border-red-400 w-full lg:w-auto"
            >
              <div className="bg-white/20 p-3 rounded-full">
                <Bell className="w-6 h-6 animate-bounce" />
              </div>
              <div className="flex-1">
                <p className="text-xs font-bold uppercase tracking-wider opacity-90">Next Priority Order</p>
                <p className="font-bold text-lg">Table {nextPriority.tableNumber || "Takeaway"} • {getElapsedTime(nextPriority.createdAt)}</p>
              </div>
              <Button 
                size="sm" 
                className="bg-white text-red-600 hover:bg-white/90 font-semibold" 
                onClick={() => updateStatus.mutate({ id: nextPriority.id, status: "preparing" })}
              >
                Start Now
              </Button>
            </div>
          )}
        </div>

        {/* Stats Bar */}
        <div className="grid grid-cols-3 gap-4 mb-6">
          <div className="bg-blue-50 dark:bg-blue-950/20 border-2 border-blue-200 dark:border-blue-800 rounded-lg p-4">
            <div className="flex items-center gap-2 mb-1">
              <Clock className="w-5 h-5 text-blue-600" />
              <span className="font-semibold text-blue-900 dark:text-blue-100">New Orders</span>
            </div>
            <p className="text-2xl font-bold text-blue-700 dark:text-blue-300">{created.length}</p>
          </div>
          <div className="bg-orange-50 dark:bg-orange-950/20 border-2 border-orange-200 dark:border-orange-800 rounded-lg p-4">
            <div className="flex items-center gap-2 mb-1">
              <Coffee className="w-5 h-5 text-orange-600" />
              <span className="font-semibold text-orange-900 dark:text-orange-100">Preparing</span>
            </div>
            <p className="text-2xl font-bold text-orange-700 dark:text-orange-300">{preparing.length}</p>
          </div>
          <div className="bg-green-50 dark:bg-green-950/20 border-2 border-green-200 dark:border-green-800 rounded-lg p-4">
            <div className="flex items-center gap-2 mb-1">
              <Check className="w-5 h-5 text-green-600" />
              <span className="font-semibold text-green-900 dark:text-green-100">Ready</span>
            </div>
            <p className="text-2xl font-bold text-green-700 dark:text-green-300">{ready.length}</p>
          </div>
        </div>

        {/* Order Columns */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 h-[calc(100vh-20rem)]">
          {/* New Orders Column */}
          <div className="bg-gradient-to-br from-blue-50/50 to-blue-100/30 dark:from-blue-950/20 dark:to-blue-900/10 rounded-2xl p-5 flex flex-col border-2 border-blue-200 dark:border-blue-800 shadow-lg">
            <div className="flex items-center justify-between mb-4 pb-3 border-b-2 border-blue-200 dark:border-blue-800">
              <h2 className="font-bold text-xl flex items-center gap-2 text-blue-900 dark:text-blue-100">
                <Clock className="w-6 h-6 text-blue-600" /> New Orders
              </h2>
              <span className="bg-blue-600 text-white px-3 py-1 rounded-full text-sm font-bold">{created.length}</span>
            </div>
            <div className="space-y-4 overflow-y-auto flex-1 pr-2 custom-scrollbar">
              {created.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <Clock className="w-12 h-12 mx-auto mb-3 opacity-50" />
                  <p className="font-medium">No new orders</p>
                  <p className="text-sm">Waiting for new orders...</p>
                </div>
              ) : (
                created.map(order => <OrderCard key={order.id} order={order} />)
              )}
            </div>
          </div>

          {/* Preparing Column */}
          <div className="bg-gradient-to-br from-orange-50/50 to-orange-100/30 dark:from-orange-950/20 dark:to-orange-900/10 rounded-2xl p-5 flex flex-col border-2 border-orange-200 dark:border-orange-800 shadow-lg">
            <div className="flex items-center justify-between mb-4 pb-3 border-b-2 border-orange-200 dark:border-orange-800">
              <h2 className="font-bold text-xl flex items-center gap-2 text-orange-900 dark:text-orange-100">
                <Coffee className="w-6 h-6 text-orange-600" /> Preparing
              </h2>
              <span className="bg-orange-600 text-white px-3 py-1 rounded-full text-sm font-bold">{preparing.length}</span>
            </div>
            <div className="space-y-4 overflow-y-auto flex-1 pr-2 custom-scrollbar">
              {preparing.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <Coffee className="w-12 h-12 mx-auto mb-3 opacity-50" />
                  <p className="font-medium">No orders preparing</p>
                  <p className="text-sm">Start preparing new orders</p>
                </div>
              ) : (
                preparing.map(order => <OrderCard key={order.id} order={order} />)
              )}
            </div>
          </div>

          {/* Ready Column */}
          <div className="bg-gradient-to-br from-green-50/50 to-green-100/30 dark:from-green-950/20 dark:to-green-900/10 rounded-2xl p-5 flex flex-col border-2 border-green-200 dark:border-green-800 shadow-lg">
            <div className="flex items-center justify-between mb-4 pb-3 border-b-2 border-green-200 dark:border-green-800">
              <h2 className="font-bold text-xl flex items-center gap-2 text-green-900 dark:text-green-100">
                <Check className="w-6 h-6 text-green-600" /> Ready to Serve
              </h2>
              <span className="bg-green-600 text-white px-3 py-1 rounded-full text-sm font-bold">{ready.length}</span>
            </div>
            <div className="space-y-4 overflow-y-auto flex-1 pr-2 custom-scrollbar">
              {ready.length === 0 ? (
                <div className="text-center py-12 text-muted-foreground">
                  <Check className="w-12 h-12 mx-auto mb-3 opacity-50" />
                  <p className="font-medium">No orders ready</p>
                  <p className="text-sm">Orders will appear here when ready</p>
                </div>
              ) : (
                ready.map(order => <OrderCard key={order.id} order={order} />)
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
