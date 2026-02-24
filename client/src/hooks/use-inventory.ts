import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, type InsertInventory } from "@shared/routes";
import { useToast } from "@/hooks/use-toast";
import { getAuthHeaders } from "@/hooks/use-auth";
import { z } from "zod";

export function useInventory(orgId: string | undefined) {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: inventory, isLoading } = useQuery({
    queryKey: [api.inventory.list.path, orgId],
    enabled: !!orgId,
    queryFn: async () => {
      const url = `${api.inventory.list.path}?orgId=${orgId}`;
      const headers = await getAuthHeaders();
      const res = await fetch(url, { headers });
      if (!res.ok) throw new Error("Failed to fetch inventory");
      return api.inventory.list.responses[200].parse(await res.json());
    },
  });

  const updateInventory = useMutation({
    mutationFn: async (data: any) => {
      try {
        // Remove id and orgId if present - backend sets orgId
        const { id, orgId, ...cleanData } = data;
        const validated = api.inventory.update.input.parse(cleanData);
        
        const headers = await getAuthHeaders();
      const res = await fetch(api.inventory.update.path, {
        method: api.inventory.update.method,
          headers,
        body: JSON.stringify(validated),
      });
        
        if (!res.ok) {
          const errorData = await res.json().catch(() => ({ message: "Failed to update inventory" }));
          throw new Error(errorData.message || `Failed to update inventory: ${res.status}`);
        }
        
      return api.inventory.update.responses[201].parse(await res.json());
      } catch (error: any) {
        if (error instanceof z.ZodError) {
          throw new Error(`Validation error: ${error.errors.map(e => e.message).join(", ")}`);
        }
        throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.inventory.list.path] });
      toast({ title: "Success", description: "Inventory updated successfully" });
    },
    onError: (error: any) => {
      console.error("Update inventory error:", error);
      toast({ 
        title: "Error", 
        description: error.message || "Failed to update inventory", 
        variant: "destructive" 
      });
    },
  });

  return { inventory, isLoading, updateInventory };
}
