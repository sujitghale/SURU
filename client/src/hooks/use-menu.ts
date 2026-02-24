import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, buildUrl, type InsertMenuItem } from "@shared/routes";
import { useToast } from "@/hooks/use-toast";
import { getAuthHeaders } from "@/hooks/use-auth";

export function useMenu(orgId: string | undefined) {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: menuItems, isLoading } = useQuery({
    queryKey: [api.menuItems.list.path, orgId],
    enabled: !!orgId,
    queryFn: async () => {
      const url = `${api.menuItems.list.path}?orgId=${orgId}`;
      const headers = await getAuthHeaders();
      const res = await fetch(url, { headers });
      if (!res.ok) throw new Error("Failed to fetch menu");
      return api.menuItems.list.responses[200].parse(await res.json());
    },
  });

  const createMenuItem = useMutation({
    mutationFn: async (data: InsertMenuItem) => {
      const validated = api.menuItems.create.input.parse(data);
      const headers = await getAuthHeaders();
      const res = await fetch(api.menuItems.create.path, {
        method: api.menuItems.create.method,
        headers,
        body: JSON.stringify(validated),
      });
      if (!res.ok) throw new Error("Failed to create menu item");
      return api.menuItems.create.responses[201].parse(await res.json());
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.menuItems.list.path] });
      toast({ title: "Success", description: "Menu item added" });
    },
  });

  const updateMenuItem = useMutation({
    mutationFn: async ({ id, data }: { id: number; data: Partial<InsertMenuItem> }) => {
      console.log("Updating menu item:", { id, data });
      // Don't validate here - let the backend handle it since it's partial
      const headers = await getAuthHeaders();
      const url = buildUrl(api.menuItems.update.path, { id });
      const res = await fetch(url, {
        method: api.menuItems.update.method,
        headers: {
          ...headers,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(data),
      });
      
      const responseText = await res.text();
      console.log("Update response:", res.status, responseText);
      
      if (!res.ok) {
        let errorMessage = "Failed to update menu item";
        try {
          const errorData = JSON.parse(responseText);
          errorMessage = errorData.message || errorMessage;
        } catch {
          errorMessage = responseText || errorMessage;
        }
        throw new Error(errorMessage);
      }
      
      const responseData = JSON.parse(responseText);
      return api.menuItems.update.responses[200].parse(responseData);
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.menuItems.list.path] });
      toast({ title: "Success", description: "Menu item updated" });
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message || "Failed to update menu item", variant: "destructive" });
    },
  });

  const deleteMenuItem = useMutation({
    mutationFn: async (id: number) => {
      const headers = await getAuthHeaders();
      const url = buildUrl(api.menuItems.delete.path, { id });
      const res = await fetch(url, {
        method: api.menuItems.delete.method,
        headers,
      });
      if (!res.ok) {
        const errorData = await res.json().catch(() => ({ message: "Failed to delete menu item" }));
        throw new Error(errorData.message || "Failed to delete menu item");
      }
      return api.menuItems.delete.responses[200].parse(await res.json());
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.menuItems.list.path] });
      toast({ title: "Success", description: "Menu item deleted" });
    },
    onError: (error: any) => {
      toast({ title: "Error", description: error.message || "Failed to delete menu item", variant: "destructive" });
    },
  });

  return { menuItems, isLoading, createMenuItem, updateMenuItem, deleteMenuItem };
}
