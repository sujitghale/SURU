import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api, buildUrl, type InsertOrganization } from "@shared/routes";
import { useToast } from "@/hooks/use-toast";
import { getAuthHeaders } from "@/hooks/use-auth";

export function useOrganizations() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: organizations, isLoading, refetch } = useQuery({
    queryKey: [api.organizations.list.path],
    queryFn: async () => {
      const headers = await getAuthHeaders();
      const res = await fetch(api.organizations.list.path, { headers });
      if (!res.ok) {
        const errorText = await res.text();
        throw new Error(errorText || "Failed to fetch organizations");
      }
      const data = await res.json();
      console.log("Fetched organizations:", data);
      return api.organizations.list.responses[200].parse(data);
    },
  });

  const createOrganization = useMutation({
    mutationFn: async (data: any) => {
      const validated = api.organizations.create.input.parse(data);
      const headers = await getAuthHeaders();
      const res = await fetch(api.organizations.create.path, {
        method: api.organizations.create.method,
        headers: {
          ...headers,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(validated),
      });
      if (!res.ok) {
        const errorText = await res.text();
        let errorMessage = "Failed to create organization";
        try {
          const errorData = JSON.parse(errorText);
          errorMessage = errorData.message || errorMessage;
        } catch {
          errorMessage = errorText || errorMessage;
        }
        throw new Error(errorMessage);
      }
      return api.organizations.create.responses[201].parse(await res.json());
    },
    onSuccess: async (data) => {
      console.log("Organization created successfully:", data);
      // Invalidate and refetch the organizations list
      await queryClient.invalidateQueries({ queryKey: [api.organizations.list.path] });
      // Force a refetch
      await refetch();
      toast({ title: "Success", description: "Organization and admin account created successfully" });
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const updateOrganization = useMutation({
    mutationFn: async ({ id, data }: { id: string; data: any }) => {
      const validated = api.organizations.update.input.parse(data);
      const headers = await getAuthHeaders();
      const url = buildUrl(api.organizations.update.path, { id });
      const res = await fetch(url, {
        method: api.organizations.update.method,
        headers: {
          ...headers,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(validated),
      });
      if (!res.ok) {
        const errorText = await res.text();
        let errorMessage = "Failed to update organization";
        try {
          const errorData = JSON.parse(errorText);
          errorMessage = errorData.message || errorMessage;
        } catch {
          errorMessage = errorText || errorMessage;
        }
        throw new Error(errorMessage);
      }
      return api.organizations.update.responses[200].parse(await res.json());
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: [api.organizations.list.path] });
      await refetch();
      toast({ title: "Success", description: "Organization updated successfully" });
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const deleteOrganization = useMutation({
    mutationFn: async (id: string) => {
      console.log("deleteOrganization mutation called with id:", id);
      const headers = await getAuthHeaders();
      const url = buildUrl(api.organizations.delete.path, { id });
      console.log("DELETE request URL:", url);
      console.log("DELETE request headers:", headers);
      
      const res = await fetch(url, {
        method: api.organizations.delete.method,
        headers,
      });
      
      console.log("DELETE response status:", res.status);
      const responseText = await res.text();
      console.log("DELETE response body (first 200 chars):", responseText.substring(0, 200));
      
      // Check if response is HTML (error page)
      if (responseText.trim().startsWith("<!DOCTYPE") || responseText.trim().startsWith("<html")) {
        console.error("Received HTML response instead of JSON - likely a 404 or error page");
        throw new Error(`Server returned an error page. Status: ${res.status}. The delete route may not be registered correctly.`);
      }
      
      if (!res.ok) {
        let errorMessage = "Failed to delete organization";
        try {
          const errorData = JSON.parse(responseText);
          errorMessage = errorData.message || errorMessage;
        } catch {
          errorMessage = responseText.substring(0, 200) || errorMessage;
        }
        console.error("DELETE failed:", errorMessage);
        throw new Error(errorMessage);
      }
      
      // Try to parse as JSON
      let parsedResponse;
      try {
        parsedResponse = JSON.parse(responseText);
      } catch (parseError) {
        console.error("Failed to parse response as JSON:", parseError);
        console.error("Response text:", responseText);
        throw new Error("Server returned invalid JSON response");
      }
      
      const parsed = api.organizations.delete.responses[200].parse(parsedResponse);
      console.log("DELETE successful, parsed response:", parsed);
      return parsed;
    },
    onSuccess: async (data) => {
      console.log("deleteOrganization onSuccess called, data:", data);
      // Invalidate and force refetch
      await queryClient.invalidateQueries({ queryKey: [api.organizations.list.path] });
      const result = await refetch();
      console.log("Refetched organizations:", result.data);
      toast({ title: "Success", description: "Organization deleted successfully" });
    },
    onError: (error) => {
      console.error("deleteOrganization onError:", error);
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  const getAdmin = async (orgId: string) => {
    const headers = await getAuthHeaders();
    const url = buildUrl(api.organizations.getAdmin.path, { id: orgId });
    const res = await fetch(url, { headers });
    if (!res.ok) {
      if (res.status === 404) return null;
      throw new Error("Failed to fetch admin user");
    }
    return api.organizations.getAdmin.responses[200].parse(await res.json());
  };

  const updateAdmin = useMutation({
    mutationFn: async ({ orgId, data }: { orgId: string; data: any }) => {
      const validated = api.organizations.updateAdmin.input.parse(data);
      const headers = await getAuthHeaders();
      const url = buildUrl(api.organizations.updateAdmin.path, { id: orgId });
      const res = await fetch(url, {
        method: api.organizations.updateAdmin.method,
        headers: {
          ...headers,
          "Content-Type": "application/json",
        },
        body: JSON.stringify(validated),
      });
      if (!res.ok) {
        const errorText = await res.text();
        let errorMessage = "Failed to update admin user";
        try {
          const errorData = JSON.parse(errorText);
          errorMessage = errorData.message || errorMessage;
        } catch {
          errorMessage = errorText || errorMessage;
        }
        throw new Error(errorMessage);
      }
      return api.organizations.updateAdmin.responses[200].parse(await res.json());
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: [api.organizations.list.path] });
      await refetch();
      toast({ title: "Success", description: "Admin user updated successfully" });
    },
    onError: (error) => {
      toast({ title: "Error", description: error.message, variant: "destructive" });
    },
  });

  return { 
    organizations, 
    isLoading, 
    createOrganization, 
    updateOrganization,
    deleteOrganization,
    getAdmin,
    updateAdmin,
    refetch 
  };
}
