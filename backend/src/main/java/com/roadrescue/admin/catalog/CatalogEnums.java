package com.roadrescue.admin.catalog;

public enum CatalogEnums {
    ;

    public enum ServiceType {
        MECHANIC_REPAIR,
        TOWING,
        FUEL_DELIVERY
    }

    public enum SparePartCategory {
        BATTERY,
        TYRE,
        BRAKE,
        IGNITION,
        FLUID_FILTER,
        BELT_HOSE,
        ELECTRICAL,
        OTHER
    }

    public enum SparePartUnit {
        PIECE,
        SET,
        LITRE
    }

    public enum PartGrade {
        OEM,
        AFTERMARKET,
        BOTH
    }

    public enum PolicyValueType {
        INTEGER,
        DECIMAL,
        BOOLEAN,
        STRING
    }
}
