import React from "react";
import { Plus } from "lucide-react";
import { Alert, AlertDescription, AlertTitle } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import { Spinner } from "@/components/ui/spinner";
import type { VehicleCategory } from "@/features/auth/types";
import {
  useAdminSpareParts,
  useAdminVehicleBrands,
  useCreateSparePart,
  useToggleSparePartActive,
} from "../admin-api";
import type { PartGrade, SparePartCategory, SparePartUnit } from "../types";
import { AdminLayout } from "../components/admin-layout";
import { formatCurrency, formatErrorMessage } from "../admin-utils";

export function AdminSparePartsPage() {
  const [query, setQuery] = React.useState("");
  const [category, setCategory] = React.useState<SparePartCategory | "">("");
  const [vehicleCategory, setVehicleCategory] = React.useState<VehicleCategory | "">("");
  const [page, setPage] = React.useState(0);
  const [bannerMessage, setBannerMessage] = React.useState<string | null>(null);

  const [partCode, setPartCode] = React.useState("");
  const [partName, setPartName] = React.useState("");
  const [formCategory, setFormCategory] = React.useState<SparePartCategory>("BATTERY");
  const [formVehicleCategory, setFormVehicleCategory] = React.useState<VehicleCategory>("CAR");
  const [brandId, setBrandId] = React.useState("");
  const [unit, setUnit] = React.useState<SparePartUnit>("PIECE");
  const [partGrade, setPartGrade] = React.useState<PartGrade>("BOTH");
  const [minPrice, setMinPrice] = React.useState("");
  const [maxPrice, setMaxPrice] = React.useState("");

  const partsQuery = useAdminSpareParts({ query, category, vehicleCategory, page });
  const brandsQuery = useAdminVehicleBrands({ active: "true" });
  const createPart = useCreateSparePart();
  const togglePart = useToggleSparePartActive();

  async function handleCreatePart(event: React.FormEvent) {
    event.preventDefault();
    setBannerMessage(null);
    const created = await createPart.mutateAsync({
      partCode: partCode.trim(),
      partName: partName.trim(),
      category: formCategory,
      vehicleCategory: formVehicleCategory,
      brandId: brandId || null,
      unit,
      partGrade,
      minIndicativePrice: Number(minPrice),
      maxIndicativePrice: Number(maxPrice),
      currency: "LKR",
    });
    setPartCode("");
    setPartName("");
    setMinPrice("");
    setMaxPrice("");
    setBannerMessage(`Added indicative spare-part reference ${created.partCode}.`);
  }

  return (
    <AdminLayout
      title="Spare-Parts Reference Price Catalogue"
      description="Maintain indicative market minimum and maximum reference prices by part category, vehicle category, and brand."
    >
      <Alert variant="warning">
        <AlertTitle>Indicative Reference Prices Only</AlertTitle>
        <AlertDescription>
          {partsQuery.data?.indicativeNotice ??
            "Prices recorded here are indicative customer and AI reference ranges, not guaranteed selling prices or fixed merchant quotes."}
        </AlertDescription>
      </Alert>

      {bannerMessage ? (
        <Alert variant="success">
          <AlertTitle>Catalogue updated</AlertTitle>
          <AlertDescription>{bannerMessage}</AlertDescription>
        </Alert>
      ) : null}

      {createPart.error || togglePart.error ? (
        <Alert variant="destructive">
          <AlertTitle>Action failed</AlertTitle>
          <AlertDescription>
            {formatErrorMessage(createPart.error ?? togglePart.error)}
          </AlertDescription>
        </Alert>
      ) : null}

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Add Indicative Spare-Part Entry</CardTitle>
          <CardDescription>
            All ranges are stored strictly as indicative reference pricing
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={(e) => void handleCreatePart(e)} className="grid gap-3 sm:grid-cols-4">
            <div className="space-y-1.5">
              <Label htmlFor="part-code">Part Code</Label>
              <Input
                id="part-code"
                required
                value={partCode}
                onChange={(e) => setPartCode(e.target.value)}
                placeholder="BAT_12V_45AH"
              />
            </div>
            <div className="space-y-1.5 sm:col-span-2">
              <Label htmlFor="part-name">Part Name</Label>
              <Input
                id="part-name"
                required
                value={partName}
                onChange={(e) => setPartName(e.target.value)}
                placeholder="12V 45Ah Maintenance-Free Battery"
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="part-category">Part Category</Label>
              <Select
                id="part-category"
                value={formCategory}
                onChange={(e) => setFormCategory(e.target.value as SparePartCategory)}
              >
                <option value="BATTERY">Battery</option>
                <option value="TYRE">Tyre</option>
                <option value="BRAKE">Brake</option>
                <option value="IGNITION">Ignition</option>
                <option value="FLUID_FILTER">Fluid & Filter</option>
                <option value="BELT_HOSE">Belt & Hose</option>
                <option value="ELECTRICAL">Electrical</option>
                <option value="OTHER">Other</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="part-vehicle">Vehicle Category</Label>
              <Select
                id="part-vehicle"
                value={formVehicleCategory}
                onChange={(e) => setFormVehicleCategory(e.target.value as VehicleCategory)}
              >
                <option value="CAR">Car</option>
                <option value="MOTORCYCLE">Motorcycle</option>
                <option value="THREE_WHEELER">Three-Wheeler</option>
                <option value="MINIVAN">Minivan</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="part-brand">Brand (optional)</Label>
              <Select id="part-brand" value={brandId} onChange={(e) => setBrandId(e.target.value)}>
                <option value="">Generic / All Brands</option>
                {brandsQuery.data?.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="part-unit">Unit</Label>
              <Select
                id="part-unit"
                value={unit}
                onChange={(e) => setUnit(e.target.value as SparePartUnit)}
              >
                <option value="PIECE">Piece</option>
                <option value="SET">Set</option>
                <option value="LITRE">Litre</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="part-grade">Grade</Label>
              <Select
                id="part-grade"
                value={partGrade}
                onChange={(e) => setPartGrade(e.target.value as PartGrade)}
              >
                <option value="BOTH">OEM & Aftermarket</option>
                <option value="OEM">OEM</option>
                <option value="AFTERMARKET">Aftermarket</option>
              </Select>
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="part-min">Min Indicative (LKR)</Label>
              <Input
                id="part-min"
                required
                type="number"
                step="0.01"
                min="0"
                value={minPrice}
                onChange={(e) => setMinPrice(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="part-max">Max Indicative (LKR)</Label>
              <Input
                id="part-max"
                required
                type="number"
                step="0.01"
                min="0"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
              />
            </div>
            <div className="flex items-end sm:col-span-2">
              <Button type="submit" size="sm" disabled={createPart.isPending}>
                <Plus className="h-4 w-4" aria-hidden="true" />
                {createPart.isPending ? "Saving..." : "Add Reference Part"}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
          <CardTitle className="text-base">Reference Parts List</CardTitle>
          <div className="flex flex-wrap gap-2">
            <Input
              aria-label="Search spare parts"
              className="w-48"
              placeholder="Search code or name..."
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setPage(0);
              }}
            />
            <Select
              aria-label="Filter spare parts by category"
              value={category}
              onChange={(e) => {
                setCategory(e.target.value as SparePartCategory | "");
                setPage(0);
              }}
            >
              <option value="">All Categories</option>
              <option value="BATTERY">Battery</option>
              <option value="TYRE">Tyre</option>
              <option value="BRAKE">Brake</option>
              <option value="IGNITION">Ignition</option>
              <option value="FLUID_FILTER">Fluid & Filter</option>
              <option value="BELT_HOSE">Belt & Hose</option>
              <option value="ELECTRICAL">Electrical</option>
              <option value="OTHER">Other</option>
            </Select>
            <Select
              aria-label="Filter spare parts by vehicle category"
              value={vehicleCategory}
              onChange={(e) => {
                setVehicleCategory(e.target.value as VehicleCategory | "");
                setPage(0);
              }}
            >
              <option value="">All Vehicles</option>
              <option value="CAR">Car</option>
              <option value="MOTORCYCLE">Motorcycle</option>
              <option value="THREE_WHEELER">Three-Wheeler</option>
              <option value="MINIVAN">Minivan</option>
            </Select>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          {partsQuery.isLoading ? (
            <div className="p-6">
              <Spinner label="Loading spare parts" />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-muted/40 border-b text-xs uppercase">
                  <tr>
                    <th className="px-4 py-3">Part</th>
                    <th className="px-4 py-3">Scope</th>
                    <th className="px-4 py-3">Indicative Range</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {!partsQuery.data || partsQuery.data.items.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="text-muted-foreground px-4 py-8 text-center">
                        No spare-part reference entries recorded yet.
                      </td>
                    </tr>
                  ) : (
                    partsQuery.data.items.map((part) => (
                      <tr key={part.id}>
                        <td className="px-4 py-3">
                          <p className="font-medium">{part.partName}</p>
                          <p className="text-muted-foreground font-mono text-xs">
                            {part.partCode} • {part.category}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-xs">
                          <p>{part.vehicleCategory}</p>
                          <p className="text-muted-foreground">
                            {part.brandName ?? "Generic"} • {part.partGrade}
                          </p>
                        </td>
                        <td className="px-4 py-3 text-xs">
                          <p className="font-medium">
                            {formatCurrency(part.minIndicativePrice, part.currency)} –{" "}
                            {formatCurrency(part.maxIndicativePrice, part.currency)} / {part.unit}
                          </p>
                          <Badge variant="warning" className="mt-1 text-[10px]">
                            Indicative Only
                          </Badge>
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant={part.active ? "success" : "outline"}>
                            {part.active ? "Active" : "Inactive"}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              void togglePart.mutateAsync({
                                partId: part.id,
                                active: !part.active,
                                version: part.version,
                              })
                            }
                          >
                            {part.active ? "Deactivate" : "Activate"}
                          </Button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          )}
        </CardContent>
      </Card>
    </AdminLayout>
  );
}
