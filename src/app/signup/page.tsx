"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Leaf, User, Mail, Lock, ArrowRight, Eye, EyeOff } from "lucide-react";
import { toast } from "sonner";
import { AuthSplitLayout } from "@/components/auth/auth-split-layout";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { useAuthStore } from "@/stores/authStore";
import { cn } from "@/lib/utils";

export default function SignupPage() {
  const router = useRouter();
  const { signup, session, isInitialized, isLoading } = useAuthStore();
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [focused, setFocused] = useState<"name" | "email" | "password" | null>(null);

  useEffect(() => {
    if (isInitialized && session) router.replace("/dashboard");
  }, [isInitialized, session, router]);

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const success = signup(name, email, password);
    if (success) {
      toast.success("Account created! Welcome to Tanay Agro.");
      router.push("/dashboard");
    } else {
      toast.error("Email already registered");
    }
  };

  const fieldClass = (field: typeof focused) =>
    cn(
      "relative flex items-center rounded-lg border bg-background transition-all",
      focused === field ? "border-primary ring-2 ring-primary/20" : "border-input"
    );

  return (
    <AuthSplitLayout>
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
        <p className="text-sm font-medium text-primary">Get started</p>
        <h1 className="mt-1 text-2xl font-bold tracking-tight text-foreground sm:text-[1.75rem]">
          Create your demo account
        </h1>
        <p className="mt-2 text-sm text-muted-foreground leading-relaxed">
          New users are added as Sales Staff with access to customers, invoices, and collections.
        </p>
      </div>

      <div className="rounded-2xl border bg-card/80 p-6 shadow-xl shadow-slate-200/50 ring-1 ring-black/[0.03] backdrop-blur-sm dark:shadow-none dark:ring-white/10">
        <form onSubmit={handleSubmit} className="space-y-4">
          <div className="space-y-2">
            <Label htmlFor="name" className="text-xs font-medium text-foreground/80">Full name</Label>
            <div className={fieldClass("name")}>
              <User className="ml-3 h-4 w-4 shrink-0 text-muted-foreground" />
              <Input
                id="name"
                className="h-11 border-0 bg-transparent pl-2.5 pr-3 shadow-none focus-visible:ring-0"
                value={name}
                onChange={(e) => setName(e.target.value)}
                onFocus={() => setFocused("name")}
                onBlur={() => setFocused(null)}
                placeholder="Your name"
                required
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="email" className="text-xs font-medium text-foreground/80">Work email</Label>
            <div className={fieldClass("email")}>
              <Mail className="ml-3 h-4 w-4 shrink-0 text-muted-foreground" />
              <Input
                id="email"
                type="email"
                className="h-11 border-0 bg-transparent pl-2.5 pr-3 shadow-none focus-visible:ring-0"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                onFocus={() => setFocused("email")}
                onBlur={() => setFocused(null)}
                placeholder="you@company.com"
                required
              />
            </div>
          </div>
          <div className="space-y-2">
            <Label htmlFor="password" className="text-xs font-medium text-foreground/80">Password</Label>
            <div className={fieldClass("password")}>
              <Lock className="ml-3 h-4 w-4 shrink-0 text-muted-foreground" />
              <Input
                id="password"
                type={showPassword ? "text" : "password"}
                className="h-11 border-0 bg-transparent pl-2.5 pr-10 shadow-none focus-visible:ring-0"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                onFocus={() => setFocused("password")}
                onBlur={() => setFocused(null)}
                placeholder="Min. 6 characters"
                minLength={6}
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
          <Button type="submit" className="group h-11 w-full text-sm font-semibold shadow-md shadow-primary/20" disabled={isLoading}>
            {isLoading ? "Creating..." : "Create account"}
            {!isLoading && <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-0.5" />}
          </Button>
        </form>
        <p className="mt-5 text-center text-sm text-muted-foreground">
          Already have an account?{" "}
          <Link href="/login" className="font-semibold text-primary hover:underline">Sign in</Link>
        </p>
      </div>
    </AuthSplitLayout>
  );
}
