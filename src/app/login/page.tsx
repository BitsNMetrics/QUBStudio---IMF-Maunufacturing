"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  Leaf, Mail, Lock, ArrowRight, Shield, Calculator, TrendingUp, Factory, Eye, EyeOff,
} from "lucide-react";
import { toast } from "sonner";
import { AuthSplitLayout } from "@/components/auth/auth-split-layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuthStore } from "@/stores/authStore";
import { DEMO_CREDENTIALS } from "@/lib/seed/demoData";
import { cn } from "@/lib/utils";

const ROLE_ICONS: Record<string, typeof Shield> = {
  Admin: Shield,
  Accountant: Calculator,
  Sales: TrendingUp,
  Production: Factory,
};

export default function LoginPage() {
  const router = useRouter();
  const { login, session, isInitialized, isLoading } = useAuthStore();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [focused, setFocused] = useState<"email" | "password" | null>(null);

  useEffect(() => {
    if (isInitialized && session) router.replace("/dashboard");
  }, [isInitialized, session, router]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const success = login(email, password);
    if (success) {
      toast.success("Welcome back!");
      router.push("/dashboard");
    } else {
      toast.error("Invalid email or password");
    }
  };

  const fillDemo = (demoEmail: string, demoPassword: string) => {
    setEmail(demoEmail);
    setPassword(demoPassword);
    toast.message("Demo credentials loaded", { description: "Click Sign in to continue" });
  };

  return (
    <AuthSplitLayout>
      {/* Mobile brand strip */}
      <div className="mb-8 flex items-center gap-3 lg:hidden">
        <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-primary text-primary-foreground shadow-md shadow-primary/25">
          <Leaf className="h-5 w-5" />
        </div>
        <div>
          <p className="text-lg font-semibold tracking-tight">Tanay Agro</p>
          <p className="text-[11px] font-medium uppercase tracking-wider text-muted-foreground">
            Business Management
          </p>
        </div>
      </div>

      <div className="mb-8">
        <p className="text-sm font-medium text-primary">Welcome back</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground sm:text-[1.75rem]">
          Sign in to your workspace
        </h1>
        <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
          Access invoices, inventory, payments, and reports for your agronics business.
        </p>
      </div>

      <div className="rounded-2xl border bg-card/80 p-6 shadow-xl shadow-slate-200/50 ring-1 ring-black/[0.03] backdrop-blur-sm dark:shadow-none dark:ring-white/10">
        <form onSubmit={handleSubmit} className="space-y-5">
          <div className="space-y-2">
            <Label htmlFor="email" className="text-xs font-medium text-foreground/80">
              Work email
            </Label>
            <div
              className={cn(
                "relative flex items-center rounded-lg border bg-background transition-all",
                focused === "email" ? "border-primary ring-2 ring-primary/20" : "border-input"
              )}
            >
              <Mail className="ml-3 h-4 w-4 shrink-0 text-muted-foreground" />
              <Input
                id="email"
                type="email"
                className="h-11 border-0 bg-transparent pl-2.5 pr-3 shadow-none focus-visible:ring-0"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onFocus={() => setFocused("email")}
                onBlur={() => setFocused(null)}
                placeholder="admin@tanayagro.com"
                autoComplete="email"
                required
              />
            </div>
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <Label htmlFor="password" className="text-xs font-medium text-foreground/80">
                Password
              </Label>
            </div>
            <div
              className={cn(
                "relative flex items-center rounded-lg border bg-background transition-all",
                focused === "password" ? "border-primary ring-2 ring-primary/20" : "border-input"
              )}
            >
              <Lock className="ml-3 h-4 w-4 shrink-0 text-muted-foreground" />
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                className="h-11 border-0 bg-transparent pl-2.5 pr-10 shadow-none focus-visible:ring-0"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onFocus={() => setFocused("password")}
                onBlur={() => setFocused(null)}
                placeholder="Enter your password"
                autoComplete="current-password"
                required
              />
              <button
                type="button"
                className="absolute right-3 text-muted-foreground hover:text-foreground"
                onClick={() => setShowPassword((v) => !v)}
                aria-label={showPassword ? "Hide password" : "Show password"}
              >
                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
              </button>
            </div>
          </div>

          <Button
            type="submit"
            className="group h-11 w-full text-sm font-semibold shadow-md shadow-primary/20"
            disabled={isLoading}
          >
            {isLoading ? "Signing in..." : "Sign in"}
            {!isLoading && (
              <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />
            )}
          </Button>
        </form>

        <p className="mt-5 text-center text-sm text-muted-foreground">
          New to the demo?{" "}
          <Link href="/signup" className="font-semibold text-primary hover:underline">
            Create account
          </Link>
        </p>
      </div>

      <div className="mt-6">
        <div className="mb-3 flex items-center gap-3">
          <div className="h-px flex-1 bg-border" />
          <span className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
            Quick demo access
          </span>
          <div className="h-px flex-1 bg-border" />
        </div>
        <p className="mb-3 text-center text-xs text-muted-foreground">
          Tap a role to auto-fill credentials for client presentations
        </p>
        <div className="grid grid-cols-2 gap-2.5">
          {DEMO_CREDENTIALS.map((cred) => {
            const Icon = ROLE_ICONS[cred.role] ?? Shield;
            const isActive = email === cred.email;
            return (
              <button
                key={cred.role}
                type="button"
                onClick={() => fillDemo(cred.email, cred.password)}
                className={cn(
                  "flex items-center gap-2.5 rounded-xl border border-input bg-muted/40 px-3 py-2.5 text-left text-xs font-medium text-foreground transition-all hover:border-primary/30 hover:bg-muted",
                  isActive && "border-primary bg-muted ring-1 ring-primary/20"
                )}
              >
                <Icon className="h-4 w-4 shrink-0 text-muted-foreground" />
                <span>
                  <span className="block font-semibold">{cred.role}</span>
                  <span className="block text-[10px] font-normal text-muted-foreground truncate max-w-[120px]">
                    {cred.email.split("@")[0]}
                  </span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      <p className="mt-5 text-center text-[11px] leading-relaxed text-muted-foreground">
        Demo environment · Data stored locally in your browser only
      </p>
    </AuthSplitLayout>
  );
}
