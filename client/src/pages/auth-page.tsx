import { useEffect } from "react";
import { useAuth } from "@/hooks/use-auth";
import { Redirect, useLocation } from "wouter";
import { Coffee, Lock, User } from "lucide-react";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { Form, FormControl, FormField, FormItem, FormLabel, FormMessage } from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";

const loginSchema = z.object({
  email: z.string().email("Invalid email address"),
  password: z.string().min(1, "Password is required"),
});

export default function AuthPage() {
  const { user, login, isLoggingIn, isLoading } = useAuth();
  const [, setLocation] = useLocation();
  
  const form = useForm<z.infer<typeof loginSchema>>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  // Redirect after successful login
  useEffect(() => {
    if (user && !isLoading) {
      if (user.role === "staff") {
        setLocation("/order-entry");
      } else {
        setLocation("/dashboard");
      }
    }
  }, [user, isLoading, setLocation]);

  if (isLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-background">
        <div className="text-center">
          <Coffee className="w-12 h-12 mx-auto mb-4 animate-pulse text-primary" />
          <p className="text-muted-foreground">Loading...</p>
        </div>
      </div>
    );
  }

  if (user) {
    if (user.role === "staff") return <Redirect to="/order-entry" />;
    return <Redirect to="/dashboard" />;
  }

  function onSubmit(data: z.infer<typeof loginSchema>) {
    login(data);
  }

  return (
    <div className="min-h-screen grid lg:grid-cols-2">
      {/* Left: Login Form */}
      <div className="flex items-center justify-center p-8 bg-background">
        <div className="w-full max-w-md space-y-8">
          <div className="text-center space-y-2">
            <div className="inline-flex items-center justify-center p-4 bg-primary rounded-2xl mb-4 shadow-xl shadow-primary/20">
              <Coffee className="w-10 h-10 text-primary-foreground" />
            </div>
            <h1 className="text-4xl font-display font-bold text-foreground">Welcome Back</h1>
            <p className="text-muted-foreground">Sign in to manage your café</p>
          </div>

          <Form {...form}>
            <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
              <FormField
                control={form.control}
                name="email"
                render={({ field }) => (
                  <FormItem>
                    <FormLabel>Email</FormLabel>
                    <FormControl>
                      <div className="relative">
                        <User className="absolute left-3 top-2.5 h-5 w-5 text-muted-foreground" />
                        <Input type="email" className="pl-10 h-12 bg-white" placeholder="admin@cafe.com" {...field} />
                      </div>
                    </FormControl>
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
                    <FormControl>
                      <div className="relative">
                        <Lock className="absolute left-3 top-2.5 h-5 w-5 text-muted-foreground" />
                        <Input type="password" className="pl-10 h-12 bg-white" placeholder="••••••••" {...field} />
                      </div>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                )}
              />
              <Button 
                type="submit" 
                disabled={isLoggingIn}
                className="w-full h-12 text-lg font-medium shadow-lg shadow-primary/25"
              >
                {isLoggingIn ? "Signing in..." : "Sign In"}
              </Button>
            </form>
          </Form>
        </div>
      </div>

      {/* Right: Hero Image */}
      <div className="hidden lg:block relative bg-primary overflow-hidden">
        <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1501339847302-ac426a4a7cbb?w=1600&q=80')] bg-cover bg-center opacity-40 mix-blend-overlay"></div>
        {/* Descriptive comment for Unsplash: Artistic overhead shot of coffee and work setup */}
        <div className="absolute inset-0 bg-gradient-to-t from-primary/90 to-primary/40"></div>
        <div className="relative h-full flex items-center justify-center p-12 text-center text-primary-foreground">
          <div className="max-w-xl space-y-6">
            <h2 className="text-5xl font-display font-bold leading-tight">Brewing Excellence with Data</h2>
            <p className="text-xl opacity-90">
              Optimize your operations, manage inventory, and forecast demand with our intelligent management system.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
