// Client-safe door of the accounts feature: pure rules and types only (docs/03-ARCHITECTURE.md §1).
export { accountTypes, type Account, type AccountType, type AccountWithBalance } from "./account.rules";
export { FlowChart } from "./account-charts-lazy";
