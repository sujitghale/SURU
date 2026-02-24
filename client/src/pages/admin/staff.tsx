import { useAuth } from "@/hooks/use-auth";
import { useStaff } from "@/hooks/use-staff";
import { Sidebar } from "@/components/layout/Sidebar";
import { Button } from "@/components/ui/button";
import { Plus, Users, UserCheck, UserX, Shield, Search, Bell, MoreVertical, Trash2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { useState, useMemo } from "react";
import { z } from "zod";

// Schema for staff creation form - omits fields that backend sets
const staffSchema = z.object({
  name: z.string().min(1, "Name is required"),
  email: z.string().email("Invalid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
  role: z.literal("staff"),
  phone: z.string().optional(),
});

export default function StaffPage() {
  const { user } = useAuth();
  const { staff, isLoading, createStaff, deleteStaff, updateStaffStatus } = useStaff(user?.orgId || undefined);
  const [open, setOpen] = useState(false);
  const [deleteOpen, setDeleteOpen] = useState(false);
  const [selectedStaff, setSelectedStaff] = useState<any>(null);
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<string>("all");

  const form = useForm({
    resolver: zodResolver(staffSchema),
    defaultValues: {
      name: "",
      email: "",
      password: "",
      role: "staff" as const,
      phone: "",
    },
  });

  const onSubmit = (data: any) => {
    if (!user?.orgId) {
      console.error("No orgId available");
      return;
    }
    // Clean up phone field - convert empty string to undefined
    const cleanedData = {
      ...data,
      phone: data.phone && data.phone.trim() !== "" ? data.phone.trim() : undefined,
    };
    console.log("Submitting staff data (original):", data);
    console.log("Submitting staff data (cleaned):", cleanedData);
    createStaff.mutate(cleanedData, {
      onSuccess: () => {
        console.log("Staff created successfully");
        setOpen(false);
        form.reset({
          name: "",
          email: "",
          password: "",
          role: "staff" as const,
          phone: "",
        });
      },
      onError: (error) => {
        console.error("Failed to create staff:", error);
      },
    });
  };

  // Calculate statistics
  const stats = useMemo(() => {
    if (!staff) return { total: 0, active: 0, inactive: 0, admins: 0 };
    
    return {
      total: staff.length,
      active: staff.filter((s) => s.active === true).length,
      inactive: staff.filter((s) => s.active === false).length,
      admins: staff.filter((s) => s.role === "admin").length,
    };
  }, [staff]);

  // Filter staff based on search and filters
  const filteredStaff = useMemo(() => {
    if (!staff) return [];
    
    return staff.filter((member) => {
      const matchesSearch = 
        member.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
        member.email.toLowerCase().includes(searchQuery.toLowerCase()) ||
        (member.phone && member.phone.toLowerCase().includes(searchQuery.toLowerCase()));
      
      // Status filter would need an active/inactive field in the schema
      const matchesStatus = statusFilter === "all"; // Placeholder
      
      return matchesSearch && matchesStatus;
    });
  }, [staff, searchQuery, statusFilter]);

  // Get initials for avatar
  const getInitials = (name: string) => {
    return name
      .split(" ")
      .map((n) => n[0])
      .join("")
      .toUpperCase()
      .slice(0, 2);
  };

  // Format date
  const formatDate = (date: string | Date) => {
    const d = new Date(date);
    return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
  };

  // Get user initials for header avatar
  const userInitials = user?.name ? getInitials(user.name) : "U";

  const handleDelete = (member: any) => {
    setSelectedStaff(member);
    setDeleteOpen(true);
  };

  const confirmDelete = async () => {
    if (!selectedStaff) return;
    try {
      await deleteStaff.mutateAsync(selectedStaff.id);
      setDeleteOpen(false);
      setSelectedStaff(null);
    } catch (error) {
      console.error("Error deleting staff:", error);
      // Error toast is handled by the mutation
    }
  };

  if (!user?.orgId) return <div>Access Denied</div>;

  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar />
      <main className="flex-1 ml-64 p-8">
        {/* Header Section */}
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-bold text-foreground mb-1">Staff Management</h1>
            <p className="text-muted-foreground">{stats.total} team {stats.total === 1 ? "member" : "members"}</p>
          </div>
          <div className="flex items-center gap-4">
            <Button variant="ghost" size="icon">
              <Bell className="h-5 w-5" />
            </Button>
            <Avatar>
              <AvatarFallback className="bg-primary text-primary-foreground">
                {userInitials}
              </AvatarFallback>
            </Avatar>
          </div>
        </div>

        {/* Summary Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          <div className="bg-card rounded-lg border border-border p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground mb-1">Total Staff</p>
                <p className="text-2xl font-bold">{stats.total}</p>
              </div>
              <div className="h-12 w-12 rounded-lg bg-muted flex items-center justify-center">
                <Users className="h-6 w-6 text-muted-foreground" />
              </div>
            </div>
          </div>
          
          <div className="bg-card rounded-lg border border-border p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground mb-1">Active</p>
                <p className="text-2xl font-bold">{stats.active}</p>
              </div>
              <div className="h-12 w-12 rounded-lg bg-green-100 dark:bg-green-900/20 flex items-center justify-center">
                <UserCheck className="h-6 w-6 text-green-600 dark:text-green-400" />
              </div>
            </div>
          </div>
          
          <div className="bg-card rounded-lg border border-border p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground mb-1">Inactive</p>
                <p className="text-2xl font-bold">{stats.inactive}</p>
              </div>
              <div className="h-12 w-12 rounded-lg bg-muted flex items-center justify-center">
                <UserX className="h-6 w-6 text-muted-foreground" />
              </div>
            </div>
          </div>
          
          <div className="bg-card rounded-lg border border-border p-6">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm text-muted-foreground mb-1">Admin of the Cafe</p>
                <p className="text-2xl font-bold">{stats.admins}</p>
              </div>
              <div className="h-12 w-12 rounded-lg bg-muted flex items-center justify-center">
                <Shield className="h-6 w-6 text-muted-foreground" />
              </div>
            </div>
          </div>
        </div>

        {/* Search and Filter Section */}
        <div className="flex items-center gap-4 mb-6">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              placeholder="Search by name, email, or phone..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="pl-10"
            />
          </div>
          
          <Select value={statusFilter} onValueChange={setStatusFilter}>
            <SelectTrigger className="w-[140px] bg-background border-2 border-border hover:border-primary">
              <SelectValue placeholder="All Status" />
            </SelectTrigger>
            <SelectContent className="bg-background border-2 border-border">
              <SelectItem value="all">All Status</SelectItem>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="inactive">Inactive</SelectItem>
            </SelectContent>
          </Select>
          
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button className="gap-2">
                <Plus className="w-4 h-4" /> Add Staff
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add New Staff Member</DialogTitle>
              </DialogHeader>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit, (errors) => {
                  console.error("Form validation errors:", errors);
                })} className="space-y-4">
                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Full Name</FormLabel>
                        <FormControl><Input placeholder="John Doe" {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Email</FormLabel>
                        <FormControl><Input type="email" placeholder="john@cafe.com" {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="password"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Password</FormLabel>
                        <FormControl><Input type="password" placeholder="••••••••" {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="phone"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Phone Number (Optional)</FormLabel>
                        <FormControl><Input type="tel" placeholder="+977 98XXXXXXXX" {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <Button type="submit" className="w-full" disabled={createStaff.isPending}>
                    {createStaff.isPending ? "Creating..." : "Create Staff Member"}
                  </Button>
                </form>
              </Form>
            </DialogContent>
          </Dialog>
        </div>

        {/* Staff Table */}
        <div className="bg-card rounded-lg border border-border overflow-hidden">
          {isLoading ? (
            <div className="p-8 text-center text-muted-foreground">Loading staff...</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead className="bg-muted/50 border-b border-border">
                  <tr>
                    <th className="text-left p-4 font-semibold text-sm text-muted-foreground">Member</th>
                    <th className="text-left p-4 font-semibold text-sm text-muted-foreground">Contact</th>
                    <th className="text-left p-4 font-semibold text-sm text-muted-foreground">Status</th>
                    <th className="text-left p-4 font-semibold text-sm text-muted-foreground">Joined</th>
                    <th className="text-right p-4 font-semibold text-sm text-muted-foreground"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {filteredStaff.map((member) => {
                    const initials = getInitials(member.name);
                    const isActive = member.active ?? true; // Default to true if not set
                    const isAdmin = member.role === "admin";
                    
                    const handleStatusToggle = async () => {
                      try {
                        await updateStaffStatus.mutateAsync({ 
                          id: member.id, 
                          active: !isActive 
                        });
                      } catch (error) {
                        console.error("Error toggling status:", error);
                        // Error toast is handled by the mutation
                      }
                    };
                    
                    return (
                      <tr key={member.id} className="hover:bg-muted/50 transition-colors">
                        <td className="p-4">
                          <div className="flex items-center gap-3">
                            <Avatar>
                              <AvatarFallback className="bg-primary text-primary-foreground">
                                {initials}
                              </AvatarFallback>
                            </Avatar>
                            <div className="flex flex-col">
                              <span className="font-medium">{member.name}</span>
                              {isAdmin && (
                                <span className="text-xs text-primary font-medium">Admin of the Cafe</span>
                              )}
                            </div>
                          </div>
                        </td>
                        <td className="p-4">
                          <div className="flex flex-col gap-1">
                            <span className="text-sm text-foreground">{member.email}</span>
                            {member.phone && member.phone.trim() !== "" ? (
                              <span className="text-xs text-muted-foreground">{member.phone}</span>
                            ) : (
                              <span className="text-xs text-muted-foreground italic">No phone number</span>
                            )}
                          </div>
                        </td>
                        <td className="p-4">
                          <button
                            onClick={handleStatusToggle}
                            disabled={updateStaffStatus.isPending}
                            className={`inline-flex items-center px-2.5 py-0.5 rounded-full text-xs font-medium cursor-pointer transition-all hover:opacity-80 disabled:opacity-50 disabled:cursor-not-allowed ${
                              isActive
                                ? "bg-green-100 dark:bg-green-900/20 text-green-700 dark:text-green-400"
                                : "bg-muted text-muted-foreground"
                            }`}
                            title={`Click to ${isActive ? "deactivate" : "activate"}`}
                          >
                            {updateStaffStatus.isPending ? "Updating..." : (isActive ? "Active" : "Inactive")}
                          </button>
                        </td>
                        <td className="p-4 text-sm text-muted-foreground">
                          {formatDate(member.createdAt)}
                        </td>
                        <td className="p-4">
                          <div className="flex justify-end">
                            <DropdownMenu>
                              <DropdownMenuTrigger asChild>
                                <Button variant="ghost" size="icon" className="h-8 w-8">
                                  <MoreVertical className="h-4 w-4" />
                                </Button>
                              </DropdownMenuTrigger>
                              <DropdownMenuContent align="end">
                                <DropdownMenuItem>Edit</DropdownMenuItem>
                                <DropdownMenuItem>View Details</DropdownMenuItem>
                                <DropdownMenuItem 
                                  className="text-destructive"
                                  onClick={() => handleDelete(member)}
                                >
                                  <Trash2 className="w-4 h-4 mr-2" />
                                  Remove
                                </DropdownMenuItem>
                              </DropdownMenuContent>
                            </DropdownMenu>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                  {filteredStaff.length === 0 && (
                    <tr>
                      <td colSpan={5} className="p-8 text-center text-muted-foreground">
                        No staff members found.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          )}
        </div>

        {/* Delete Confirmation Dialog */}
        <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
          <DialogContent>
            <DialogHeader>
              <DialogTitle>Remove Staff Member</DialogTitle>
            </DialogHeader>
            <div className="space-y-4">
              <p className="text-sm text-muted-foreground">
                Are you sure you want to remove <strong>{selectedStaff?.name}</strong>? This action cannot be undone and will also delete their account.
              </p>
              <div className="flex gap-2">
                <Button 
                  variant="destructive" 
                  onClick={confirmDelete}
                  disabled={deleteStaff.isPending}
                  className="flex-1"
                >
                  {deleteStaff.isPending ? "Removing..." : "Remove"}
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
