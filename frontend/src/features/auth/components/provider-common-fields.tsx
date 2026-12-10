import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select } from "@/components/ui/select";
import type { PreferredLanguage, VehicleCategory } from "../types";
import type { ProviderCommonFormState } from "./provider-common-utils";

const VEHICLE_OPTIONS: { value: VehicleCategory; label: string }[] = [
  { value: "MOTORCYCLE", label: "Motorcycles" },
  { value: "THREE_WHEELER", label: "Three-Wheelers" },
  { value: "CAR", label: "Cars" },
  { value: "MINIVAN", label: "Minivans" },
];

interface ProviderCommonFieldsProps {
  value: ProviderCommonFormState;
  onChange: (next: ProviderCommonFormState) => void;
  fieldErrors?: Record<string, string>;
  individualHint?: string;
  showOperatingMode?: boolean;
}

export function ProviderCommonFields({
  value,
  onChange,
  fieldErrors,
  individualHint = "",
  showOperatingMode = true,
}: ProviderCommonFieldsProps) {
  function updateField<K extends keyof ProviderCommonFormState>(
    key: K,
    fieldValue: ProviderCommonFormState[K],
  ) {
    onChange({ ...value, [key]: fieldValue });
  }

  function toggleCategory(category: VehicleCategory) {
    const exists = value.supportedVehicleCategories.includes(category);
    const next = exists
      ? value.supportedVehicleCategories.filter((item) => item !== category)
      : [...value.supportedVehicleCategories, category];
    updateField("supportedVehicleCategories", next);
  }

  const isBusiness = showOperatingMode && value.operatingMode === "BUSINESS";

  return (
    <div className="space-y-5">
      {showOperatingMode ? (
        <div className="space-y-2">
          <Label required>How do you operate?</Label>
          <div className="grid gap-3 sm:grid-cols-2">
            <button
              type="button"
              aria-pressed={value.operatingMode === "INDIVIDUAL"}
              onClick={() => updateField("operatingMode", "INDIVIDUAL")}
              className={`focus-visible:ring-ring rounded-lg border p-3 text-left transition-colors focus-visible:ring-2 focus-visible:outline-none ${
                value.operatingMode === "INDIVIDUAL"
                  ? "border-primary bg-primary/5 ring-primary ring-1"
                  : "border-border hover:bg-accent/50"
              }`}
            >
              <p className="text-sm font-semibold">Individual / Independent</p>
              <p className="text-muted-foreground mt-0.5 text-xs">{individualHint}</p>
            </button>
            <button
              type="button"
              aria-pressed={isBusiness}
              onClick={() => updateField("operatingMode", "BUSINESS")}
              className={`focus-visible:ring-ring rounded-lg border p-3 text-left transition-colors focus-visible:ring-2 focus-visible:outline-none ${
                isBusiness
                  ? "border-primary bg-primary/5 ring-primary ring-1"
                  : "border-border hover:bg-accent/50"
              }`}
            >
              <p className="text-sm font-semibold">Registered Business</p>
              <p className="text-muted-foreground mt-0.5 text-xs">
                Garage, fleet operator, or station with a business registration number.
              </p>
            </button>
          </div>
        </div>
      ) : null}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-1.5">
          <Label htmlFor="prov-fullName" required>
            Contact full name
          </Label>
          <Input
            id="prov-fullName"
            value={value.fullName}
            onChange={(e) => updateField("fullName", e.target.value)}
            required
          />
          {fieldErrors?.["common.fullName"] ? (
            <p className="text-destructive text-xs">{fieldErrors["common.fullName"]}</p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="prov-displayName" required>
            Public service display name
          </Label>
          <Input
            id="prov-displayName"
            placeholder={isBusiness ? "Metro Recovery Services" : "Kamal Roadside Support"}
            value={value.displayName}
            onChange={(e) => updateField("displayName", e.target.value)}
            required
          />
          {fieldErrors?.["common.displayName"] ? (
            <p className="text-destructive text-xs">{fieldErrors["common.displayName"]}</p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="prov-phone" required>
            Contact phone number
          </Label>
          <Input
            id="prov-phone"
            type="tel"
            placeholder="+94 77 123 4567"
            value={value.phoneNumber}
            onChange={(e) => updateField("phoneNumber", e.target.value)}
            required
          />
          {fieldErrors?.["common.phoneNumber"] ? (
            <p className="text-destructive text-xs">{fieldErrors["common.phoneNumber"]}</p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="prov-nid" required>
            National ID / Passport number
          </Label>
          <Input
            id="prov-nid"
            value={value.nationalIdNumber}
            onChange={(e) => updateField("nationalIdNumber", e.target.value)}
            required
          />
        </div>

        {isBusiness ? (
          <>
            <div className="space-y-1.5">
              <Label htmlFor="prov-bizName" required>
                Registered business name
              </Label>
              <Input
                id="prov-bizName"
                value={value.businessName}
                onChange={(e) => updateField("businessName", e.target.value)}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="prov-brn" required>
                Business registration number
              </Label>
              <Input
                id="prov-brn"
                value={value.businessRegistrationNumber}
                onChange={(e) => updateField("businessRegistrationNumber", e.target.value)}
                required
              />
            </div>
          </>
        ) : null}

        <div className="space-y-1.5">
          <Label htmlFor="prov-city" required>
            Service city
          </Label>
          <Input
            id="prov-city"
            placeholder="Colombo"
            value={value.serviceCity}
            onChange={(e) => updateField("serviceCity", e.target.value)}
            required
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="prov-district" required>
            Service district
          </Label>
          <Input
            id="prov-district"
            placeholder="Colombo"
            value={value.serviceDistrict}
            onChange={(e) => updateField("serviceDistrict", e.target.value)}
            required
          />
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="prov-radius" required>
            Coverage radius (km)
          </Label>
          <Input
            id="prov-radius"
            type="number"
            min={1}
            max={200}
            placeholder="e.g. 15"
            value={value.serviceRadiusKm}
            onChange={(e) => updateField("serviceRadiusKm", e.target.value)}
            required
          />
          {fieldErrors?.["common.serviceRadiusKm"] ? (
            <p className="text-destructive text-xs">{fieldErrors["common.serviceRadiusKm"]}</p>
          ) : null}
        </div>

        <div className="space-y-1.5">
          <Label htmlFor="prov-lang" required>
            Preferred language
          </Label>
          <Select
            id="prov-lang"
            value={value.preferredLanguage}
            onChange={(e) => updateField("preferredLanguage", e.target.value as PreferredLanguage)}
          >
            <option value="EN">English</option>
            <option value="SI">Sinhala</option>
            <option value="TA">Tamil</option>
          </Select>
        </div>
      </div>

      <fieldset className="space-y-2">
        <legend className="text-foreground text-sm font-medium">
          Supported vehicle categories <span className="text-destructive">*</span>
        </legend>
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
          {VEHICLE_OPTIONS.map((option) => {
            const checked = value.supportedVehicleCategories.includes(option.value);
            return (
              <label
                key={option.value}
                className={`flex cursor-pointer items-center gap-2 rounded-md border px-3 py-2 text-xs font-medium transition-colors ${
                  checked ? "border-primary bg-primary/5 text-foreground" : "border-border"
                }`}
              >
                <input
                  type="checkbox"
                  checked={checked}
                  onChange={() => toggleCategory(option.value)}
                  className="accent-primary h-4 w-4"
                />
                <span>{option.label}</span>
              </label>
            );
          })}
        </div>
      </fieldset>
    </div>
  );
}
