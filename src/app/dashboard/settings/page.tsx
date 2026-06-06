"use client";

import { useState } from "react";
import { toast } from "sonner";
import { Mail, MessageCircle, RotateCcw, BookOpen } from "lucide-react";
import { PageHeader } from "@/components/shared/page-header";
import { FormField } from "@/components/shared/form-field";
import { ConfirmDialog } from "@/components/shared/confirm-dialog";
import { AccessDenied } from "@/components/shared/access-denied";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Badge } from "@/components/ui/badge";
import {
  getCompanySettings, saveCompanySettings, getUsers, saveUser, resetDemoData,
} from "@/lib/repositories";
import { createUser } from "@/lib/auth/authService";
import { useDataRefresh } from "@/hooks/useDataRefresh";
import { usePermission } from "@/hooks/usePermission";
import type { StockWarningMode, CreditLimitMode, UserRole } from "@/types";
import { HelpGuidePanel } from "@/components/shared/help-guide-panel";
import { CompanyBrandMark } from "@/components/shared/company-brand-mark";
import { GUIDE_VERSION } from "@/lib/content/userGuide";

export default function SettingsPage() {
  const { refresh, tick } = useDataRefresh();
  const { can, session } = usePermission();
  const canManage = can("settings.manage");
  const canManageUsers = can("users.manage");
  const canViewSettings = can("settings.view");

  const [company, setCompany] = useState(getCompanySettings());
  const [resetOpen, setResetOpen] = useState(false);
  const [newUser, setNewUser] = useState({ name: "", email: "", password: "", role: "sales" as UserRole });
  const [userErrors, setUserErrors] = useState<Record<string, string | null>>({});

  void tick;
  const users = getUsers();

  if (!canViewSettings) return <AccessDenied />;

  const handleSaveCompany = () => {
    saveCompanySettings(company);
    toast.success("Settings saved");
    refresh();
  };

  const handleLogoUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 500_000) {
      toast.error("Logo must be under 500 KB");
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setCompany((prev) => ({ ...prev, logoBase64: reader.result as string }));
    };
    reader.readAsDataURL(file);
  };

  const handleRemoveLogo = () => {
    setCompany((prev) => ({ ...prev, logoBase64: undefined }));
  };

  const handleReset = () => {
    resetDemoData();
    setCompany(getCompanySettings());
    toast.success("Demo data restored");
    setResetOpen(false);
    window.location.reload();
  };

  const handleRoleChange = (userId: string, role: UserRole) => {
    const user = users.find((u) => u.id === userId);
    if (user) {
      saveUser({ ...user, role });
      toast.success("Role updated");
      refresh();
    }
  };

  const handleToggleActive = (userId: string) => {
    const user = users.find((u) => u.id === userId);
    if (!user || user.id === session?.userId) return;
    saveUser({ ...user, isActive: !user.isActive });
    toast.success(user.isActive ? "User deactivated" : "User activated");
    refresh();
  };

  const handleCreateUser = () => {
    const errors: Record<string, string | null> = {
      name: !newUser.name.trim() ? "Name is required" : null,
      email: !newUser.email.trim() ? "Email is required" : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(newUser.email) ? "Invalid email" : null,
      password: newUser.password.length < 6 ? "Password must be at least 6 characters" : null,
    };
    setUserErrors(errors);
    if (Object.values(errors).some(Boolean)) {
      toast.error("Please fix the errors below");
      return;
    }
    const created = createUser(newUser.name, newUser.email, newUser.password, newUser.role);
    if (!created) {
      toast.error("Email already in use");
      return;
    }
    toast.success("User created");
    setNewUser({ name: "", email: "", password: "", role: "sales" });
    refresh();
  };

  return (
    <div>
      <PageHeader title="Settings" description="Company profile, tax config, and system preferences" />

      <div className="mx-auto max-w-4xl space-y-6">
      <Tabs defaultValue="company">
        <TabsList className="flex-wrap h-auto">
          <TabsTrigger value="company">Company</TabsTrigger>
          <TabsTrigger value="invoice">Invoice</TabsTrigger>
          <TabsTrigger value="tax">Tax</TabsTrigger>
          <TabsTrigger value="stock">Stock</TabsTrigger>
          {canManageUsers && <TabsTrigger value="users">Users</TabsTrigger>}
          <TabsTrigger value="notifications">Notifications</TabsTrigger>
          <TabsTrigger value="documentation">Documentation</TabsTrigger>
          {canManage && <TabsTrigger value="demo">Demo Reset</TabsTrigger>}
        </TabsList>

        <TabsContent value="company" className="mt-6 space-y-6">
          <Card className="border-primary/20 bg-primary/[0.03]">
            <CardHeader className="pb-3">
              <CardTitle className="text-base">White-label branding</CardTitle>
              <CardDescription>
                Company name, tagline, and logo appear on login, sidebar, invoices, quotations, and PDFs.
                Change these before each stakeholder demo — no code changes needed.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <CompanyBrandMark
                name={company.name}
                tagline={company.tagline}
                logoBase64={company.logoBase64}
                size="md"
              />
            </CardContent>
          </Card>
          <Card>
            <CardHeader>
              <CardTitle>Company Profile</CardTitle>
              <CardDescription>Business details printed on invoices, statements, and documents</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2">
              <FormField label="Company Logo" className="md:col-span-2">
                <div className="flex items-start gap-4">
                  {company.logoBase64 ? (
                    <img src={company.logoBase64} alt="Company logo" className="h-20 w-20 rounded-lg border object-contain bg-white" />
                  ) : (
                    <div className="flex h-20 w-20 items-center justify-center rounded-lg border bg-muted text-xs text-muted-foreground">No logo</div>
                  )}
                  <div className="space-y-2">
                    <Input type="file" accept="image/*" onChange={handleLogoUpload} disabled={!canManage} />
                    {company.logoBase64 && canManage && (
                      <Button variant="outline" size="sm" onClick={handleRemoveLogo}>Remove Logo</Button>
                    )}
                    <p className="text-xs text-muted-foreground">PNG or JPG, max 500 KB. Stored as base64.</p>
                  </div>
                </div>
              </FormField>
              {(["name", "tagline", "address", "city", "state", "pincode", "phone", "email", "gstin", "pan", "bankName", "bankAccount", "bankIfsc"] as const).map((field) => (
                <FormField key={field} label={field.replace(/([A-Z])/g, " $1").replace(/^./, (s) => s.toUpperCase())}>
                  <Input
                    value={company[field]}
                    onChange={(e) => setCompany({ ...company, [field]: e.target.value })}
                    disabled={!canManage}
                  />
                </FormField>
              ))}
              {canManage && (
                <Button onClick={handleSaveCompany} className="md:col-span-2">Save Company Settings</Button>
              )}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="invoice" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle>Invoice Settings</CardTitle>
              <CardDescription>Numbering and default payment terms</CardDescription>
            </CardHeader>
            <CardContent className="grid gap-4 md:grid-cols-2 max-w-2xl">
              <FormField label="Invoice Prefix" helper="e.g. TA/2025-26">
                <Input value={company.invoicePrefix} onChange={(e) => setCompany({ ...company, invoicePrefix: e.target.value })} disabled={!canManage} />
              </FormField>
              <FormField label="Start Number" helper="Next invoice will use this sequence">
                <Input type="number" min={1} value={company.invoiceStartNumber} onChange={(e) => setCompany({ ...company, invoiceStartNumber: Number(e.target.value) })} disabled={!canManage} />
              </FormField>
              <FormField label="Default Credit Days" helper="Applied to new dealers and invoices">
                <Input type="number" min={0} value={company.defaultCreditDays} onChange={(e) => setCompany({ ...company, defaultCreditDays: Number(e.target.value) })} disabled={!canManage} />
              </FormField>
              {canManage && <Button onClick={handleSaveCompany}>Save Invoice Settings</Button>}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="tax" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle>Tax Configuration</CardTitle>
              <CardDescription>GST settings based on company registration</CardDescription>
            </CardHeader>
            <CardContent className="max-w-lg space-y-4">
              <FormField label="Company State" helper="Used for CGST/SGST vs IGST calculation on invoices">
                <Input value={company.state} readOnly disabled className="bg-muted" />
              </FormField>
              <FormField label="GSTIN">
                <Input value={company.gstin} readOnly disabled className="bg-muted font-mono" />
              </FormField>
              <FormField label="PAN">
                <Input value={company.pan} readOnly disabled className="bg-muted font-mono" />
              </FormField>
              <p className="text-xs text-muted-foreground">
                Update GSTIN and state in the Company tab. Invoice line items use these for intra-state vs inter-state tax.
              </p>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="stock" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle>Stock Settings</CardTitle>
              <CardDescription>Behaviour when invoicing with insufficient stock</CardDescription>
            </CardHeader>
            <CardContent className="max-w-lg space-y-4">
              <FormField label="Stock Warning Mode" helper="Controls invoice creation when stock is insufficient">
                <Select
                  value={company.stockWarningMode}
                  onValueChange={(v) => setCompany({ ...company, stockWarningMode: v as StockWarningMode })}
                  disabled={!canManage}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="block">Block — prevent invoice if stock insufficient</SelectItem>
                    <SelectItem value="warn">Warn — allow with warning message</SelectItem>
                    <SelectItem value="allow">Allow — no stock checks</SelectItem>
                  </SelectContent>
                </Select>
              </FormField>
              <FormField label="Credit Limit Mode" helper="Controls invoice finalize when dealer credit limit is exceeded">
                <Select
                  value={company.creditLimitMode ?? "warn"}
                  onValueChange={(v) => setCompany({ ...company, creditLimitMode: v as CreditLimitMode })}
                  disabled={!canManage}
                >
                  <SelectTrigger><SelectValue /></SelectTrigger>
                  <SelectContent>
                    <SelectItem value="block">Block — prevent finalize if limit exceeded</SelectItem>
                    <SelectItem value="warn">Warn — allow with warning (logged in UI)</SelectItem>
                    <SelectItem value="allow">Allow — no credit limit checks</SelectItem>
                  </SelectContent>
                </Select>
              </FormField>
              {canManage && <Button onClick={handleSaveCompany}>Save Stock Settings</Button>}
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="users" className="mt-6 space-y-6">
          {canManageUsers ? (
            <>
              <Card>
                <CardHeader>
                  <CardTitle>Create New User</CardTitle>
                  <CardDescription>Add a team member with login credentials</CardDescription>
                </CardHeader>
                <CardContent className="grid gap-4 md:grid-cols-2 max-w-2xl">
                  <FormField label="Name" required error={userErrors.name}>
                    <Input value={newUser.name} onChange={(e) => setNewUser({ ...newUser, name: e.target.value })} />
                  </FormField>
                  <FormField label="Email" required error={userErrors.email}>
                    <Input type="email" value={newUser.email} onChange={(e) => setNewUser({ ...newUser, email: e.target.value })} />
                  </FormField>
                  <FormField label="Password" required error={userErrors.password}>
                    <Input type="password" value={newUser.password} onChange={(e) => setNewUser({ ...newUser, password: e.target.value })} />
                  </FormField>
                  <FormField label="Role">
                    <Select value={newUser.role} onValueChange={(v) => setNewUser({ ...newUser, role: v as UserRole })}>
                      <SelectTrigger><SelectValue /></SelectTrigger>
                      <SelectContent>
                        {(["admin", "accountant", "sales", "production"] as UserRole[]).map((r) => (
                          <SelectItem key={r} value={r} className="capitalize">{r}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </FormField>
                  <Button onClick={handleCreateUser}>Create User</Button>
                </CardContent>
              </Card>

              <Card>
                <CardHeader><CardTitle>User Management</CardTitle></CardHeader>
                <CardContent className="p-0">
                  <table className="w-full text-sm">
                    <thead>
                      <tr className="border-b bg-muted/50">
                        <th className="px-4 py-2 text-left">Name</th>
                        <th className="px-4 py-2 text-left">Email</th>
                        <th className="px-4 py-2 text-left">Role</th>
                        <th className="px-4 py-2 text-center">Status</th>
                        <th className="px-4 py-2 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody>
                      {users.map((u) => (
                        <tr key={u.id} className="border-b">
                          <td className="px-4 py-2">{u.name}</td>
                          <td className="px-4 py-2">{u.email}</td>
                          <td className="px-4 py-2">
                            <Select value={u.role} onValueChange={(v) => handleRoleChange(u.id, v as UserRole)} disabled={u.id === session?.userId}>
                              <SelectTrigger className="w-36"><SelectValue /></SelectTrigger>
                              <SelectContent>
                                {(["admin", "accountant", "sales", "production"] as UserRole[]).map((r) => (
                                  <SelectItem key={r} value={r} className="capitalize">{r}</SelectItem>
                                ))}
                              </SelectContent>
                            </Select>
                          </td>
                          <td className="px-4 py-2 text-center">
                            <Badge variant={u.isActive !== false ? "success" : "secondary"}>
                              {u.isActive !== false ? "Active" : "Inactive"}
                            </Badge>
                          </td>
                          <td className="px-4 py-2 text-right">
                            {u.id !== session?.userId && (
                              <Button
                                variant="outline"
                                size="sm"
                                onClick={() => handleToggleActive(u.id)}
                              >
                                {u.isActive !== false ? "Deactivate" : "Activate"}
                              </Button>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </CardContent>
              </Card>
            </>
          ) : (
            <AccessDenied />
          )}
        </TabsContent>

        <TabsContent value="notifications" className="mt-6">
          <div className="grid gap-4 md:grid-cols-2">
            <Card className="opacity-75">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <MessageCircle className="h-5 w-5" /> WhatsApp Notifications
                  </CardTitle>
                  <Badge variant="outline">Phase 3</Badge>
                </div>
                <CardDescription>Send payment reminders and invoice alerts via WhatsApp Business API</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">Coming in Phase 3 — automated dealer reminders, overdue alerts, and delivery confirmations.</p>
              </CardContent>
            </Card>
            <Card className="opacity-75">
              <CardHeader>
                <div className="flex items-center justify-between">
                  <CardTitle className="flex items-center gap-2 text-base">
                    <Mail className="h-5 w-5" /> Email Notifications
                  </CardTitle>
                  <Badge variant="outline">Phase 3</Badge>
                </div>
                <CardDescription>Email invoices, statements, and low-stock alerts to team members</CardDescription>
              </CardHeader>
              <CardContent>
                <p className="text-sm text-muted-foreground">Coming in Phase 3 — scheduled reports, invoice PDF delivery, and inventory alerts.</p>
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="documentation" className="mt-6">
          <Card>
            <CardHeader>
              <CardTitle className="flex items-center gap-2">
                <BookOpen className="h-5 w-5" /> Documentation
              </CardTitle>
              <CardDescription>
                Complete operational guide — what every module does, business terms, workflows, settings, and troubleshooting. Search below or download PDF for handoff.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <div className="h-[min(70vh,720px)] min-h-[480px] rounded-lg border bg-muted/20 p-4">
                <HelpGuidePanel className="h-full" />
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                The help button (bottom-right on every page) opens the same guide in a side panel. Version {GUIDE_VERSION}.
              </p>
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="demo" className="mt-6">
          {canManage ? (
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <RotateCcw className="h-5 w-5" /> Demo Reset
                </CardTitle>
                <CardDescription>Reset all data to the default demo dataset (generic company name and sample records)</CardDescription>
              </CardHeader>
              <CardContent>
                <Button variant="destructive" onClick={() => setResetOpen(true)}>Reset to Demo Data</Button>
                <p className="mt-2 text-xs text-muted-foreground">
                  Restores 40 dealers, 25 products, 60+ invoices, suppliers, purchases, and demo users
                </p>
              </CardContent>
            </Card>
          ) : (
            <AccessDenied />
          )}
        </TabsContent>
      </Tabs>
      </div>

      <ConfirmDialog
        open={resetOpen}
        onOpenChange={setResetOpen}
        title="Reset Demo Data"
        description="This will permanently replace all current data with the demo dataset. This cannot be undone."
        confirmLabel="Reset Data"
        variant="destructive"
        onConfirm={handleReset}
      />
    </div>
  );
}
