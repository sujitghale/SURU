import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, buildUrl, type InsertOrder } from "@shared/routes";
import { useToast } from "@/hooks/use-toast";
import { getAuthHeaders } from "@/hooks/use-auth";

type CreateOrderInput = {
  order: InsertOrder;
  items: { menuItemId: string; quantity: number }[]; // Changed menuItemId to string for UUID
};

export function useOrders(orgId: string | undefined) {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: orders, isLoading } = useQuery({
    queryKey: [api.orders.list.path, orgId],
    enabled: !!orgId,
    // Poll every 5 seconds for "real-time" kitchen updates
    refetchInterval: 5000, 
    queryFn: async () => {
      const url = `${api.orders.list.path}?orgId=${orgId}`;
      const headers = await getAuthHeaders();
      const res = await fetch(url, { headers });
      if (!res.ok) throw new Error("Failed to fetch orders");
      return api.orders.list.responses[200].parse(await res.json());
    },
  });

  const { data: nextPriority } = useQuery({
    queryKey: [api.orders.nextPriority.path, orgId],
    enabled: !!orgId,
    refetchInterval: 5000,
    queryFn: async () => {
      const url = `${api.orders.nextPriority.path}?orgId=${orgId}`;
      const headers = await getAuthHeaders();
      const res = await fetch(url, { headers });
      if (!res.ok) throw new Error("Failed to fetch next priority");
      return api.orders.nextPriority.responses[200].parse(await res.json());
    },
  });

  const createOrder = useMutation({
    mutationFn: async (data: CreateOrderInput) => {
      const headers = await getAuthHeaders();
      console.log("Sending order request:", { url: api.orders.create.path, data, headers: { ...headers, Authorization: "***" } });
      
      const res = await fetch(api.orders.create.path, {
        method: api.orders.create.method,
        headers: {
          ...headers,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      });
      
      const responseText = await res.text();
      console.log("Order response status:", res.status);
      console.log("Order response body:", responseText);
      
      if (!res.ok) {
        let errorMessage = "Failed to create order";
        try {
          const errorData = JSON.parse(responseText);
          errorMessage = errorData.message || errorMessage;
        } catch {
          errorMessage = responseText || errorMessage;
        }
        throw new Error(errorMessage);
      }
      
      const responseData = JSON.parse(responseText);
      return api.orders.create.responses[201].parse(responseData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.orders.list.path] });
      toast({ title: "Order Created", description: "Sent to kitchen" });
    },
    onError: (err: any) => {
      console.error("Order creation mutation error:", err);
      toast({ title: "Failed", description: err.message || "Failed to create order", variant: "destructive" });
    }
  });

  const updateStatus = useMutation({
    mutationFn: async ({ id, status }: { id: string | number; status: "created" | "preparing" | "ready" | "served" | "paid" }) => {
      console.log("updateStatus mutation called with:", { id, status, idType: typeof id });
      
      // Order ID can be UUID (string) or integer - pass as-is
      if (id === null || id === undefined) {
        throw new Error(`Order ID is null or undefined`);
      }
      
      // Convert to string for URL (works for both UUID and integer)
      const orderId = String(id);
      if (!orderId || orderId.trim() === '') {
        throw new Error(`Invalid order ID: ${id}`);
      }
      
      const url = buildUrl(api.orders.updateStatus.path, { id: orderId });
      console.log("Updating order status - URL:", url, "Status:", status);
      
      const headers = await getAuthHeaders();
      const res = await fetch(url, {
        method: api.orders.updateStatus.method,
        headers,
        body: JSON.stringify({ status }),
      });
      
      if (!res.ok) {
        const errorText = await res.text();
        console.error("Order status update failed:", res.status, errorText);
        let errorMessage = "Failed to update status";
        try {
          const errorData = JSON.parse(errorText);
          errorMessage = errorData.message || errorMessage;
        } catch {
          errorMessage = errorText || errorMessage;
        }
        throw new Error(errorMessage);
      }
      
      const responseData = await res.json();
      console.log("Order status updated successfully:", responseData);
      return api.orders.updateStatus.responses[200].parse(responseData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.orders.list.path] });
      queryClient.invalidateQueries({ queryKey: [api.orders.nextPriority.path] });
      toast({ title: "Success", description: "Order status updated" });
    },
    onError: (error: any) => {
      console.error("Order status update error:", error);
      toast({ 
        title: "Failed to update status", 
        description: error.message || "An error occurred", 
        variant: "destructive" 
      });
    },
  });

  return { orders, isLoading, createOrder, updateStatus, nextPriority };
}
