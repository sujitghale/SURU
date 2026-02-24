import { useAuth } from "@/hooks/use-auth";
import { useAnalytics } from "@/hooks/use-analytics";
import { useOrders } from "@/hooks/use-orders";
import { useMenu } from "@/hooks/use-menu";
import { useStaff } from "@/hooks/use-staff";
import { Sidebar } from "@/components/layout/Sidebar";
import { StatCard } from "@/components/ui/StatCard";
import { TrendingUp, Banknote, Users, ShoppingBag } from "lucide-react";
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, ReferenceLine } from 'recharts';
import { useMemo } from "react";

export default function AdminDashboard() {
  const { user } = useAuth();
  const { demandForecast, isForecastLoading } = useAnalytics(user?.orgId || 0);
  const { orders } = useOrders(user?.orgId || 0);
  const { menuItems } = useMenu(user?.orgId || 0);
  const { staff } = useStaff(user?.orgId || 0);

  if (!user?.orgId) {
    return (
      <div className="flex min-h-screen bg-background">
        <Sidebar />
        <main className="flex-1 ml-64 p-8">
          <div className="bg-card rounded-2xl border border-border shadow-sm p-8 max-w-2xl mx-auto mt-16">
            <h2 className="text-2xl font-display font-bold text-destructive mb-4">Organization Not Assigned</h2>
            <p className="text-muted-foreground mb-4">
              Your account ({user.email}) is not assigned to an organization. Please contact your administrator to assign you to an organization.
            </p>
            <p className="text-sm text-muted-foreground">
              If you are the administrator, you can run the SQL script <code className="bg-secondary px-2 py-1 rounded">fix-org-id.sql</code> in your Supabase SQL Editor to fix this issue.
            </p>
          </div>
        </main>
      </div>
    );
  }

  // Calculate real stats from data
  const stats = useMemo(() => {
    const now = new Date();
    const todayYMD = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;

    const isOrderToday = (o: any) => {
      const raw = o.createdAt ?? o.created_at;
      if (raw == null) return false;
      const d = new Date(raw);
      if (Number.isNaN(d.getTime())) return false;
      const orderYMD = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
      return orderYMD === todayYMD;
    };

    const getItemRevenue = (item: any) => {
      const sub = item.subtotal ?? (item as any).subtotal;
      if (sub != null && Number(sub) > 0) return Number(sub);
      const up = item.unitPrice ?? item.unit_price;
      const q = Number(item.quantity) || 0;
      if (q && (Number(up) > 0)) return Number(up) * q;
      // API returns item.menuItem (joined); Popular Items uses menuItems.find + price
      const menuItem = item.menuItem ?? menuItems?.find((m: any) => m.id === item.menuItemId);
      const price = menuItem ? Number(menuItem.price) : 0;
      return price * q;
    };

    const todayOrders = orders?.filter(isOrderToday) ?? [];
    const activeOrders = orders?.filter((o) => !["paid", "served"].includes(o.status)) ?? [];

    // Today's Sales: sum order.total when present, else sum from order items (same logic as Popular Items)
    let todayRevenue = 0;
    for (const o of todayOrders) {
      const orderTotal = Number(o.total) || 0;
      if (orderTotal > 0) {
        todayRevenue += orderTotal;
      } else if (Array.isArray(o.items)) {
        todayRevenue += o.items.reduce((s: number, it: any) => s + getItemRevenue(it), 0);
      }
    }
    const peakHour = demandForecast?.forecast?.reduce((max, item) => 
      item.predictedDemand > max.predictedDemand ? item : max, 
      demandForecast.forecast[0] || { hour: 0, predictedDemand: 0 }
    );

    return {
      todaySales: todayRevenue,
      activeOrders: activeOrders.length,
      staffCount: staff?.length || 0,
      peakHour: peakHour ? `${peakHour.hour}:00` : "N/A",
    };
  }, [orders, staff, demandForecast, menuItems]);

  // Calculate popular items
  const popularItems = useMemo(() => {
    if (!orders || !menuItems) return [];
    
    const itemCounts: Record<number, { name: string; count: number; revenue: number }> = {};
    
    orders.forEach(order => {
      order.items?.forEach((item: any) => {
        const menuItem = menuItems.find(m => m.id === item.menuItemId);
        if (menuItem) {
          if (!itemCounts[menuItem.id]) {
            itemCounts[menuItem.id] = { name: menuItem.name, count: 0, revenue: 0 };
          }
          itemCounts[menuItem.id].count += item.quantity;
          itemCounts[menuItem.id].revenue += Number(menuItem.price) * item.quantity;
        }
      });
    });

    return Object.values(itemCounts)
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);
  }, [orders, menuItems]);

  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar />
      <main className="flex-1 ml-64 p-8">
        <div className="mb-8">
          <h1 className="text-3xl font-display text-primary">Dashboard</h1>
          <p className="text-muted-foreground">Welcome back, {user.name}</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <StatCard 
            title="Today's Sales" 
            value={`Rs. ${stats.todaySales.toFixed(2)}`} 
            icon={<Banknote className="w-6 h-6" />} 
          />
          <StatCard 
            title="Active Orders" 
            value={stats.activeOrders.toString()} 
            icon={<ShoppingBag className="w-6 h-6" />} 
          />
          <StatCard 
            title="Staff Members" 
            value={stats.staffCount.toString()} 
            icon={<Users className="w-6 h-6" />} 
          />
          <StatCard 
            title="Predicted Peak" 
            value={stats.peakHour} 
            icon={<TrendingUp className="w-6 h-6" />} 
          />
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 bg-card p-6 rounded-2xl border border-border shadow-sm">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h3 className="font-display font-semibold text-lg">Demand Forecast Algorithm</h3>
                <p className="text-sm text-muted-foreground mt-1">Linear Regression: y = mx + c</p>
              </div>
              {demandForecast && (
                <div className="text-right">
                  <div className="text-xs text-muted-foreground">Slope (m)</div>
                  <div className="text-sm font-semibold text-primary">{demandForecast.slope.toFixed(3)}</div>
                  <div className="text-xs text-muted-foreground mt-1">Intercept (c)</div>
                  <div className="text-sm font-semibold text-primary">{demandForecast.intercept.toFixed(2)}</div>
                </div>
              )}
            </div>
            <div className="h-[350px] w-full">
              {isForecastLoading ? (
                <div className="h-full flex items-center justify-center text-muted-foreground">
                  <div className="text-center">
                    <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-primary mx-auto mb-2"></div>
                    <p>Calculating predictions using Linear Regression...</p>
                  </div>
                </div>
              ) : demandForecast?.forecast ? (
                <ResponsiveContainer width="100%" height="100%">
                  <LineChart data={demandForecast.forecast}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                    <XAxis 
                      dataKey="hour" 
                      stroke="hsl(var(--muted-foreground))" 
                      fontSize={12} 
                      tickFormatter={(tick) => `${tick}:00`}
                      label={{ value: 'Hour of Day', position: 'insideBottom', offset: -5, style: { textAnchor: 'middle', fill: 'hsl(var(--muted-foreground))' } }}
                    />
                    <YAxis 
                      stroke="hsl(var(--muted-foreground))" 
                      fontSize={12}
                      label={{ value: 'Predicted Orders', angle: -90, position: 'insideLeft', style: { textAnchor: 'middle', fill: 'hsl(var(--muted-foreground))' } }}
                    />
                    <Tooltip 
                      contentStyle={{ 
                        backgroundColor: 'hsl(var(--card))', 
                        borderRadius: '8px', 
                        border: '1px solid hsl(var(--border))',
                        padding: '12px'
                      }}
                      formatter={(value: number, name: string) => {
                        if (name === 'predictedDemand') {
                          return [`${value.toFixed(1)} orders`, 'Predicted Demand'];
                        }
                        return [value, name];
                      }}
                      labelFormatter={(label) => `Hour: ${label}:00`}
                    />
                    <Legend 
                      wrapperStyle={{ paddingTop: '20px' }}
                      formatter={(value) => {
                        if (value === 'predictedDemand') return 'Predicted Demand (Algorithm Output)';
                        return value;
                      }}
                    />
                    <Line 
                      type="monotone" 
                      dataKey="predictedDemand" 
                      name="predictedDemand"
                      stroke="hsl(var(--primary))" 
                      strokeWidth={3} 
                      dot={{ fill: 'hsl(var(--primary))', strokeWidth: 2, r: 4 }} 
                      activeDot={{ r: 6, stroke: 'hsl(var(--primary))', strokeWidth: 2 }}
                      label={false}
                    />
                    {/* Highlight peak hour */}
                    {demandForecast.forecast.length > 0 && (() => {
                      const peak = demandForecast.forecast.reduce((max, item) => 
                        item.predictedDemand > max.predictedDemand ? item : max
                      );
                      return (
                        <ReferenceLine 
                          x={peak.hour} 
                          stroke="hsl(var(--destructive))" 
                          strokeDasharray="5 5"
                          label={{ value: `Peak: ${peak.hour}:00`, position: 'top', fill: 'hsl(var(--destructive))' }}
                        />
                      );
                    })()}
                  </LineChart>
                </ResponsiveContainer>
              ) : (
                <div className="h-full flex items-center justify-center text-muted-foreground">
                  <div className="text-center">
                    <p className="mb-2">No forecast data available</p>
                    <p className="text-xs">Create some orders to see demand predictions</p>
                  </div>
                </div>
              )}
            </div>
            {demandForecast && (
              <div className="mt-4">
                <div className="p-3 bg-primary/10 rounded-lg border border-primary/20">
                  <div className="flex items-center justify-between">
                    <div>
                      <span className="text-xs font-semibold text-primary">Algorithm Insight:</span>
                      <p className="text-xs text-muted-foreground mt-1">
                        {demandForecast.slope > 0.5 
                          ? "📈 Strong upward trend - Consider increasing staff during peak hours"
                          : demandForecast.slope > 0 
                          ? "📊 Moderate growth - Demand is gradually increasing"
                          : demandForecast.slope > -0.5
                          ? "📉 Stable demand - Current staffing levels appear adequate"
                          : "⚠️ Declining trend - Review business strategies"}
                      </p>
                    </div>
                    <div className="text-right">
                      <div className="text-xs text-muted-foreground">Peak Hour</div>
                      <div className="text-sm font-bold text-primary">
                        {demandForecast.forecast.reduce((max, item) => 
                          item.predictedDemand > max.predictedDemand ? item : max
                        ).hour}:00
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="bg-card p-6 rounded-2xl border border-border shadow-sm">
            <h3 className="font-display font-semibold text-lg mb-6">Popular Items</h3>
            <div className="space-y-4">
              {popularItems.length > 0 ? (
                popularItems.map((item, i) => (
                  <div key={i} className="flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-lg bg-secondary flex items-center justify-center font-bold text-muted-foreground">
                        {i + 1}
                      </div>
                      <div>
                        <p className="font-medium">{item.name}</p>
                        <p className="text-xs text-muted-foreground">{item.count} orders</p>
                      </div>
                    </div>
                    <span className="font-semibold text-green-600">Rs. {item.revenue.toFixed(2)}</span>
                  </div>
                ))
              ) : (
                <div className="text-center text-muted-foreground py-8">
                  No orders yet
                </div>
              )}
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
