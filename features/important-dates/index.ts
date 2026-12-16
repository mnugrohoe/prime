// Public door of the important-dates feature (R3.7, R4.1).
export { createVehicleDates } from "./important-date.presets";
export { listImportantDates, type ImportantDate } from "./important-date.queries";
export { dateKinds, nextOccurrence, vehiclePresets, type DateKind, type Repeat, type VehicleDateField } from "./important-date.rules";
export { generateMetadata, ImportantDatesScreen } from "./important-date.screen";
