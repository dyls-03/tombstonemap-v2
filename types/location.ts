export type Spot = {
    id: string;
    slug: string;
    name: string;
    region: string;
    country: string;
    type: string;
    lat: number;
    lng: number;
    heights?: number[];
    tags?: string[];
    notes?: string;
    accessNotes?: string;
    visibility?: "public" | "members" | "private";
    requiredTier?: number;
};
