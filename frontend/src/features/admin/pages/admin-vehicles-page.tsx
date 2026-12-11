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
  useAdminVehicleBrands,
  useAdminVehicleModels,
  useCreateVehicleBrand,
  useCreateVehicleModel,
  useToggleVehicleBrandActive,
  useToggleVehicleModelActive,
} from "../admin-api";
import { AdminLayout } from "../components/admin-layout";
import { formatErrorMessage } from "../admin-utils";

export function AdminVehiclesPage() {
  const [brandName, setBrandName] = React.useState("");
  const [countryOfOrigin, setCountryOfOrigin] = React.useState("");
  const [modelBrandId, setModelBrandId] = React.useState("");
  const [modelName, setModelName] = React.useState("");
  const [modelCategory, setModelCategory] = React.useState<VehicleCategory>("CAR");
  const [yearFrom, setYearFrom] = React.useState("");
  const [yearTo, setYearTo] = React.useState("");
  const [filterBrandId, setFilterBrandId] = React.useState("");
  const [filterCategory, setFilterCategory] = React.useState<VehicleCategory | "">("");
  const [bannerMessage, setBannerMessage] = React.useState<string | null>(null);

  const brandsQuery = useAdminVehicleBrands();
  const modelsQuery = useAdminVehicleModels({
    brandId: filterBrandId || undefined,
    category: filterCategory,
  });
  const createBrand = useCreateVehicleBrand();
  const toggleBrand = useToggleVehicleBrandActive();
  const createModel = useCreateVehicleModel();
  const toggleModel = useToggleVehicleModelActive();

  async function handleCreateBrand(event: React.FormEvent) {
    event.preventDefault();
    setBannerMessage(null);
    const created = await createBrand.mutateAsync({
      name: brandName.trim(),
      countryOfOrigin: countryOfOrigin.trim() || undefined,
    });
    setBrandName("");
    setCountryOfOrigin("");
    setModelBrandId(created.id);
    setBannerMessage(`Created vehicle brand ${created.name}.`);
  }

  async function handleCreateModel(event: React.FormEvent) {
    event.preventDefault();
    if (!modelBrandId) return;
    setBannerMessage(null);
    const created = await createModel.mutateAsync({
      brandId: modelBrandId,
      name: modelName.trim(),
      vehicleCategory: modelCategory,
      yearFrom: yearFrom ? Number(yearFrom) : null,
      yearTo: yearTo ? Number(yearTo) : null,
    });
    setModelName("");
    setYearFrom("");
    setYearTo("");
    setBannerMessage(`Added vehicle model ${created.brandName} ${created.name}.`);
  }

  const anyError = createBrand.error ?? toggleBrand.error ?? createModel.error ?? toggleModel.error;

  return (
    <AdminLayout
      title="Vehicle Brands & Models Catalogue"
      description="Manage reference makes and vehicle models across motorcycles, three-wheelers, cars, and minivans. Inactive entries are preserved for historical integrity."
    >
      {bannerMessage ? (
        <Alert variant="success">
          <AlertTitle>Catalogue updated</AlertTitle>
          <AlertDescription>{bannerMessage}</AlertDescription>
        </Alert>
      ) : null}

      {anyError ? (
        <Alert variant="destructive">
          <AlertTitle>Unable to save vehicle change</AlertTitle>
          <AlertDescription>{formatErrorMessage(anyError)}</AlertDescription>
        </Alert>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="text-base">Add Vehicle Brand</CardTitle>
            <CardDescription>Register a manufacturer make in the reference list</CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={(e) => void handleCreateBrand(e)} className="grid gap-3 sm:grid-cols-3">
              <div className="space-y-1.5 sm:col-span-2">
                <Label htmlFor="brand-name">Brand Name</Label>
                <Input
                  id="brand-name"
                  required
                  value={brandName}
                  onChange={(e) => setBrandName(e.target.value)}
                  placeholder="e.g. Toyota"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="brand-country">Country</Label>
                <Input
                  id="brand-country"
                  value={countryOfOrigin}
                  onChange={(e) => setCountryOfOrigin(e.target.value)}
                  placeholder="Japan"
                />
              </div>
              <div className="sm:col-span-3">
                <Button type="submit" size="sm" disabled={createBrand.isPending}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  {createBrand.isPending ? "Saving..." : "Add Brand"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>

        <Card>
          <CardHeader>
            <CardTitle className="text-base">Add Vehicle Model</CardTitle>
            <CardDescription>
              Link a vehicle model to an approved category and brand
            </CardDescription>
          </CardHeader>
          <CardContent>
            <form onSubmit={(e) => void handleCreateModel(e)} className="grid gap-3 sm:grid-cols-2">
              <div className="space-y-1.5">
                <Label htmlFor="model-brand">Brand</Label>
                <Select
                  id="model-brand"
                  required
                  value={modelBrandId}
                  onChange={(e) => setModelBrandId(e.target.value)}
                >
                  <option value="">Select brand...</option>
                  {brandsQuery.data?.map((brand) => (
                    <option key={brand.id} value={brand.id}>
                      {brand.name}
                    </option>
                  ))}
                </Select>
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="model-name">Model Name</Label>
                <Input
                  id="model-name"
                  required
                  value={modelName}
                  onChange={(e) => setModelName(e.target.value)}
                  placeholder="e.g. Corolla Axio"
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="model-category">Vehicle Category</Label>
                <Select
                  id="model-category"
                  value={modelCategory}
                  onChange={(e) => setModelCategory(e.target.value as VehicleCategory)}
                >
                  <option value="CAR">Car</option>
                  <option value="MOTORCYCLE">Motorcycle</option>
                  <option value="THREE_WHEELER">Three-Wheeler</option>
                  <option value="MINIVAN">Minivan</option>
                </Select>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <div className="space-y-1.5">
                  <Label htmlFor="model-year-from">Year From</Label>
                  <Input
                    id="model-year-from"
                    type="number"
                    min={1950}
                    max={2100}
                    value={yearFrom}
                    onChange={(e) => setYearFrom(e.target.value)}
                  />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="model-year-to">Year To</Label>
                  <Input
                    id="model-year-to"
                    type="number"
                    min={1950}
                    max={2100}
                    value={yearTo}
                    onChange={(e) => setYearTo(e.target.value)}
                  />
                </div>
              </div>
              <div className="sm:col-span-2">
                <Button type="submit" size="sm" disabled={createModel.isPending}>
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  {createModel.isPending ? "Saving..." : "Add Model"}
                </Button>
              </div>
            </form>
          </CardContent>
        </Card>
      </div>

      <div className="grid gap-6 lg:grid-cols-5">
        <Card className="lg:col-span-2">
          <CardHeader>
            <CardTitle className="text-base">Brands ({brandsQuery.data?.length ?? 0})</CardTitle>
          </CardHeader>
          <CardContent>
            {brandsQuery.isLoading ? (
              <Spinner label="Loading brands" />
            ) : !brandsQuery.data || brandsQuery.data.length === 0 ? (
              <p className="text-muted-foreground text-sm">No vehicle brands registered yet.</p>
            ) : (
              <div className="divide-y text-sm">
                {brandsQuery.data.map((brand) => (
                  <div key={brand.id} className="flex items-center justify-between gap-2 py-2.5">
                    <div>
                      <p className="font-medium">{brand.name}</p>
                      <p className="text-muted-foreground text-xs">
                        {brand.countryOfOrigin ?? "Unspecified origin"}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <Badge variant={brand.active ? "success" : "outline"}>
                        {brand.active ? "Active" : "Inactive"}
                      </Badge>
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          void toggleBrand.mutateAsync({
                            brandId: brand.id,
                            active: !brand.active,
                            version: brand.version,
                          })
                        }
                      >
                        {brand.active ? "Deactivate" : "Activate"}
                      </Button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        <Card className="lg:col-span-3">
          <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3">
            <CardTitle className="text-base">Models</CardTitle>
            <div className="flex flex-wrap gap-2">
              <Select
                aria-label="Filter models by brand"
                value={filterBrandId}
                onChange={(e) => setFilterBrandId(e.target.value)}
              >
                <option value="">All Brands</option>
                {brandsQuery.data?.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </Select>
              <Select
                aria-label="Filter models by category"
                value={filterCategory}
                onChange={(e) => setFilterCategory(e.target.value as VehicleCategory | "")}
              >
                <option value="">All Categories</option>
                <option value="CAR">Car</option>
                <option value="MOTORCYCLE">Motorcycle</option>
                <option value="THREE_WHEELER">Three-Wheeler</option>
                <option value="MINIVAN">Minivan</option>
              </Select>
            </div>
          </CardHeader>
          <CardContent className="p-0">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-sm">
                <thead className="bg-muted/40 border-b text-xs uppercase">
                  <tr>
                    <th className="px-4 py-3">Brand & Model</th>
                    <th className="px-4 py-3">Category</th>
                    <th className="px-4 py-3">Years</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y">
                  {modelsQuery.data?.content.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="text-muted-foreground px-4 py-8 text-center">
                        No vehicle models recorded yet.
                      </td>
                    </tr>
                  ) : (
                    modelsQuery.data?.content.map((model) => (
                      <tr key={model.id}>
                        <td className="px-4 py-3">
                          <span className="font-medium">{model.brandName}</span> {model.name}
                        </td>
                        <td className="px-4 py-3 text-xs">{model.vehicleCategory}</td>
                        <td className="px-4 py-3 text-xs">
                          {model.yearFrom ?? "?"} – {model.yearTo ?? "present"}
                        </td>
                        <td className="px-4 py-3">
                          <Badge variant={model.active ? "success" : "outline"}>
                            {model.active ? "Active" : "Inactive"}
                          </Badge>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() =>
                              void toggleModel.mutateAsync({
                                modelId: model.id,
                                active: !model.active,
                                version: model.version,
                              })
                            }
                          >
                            {model.active ? "Deactivate" : "Activate"}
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
    </AdminLayout>
  );
}
