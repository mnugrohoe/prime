// Public door of the fuel feature (R3.5).
export { deleteFuelLog, saveFuelLog, saveFuelType } from "./fuel.actions";
export { listFuelLogs, listFuelTypes, type FuelLog, type FuelType } from "./fuel.queries";
export { economy, litersFor, totalFor } from "./fuel.rules";
export { fuelLogInputSchema, fuelTypeInputSchema } from "./fuel.schema";
export { FuelScreen, generateMetadata } from "./fuel-screen";
