import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, buildUrl, type InsertUser } from "@shared/routes";
import { useToast } from "@/hooks/use-toast";
import { getAuthHeaders } from "@/hooks/use-auth";
import { z } from "zod";

export function useStaff(orgId: string | undefined) {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: staff, isLoading } = useQuery({
    queryKey: [api.staff.list.path, orgId],
    enabled: !!orgId,
    queryFn: async () => {
      const url = `${api.staff.list.path}?orgId=${orgId}`;
      const headers = await getAuthHeaders();
      const res = await fetch(url, { headers });
      if (!res.ok) throw new Error("Failed to fetch staff");
      return api.staff.list.responses[200].parse(await res.json());
    },
  });

  const createStaff = useMutation({
    mutationFn: async (data: InsertUser & { password: string }) => {
      try {
        // Remove id and orgId if present - backend sets these
        const { id, orgId, ...cleanData } = data as any;
        const validated = api.staff.create.input.parse(cleanData);
        
        const headers = await getAuthHeaders();
        const res = await fetch(api.staff.create.path, {
          method: api.staff.create.method,
          headers,
          body: JSON.stringify(validated),
        });
        
        if (!res.ok) {
          const errorData = await res.json().catch(() => ({ message: "Failed to create staff" }));
          throw new Error(errorData.message || `Failed to create staff: ${res.status}`);
        }
        
        return api.staff.create.responses[201].parse(await res.json());
      } catch (error: any) {
        if (error instanceof z.ZodError) {
          throw new Error(`Validation error: ${error.errors.map(e => e.message).join(", ")}`);
        }
        throw error;
      }
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.staff.list.path] });
      toast({ title: "Success", description: "Staff member created successfully" });
    },
    onError: (error: any) => {
      console.error("Create staff error:", error);
      toast({ 
        title: "Error", 
        description: error.message || "Failed to create staff member", 
        variant: "destructive" 
      });
    },
  });

  const deleteStaff = useMutation({
    mutationFn: async (id: string) => {
      const headers = await getAuthHeaders();
      const url = buildUrl(api.staff.delete.path, { id });
      const res = await fetch(url, {
        method: api.staff.delete.method,
        headers,
      });
      
      if (!res.ok) {
        const errorText = await res.text();
        let errorMessage = "Failed to delete staff member";
        try {
          const errorData = JSON.parse(errorText);
          errorMessage = errorData.message || errorMessage;
        } catch {
          errorMessage = errorText || errorMessage;
        }
        throw new Error(errorMessage);
      }
      
      return api.staff.delete.responses[200].parse(await res.json());
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.staff.list.path] });
      toast({ title: "Success", description: "Staff member deleted successfully" });
    },
    onError: (error: any) => {
      console.error("Delete staff error:", error);
      toast({ 
        title: "Error", 
        description: error.message || "Failed to delete staff member", 
        variant: "destructive" 
      });
    },
  });

  const updateStaffStatus = useMutation({
    mutationFn: async ({ id, active }: { id: string; active: boolean }) => {
      const headers = await getAuthHeaders();
      const url = buildUrl(api.staff.updateStatus.path, { id });
      console.log("Updating staff status - URL:", url, "ID:", id, "Active:", active);
      const res = await fetch(url, {
        method: api.staff.updateStatus.method,
        headers: {
          ...headers,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ active }),
      });
      
      console.log("Update status response:", res.status, res.statusText);
      
      if (!res.ok) {
        const errorText = await res.text();
        console.error("Error response text:", errorText);
        let errorMessage = "Failed to update staff status";
        try {
          const errorData = JSON.parse(errorText);
          errorMessage = errorData.message || errorMessage;
        } catch {
          // If it's HTML, try to extract meaningful error
          if (errorText.includes("<!DOCTYPE")) {
            errorMessage = `Server error (${res.status}): Received HTML instead of JSON. Check server logs.`;
          } else {
            errorMessage = errorText || errorMessage;
          }
        }
        throw new Error(errorMessage);
      }
      
      return api.staff.updateStatus.responses[200].parse(await res.json());
    },
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: [api.staff.list.path] });
      toast({ title: "Success", description: "Staff status updated successfully" });
    },
    onError: (error: any) => {
      console.error("Update staff status error:", error);
      toast({ 
        title: "Error", 
        description: error.message || "Failed to update staff status", 
        variant: "destructive" 
      });
    },
  });

  return { staff, isLoading, createStaff, deleteStaff, updateStaffStatus };
}

