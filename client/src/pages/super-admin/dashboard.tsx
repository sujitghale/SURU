import { useOrganizations } from "@/hooks/use-organizations";
import { Sidebar } from "@/components/layout/Sidebar";
import { StatCard } from "@/components/ui/StatCard";
import { Building2, Users, Plus, RefreshCw, Edit, Trash2, CheckCircle2, XCircle, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { useQuery } from "@tanstack/react-query";
import { api, buildUrl } from "@shared/routes";
import { getAuthHeaders } from "@/hooks/use-auth";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { useState, useEffect, useCallback } from "react";
import { z } from "zod";
import { useToast } from "@/hooks/use-toast";

export default function SuperAdminDashboard() {
  const { organizations, isLoading, createOrganization, updateOrganization, deleteOrganization, getAdmin, updateAdmin, refetch } = useOrganizations();
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [selectedOrg, setSelectedOrg] = useState<any>(null);
  const [adminData, setAdminData] = useState<any>(null);
  const [emailValidation, setEmailValidation] = useState<{
    isValidating: boolean;
    isValid: boolean | null;
    message: string;
  }>({ isValidating: false, isValid: null, message: "" });

  // Fetch total users count
  const { data: totalUsersData, isLoading: isLoadingUsers } = useQuery({
    queryKey: ["totalUsers"],
    queryFn: async () => {
      const headers = await getAuthHeaders();
      const res = await fetch(api.analytics.totalUsers.path, { headers });
      if (!res.ok) throw new Error("Failed to fetch total users");
      return api.analytics.totalUsers.responses[200].parse(await res.json());
    },
  });

  const form = useForm({
    resolver: zodResolver(api.organizations.create.input),
    defaultValues: {
      name: "",
      address: "",
      phone: "",
      active: true,
      adminEmail: "",
      adminPassword: "",
      adminName: "",
    },
  });

  const editForm = useForm({
    resolver: zodResolver(api.organizations.update.input.extend({
      adminName: z.string().min(1).optional(),
      adminEmail: z.string().email().optional(),
      adminPassword: z.string().min(6).optional(),
      phone: z.string()
        .regex(/^9[78]\d{8}$/, "Phone number must be 10 digits starting with 98 or 97")
        .optional(),
    })),
    defaultValues: {
      name: "",
      address: "",
      phone: "",
      active: true,
      adminName: "",
      adminEmail: "",
      adminPassword: "",
    },
  });

  // Email validation function with debouncing
  const validateEmail = useCallback(async (email: string) => {
    if (!email || !email.includes('@')) {
      setEmailValidation({ isValidating: false, isValid: null, message: "" });
      return;
    }

    // Basic format check first
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
      setEmailValidation({ isValidating: false, isValid: false, message: "Invalid email format" });
      return;
    }

    setEmailValidation({ isValidating: true, isValid: null, message: "Validating email..." });

    try {
      const headers = await getAuthHeaders();
      
      // Skip validation if no auth token (user not logged in)
      if (!headers.Authorization) {
        setEmailValidation({
          isValidating: false,
          isValid: null,
          message: "",
        });
        return;
      }
      
      const res = await fetch(api.validation.email.path, {
        method: api.validation.email.method,
        headers: {
          ...headers,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email }),
      });

      // Check content type before parsing
      const contentType = res.headers.get("content-type");
      if (!contentType || !contentType.includes("application/json")) {
        // If response is not JSON, it's likely an error page
        const text = await res.text();
        console.warn("Email validation returned non-JSON response:", res.status, text.substring(0, 100));
        setEmailValidation({
          isValidating: false,
          isValid: null,
          message: "",
        });
        return;
      }

      if (!res.ok) {
        const errorData = await res.json().catch(() => ({ message: "Validation failed" }));
        throw new Error(errorData.message || "Validation failed");
      }

      const result = await res.json();
      setEmailValidation({
        isValidating: false,
        isValid: result.valid,
        message: result.message,
      });

      if (!result.valid) {
        form.setError("adminEmail", {
          type: "manual",
          message: result.message,
        });
      } else {
        form.clearErrors("adminEmail");
      }
    } catch (error) {
      console.error("Email validation error:", error);
      setEmailValidation({
        isValidating: false,
        isValid: null,
        message: "",
      });
      // Don't show error to user - just silently fail validation
    }
  }, [form]);

  // Debounced email validation
  useEffect(() => {
    const email = form.watch("adminEmail");
    const timeoutId = setTimeout(() => {
      if (email) {
        validateEmail(email);
      } else {
        setEmailValidation({ isValidating: false, isValid: null, message: "" });
      }
    }, 1000); // Wait 1 second after user stops typing

    return () => clearTimeout(timeoutId);
  }, [form.watch("adminEmail"), validateEmail]);

  const onSubmit = async (data: any) => {
    // Validate email before submission
    if (data.adminEmail) {
      await validateEmail(data.adminEmail);
      if (emailValidation.isValid === false) {
        toast({
          title: "Invalid Email",
          description: emailValidation.message || "Please enter a valid email address",
          variant: "destructive",
        });
        return;
      }
    }

    createOrganization.mutate(data, {
      onSuccess: async () => {
        // Wait for the list to refresh
        await refetch();
        setOpen(false);
        setEmailValidation({ isValidating: false, isValid: null, message: "" });
        form.reset({
          name: "",
          address: "",
          phone: "",
          active: true,
          adminEmail: "",
          adminPassword: "",
          adminName: "",
        });
      },
    });
  };

  const handleEdit = async (org: any) => {
    setSelectedOrg(org);
    editForm.reset({
      name: org.name,
      address: org.address,
      phone: org.phone || "",
      active: org.active,
      adminName: "",
      adminEmail: "",
      adminPassword: "",
    });
    
    // Fetch admin data
    try {
      const admin = await getAdmin(org.id);
      if (admin) {
        setAdminData(admin);
        editForm.reset({
          name: org.name,
          address: org.address,
          active: org.active,
          adminName: admin.name,
          adminEmail: admin.email,
          adminPassword: "",
        });
      }
    } catch (error) {
      console.error("Error fetching admin:", error);
    }
    
    setEditOpen(true);
  };

  const onEditSubmit = async (data: any) => {
    if (!selectedOrg) return;
    
    const { adminName, adminEmail, adminPassword, ...orgData } = data;
    
    // Update organization
    await updateOrganization.mutateAsync({ id: selectedOrg.id, data: orgData });
    
    // Update admin if fields are provided
    if (adminName || adminEmail || adminPassword) {
      const adminUpdate: any = {};
      if (adminName) adminUpdate.name = adminName;
      if (adminEmail) adminUpdate.email = adminEmail;
      if (adminPassword) adminUpdate.password = adminPassword;
      
      await updateAdmin.mutateAsync({ orgId: selectedOrg.id, data: adminUpdate });
    }
    
    setEditOpen(false);
    setSelectedOrg(null);
    setAdminData(null);
  };

  const handleDelete = (org: any) => {
    setSelectedOrg(org);
    setDeleteOpen(true);
  };

  const confirmDelete = async () => {
    if (!selectedOrg) return;
    try {
      console.log("Deleting organization:", selectedOrg.id);
      await deleteOrganization.mutateAsync(selectedOrg.id);
      setDeleteOpen(false);
      setSelectedOrg(null);
    } catch (error) {
      console.error("Error in confirmDelete:", error);
      // Error toast is handled by the mutation
    }
  };

  if (isLoading) return <div className="flex h-screen items-center justify-center">Loading...</div>;

  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar />
      <main className="flex-1 ml-64 p-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-display text-primary">System Overview</h1>
            <p className="text-muted-foreground">Manage organizations and system status</p>
          </div>
          <div className="flex items-center gap-2">
            <Button 
              variant="outline" 
              size="icon"
              onClick={() => refetch()}
              disabled={isLoading}
              title="Refresh organizations list"
            >
              <RefreshCw className={`w-4 h-4 ${isLoading ? 'animate-spin' : ''}`} />
            </Button>
            <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button className="gap-2">
                <Plus className="w-4 h-4" /> Add Organization
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Create New Organization</DialogTitle>
              </DialogHeader>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                  <div className="space-y-4">
                    <div className="border-b border-border pb-4">
                      <h3 className="font-semibold text-sm mb-3">Organization Details</h3>
                      <FormField
                        control={form.control}
                        name="name"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Café Name</FormLabel>
                            <FormControl><Input {...field} placeholder="e.g., Smart Cafe" /></FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="address"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Address</FormLabel>
                            <FormControl><Input {...field} placeholder="e.g., 123 Tech St" /></FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="phone"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Phone Number</FormLabel>
                            <FormControl>
                              <Input 
                                {...field} 
                                placeholder="e.g., 9812345678" 
                                maxLength={10}
                                onChange={(e) => {
                                  // Only allow digits
                                  const value = e.target.value.replace(/\D/g, '');
                                  field.onChange(value);
                                }}
                              />
                            </FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                    
                    <div className="space-y-4">
                      <h3 className="font-semibold text-sm">Admin Account</h3>
                      <FormField
                        control={form.control}
                        name="adminName"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Admin Name</FormLabel>
                            <FormControl><Input {...field} placeholder="e.g., John Doe" /></FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="adminEmail"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Admin Email</FormLabel>
                            <FormControl>
                              <div className="relative">
                                <Input 
                                  type="email" 
                                  {...field} 
                                  placeholder="admin@cafe.com"
                                  onChange={(e) => {
                                    field.onChange(e);
                                    setEmailValidation({ isValidating: false, isValid: null, message: "" });
                                  }}
                                />
                                {emailValidation.isValidating && (
                                  <Loader2 className="absolute right-3 top-1/2 transform -translate-y-1/2 w-4 h-4 animate-spin text-muted-foreground" />
                                )}
                                {!emailValidation.isValidating && emailValidation.isValid === true && (
                                  <CheckCircle2 className="absolute right-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-green-500" />
                                )}
                                {!emailValidation.isValidating && emailValidation.isValid === false && (
                                  <XCircle className="absolute right-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-red-500" />
                                )}
                              </div>
                            </FormControl>
                            <FormMessage />
                            {emailValidation.message && emailValidation.isValid !== null && (
                              <p className={`text-xs ${emailValidation.isValid ? 'text-green-600' : 'text-red-600'}`}>
                                {emailValidation.message}
                              </p>
                            )}
                          </FormItem>
                        )}
                      />
                      <FormField
                        control={form.control}
                        name="adminPassword"
                        render={({ field }) => (
                          <FormItem>
                            <FormLabel>Admin Password</FormLabel>
                            <FormControl><Input type="password" {...field} placeholder="Minimum 6 characters" /></FormControl>
                            <FormMessage />
                          </FormItem>
                        )}
                      />
                    </div>
                  </div>
                  <Button type="submit" className="w-full" disabled={createOrganization.isPending}>
                    {createOrganization.isPending ? "Creating..." : "Create Organization & Admin"}
                  </Button>
                </form>
              </Form>
            </DialogContent>
          </Dialog>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 mb-8">
          <StatCard 
            title="Active Organizations" 
            value={organizations?.length || 0} 
            icon={<Building2 className="w-6 h-6" />} 
          />
          <StatCard 
            title="Total Users" 
            value={isLoadingUsers ? "..." : (totalUsersData?.count ?? 0)} 
            icon={<Users className="w-6 h-6" />} 
            className="cursor-pointer hover:shadow-lg transition-all hover:scale-105"
            onClick={() => {
              // Could navigate to a users management page or show a modal
              console.log("Total users:", totalUsersData?.count);
            }}
          />
        </div>

        <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden">
          <div className="p-6 border-b border-border">
            <h3 className="font-display font-semibold text-lg">Registered Organizations</h3>
          </div>
          <div className="divide-y divide-border">
            {organizations?.map((org) => (
              <div key={org.id} className="p-6 flex items-center justify-between hover:bg-secondary/20 transition-colors">
                <div>
                  <h4 className="font-semibold text-foreground">{org.name}</h4>
                  <p className="text-sm text-muted-foreground">{org.address}</p>
                </div>
                <div className="flex items-center gap-2">
                  <span className={`px-3 py-1 rounded-full text-xs font-medium ${org.active ? "bg-green-100 text-green-700" : "bg-red-100 text-red-700"}`}>
                    {org.active ? "Active" : "Inactive"}
                  </span>
                  <button
                    onClick={() => handleEdit(org)}
                    title="Edit organization"
                    className="w-9 h-9 rounded-md border border-gray-300 dark:border-gray-600 flex items-center justify-center hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors"
                  >
                    <Edit className="w-4 h-4 text-gray-700 dark:text-gray-300" />
                  </button>
                  <button
                    onClick={() => handleDelete(org)}
                    title="Delete organization"
                    className="w-9 h-9 rounded-md border border-red-300 dark:border-red-600 flex items-center justify-center hover:bg-red-50 dark:hover:bg-red-900/20 transition-colors"
                  >
                    <Trash2 className="w-4 h-4 text-red-600 dark:text-red-400" />
                  </button>
                </div>
              </div>
            ))}
            {organizations?.length === 0 && (
              <div className="p-8 text-center text-muted-foreground">No organizations found.</div>
            )}
          </div>
        </div>

        {/* Edit Dialog */}
        <Dialog open={editOpen} onOpenChange={setEditOpen}>
          <DialogContent className="max-w-2xl max-h-[90vh] overflow-y-auto">
            <DialogHeader>
              <DialogTitle>Edit Organization</DialogTitle>
            </DialogHeader>
            <Form {...editForm}>
              <form onSubmit={editForm.handleSubmit(onEditSubmit)} className="space-y-4">
                <div className="space-y-4">
                  <div className="border-b border-border pb-4">
                    <h3 className="font-semibold text-sm mb-3">Organization Details</h3>
                    <FormField
                      control={editForm.control}
                      name="name"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Café Name</FormLabel>
                          <FormControl><Input {...field} placeholder="e.g., Smart Cafe" /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={editForm.control}
                      name="address"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Address</FormLabel>
                          <FormControl><Input {...field} placeholder="e.g., 123 Tech St" /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={editForm.control}
                      name="phone"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Phone Number</FormLabel>
                          <FormControl>
                            <Input 
                              {...field} 
                              placeholder="e.g., 9812345678" 
                              maxLength={10}
                              onChange={(e) => {
                                // Only allow digits
                                const value = e.target.value.replace(/\D/g, '');
                                field.onChange(value);
                              }}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={editForm.control}
                      name="active"
                      render={({ field }) => (
                        <FormItem className="flex flex-row items-center space-x-3 space-y-0">
                          <FormControl>
                            <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                          </FormControl>
                          <div className="space-y-1 leading-none">
                            <FormLabel>Active</FormLabel>
                          </div>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  
                  <div className="space-y-4">
                    <h3 className="font-semibold text-sm">Admin Account</h3>
                    <p className="text-xs text-muted-foreground">Leave fields empty to keep current values</p>
                    <FormField
                      control={editForm.control}
                      name="adminName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Admin Name</FormLabel>
                          <FormControl><Input {...field} placeholder="Leave empty to keep current" /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={editForm.control}
                      name="adminEmail"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Admin Email</FormLabel>
                          <FormControl><Input type="email" {...field} placeholder="Leave empty to keep current" /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={editForm.control}
                      name="adminPassword"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Admin Password</FormLabel>
                          <FormControl><Input type="password" {...field} placeholder="Leave empty to keep current" /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                </div>
                <div className="flex gap-2">
                  <Button type="submit" className="flex-1" disabled={updateOrganization.isPending || updateAdmin.isPending}>
                    {(updateOrganization.isPending || updateAdmin.isPending) ? "Updating..." : "Update"}
                  </Button>
                  <Button type="button" variant="outline" onClick={() => setEditOpen(false)}>
                    Cancel
                  </Button>
                </div>
              </form>
            </Form>
          </DialogContent>
        </Dialog>

        {/* Delete Confirmation Dialog */}
        <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Delete Organization</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Are you sure you want to delete <strong>{selectedOrg?.name}</strong>? This action cannot be undone and will also delete the associated admin account.
              </p>
              <div className="flex gap-2">
                <Button 
                  variant="destructive" 
                  onClick={confirmDelete}
                  disabled={deleteOrganization.isPending}
                  className="flex-1"
                >
                  {deleteOrganization.isPending ? "Deleting..." : "Delete"}
                </Button>
                <Button variant="outline" onClick={() => setDeleteOpen(false)}>
                  Cancel
                </Button>
              </div>
            </div>
          </DialogContent>
        </Dialog>
      </main>
    </div>
  );
}
