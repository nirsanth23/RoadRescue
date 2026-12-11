package com.roadrescue.admin.knowledge;

public enum KnowledgeEnums {
    ;

    public enum SymptomCategory {
        ENGINE_NO_START,
        BATTERY_ELECTRICAL,
        FLAT_TYRE,
        OVERHEATING,
        FUEL_ISSUE,
        BRAKES_STEERING,
        TRANSMISSION,
        GENERAL
    }

    public enum SeverityLevel {
        LOW_DIY_SAFE,
        MODERATE_INSPECT,
        HIGH_TOW_RECOMMENDED,
        CRITICAL_STOP_DRIVING
    }

    public enum RecommendedServiceType {
        ROADSIDE_REPAIR,
        TOWING,
        FUEL_DELIVERY
    }

    public enum PublishStatus {
        DRAFT,
        PUBLISHED,
        ARCHIVED
    }

    public enum EmbeddingStatus {
        PENDING_EMBEDDING,
        SYNCED,
        STALE
    }
}
