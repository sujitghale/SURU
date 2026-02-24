import { useEffect, useState } from "react";
import { useLocation } from "wouter";
import { Button } from "@/components/ui/button";
import { XCircle } from "lucide-react";
import { useToast } from "@/hooks/use-toast";

export default function PaymentFailurePage() {
  const [location, setLocation] = useLocation();
  const { toast } = useToast();
  const [orderId, setOrderId] = useState<string | null>(null);

  useEffect(() => {
    // Extract orderId from URL query parameters
    const params = new URLSearchParams(location.split("?")[1] || "");
    const orderIdParam = params.get("orderId");

    if (orderIdParam) {
      setOrderId(orderIdParam);
    }

    toast({
      title: "Payment Failed",
      description: "Your payment could not be processed. Please try again.",
      variant: "destructive",
    });
  }, [location, toast]);

  const handleRetry = () => {
    setLocation("/order-entry");
  };

  return (
    <div className="min-h-screen flex items-center justify-center bg-background p-4">
      <div className="max-w-md w-full bg-card rounded-lg border border-border p-8 text-center space-y-6">
        <XCircle className="w-16 h-16 mx-auto text-destructive" />
        <h1 className="text-2xl font-bold text-foreground">Payment Failed</h1>
        <p className="text-muted-foreground">
          Your payment could not be processed. This could be due to:
          <ul className="list-disc list-inside mt-4 text-left space-y-2 text-sm">
            <li>Insufficient balance</li>
            <li>Network connectivity issues</li>
            <li>Payment was cancelled</li>
            <li>Invalid payment details</li>
          </ul>
        </p>
        {orderId && (
          <p className="text-sm text-muted-foreground">
            Order ID: {orderId.substring(0, 8)}...
          </p>
        )}
        <div className="flex gap-2">
          <Button variant="outline" onClick={() => setLocation("/order-entry")} className="flex-1">
            Go Back
          </Button>
          <Button onClick={handleRetry} className="flex-1">
            Try Again
          </Button>
        </div>
      </div>
    </div>
  );
}

