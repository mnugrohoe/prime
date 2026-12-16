import { describe, expect, it } from "vitest";
import { tidyDescription } from "./transaction.text";

describe("tidyDescription", () => {
  it("capitalises the first word and tidies spaces and stray separators", () => {
    expect(tidyDescription("  beli   kopi susu , ")).toBe("Beli kopi susu");
    expect(tidyDescription(", indomaret")).toBe("Indomaret");
    expect(tidyDescription("baris\nbaru\tsaja")).toBe("Baris baru saja");
  });
  it("leaves names that already carry capitals, and numbers", () => {
    expect(tidyDescription("iPhone case")).toBe("iPhone case");
    expect(tidyDescription("BCA admin")).toBe("BCA admin");
    expect(tidyDescription("2 galon aqua")).toBe("2 galon aqua");
    expect(tidyDescription("   ")).toBe("");
  });
});
