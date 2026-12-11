import React from "react";
import { History, Plus, Settings2 } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Modal } from "@/components/ui/modal";
import { Select } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import type { TowTruckType, VehicleCategory } from "@/features/auth/types";
import {
  useCommissionRules,
  useCreateCommissionRule,
  useCreateFuelPricing,
  useCreateMechanicPricing,
  useCreateTowingPricing,
  useFuelPricing,
  useMechanicPricing,
  useMechanicPricingHistory,
  usePlatformPolicies,
  useTowingPricing,
  useUpdateCommissionRule,
  useUpdateFuelPricing,
  useUpdateMechanicPricing,
  useUpdatePlatformPolicy,
  useUpdateTowingPricing,
} from "../admin-api";
import type { MechanicPricingRule, ServiceType } from "../types";
import { AdminLayout } from "../components/admin-layout";
import { formatCurrency, formatDateTime, formatErrorMessage } from "../admin-utils";

type PricingTab = "mechanic" | "towing" | "fuel" | "commissions" | "policies";

export function AdminPricingPage() {
  const [activeTab, setActiveTab] = React.useState<PricingTab>("mechanic");
  const [bannerMessage, setBannerMessage] = React.useState<string | null>(null);
  const [historyRuleGroupId, setHistoryRuleGroupId] = React.useState<string | null>(null);

  const mechanicQuery = useMechanicPricing({ currentOnly: true });
  const mechanicHistoryQuery = useMechanicPricingHistory(historyRuleGroupId);
  const towingQuery = useTowingPricing({ currentOnly: true });
  const fuelQuery = useFuelPricing({ currentOnly: true });
  const commissionQuery = useCommissionRules({ currentOnly: true });
  const policyQuery = usePlatformPolicies();

  const createMechanic = useCreateMechanicPricing();
  const updateMechanic = useUpdateMechanicPricing();
  const createTowing = useCreateTowingPricing();
  const updateTowing = useUpdateTowingPricing();
  const createFuel = useCreateFuelPricing();
  const updateFuel = useUpdateFuelPricing();
  const createCommission = useCreateCommissionRule();
  const updateCommission = useUpdateCommissionRule();
  const updatePolicy = useUpdatePlatformPolicy();

  // Mechanic form state
  const [mechCode, setMechCode] = React.useState("");
  const [mechTitle, setMechTitle] = React.useState("");
  const [mechCategory, setMechCategory] = React.useState<VehicleCategory>("CAR");
  const [mechPrice, setMechPrice] = React.useState("");
  const [editingMech, setEditingMech] = React.useState<MechanicPricingRule | null>(null);

  // Towing form state
  const [towCategory, setTowCategory] = React.useState<VehicleCategory>("CAR");
  const [towTruckType, setTowTruckType] = React.useState<TowTruckType | "">("");
  const [towTitle, setTowTitle] = React.useState("");
  const [towBase, setTowBase] = React.useState("");
  const [towIncludedKm, setTowIncludedKm] = React.useState("");
  const [towPerKm, setTowPerKm] = React.useState("");
  const [towMin, setTowMin] = React.useState("");
  const [editingTowGroup, setEditingTowGroup] = React.useState<{
    ruleGroupId: string;
    versionNumber: number;
  } | null>(null);

  // Fuel form state
  const [fuelCategory, setFuelCategory] = React.useState<VehicleCategory | "">("");
  const [fuelTitle, setFuelTitle] = React.useState("");
  const [fuelFee, setFuelFee] = React.useState("");
  const [fuelNotes, setFuelNotes] = React.useState("");
  const [editingFuelGroup, setEditingFuelGroup] = React.useState<{
    ruleGroupId: string;
    versionNumber: number;
  } | null>(null);

  // Commission form state (no hardcoded percentage default)
  const [commType, setCommType] = React.useState<ServiceType>("MECHANIC_REPAIR");
  const [commPercent, setCommPercent] = React.useState("");
  const [commBasis, setCommBasis] = React.useState("");
  const [commNotes, setCommNotes] = React.useState("");
  const [editingCommGroup, setEditingCommGroup] = React.useState<{
    ruleGroupId: string;
    versionNumber: number;
  } | null>(null);

  // Policy draft map
  const [policyDrafts, setPolicyDrafts] = React.useState<Record<string, string>>({});

  async function handleSaveMechanic(event: React.FormEvent) {
    event.preventDefault();
    setBannerMessage(null);
    if (editingMech) {
      const updated = await updateMechanic.mutateAsync({
        ruleGroupId: editingMech.ruleGroupId,
        title: mechTitle.trim(),
        fixedPrice: Number(mechPrice),
        currency: "LKR",
        expectedVersionNumber: editingMech.versionNumber,
      });
      setEditingMech(null);
      setBannerMessage(`Published ${updated.serviceCode} v${updated.versionNumber}.`);
    } else {
      const created = await createMechanic.mutateAsync({
        serviceCode: mechCode.trim(),
        title: mechTitle.trim(),
        vehicleCategory: mechCategory,
        fixedPrice: Number(mechPrice),
        currency: "LKR",
      });
      setBannerMessage(`Created standard pricing rule ${created.serviceCode}.`);
    }
    setMechCode("");
    setMechTitle("");
    setMechPrice("");
  }

  async function handleSaveTowing(event: React.FormEvent) {
    event.preventDefault();
    setBannerMessage(null);
    if (editingTowGroup) {
      const updated = await updateTowing.mutateAsync({
        ruleGroupId: editingTowGroup.ruleGroupId,
        title: towTitle.trim(),
        baseCharge: Number(towBase),
        includedBaseKm: Number(towIncludedKm),
        perKmRate: Number(towPerKm),
        minimumCharge: Number(towMin),
        currency: "LKR",
        expectedVersionNumber: editingTowGroup.versionNumber,
      });
      setEditingTowGroup(null);
      setBannerMessage(`Published towing pricing v${updated.versionNumber}.`);
    } else {
      await createTowing.mutateAsync({
        vehicleCategory: towCategory,
        towTruckType: towTruckType || null,
        title: towTitle.trim(),
        baseCharge: Number(towBase),
        includedBaseKm: Number(towIncludedKm),
        perKmRate: Number(towPerKm),
        minimumCharge: Number(towMin),
        currency: "LKR",
      });
      setBannerMessage("Created towing pricing rule.");
    }
    setTowTitle("");
    setTowBase("");
    setTowIncludedKm("");
    setTowPerKm("");
    setTowMin("");
  }

  async function handleSaveFuel(event: React.FormEvent) {
    event.preventDefault();
    setBannerMessage(null);
    if (editingFuelGroup) {
      const updated = await updateFuel.mutateAsync({
        ruleGroupId: editingFuelGroup.ruleGroupId,
        title: fuelTitle.trim(),
        standardDeliveryFee: Number(fuelFee),
        currency: "LKR",
        notes: fuelNotes.trim() || undefined,
        expectedVersionNumber: editingFuelGroup.versionNumber,
      });
      setEditingFuelGroup(null);
      setBannerMessage(`Published fuel delivery fee v${updated.versionNumber}.`);
    } else {
      await createFuel.mutateAsync({
        vehicleCategory: fuelCategory || null,
        title: fuelTitle.trim(),
        standardDeliveryFee: Number(fuelFee),
        currency: "LKR",
        notes: fuelNotes.trim() || undefined,
      });
      setBannerMessage("Created fuel delivery fee rule.");
    }
    setFuelTitle("");
    setFuelFee("");
    setFuelNotes("");
  }

  async function handleSaveCommission(event: React.FormEvent) {
    event.preventDefault();
    setBannerMessage(null);
    if (editingCommGroup) {
      const updated = await updateCommission.mutateAsync({
        ruleGroupId: editingCommGroup.ruleGroupId,
        commissionPercentage: Number(commPercent),
        basisDescription: commBasis.trim(),
        notes: commNotes.trim() || undefined,
        expectedVersionNumber: editingCommGroup.versionNumber,
      });
      setEditingCommGroup(null);
      setBannerMessage(
        `Published ${updated.serviceType} commission rule v${updated.versionNumber}.`,
      );
    } else {
      await createCommission.mutateAsync({
        serviceType: commType,
        commissionPercentage: Number(commPercent),
        basisDescription: commBasis.trim(),
        notes: commNotes.trim() || undefined,
      });
      setBannerMessage("Created configurable platform commission rule.");
    }
    setCommPercent("");
    setCommBasis("");
    setCommNotes("");
  }

  const mutationError =
    createMechanic.error ??
    updateMechanic.error ??
    createTowing.error ??
    updateTowing.error ??
    createFuel.error ??
    updateFuel.error ??
    createCommission.error ??
    updateCommission.error ??
    updatePolicy.error;

  return (
    <AdminLayout
      title="Service-Specific Pricing, Commissions & Platform Policies"
      description="Maintain temporal versioned pricing models per service type and configurable operational policies. Previous versions remain immutable."
    >
      {bannerMessage ? (
        <Alert variant="success">
          <AlertTitle>Pricing / policy updated</AlertTitle>
          <AlertDescription>{bannerMessage}</AlertDescription>
        </Alert>
      ) : null}

      {mutationError ? (
        <Alert variant="destructive">
          <AlertTitle>Save failed</AlertTitle>
          <AlertDescription>{formatErrorMessage(mutationError)}</AlertDescription>
        </Alert>
      ) : null}

      <div
        className="flex flex-wrap gap-2 border-b pb-3"
        role="tablist"
        aria-label="Pricing sections"
      >
        {(
          [
            ["mechanic", "Mechanic Standard Pricing"],
            ["towing", "Towing Distance Rules"],
            ["fuel", "Fuel Delivery Fees"],
            ["commissions", "Platform Commissions"],
            ["policies", "Operational Policies"],
          ] as Array<[PricingTab, string]>
        ).map(([key, label]) => (
          <Button
            key={key}
            type="button"
            role="tab"
            aria-selected={activeTab === key}
            variant={activeTab === key ? "default" : "outline"}
            size="sm"
            onClick={() => setActiveTab(key)}
          >
            {label}
          </Button>
        ))}
      </div>

      {activeTab === "mechanic" ? (
        <div className="space-y-6">
          <Alert variant="info">
            <AlertTitle>Standard vs Non-Standard Mechanic Services</AlertTitle>
            <AlertDescription>
              Admin-defined fixed service prices apply to standard roadside tasks. Non-standard
              repairs require itemised quotations with explicit customer approval in later phases.
            </AlertDescription>
          </Alert>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                {editingMech
                  ? `Publish New Version for ${editingMech.serviceCode} (current v${editingMech.versionNumber})`
                  : "Create Standard Mechanic Pricing Rule"}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={(e) => void handleSaveMechanic(e)}
                className="grid gap-3 sm:grid-cols-4"
              >
                <div className="space-y-1.5">
                  <Label htmlFor="mech-code">Service Code</Label>
                  <Input
                    id="mech-code"
                    required
                    disabled={Boolean(editingMech)}
                    value={mechCode}
                    onChange={(e) => setMechCode(e.target.value)}
                    placeholder="JUMP_START"
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="mech-title">Service Title</Label>
                  <Input
                    id="mech-title"
                    required
                    value={mechTitle}
                    onChange={(e) => setMechTitle(e.target.value)}
                    placeholder="12V Battery Jump Start"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="mech-category">Vehicle Category</Label>
                  <Select
                    id="mech-category"
                    disabled={Boolean(editingMech)}
                    value={mechCategory}
                    onChange={(e) => setMechCategory(e.target.value as VehicleCategory)}
                  >
                    <option value="CAR">Car</option>
                    <option value="MOTORCYCLE">Motorcycle</option>
                    <option value="THREE_WHEELER">Three-Wheeler</option>
                    <option value="MINIVAN">Minivan</option>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="mech-price">Fixed Price (LKR)</Label>
                  <Input
                    id="mech-price"
                    required
                    type="number"
                    step="0.01"
                    min="0"
                    value={mechPrice}
                    onChange={(e) => setMechPrice(e.target.value)}
                    placeholder="2500.00"
                  />
                </div>
                <div className="flex items-end gap-2 sm:col-span-3">
                  <Button type="submit" size="sm">
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    {editingMech ? "Publish New Version" : "Save Standard Price"}
                  </Button>
                  {editingMech ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => {
                        setEditingMech(null);
                        setMechCode("");
                        setMechTitle("");
                        setMechPrice("");
                      }}
                    >
                      Cancel Edit
                    </Button>
                  ) : null}
                </div>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-muted/40 border-b text-xs uppercase">
                    <tr>
                      <th className="px-4 py-3">Service</th>
                      <th className="px-4 py-3">Vehicle Category</th>
                      <th className="px-4 py-3">Fixed Price</th>
                      <th className="px-4 py-3">Version</th>
                      <th className="px-4 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {!mechanicQuery.data || mechanicQuery.data.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="text-muted-foreground px-4 py-8 text-center">
                          No standard mechanic pricing rules configured yet.
                        </td>
                      </tr>
                    ) : (
                      mechanicQuery.data.map((rule) => (
                        <tr key={rule.id}>
                          <td className="px-4 py-3">
                            <p className="font-medium">{rule.title}</p>
                            <p className="text-muted-foreground font-mono text-xs">
                              {rule.serviceCode}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-xs">{rule.vehicleCategory}</td>
                          <td className="px-4 py-3 font-medium">
                            {formatCurrency(rule.fixedPrice, rule.currency)}
                          </td>
                          <td className="px-4 py-3">
                            <Badge variant="success">v{rule.versionNumber}</Badge>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <div className="flex justify-end gap-2">
                              <Button
                                size="sm"
                                variant="outline"
                                onClick={() => setHistoryRuleGroupId(rule.ruleGroupId)}
                              >
                                <History className="h-3.5 w-3.5" aria-hidden="true" />
                                History
                              </Button>
                              <Button
                                size="sm"
                                onClick={() => {
                                  setEditingMech(rule);
                                  setMechCode(rule.serviceCode);
                                  setMechTitle(rule.title);
                                  setMechCategory(rule.vehicleCategory);
                                  setMechPrice(String(rule.fixedPrice));
                                }}
                              >
                                New Version
                              </Button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {activeTab === "towing" ? (
        <div className="space-y-6">
          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                {editingTowGroup
                  ? `Publish New Version (current v${editingTowGroup.versionNumber})`
                  : "Create Towing Distance Pricing Rule"}
              </CardTitle>
              <CardDescription>
                Formula: base charge for included km, plus per-km rate beyond included km, floored
                by minimum charge.
              </CardDescription>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={(e) => void handleSaveTowing(e)}
                className="grid gap-3 sm:grid-cols-3"
              >
                <div className="space-y-1.5">
                  <Label htmlFor="tow-title">Rule Title</Label>
                  <Input
                    id="tow-title"
                    required
                    value={towTitle}
                    onChange={(e) => setTowTitle(e.target.value)}
                    placeholder="Car Flatbed Tow"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="tow-cat">Vehicle Category</Label>
                  <Select
                    id="tow-cat"
                    disabled={Boolean(editingTowGroup)}
                    value={towCategory}
                    onChange={(e) => setTowCategory(e.target.value as VehicleCategory)}
                  >
                    <option value="CAR">Car</option>
                    <option value="MOTORCYCLE">Motorcycle</option>
                    <option value="THREE_WHEELER">Three-Wheeler</option>
                    <option value="MINIVAN">Minivan</option>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="tow-truck">Truck Type (optional)</Label>
                  <Select
                    id="tow-truck"
                    disabled={Boolean(editingTowGroup)}
                    value={towTruckType}
                    onChange={(e) => setTowTruckType(e.target.value as TowTruckType | "")}
                  >
                    <option value="">Default (All Truck Types)</option>
                    <option value="FLATBED">Flatbed</option>
                    <option value="WHEEL_LIFT">Wheel Lift</option>
                    <option value="INTEGRATED">Integrated</option>
                    <option value="HEAVY_RECOVERY">Heavy Recovery</option>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="tow-base">Base Charge (LKR)</Label>
                  <Input
                    id="tow-base"
                    required
                    type="number"
                    step="0.01"
                    min="0"
                    value={towBase}
                    onChange={(e) => setTowBase(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="tow-inc-km">Included Base km</Label>
                  <Input
                    id="tow-inc-km"
                    required
                    type="number"
                    step="0.01"
                    min="0"
                    value={towIncludedKm}
                    onChange={(e) => setTowIncludedKm(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="tow-per-km">Per-km Rate (LKR)</Label>
                  <Input
                    id="tow-per-km"
                    required
                    type="number"
                    step="0.01"
                    min="0"
                    value={towPerKm}
                    onChange={(e) => setTowPerKm(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="tow-min">Minimum Charge (LKR)</Label>
                  <Input
                    id="tow-min"
                    required
                    type="number"
                    step="0.01"
                    min="0"
                    value={towMin}
                    onChange={(e) => setTowMin(e.target.value)}
                  />
                </div>
                <div className="flex items-end gap-2 sm:col-span-2">
                  <Button type="submit" size="sm">
                    {editingTowGroup ? "Publish New Version" : "Save Towing Rule"}
                  </Button>
                  {editingTowGroup ? (
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => setEditingTowGroup(null)}
                    >
                      Cancel Edit
                    </Button>
                  ) : null}
                </div>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-muted/40 border-b text-xs uppercase">
                    <tr>
                      <th className="px-4 py-3">Title & Scope</th>
                      <th className="px-4 py-3">Base / Included km</th>
                      <th className="px-4 py-3">Per km Rate</th>
                      <th className="px-4 py-3">Minimum Charge</th>
                      <th className="px-4 py-3">Version</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {!towingQuery.data || towingQuery.data.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="text-muted-foreground px-4 py-8 text-center">
                          No towing distance pricing rules configured yet.
                        </td>
                      </tr>
                    ) : (
                      towingQuery.data.map((rule) => (
                        <tr key={rule.id}>
                          <td className="px-4 py-3">
                            <p className="font-medium">{rule.title}</p>
                            <p className="text-muted-foreground text-xs">
                              {rule.vehicleCategory} • {rule.towTruckType ?? "DEFAULT"}
                            </p>
                          </td>
                          <td className="px-4 py-3 text-xs">
                            {formatCurrency(rule.baseCharge, rule.currency)} ({rule.includedBaseKm}{" "}
                            km)
                          </td>
                          <td className="px-4 py-3 text-xs">
                            {formatCurrency(rule.perKmRate, rule.currency)}/km
                          </td>
                          <td className="px-4 py-3 text-xs">
                            {formatCurrency(rule.minimumCharge, rule.currency)}
                          </td>
                          <td className="px-4 py-3">
                            <Badge variant="success">v{rule.versionNumber}</Badge>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <Button
                              size="sm"
                              onClick={() => {
                                setEditingTowGroup({
                                  ruleGroupId: rule.ruleGroupId,
                                  versionNumber: rule.versionNumber,
                                });
                                setTowCategory(rule.vehicleCategory);
                                setTowTruckType(rule.towTruckType ?? "");
                                setTowTitle(rule.title);
                                setTowBase(String(rule.baseCharge));
                                setTowIncludedKm(String(rule.includedBaseKm));
                                setTowPerKm(String(rule.perKmRate));
                                setTowMin(String(rule.minimumCharge));
                              }}
                            >
                              New Version
                            </Button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {activeTab === "fuel" ? (
        <div className="space-y-6">
          <Alert variant="info">
            <AlertTitle>Actual Fuel Cost vs Standard Delivery Fee</AlertTitle>
            <AlertDescription>
              Customer fuel orders bill actual fuel cost at pump price separately from this
              admin-defined standard delivery service charge.
            </AlertDescription>
          </Alert>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                {editingFuelGroup
                  ? `Publish New Version (current v${editingFuelGroup.versionNumber})`
                  : "Create Fuel Delivery Standard Fee Rule"}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={(e) => void handleSaveFuel(e)} className="grid gap-3 sm:grid-cols-3">
                <div className="space-y-1.5">
                  <Label htmlFor="fuel-title">Rule Title</Label>
                  <Input
                    id="fuel-title"
                    required
                    value={fuelTitle}
                    onChange={(e) => setFuelTitle(e.target.value)}
                    placeholder="Emergency Fuel Delivery Fee"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="fuel-cat">Vehicle Scope (optional)</Label>
                  <Select
                    id="fuel-cat"
                    disabled={Boolean(editingFuelGroup)}
                    value={fuelCategory}
                    onChange={(e) => setFuelCategory(e.target.value as VehicleCategory | "")}
                  >
                    <option value="">All Vehicles (Default)</option>
                    <option value="MOTORCYCLE">Motorcycle</option>
                    <option value="THREE_WHEELER">Three-Wheeler</option>
                    <option value="CAR">Car</option>
                    <option value="MINIVAN">Minivan</option>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="fuel-fee">Standard Delivery Fee (LKR)</Label>
                  <Input
                    id="fuel-fee"
                    required
                    type="number"
                    step="0.01"
                    min="0"
                    value={fuelFee}
                    onChange={(e) => setFuelFee(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="fuel-notes">Notes (optional)</Label>
                  <Input
                    id="fuel-notes"
                    value={fuelNotes}
                    onChange={(e) => setFuelNotes(e.target.value)}
                  />
                </div>
                <div className="flex items-end gap-2">
                  <Button type="submit" size="sm">
                    {editingFuelGroup ? "Publish New Version" : "Save Fuel Fee Rule"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-muted/40 border-b text-xs uppercase">
                    <tr>
                      <th className="px-4 py-3">Rule</th>
                      <th className="px-4 py-3">Scope</th>
                      <th className="px-4 py-3">Delivery Fee</th>
                      <th className="px-4 py-3">Version</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {!fuelQuery.data || fuelQuery.data.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="text-muted-foreground px-4 py-8 text-center">
                          No fuel delivery fee rules configured yet.
                        </td>
                      </tr>
                    ) : (
                      fuelQuery.data.map((rule) => (
                        <tr key={rule.id}>
                          <td className="px-4 py-3 font-medium">{rule.title}</td>
                          <td className="px-4 py-3 text-xs">
                            {rule.vehicleCategory ?? "ALL VEHICLES"}
                          </td>
                          <td className="px-4 py-3 font-medium">
                            {formatCurrency(rule.standardDeliveryFee, rule.currency)}
                          </td>
                          <td className="px-4 py-3">
                            <Badge variant="success">v{rule.versionNumber}</Badge>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <Button
                              size="sm"
                              onClick={() => {
                                setEditingFuelGroup({
                                  ruleGroupId: rule.ruleGroupId,
                                  versionNumber: rule.versionNumber,
                                });
                                setFuelCategory(rule.vehicleCategory ?? "");
                                setFuelTitle(rule.title);
                                setFuelFee(String(rule.standardDeliveryFee));
                                setFuelNotes(rule.notes ?? "");
                              }}
                            >
                              New Version
                            </Button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {activeTab === "commissions" ? (
        <div className="space-y-6">
          <Alert variant="info">
            <AlertTitle>Configurable Commission Percentages & Deferred Settlement</AlertTitle>
            <AlertDescription>
              Commission percentages are configured explicitly per service type with no hardcoded
              defaults. For fuel delivery, keep fuel purchase cost separate from the delivery
              service fee; full settlement calculations execute in Phase 10.
            </AlertDescription>
          </Alert>

          <Card>
            <CardHeader>
              <CardTitle className="text-base">
                {editingCommGroup
                  ? `Publish New Commission Version (current v${editingCommGroup.versionNumber})`
                  : "Create Configurable Platform Commission Rule"}
              </CardTitle>
            </CardHeader>
            <CardContent>
              <form
                onSubmit={(e) => void handleSaveCommission(e)}
                className="grid gap-3 sm:grid-cols-3"
              >
                <div className="space-y-1.5">
                  <Label htmlFor="comm-service">Service Type</Label>
                  <Select
                    id="comm-service"
                    disabled={Boolean(editingCommGroup)}
                    value={commType}
                    onChange={(e) => setCommType(e.target.value as ServiceType)}
                  >
                    <option value="MECHANIC_REPAIR">Mechanic Repair</option>
                    <option value="TOWING">Towing</option>
                    <option value="FUEL_DELIVERY">Fuel Delivery</option>
                  </Select>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="comm-percent">Commission % (0–100)</Label>
                  <Input
                    id="comm-percent"
                    required
                    type="number"
                    step="0.01"
                    min="0"
                    max="100"
                    value={commPercent}
                    onChange={(e) => setCommPercent(e.target.value)}
                    placeholder="Enter explicit percentage"
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="comm-basis">Basis Description</Label>
                  <Input
                    id="comm-basis"
                    required
                    value={commBasis}
                    onChange={(e) => setCommBasis(e.target.value)}
                    placeholder="e.g. Delivery service charge only (excludes actual fuel cost)"
                  />
                </div>
                <div className="space-y-1.5 sm:col-span-2">
                  <Label htmlFor="comm-notes">Governance Notes (optional)</Label>
                  <Textarea
                    id="comm-notes"
                    value={commNotes}
                    onChange={(e) => setCommNotes(e.target.value)}
                  />
                </div>
                <div className="flex items-end gap-2">
                  <Button type="submit" size="sm">
                    {editingCommGroup ? "Publish New Version" : "Save Commission Rule"}
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <Card>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-sm">
                  <thead className="bg-muted/40 border-b text-xs uppercase">
                    <tr>
                      <th className="px-4 py-3">Service Type</th>
                      <th className="px-4 py-3">Commission %</th>
                      <th className="px-4 py-3">Calculation Basis Description</th>
                      <th className="px-4 py-3">Version</th>
                      <th className="px-4 py-3 text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y">
                    {!commissionQuery.data || commissionQuery.data.length === 0 ? (
                      <tr>
                        <td colSpan={5} className="text-muted-foreground px-4 py-8 text-center">
                          No commission rules configured yet. Add an explicit percentage rule above.
                        </td>
                      </tr>
                    ) : (
                      commissionQuery.data.map((rule) => (
                        <tr key={rule.id}>
                          <td className="px-4 py-3 font-medium">
                            {rule.serviceType.replaceAll("_", " ")}
                          </td>
                          <td className="px-4 py-3 font-semibold">{rule.commissionPercentage}%</td>
                          <td className="px-4 py-3 text-xs">{rule.basisDescription}</td>
                          <td className="px-4 py-3">
                            <Badge variant="success">v{rule.versionNumber}</Badge>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <Button
                              size="sm"
                              onClick={() => {
                                setEditingCommGroup({
                                  ruleGroupId: rule.ruleGroupId,
                                  versionNumber: rule.versionNumber,
                                });
                                setCommType(rule.serviceType);
                                setCommPercent(String(rule.commissionPercentage));
                                setCommBasis(rule.basisDescription);
                                setCommNotes(rule.notes ?? "");
                              }}
                            >
                              New Version
                            </Button>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>
      ) : null}

      {activeTab === "policies" ? (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2 text-base">
              <Settings2 className="h-4 w-4 text-slate-600" aria-hidden="true" />
              Configurable Operational Platform Policies
            </CardTitle>
            <CardDescription>
              Proposed initial configurable limits (such as emergency fuel quantity limits) are
              stored in PostgreSQL rather than hardcoded and remain editable by administrators.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            {policyQuery.data?.map((policy) => (
              <div
                key={policy.policyKey}
                className="flex flex-wrap items-end justify-between gap-4 rounded-lg border p-4"
              >
                <div className="max-w-xl space-y-1">
                  <p className="font-mono text-sm font-semibold">{policy.policyKey}</p>
                  <p className="text-muted-foreground text-xs">{policy.description}</p>
                  <p className="text-muted-foreground text-[11px]">
                    Type: {policy.valueType} {policy.unit ? `(${policy.unit})` : ""} • Updated{" "}
                    {formatDateTime(policy.updatedAt)}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <Input
                    aria-label={`Value for ${policy.policyKey}`}
                    className="w-28"
                    value={policyDrafts[policy.policyKey] ?? policy.policyValue}
                    onChange={(e) =>
                      setPolicyDrafts((prev) => ({
                        ...prev,
                        [policy.policyKey]: e.target.value,
                      }))
                    }
                  />
                  <Button
                    size="sm"
                    disabled={updatePolicy.isPending}
                    onClick={() => {
                      setBannerMessage(null);
                      void updatePolicy
                        .mutateAsync({
                          policyKey: policy.policyKey,
                          policyValue: policyDrafts[policy.policyKey] ?? policy.policyValue,
                          version: policy.version,
                        })
                        .then((saved) =>
                          setBannerMessage(
                            `Updated ${saved.policyKey} to ${saved.policyValue}${saved.unit ? ` ${saved.unit}` : ""}.`,
                          ),
                        );
                    }}
                  >
                    Save Policy
                  </Button>
                </div>
              </div>
            ))}
          </CardContent>
        </Card>
      ) : null}

      <Modal
        open={Boolean(historyRuleGroupId)}
        title="Mechanic Pricing Version History"
        description="Immutable effective-dated pricing history preserved for past and future service calculations."
        onClose={() => setHistoryRuleGroupId(null)}
      >
        <div className="space-y-2 text-sm">
          {mechanicHistoryQuery.data?.map((version) => (
            <div
              key={version.id}
              className="flex items-center justify-between rounded-lg border p-3"
            >
              <div>
                <p className="font-medium">
                  v{version.versionNumber} — {formatCurrency(version.fixedPrice, version.currency)}
                </p>
                <p className="text-muted-foreground text-xs">
                  Effective {formatDateTime(version.effectiveFrom)}
                  {version.effectiveTo ? ` → ${formatDateTime(version.effectiveTo)}` : ""}
                </p>
              </div>
              <Badge variant={version.current ? "success" : "outline"}>
                {version.current ? "Current" : "Historical"}
              </Badge>
            </div>
          ))}
        </div>
      </Modal>
    </AdminLayout>
  );
}
