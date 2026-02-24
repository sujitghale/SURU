import { Button } from "@/components/ui/button";
import { Printer, X } from "lucide-react";
import { format } from "date-fns";

interface ReceiptProps {
  order: {
    id: string;
    tableNumber: number;
    items: Array<{
      id: string;
      quantity: number;
      menuItem: {
        name: string;
        price: number;
      };
    }>;
    subtotal: number;
    discount: number;
    total: number;
    paymentMethod: "cash" | "card" | "qr" | "khalti" | null;
    customerName?: string;
    createdAt: string;
  };
  onClose: () => void;
}

export function Receipt({ order, onClose }: ReceiptProps) {
  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-lg shadow-xl max-w-md w-full max-h-[90vh] overflow-y-auto print:max-h-none print:shadow-none">
        {/* Print-only header */}
        <div className="hidden print:block text-center py-4 border-b">
          <h2 className="text-2xl font-bold">Smart Café</h2>
          <p className="text-sm text-muted-foreground">Thank you for your visit!</p>
        </div>

        {/* Screen header */}
        <div className="print:hidden flex items-center justify-between p-4 border-b">
          <h2 className="text-xl font-bold">Receipt</h2>
          <Button variant="ghost" size="icon" onClick={onClose}>
            <X className="w-4 h-4" />
          </Button>
        </div>

        {/* Receipt Content */}
        <div className="p-6 space-y-4">
          {/* Header - visible in print */}
          <div className="text-center print:block hidden print:mb-4">
            <h2 className="text-2xl font-bold">Smart Café</h2>
            <p className="text-sm text-muted-foreground">Thank you for your visit!</p>
          </div>

          {/* Order Info */}
          <div className="space-y-2 border-b pb-4">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Order #</span>
              <span className="font-mono font-semibold">#{order.id.slice(0, 8)}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Table</span>
              <span className="font-semibold">Table {order.tableNumber}</span>
            </div>
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Date</span>
              <span>{format(new Date(order.createdAt), "MMM dd, yyyy HH:mm")}</span>
            </div>
            {order.customerName && (
              <div className="flex justify-between text-sm">
                <span className="text-muted-foreground">Customer</span>
                <span className="font-semibold">{order.customerName}</span>
              </div>
            )}
          </div>

          {/* Items */}
          <div className="space-y-2 border-b pb-4">
            <h3 className="font-semibold text-sm uppercase text-muted-foreground">Items</h3>
            {order.items.map((item) => (
              <div key={item.id} className="flex justify-between text-sm">
                <div className="flex-1">
                  <span className="font-medium">{item.quantity}x</span> {item.menuItem.name}
                </div>
                <div className="text-right">
                  <div className="font-semibold">Rs. {(item.menuItem.price * item.quantity).toFixed(2)}</div>
                  <div className="text-xs text-muted-foreground">Rs. {item.menuItem.price.toFixed(2)} each</div>
                </div>
              </div>
            ))}
          </div>

          {/* Totals */}
          <div className="space-y-2 pt-2">
            <div className="flex justify-between text-sm">
              <span className="text-muted-foreground">Subtotal</span>
              <span>Rs. {order.subtotal.toFixed(2)}</span>
            </div>
            {order.discount > 0 && (
              <div className="flex justify-between text-sm text-green-600">
                <span>Discount</span>
                <span>-Rs. {order.discount.toFixed(2)}</span>
              </div>
            )}
            <div className="flex justify-between text-lg font-bold pt-2 border-t">
              <span>Total</span>
              <span className="text-primary">Rs. {order.total.toFixed(2)}</span>
            </div>
          </div>

          {/* Payment Method */}
          <div className="pt-4 border-t">
            <div className="flex justify-between items-center">
              <span className="text-sm text-muted-foreground">Payment Method</span>
              <span className="text-sm font-semibold">
                {order.paymentMethod === "khalti" ? "Online" : order.paymentMethod ? order.paymentMethod.charAt(0).toUpperCase() + order.paymentMethod.slice(1) : "N/A"}
              </span>
            </div>
          </div>

          {/* Footer */}
          <div className="pt-4 border-t text-center text-xs text-muted-foreground">
            <p>Thank you for your visit!</p>
            <p className="mt-1">Have a great day!</p>
          </div>
        </div>

        {/* Action Buttons - hidden in print */}
        <div className="print:hidden p-4 border-t flex gap-2">
          <Button onClick={handlePrint} className="flex-1">
            <Printer className="w-4 h-4 mr-2" />
            Print
          </Button>
          <Button variant="outline" onClick={onClose} className="flex-1">
            Close
          </Button>
        </div>
      </div>

      {/* Print Styles */}
      <style>{`
        @media print {
          body * {
            visibility: hidden;
          }
          .bg-white, .bg-white * {
            visibility: visible;
          }
          .bg-white {
            position: absolute;
            left: 0;
            top: 0;
            width: 100%;
          }
          .print\\:hidden {
            display: none !important;
          }
          .print\\:block {
            display: block !important;
          }
        }
      `}</style>
    </div>
  );
}

