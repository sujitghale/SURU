import { useAuth } from "@/hooks/use-auth";
import { useInventory } from "@/hooks/use-inventory";
import { Sidebar } from "@/components/layout/Sidebar";
import { Button } from "@/components/ui/button";
import { Plus, AlertTriangle, CheckCircle2 } from "lucide-react";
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
import { useState } from "react";
import { z } from "zod";

export default function InventoryPage() {
  const { user } = useAuth();
  const { inventory, isLoading, updateInventory } = useInventory(user?.orgId || undefined);
  const [open, setOpen] = useState(false);

  // Schema for inventory form - omits id and orgId (backend sets orgId)
  const formSchema = z.object({
    itemName: z.string().min(1, "Item name is required"),
    quantity: z.coerce.number().int().min(0, "Quantity must be 0 or greater"),
    lowStockThreshold: z.coerce.number().int().min(0, "Threshold must be 0 or greater").default(10),
    unit: z.string().min(1, "Unit is required"),
  });

  const form = useForm({
    resolver: zodResolver(formSchema),
    defaultValues: {
      itemName: "",
      quantity: 0,
      lowStockThreshold: 10,
      unit: "pieces", // Default unit
    },
  });

  const onSubmit = (data: any) => {
    if (!user?.orgId) {
      console.error("No orgId available");
      return;
    }
    // Don't send orgId - backend sets it from authenticated user
    updateInventory.mutate(data, {
      onSuccess: () => {
        setOpen(false);
        form.reset();
      },
      onError: (error) => {
        console.error("Failed to update inventory:", error);
      },
    });
  };

  if (!user?.orgId) return <div>Access Denied</div>;

  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar />
      <main className="flex-1 ml-64 p-8">
        <div className="flex items-center justify-between mb-8">
          <div>
            <h1 className="text-3xl font-display text-primary">Inventory</h1>
            <p className="text-muted-foreground">Track ingredients and stock levels</p>
          </div>
          <Dialog open={open} onOpenChange={(isOpen) => {
            setOpen(isOpen);
            if (!isOpen) {
              // Reset form when dialog closes
              form.reset({
                itemName: "",
                quantity: 0,
                lowStockThreshold: 10,
                unit: "pieces",
              });
            }
          }}>
            <DialogTrigger asChild>
              <Button className="gap-2 shadow-lg shadow-primary/20" onClick={() => {
                // Reset form when opening for new item
                form.reset({
                  itemName: "",
                  quantity: 0,
                  lowStockThreshold: 10,
                  unit: "pieces",
                });
              }}>
                <Plus className="w-4 h-4" /> Add/Update Stock
              </Button>
            </DialogTrigger>
            <DialogContent>
              <DialogHeader>
                <DialogTitle>Update Inventory</DialogTitle>
              </DialogHeader>
              <Form {...form}>
                <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-4">
                  <FormField
                    control={form.control}
                    name="itemName"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Item Name</FormLabel>
                        <FormControl><Input placeholder="e.g. Milk (Cartons)" {...field} /></FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <div className="grid grid-cols-2 gap-4">
                    <FormField
                      control={form.control}
                      name="quantity"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Quantity</FormLabel>
                          <FormControl>
                            <Input 
                              type="number" 
                              {...field}
                              onChange={(e) => field.onChange(parseInt(e.target.value) || 0)}
                              value={field.value}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                    <FormField
                      control={form.control}
                      name="lowStockThreshold"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel>Alert Threshold</FormLabel>
                          <FormControl>
                            <Input 
                              type="number" 
                              {...field}
                              onChange={(e) => field.onChange(parseInt(e.target.value) || 10)}
                              value={field.value}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>
                  <FormField
                    control={form.control}
                    name="unit"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Unit of Measurement</FormLabel>
                        <FormControl>
                          <Input 
                            placeholder="e.g., kg, liters, pieces, boxes, bags"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <Button type="submit" className="w-full" disabled={updateInventory.isPending}>
                    {updateInventory.isPending ? "Updating..." : "Save Changes"}
                  </Button>
                </form>
              </Form>
            </DialogContent>
          </Dialog>
        </div>

        <div className="bg-card rounded-2xl border border-border shadow-sm overflow-hidden">
          <table className="w-full">
            <thead className="bg-secondary/50 border-b border-border">
              <tr>
                <th className="text-left p-4 font-semibold text-muted-foreground text-sm">Item Name</th>
                <th className="text-left p-4 font-semibold text-muted-foreground text-sm">Quantity</th>
                <th className="text-left p-4 font-semibold text-muted-foreground text-sm">Status</th>
                <th className="text-right p-4 font-semibold text-muted-foreground text-sm">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {inventory?.map((item) => {
                const isLow = item.quantity <= item.lowStockThreshold;
                return (
                  <tr key={item.id} className="hover:bg-secondary/20 transition-colors">
                    <td className="p-4 font-medium">{item.itemName}</td>
                    <td className="p-4">{item.quantity} {item.unit || ""}</td>
                    <td className="p-4">
                      <div className={`inline-flex items-center gap-2 px-3 py-1 rounded-full text-xs font-medium ${isLow ? 'bg-red-100 text-red-700' : 'bg-green-100 text-green-700'}`}>
                        {isLow ? <AlertTriangle className="w-3 h-3" /> : <CheckCircle2 className="w-3 h-3" />}
                        {isLow ? "Low Stock" : "In Stock"}
                      </div>
                    </td>
                    <td className="p-4 text-right">
                      <Button variant="ghost" size="sm" onClick={() => {
                        form.reset({
                          itemName: item.itemName,
                          quantity: item.quantity,
                          lowStockThreshold: item.lowStockThreshold,
                          unit: item.unit || "pieces",
                        });
                        setOpen(true);
                      }}>
                        Edit
                      </Button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {inventory?.length === 0 && (
            <div className="p-8 text-center text-muted-foreground">No inventory items tracked yet.</div>
          )}
        </div>
      </main>
    </div>
  );
}
