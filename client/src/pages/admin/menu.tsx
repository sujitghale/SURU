import { useAuth } from "@/hooks/use-auth";
import { useMenu } from "@/hooks/use-menu";
import { Sidebar } from "@/components/layout/Sidebar";
import { Button } from "@/components/ui/button";
import { Plus, Coffee, Tag, Edit, Trash2 } from "lucide-react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertMenuItemSchema } from "@shared/schema";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Checkbox } from "@/components/ui/checkbox";
import { useState } from "react";
import { z } from "zod";
import { useToast } from "@/hooks/use-toast";

export default function MenuPage() {
  const { user } = useAuth();
  const { menuItems, isLoading, createMenuItem, updateMenuItem, deleteMenuItem } = useMenu(user?.orgId || undefined);
  const { toast } = useToast();
  const [open, setOpen] = useState(false);
  const [editOpen, setEditOpen] = useState(false);
  const [editingItem, setEditingItem] = useState<any>(null);

  // Schema refinement for strings from inputs
  const formSchema = insertMenuItemSchema.extend({
    price: z.string().refine((val) => !isNaN(Number(val)), "Must be a number"),
    // orgId comes from the logged-in user (UUID string), no need to override type
  });

  const form = useForm({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      category: "",
      price: "",
      available: true,
      orgId: user?.orgId || "",
    },
  });

  const editForm = useForm({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      category: "",
      price: "",
      available: true,
      orgId: user?.orgId || "",
    },
  });

  const onSubmit = (data: any) => {
    // Convert price to string for decimal type
    createMenuItem.mutate({ 
      ...data, 
      orgId: user?.orgId, 
      price: String(Number(data.price).toFixed(2)) 
    }, {
      onSuccess: () => {
        setOpen(false);
        form.reset({ name: "", category: "", price: "", available: true, orgId: user?.orgId || "" });
      },
    });
  };

  const onEdit = (item: any) => {
    setEditingItem(item);
    editForm.reset({
      name: item.name,
      category: item.category,
      price: String(item.price),
      available: item.available,
      orgId: user?.orgId || "",
    });
    setEditOpen(true);
  };

  const onEditSubmit = (data: any) => {
    if (!editingItem) return;
    
    // Build update data object, explicitly excluding orgId and any invalid values
    const updateData: Record<string, any> = {};
    
    // Only include fields that are actually provided and valid
    if (data.name && typeof data.name === 'string' && data.name.trim() !== '') {
      updateData.name = data.name.trim();
    }
    
    if (data.category && typeof data.category === 'string' && data.category.trim() !== '') {
      updateData.category = data.category.trim();
    }
    
    if (typeof data.available === 'boolean') {
      updateData.available = data.available;
    }
    
    // Only include price if it's provided and valid - convert to string for decimal type
    if (data.price !== undefined && data.price !== null && data.price !== '') {
      const priceNum = Number(data.price);
      if (!isNaN(priceNum) && isFinite(priceNum) && priceNum >= 0) {
        updateData.price = String(priceNum.toFixed(2));
      }
    }
    
    // Explicitly exclude orgId - it should never be updated
    // Also filter out any undefined, null, or NaN values
    
    console.log("Update data being sent:", updateData);
    console.log("Original form data:", data);
    
    updateMenuItem.mutate({ 
      id: editingItem.id, 
      data: updateData
    }, {
      onSuccess: () => {
        setEditOpen(false);
        setEditingItem(null);
        editForm.reset();
      },
    });
  };

  const onDelete = (id: number) => {
    deleteMenuItem.mutate(id);
  };

  if (!user?.orgId) return <div>Access Denied</div>;

  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar />
      <main className="flex-1 ml-64 p-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-display text-primary">Menu Management</h1>
            <p className="text-muted-foreground">Manage your cafe's offerings</p>
          </div>
          <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
              <Button className="gap-2 shadow-lg shadow-primary/20">
                <Plus className="w-4 h-4" /> Add Item
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Add Menu Item</DialogTitle>
              </DialogHeader>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                  <FormField
                    control={form.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Item Name</FormLabel>
                        <FormControl><Input placeholder="e.g. Latte" {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="category"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Category</FormLabel>
                          <FormControl><Input placeholder="Coffee" {...field} /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="price"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Price (Rs.)</FormLabel>
                          <FormControl><Input placeholder="4.50" {...field} /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  <FormField
                    control={form.control}
                    name="available"
                    render={({ field }) => (
                      <FormItem className="flex items-center space-x-3 space-y-0 p-2">
                        <FormControl>
                          <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                        </FormControl>
                        <FormLabel className="font-normal">Available for order</FormLabel>
                      </FormItem>
                    )}
                  />
                  <Button type="submit" className="w-full" disabled={createMenuItem.isPending}>
                    {createMenuItem.isPending ? "Adding..." : "Add to Menu"}
                  </Button>
                </form>
              </Form>
            </DialogContent>
          </Dialog>

          {/* Edit Dialog */}
          <Dialog open={editOpen} onOpenChange={setEditOpen}>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Edit Menu Item</DialogTitle>
              </DialogHeader>
              <Form {...editForm}>
                <form onSubmit={editForm.handleSubmit(onEditSubmit)} className="space-y-4">
                  <FormField
                    control={editForm.control}
                    name="name"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Item Name</FormLabel>
                        <FormControl><Input placeholder="e.g. Latte" {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={editForm.control}
                      name="category"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Category</FormLabel>
                          <FormControl><Input placeholder="Coffee" {...field} /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={editForm.control}
                      name="price"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Price (Rs.)</FormLabel>
                          <FormControl><Input placeholder="4.50" {...field} /></FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  <FormField
                    control={editForm.control}
                    name="available"
                    render={({ field }) => (
                      <FormItem className="flex items-center space-x-3 space-y-0 p-2">
                        <FormControl>
                          <Checkbox checked={field.value} onCheckedChange={field.onChange} />
                        </FormControl>
                        <FormLabel className="font-normal">Available for order</FormLabel>
                      </FormItem>
                    )}
                  />
                  <Button type="submit" className="w-full" disabled={updateMenuItem.isPending}>
                    {updateMenuItem.isPending ? "Updating..." : "Update Menu Item"}
                  </Button>
                </form>
              </Form>
            </DialogContent>
          </Dialog>
        </div>

        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
             {[1,2,3].map(i => <div key={i} className="h-32 bg-secondary animate-pulse rounded-xl" />)}
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
            {menuItems?.map((item) => (
              <div key={item.id} className="bg-card p-5 rounded-2xl border border-border shadow-sm hover:shadow-md transition-all group relative">
                <div className="flex justify-between items-start mb-4">
                  <div className="p-2 bg-secondary rounded-lg text-primary group-hover:bg-primary group-hover:text-primary-foreground transition-colors">
                    <Coffee className="w-6 h-6" />
                  </div>
                  <span className="font-display font-bold text-lg">Rs. {item.price}</span>
                </div>
                <h3 className="font-bold text-lg mb-1">{item.name}</h3>
                <div className="flex items-center gap-2 mb-4">
                  <Tag className="w-3 h-3 text-muted-foreground" />
                  <span className="text-xs text-muted-foreground uppercase tracking-wide">{item.category}</span>
                </div>
                <div className={`text-xs font-medium px-2 py-1 rounded-full w-fit mb-3 ${item.available ? 'bg-green-100 text-green-700' : 'bg-red-100 text-red-700'}`}>
                  {item.available ? "Available" : "Sold Out"}
                </div>
                <div className="flex gap-2 mt-4">
                  <Button
                    variant="outline"
                    size="sm"
                    className="flex-1"
                    onClick={() => onEdit(item)}
                  >
                    <Edit className="w-4 h-4 mr-1" />
                    Edit
                  </Button>
                  <AlertDialog>
                    <AlertDialogTrigger asChild>
                      <Button
                        variant="destructive"
                        size="sm"
                        className="flex-1"
                      >
                        <Trash2 className="w-4 h-4 mr-1" />
                        Delete
                      </Button>
                    </AlertDialogTrigger>
                    <AlertDialogContent>
                      <AlertDialogHeader>
                        <AlertDialogTitle>Are you sure?</AlertDialogTitle>
                        <AlertDialogDescription>
                          This will permanently delete "{item.name}" from the menu. This action cannot be undone.
                        </AlertDialogDescription>
                      </AlertDialogHeader>
                      <AlertDialogFooter>
                        <AlertDialogCancel>Cancel</AlertDialogCancel>
                        <AlertDialogAction
                          onClick={() => onDelete(item.id)}
                          className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
                        >
                          Delete
                        </AlertDialogAction>
                      </AlertDialogFooter>
                    </AlertDialogContent>
                  </AlertDialog>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
