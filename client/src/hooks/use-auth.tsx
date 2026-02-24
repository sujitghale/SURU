import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query";
import { api } from "@shared/routes";
import { useToast } from "@/hooks/use-toast";
import { supabase } from "@/lib/supabase";
import { useEffect } from "react";

// Store access token in memory
let accessToken: string | null = null;

// Set up auth state listener to update token automatically
supabase.auth.onAuthStateChange((event, session) => {
  if (event === "SIGNED_IN" || event === "TOKEN_REFRESHED") {
    if (session?.access_token) {
      accessToken = session.access_token;
      console.log("Token updated from auth state change");
    }
  } else if (event === "SIGNED_OUT") {
    accessToken = null;
    console.log("Token cleared on sign out");
  }
});

// Helper to get auth headers
async function getAuthHeaders(): Promise<HeadersInit> {
  const headers: HeadersInit = { "Content-Type": "application/json" };
  
  // Always try to get fresh session from Supabase first (handles token refresh)
  try {
    const { data: { session }, error } = await supabase.auth.getSession();
    if (error) {
      console.error("Error getting session:", error);
      // Clear invalid token
      accessToken = null;
    } else if (session?.access_token) {
      accessToken = session.access_token;
      headers.Authorization = `Bearer ${accessToken}`;
      return headers;
    }
  } catch (error) {
    console.error("Failed to get session:", error);
  }
  
  // Fallback to in-memory token if Supabase session fails
  if (accessToken) {
    headers.Authorization = `Bearer ${accessToken}`;
    return headers;
  }
  
  console.warn("No authentication token available");
  return headers;
}

export function useAuth() {
  const queryClient = useQueryClient();
  const { toast } = useToast();

  const { data: user, isLoading, error } = useQuery({
    queryKey: [api.auth.me.path],
    queryFn: async () => {
      const headers = await getAuthHeaders();
      
      // Check if we have a token
      if (!headers.Authorization) {
        console.warn("No authorization token, user not authenticated");
        return null;
      }
      
      const res = await fetch(api.auth.me.path, {
        headers,
      });
      
      if (res.status === 401) {
        // Token expired or invalid - clear it and return null
        console.warn("Authentication failed, clearing token");
        accessToken = null;
        await supabase.auth.signOut();
        return null;
      }
      
      if (!res.ok) {
        const errorText = await res.text();
        console.error("Failed to fetch user:", res.status, errorText);
        throw new Error(`Failed to fetch user: ${res.status}`);
      }
      
      return api.auth.me.responses[200].parse(await res.json());
    },
    retry: false,
    refetchOnWindowFocus: true, // Refetch when window regains focus
  });

  const loginMutation = useMutation({
    mutationFn: async (credentials: { email: string; password: string }) => {
      // Login via backend (which uses Supabase Auth)
      const res = await fetch(api.auth.login.path, {
        method: api.auth.login.method,
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(credentials),
      });

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({ message: "Login failed" }));
        const errorMessage = errorData.message || (res.status === 401 ? "Invalid credentials" : "Login failed");
        throw new Error(errorMessage);
      }
      
      const data = api.auth.login.responses[200].parse(await res.json());
      
      // Store access token
      if (data.accessToken) {
        accessToken = data.accessToken;
      }
      
      return data;
    },
    onSuccess: (data) => {
      // Set query data and invalidate to trigger refetch
      queryClient.setQueryData([api.auth.me.path], data);
      queryClient.invalidateQueries({ queryKey: [api.auth.me.path] });
      toast({ title: "Welcome back!", description: `Logged in as ${data.name}` });
    },
    onError: (error: Error) => {
      toast({ 
        title: "Login failed", 
        description: error.message, 
        variant: "destructive" 
      });
    },
  });

  const logoutMutation = useMutation({
    mutationFn: async () => {
      // Sign out from Supabase
      await supabase.auth.signOut();
      
      // Clear token
      accessToken = null;
      
      const res = await fetch(api.auth.logout.path, { 
        method: api.auth.logout.method 
      });
      if (!res.ok) throw new Error("Logout failed");
    },
    onSuccess: () => {
      queryClient.setQueryData([api.auth.me.path], null);
      queryClient.clear();
      toast({ title: "Logged out", description: "See you next time!" });
    },
  });

  return {
    user,
    isLoading,
    error,
    login: loginMutation.mutate,
    logout: logoutMutation.mutate,
    isLoggingIn: loginMutation.isPending,
  };
}

// Export helper for other hooks to use
export { getAuthHeaders };
