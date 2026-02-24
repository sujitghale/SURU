import { useAuth } from "@/hooks/use-auth";
import { useMenu } from "@/hooks/use-menu";
import { useOrders } from "@/hooks/use-orders";
import { Sidebar } from "@/components/layout/Sidebar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { 
  Coffee, 
  ShoppingCart, 
  Plus, 
  Minus, 
  Trash2, 
  Hash,
  Percent, 
  User
} from "lucide-react";
import { useState, useMemo } from "react";
import { useToast } from "@/hooks/use-toast";
import { Receipt } from "@/components/Receipt";
import { useQuery } from "@tanstack/react-query";
import { api, buildUrl } from "@shared/routes";
import { getAuthHeaders } from "@/hooks/use-auth";

interface CartItem {
  menuItemId: string; // Changed to string for UUID
  name: string;
  price: number;
  quantity: number;
  category: string;
}

type PaymentMethod = "cash" | "khalti" | null;

export default function OrderEntryPage() {
  const { user } = useAuth();
  const { menuItems, isLoading: isMenuLoading } = useMenu(user?.orgId || undefined);
  const { createOrder } = useOrders(user?.orgId || undefined);
  const { toast } = useToast();
  
  // Fetch organization details to get eSewa merchant code
  const { data: organization } = useQuery({
    queryKey: ["organization", user?.orgId],
    queryFn: async () => {
      if (!user?.orgId) return null;
      try {
        const headers = await getAuthHeaders();
        const url = buildUrl(api.organizations.get.path, { id: user.orgId });
        const res = await fetch(url, { headers });
        if (!res.ok) return null;
        const data = await res.json();
        return api.organizations.get.responses[200].parse(data);
      } catch (error) {
        console.error("Error fetching organization:", error);
        return null;
      }
    },
    enabled: !!user?.orgId,
  });

  const [cart, setCart] = useState<CartItem[]>([]);
  const [tableNumber, setTableNumber] = useState<string>("");
  const [selectedCategory, setSelectedCategory] = useState<string>("all");
  const [priority, setPriority] = useState<"normal" | "high">("normal");
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(null);
  
  // Discount and customer states
  const [discountCode, setDiscountCode] = useState<string>("");
  const [discountPercentage, setDiscountPercentage] = useState<number>(0);
  const [customerName, setCustomerName] = useState<string>("");
  const [showDiscountCodeDialog, setShowDiscountCodeDialog] = useState(false);
  const [showPercentageDialog, setShowPercentageDialog] = useState(false);
  const [showCustomerDialog, setShowCustomerDialog] = useState(false);
  const [completedOrder, setCompletedOrder] = useState<any>(null);

  // Get unique categories from menu items
  const categories = useMemo(() => {
    if (!menuItems) return [];
    const cats = [...new Set(menuItems.map(item => item.category))];
    return ["all", ...cats];
  }, [menuItems]);

  // Filter menu items by category
  const filteredMenuItems = useMemo(() => {
    if (!menuItems) return [];
    if (selectedCategory === "all") return menuItems;
    return menuItems.filter(item => item.category === selectedCategory);
  }, [menuItems, selectedCategory]);

  // Get category icon (simplified - you can enhance this)
  const getCategoryIcon = (category: string) => {
    return Coffee; // Default icon
  };

  const addToCart = (item: typeof menuItems[0]) => {
    if (!item.available) {
      toast({ title: "Item Unavailable", description: `${item.name} is currently unavailable`, variant: "destructive" });
      return;
    }
    
    setCart(prev => {
      const existing = prev.find(i => i.menuItemId === item.id);
      if (existing) {
        return prev.map(i => 
          i.menuItemId === item.id 
            ? { ...i, quantity: i.quantity + 1 } 
            : i
        );
      }
      return [...prev, { 
        menuItemId: item.id, 
        name: item.name, 
        price: Number(item.price), 
        quantity: 1,
        category: item.category
      }];
    });
  };

  const updateQuantity = (id: string, delta: number) => {
    setCart(prev => prev.map(item => {
      if (item.menuItemId === id) {
        const newQty = item.quantity + delta;
        if (newQty <= 0) {
          return null;
        }
        return { ...item, quantity: newQty };
      }
      return item;
    }).filter(Boolean) as CartItem[]);
  };

  const removeFromCart = (id: string) => {
    setCart(prev => prev.filter(item => item.menuItemId !== id));
  };

  const subtotal = cart.reduce((acc, item) => acc + (item.price * item.quantity), 0);
  
  // Discount calculation
  const discountAmount = useMemo(() => {
    if (discountCode) {
      // Simple discount codes - you can enhance this with a backend API
      const codes: Record<string, number> = {
        "SAVE10": 10,
        "SAVE20": 20,
        "WELCOME": 15,
        "LOYALTY": 25,
      };
      return codes[discountCode.toUpperCase()] || 0;
    }
    if (discountPercentage > 0) {
      return (subtotal * discountPercentage) / 100;
    }
    return 0;
  }, [discountCode, discountPercentage, subtotal]);
  
  const subtotalAfterDiscount = Math.max(0, subtotal - discountAmount);
  const total = subtotalAfterDiscount;
  
  const clearDiscounts = () => {
    setDiscountCode("");
    setDiscountPercentage(0);
  };

  const handleSubmit = async () => {
    if (cart.length === 0) {
      toast({ title: "Empty Cart", description: "Please add items to the cart", variant: "destructive" });
      return;
    }

    if (!tableNumber || tableNumber.trim() === "") {
      toast({ title: "Table Required", description: "Please enter a table number", variant: "destructive" });
      return;
    }

    if (!paymentMethod) {
      toast({ title: "Payment Method Required", description: "Please select a payment method", variant: "destructive" });
      return;
    }

    if (!user?.orgId) {
      toast({ title: "Error", description: "Organization not found. Please log in again.", variant: "destructive" });
      return;
    }

    // All payment methods (cash + online): create order and print receipt — no gateway
    const orderData = {
      order: {
        orgId: user!.orgId!,
        tableNumber: parseInt(tableNumber, 10),
        priority,
        total: String(total.toFixed(2)),
        status: "created",
        paymentMethod: paymentMethod as "cash" | "khalti"
      },
      items: cart.map(item => ({ 
        menuItemId: item.menuItemId,
        quantity: Number(item.quantity) 
      }))
    };

    console.log("Creating order with data:", orderData);
    
    createOrder.mutate(orderData, {
      onSuccess: (response) => {
        console.log("Order created successfully:", response);
        // Prepare receipt data
        const receiptData = {
          id: response.id,
          tableNumber: parseInt(tableNumber),
          items: cart.map(item => ({
            id: `temp-${item.menuItemId}`,
            quantity: item.quantity,
            menuItem: {
              name: item.name,
              price: item.price
            }
          })),
          subtotal: subtotal,
          discount: discountAmount,
          total: total,
          paymentMethod: (paymentMethod || "cash") as "cash" | "khalti",
          customerName: customerName || undefined,
          createdAt: new Date().toISOString()
        };
        
        setCompletedOrder(receiptData);
        setCart([]);
        setTableNumber("");
        setPriority("normal");
        setPaymentMethod(null);
        clearDiscounts();
        setCustomerName("");
        toast({ title: "Order Complete", description: "Order has been sent to kitchen" });
      },
      onError: (error: any) => {
        console.error("Order creation error:", error);
        const errorMessage = error?.message || error?.response?.data?.message || "Failed to create order. Please try again.";
        toast({ 
          title: "Error Creating Order", 
          description: errorMessage, 
          variant: "destructive" 
        });
      }
    });
  };

  if (!user?.orgId) return <div>Access Denied</div>;

  return (
    <div className="flex min-h-screen bg-background">
      <Sidebar />
      <main className="flex-1 ml-64 flex h-screen overflow-hidden">
        {/* Left Section - Menu */}
        <div className="flex-1 flex flex-col overflow-hidden">
          <div className="p-6 border-b border-border">
            <h1 className="text-3xl font-bold text-foreground mb-1">Point of Sale</h1>
            <p className="text-muted-foreground">Create new orders</p>
          </div>

          {/* Category Tabs */}
          <div className="px-6 py-4 border-b border-border overflow-x-auto">
            <div className="flex gap-2 min-w-max">
              {categories.map((category) => {
                const count = category === "all" 
                  ? menuItems?.length || 0
                  : menuItems?.filter(item => item.category === category).length || 0;
                const Icon = getCategoryIcon(category);
                
                return (
                  <button
                    key={category}
                    onClick={() => setSelectedCategory(category)}
                    className={`flex items-center gap-2 px-4 py-2 rounded-lg font-medium transition-colors whitespace-nowrap ${
                      selectedCategory === category
                        ? "bg-primary text-primary-foreground"
                        : "bg-muted text-muted-foreground hover:bg-muted/80"
                    }`}
                  >
                    <Icon className="w-4 h-4" />
                    <span className="capitalize">{category === "all" ? "All" : category}</span>
                    <span className="text-xs opacity-75">({count})</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Menu Items Grid */}
          <div className="flex-1 overflow-y-auto p-6">
            {isMenuLoading ? (
              <div className="text-center text-muted-foreground py-12">Loading menu...</div>
            ) : filteredMenuItems.length === 0 ? (
              <div className="text-center text-muted-foreground py-12">No items in this category</div>
            ) : (
          <div className="grid grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
                {filteredMenuItems.map((item) => (
                  <div
                key={item.id}
                    className={`bg-card rounded-lg border border-border p-4 hover:border-primary transition-all ${
                      !item.available ? "opacity-50" : "cursor-pointer hover:shadow-md"
                    }`}
                    onClick={() => item.available && addToCart(item)}
              >
                    <div className="flex items-start justify-between mb-3">
                      <div className="h-12 w-12 rounded-lg bg-muted flex items-center justify-center">
                        <Coffee className="h-6 w-6 text-muted-foreground" />
                      </div>
                      {!item.available && (
                        <span className="text-xs bg-destructive/10 text-destructive px-2 py-1 rounded">
                          Unavailable
                        </span>
                      )}
                    </div>
                    <h3 className="font-bold text-lg mb-1">{item.name}</h3>
                    <p className="text-sm text-muted-foreground mb-3 line-clamp-2">
                      {item.category}
                    </p>
                    <div className="flex items-center justify-between">
                      <span className="text-lg font-bold text-primary">
                        Rs. {item.available ? Number(item.price).toFixed(2) : (
                          <span className="line-through text-muted-foreground">
                            {Number(item.price).toFixed(2)}
                          </span>
                        )}
                      </span>
                      {item.available && (
                        <Button
                          size="sm"
                          className="h-8 w-8 p-0"
                          onClick={(e) => {
                            e.stopPropagation();
                            addToCart(item);
                          }}
                        >
                          <Plus className="h-4 w-4" />
                        </Button>
                      )}
                    </div>
                  </div>
                ))}
                </div>
            )}
          </div>
        </div>

        {/* Right Section - Current Order */}
        <div className="w-96 border-l border-border bg-card flex flex-col h-screen">
          <div className="p-6 border-b border-border">
            <h2 className="text-xl font-bold flex items-center gap-2 mb-4">
              <ShoppingCart className="w-5 h-5" /> Current Order
            </h2>
            <div className="space-y-4">
            <div>
                <label className="text-sm font-medium text-foreground mb-2 block">Table Number</label>
              <Input 
                type="number" 
                  placeholder="Enter table number"
                value={tableNumber} 
                  onChange={(e) => setTableNumber(e.target.value)}
                  className="w-full"
              />
            </div>
              <div>
                <label className="text-sm font-medium text-foreground mb-2 block">Priority</label>
            <div className="flex gap-2">
                  <Button
                    variant={priority === "normal" ? "default" : "outline"}
                onClick={() => setPriority("normal")}
                    className="flex-1"
              >
                Normal
                  </Button>
                  <Button
                    variant={priority === "high" ? "default" : "outline"}
                onClick={() => setPriority("high")}
                    className="flex-1"
              >
                High Priority
                  </Button>
                </div>
              </div>
            </div>
          </div>

          {/* Cart Items */}
          <div className="flex-1 overflow-y-auto p-4">
            {cart.length === 0 ? (
              <div className="flex flex-col items-center justify-center h-full text-center">
                <ShoppingCart className="w-24 h-24 text-muted-foreground/20 mb-4" />
                <p className="text-lg font-semibold text-foreground mb-1">Cart is empty</p>
                <p className="text-sm text-muted-foreground">
                  Add items from the menu to start an order
                </p>
              </div>
            ) : (
              <div className="space-y-3">
            {cart.map((item) => (
                  <div
                    key={item.menuItemId}
                    className="bg-background rounded-lg border border-border p-4"
                  >
                    <div className="flex items-start justify-between mb-2">
                      <div className="flex-1">
                        <h4 className="font-semibold text-foreground">{item.name}</h4>
                        <p className="text-sm text-muted-foreground">Rs. {item.price.toFixed(2)} each</p>
                </div>
                      <button
                        onClick={() => removeFromCart(item.menuItemId)}
                        className="text-destructive hover:bg-destructive/10 p-1 rounded"
                      >
                    <Trash2 className="w-4 h-4" />
                  </button>
                </div>
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-2 bg-muted rounded-lg px-2 py-1">
                        <button
                          onClick={() => updateQuantity(item.menuItemId, -1)}
                          className="hover:bg-background rounded p-1"
                        >
                          <Minus className="w-3 h-3" />
                        </button>
                        <span className="text-sm font-medium w-8 text-center">{item.quantity}</span>
                        <button
                          onClick={() => updateQuantity(item.menuItemId, 1)}
                          className="hover:bg-background rounded p-1"
                        >
                          <Plus className="w-3 h-3" />
                        </button>
                      </div>
                      <span className="font-bold text-foreground">
                        Rs. {(item.price * item.quantity).toFixed(2)}
                      </span>
                    </div>
              </div>
            ))}
              </div>
            )}
          </div>

          {/* Order Summary */}
          <div className="border-t border-border p-6 space-y-4 bg-muted/30">
            <div className="space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Subtotal</span>
                <span className="text-foreground">Rs. {subtotal.toFixed(2)}</span>
              </div>
              {discountAmount > 0 && (
                <div className="flex justify-between text-sm text-green-600 dark:text-green-400">
                  <span>
                    Discount {discountCode ? `(${discountCode})` : `(${discountPercentage}%)`}
                  </span>
                  <span>-Rs. {discountAmount.toFixed(2)}</span>
                </div>
              )}
              {customerName && (
                <div className="flex justify-between text-sm text-muted-foreground">
                  <span>Customer</span>
                  <span>{customerName}</span>
                </div>
              )}
              <div className="flex justify-between text-lg font-bold pt-2 border-t border-border">
                <span className="text-foreground">Total</span>
                <span className="text-primary">Rs. {total.toFixed(2)}</span>
              </div>
            </div>

            {/* Discount/Customer Options */}
            <div className="flex gap-2">
              <Dialog open={showDiscountCodeDialog} onOpenChange={setShowDiscountCodeDialog}>
                <DialogTrigger asChild>
                  <Button 
                    variant={discountCode ? "default" : "outline"} 
                    size="icon" 
                    className="flex-1"
                  >
                    <Hash className="w-4 h-4" />
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Enter Discount Code</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4">
                    <Input
                      placeholder="Enter code (e.g., SAVE10, SAVE20, WELCOME, LOYALTY)"
                      value={discountCode}
                      onChange={(e) => setDiscountCode(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          const code = discountCode.toUpperCase();
                          const validCodes = ["SAVE10", "SAVE20", "WELCOME", "LOYALTY"];
                          if (validCodes.includes(code)) {
                            setDiscountPercentage(0);
                            setShowDiscountCodeDialog(false);
                            toast({ title: "Discount Applied", description: `Code ${code} applied successfully` });
                          } else {
                            toast({ title: "Invalid Code", description: "Please enter a valid discount code", variant: "destructive" });
                          }
                        }
                      }}
                    />
                    <div className="text-xs text-muted-foreground">
                      <p>Available codes: SAVE10 ($10), SAVE20 ($20), WELCOME ($15), LOYALTY ($25)</p>
                    </div>
                    <div className="flex gap-2">
                      <Button 
                        onClick={() => {
                          const code = discountCode.toUpperCase();
                          const validCodes = ["SAVE10", "SAVE20", "WELCOME", "LOYALTY"];
                          if (validCodes.includes(code)) {
                            setDiscountPercentage(0);
                            setShowDiscountCodeDialog(false);
                            toast({ title: "Discount Applied", description: `Code ${code} applied successfully` });
                          } else {
                            toast({ title: "Invalid Code", description: "Please enter a valid discount code", variant: "destructive" });
                          }
                        }}
                        className="flex-1"
                      >
                        Apply
                      </Button>
                      <Button 
                        variant="outline" 
                        onClick={() => {
                          setDiscountCode("");
                          setShowDiscountCodeDialog(false);
                        }}
                      >
                        Clear
                      </Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>

              <Dialog open={showPercentageDialog} onOpenChange={setShowPercentageDialog}>
                <DialogTrigger asChild>
                  <Button 
                    variant={discountPercentage > 0 ? "default" : "outline"} 
                    size="icon" 
                    className="flex-1"
                  >
                    <Percent className="w-4 h-4" />
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Apply Percentage Discount</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4">
                    <Input
                      type="number"
                      placeholder="Enter percentage (e.g., 10 for 10%)"
                      value={discountPercentage || ""}
                      onChange={(e) => {
                        const value = parseFloat(e.target.value);
                        if (!isNaN(value) && value >= 0 && value <= 100) {
                          setDiscountPercentage(value);
                        } else if (e.target.value === "") {
                          setDiscountPercentage(0);
                        }
                      }}
                      min="0"
                      max="100"
                    />
                    {discountPercentage > 0 && (
                      <div className="text-sm text-muted-foreground">
                        Discount: Rs. {((subtotal * discountPercentage) / 100).toFixed(2)}
                      </div>
                    )}
                    <div className="flex gap-2">
                      <Button 
                        onClick={() => {
                          if (discountPercentage > 0) {
                            setDiscountCode("");
                            setShowPercentageDialog(false);
                            toast({ title: "Discount Applied", description: `${discountPercentage}% discount applied` });
                          }
                        }}
                        className="flex-1"
                        disabled={discountPercentage <= 0}
                      >
                        Apply
                      </Button>
                      <Button 
                        variant="outline" 
                        onClick={() => {
                          setDiscountPercentage(0);
                          setShowPercentageDialog(false);
                        }}
                      >
                        Clear
                      </Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>

              <Dialog open={showCustomerDialog} onOpenChange={setShowCustomerDialog}>
                <DialogTrigger asChild>
                  <Button 
                    variant={customerName ? "default" : "outline"} 
                    size="icon" 
                    className="flex-1"
                  >
                    <User className="w-4 h-4" />
                  </Button>
                </DialogTrigger>
                <DialogContent>
                  <DialogHeader>
                    <DialogTitle>Select Customer</DialogTitle>
                  </DialogHeader>
                  <div className="space-y-4">
                    <Input
                      placeholder="Enter customer name"
                      value={customerName}
                      onChange={(e) => setCustomerName(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && customerName.trim()) {
                          setShowCustomerDialog(false);
                          toast({ title: "Customer Added", description: `Customer: ${customerName}` });
                        }
                      }}
                    />
                    <div className="text-xs text-muted-foreground">
                      <p>Enter customer name for order tracking and loyalty points</p>
                    </div>
                    <div className="flex gap-2">
                      <Button 
                        onClick={() => {
                          if (customerName.trim()) {
                            setShowCustomerDialog(false);
                            toast({ title: "Customer Added", description: `Customer: ${customerName}` });
                          }
                        }}
                        className="flex-1"
                        disabled={!customerName.trim()}
                      >
                        Apply
                      </Button>
                      <Button 
                        variant="outline" 
                        onClick={() => {
                          setCustomerName("");
                          setShowCustomerDialog(false);
                        }}
                      >
                        Clear
                      </Button>
                    </div>
                  </div>
                </DialogContent>
              </Dialog>
            </div>

            {/* Payment Method Selection */}
            <div className="space-y-2">
              <p className="text-sm font-semibold text-foreground">Payment Method</p>
              <div className="grid grid-cols-2 gap-2">
                <Button
                  type="button"
                  variant={paymentMethod === "cash" ? "default" : "outline"}
                  onClick={() => setPaymentMethod("cash")}
                  className="flex items-center justify-center gap-2 h-12"
                >
                  <span>Cash</span>
                </Button>
                <Button
                  type="button"
                  variant={paymentMethod === "khalti" ? "default" : "outline"}
                  onClick={() => setPaymentMethod("khalti")}
                  className="flex items-center justify-center gap-2 h-12"
                >
                  <span>Online</span>
                </Button>
              </div>
            </div>

            {/* Complete Order Button */}
            {(!tableNumber || String(tableNumber).trim() === "") && (
              <div className="text-xs text-destructive mb-2 text-center">
                Please enter a table number
              </div>
            )}
            {!user?.orgId && (
              <div className="text-xs text-destructive mb-2 text-center">
                Organization not found. Please refresh the page.
              </div>
            )}
            <Button 
              className="w-full h-12 text-lg font-bold"
              onClick={() => {
                console.log("Button clicked! State check:", {
                  cartLength: cart.length,
                  tableNumber,
                  tableNumberType: typeof tableNumber,
                  tableNumberTrimmed: tableNumber?.trim(),
                  paymentMethod,
                  paymentMethodType: typeof paymentMethod,
                  isPending: createOrder.isPending,
                  user: user?.email,
                  orgId: user?.orgId
                });
                handleSubmit();
              }}
              disabled={
                cart.length === 0 || 
                !tableNumber || 
                String(tableNumber).trim() === "" || 
                !paymentMethod || 
                createOrder.isPending ||
                !user?.orgId
              }
            >
              {createOrder.isPending ? "Processing..." : `Complete Order - Rs. ${total.toFixed(2)}`}
            </Button>
          </div>
        </div>
      </main>
      {completedOrder && (
        <Receipt 
          order={completedOrder} 
          onClose={() => setCompletedOrder(null)} 
        />
      )}
    </div>
  );
}
