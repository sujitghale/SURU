import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { CheckCircle2 } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function PaymentSuccessPage() {
  const [location, setLocation] = useLocation();
  const { toast } = useToast();
  const [orderId, setOrderId] = useState<string | null>(null);

  useEffect(() => {
    const params = new URLSearchParams(location.split("?")[1] || "");
    const orderIdParam = params.get("orderId");

    if (!orderIdParam) {
      toast({
        title: "Error",
        description: "Order ID not found in URL",
        variant: "destructive",
      });
      return;
    }

    setOrderId(orderIdParam);
    toast({
      title: "Payment Successful",
      description: "Your payment has been recorded.",
    });
  }, [location, toast]);

  const handleContinue = () => {
    setLocation("/order-entry");
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <div className="max-w-md w-full bg-card rounded-lg border border-border p-8 text-center space-y-6">
        <CheckCircle2 className="w-16 h-16 mx-auto text-green-500" />
        <h1 className="text-2xl font-bold text-foreground">Payment Successful!</h1>
        <p className="text-muted-foreground">
          Your payment has been recorded.
          {orderId && (
            <span className="block mt-2 text-sm">
              Order ID: {orderId.substring(0, 8)}...
            </span>
          )}
        </p>
        <Button onClick={handleContinue} className="w-full">
          Continue to Orders
        </Button>
      </div>
    </div>
  );
}

