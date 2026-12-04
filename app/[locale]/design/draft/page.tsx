import { DesignDraftScreen } from "@/features/design-draft";

export { generateMetadata } from "@/features/design-draft";

// Outside the (app) shell: the draft brings its own full-screen sidebar.
export default function Page() {
  return <DesignDraftScreen />;
}
