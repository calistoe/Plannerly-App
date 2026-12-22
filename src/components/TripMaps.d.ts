import type { ComponentType } from "react";
declare const TripMaps: ComponentType<{
  tripId: string;
  canEdit: boolean;
  onSyncChange?: (live: boolean) => void;
}>;
export default TripMaps;
