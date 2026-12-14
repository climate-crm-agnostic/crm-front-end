import { describe, expect, it } from "vitest";
import { buildCardSummary } from "../../utils/attributeColumns.js";

const industry = { name: "industry", label: "Industry", type: "list", list_values: [], show_in_table: false };
const city = { name: "city", label: "City", type: "text", show_in_table: false };
const record = { industry: "Education", city: "Memphis" };

describe("buildCardSummary", () => {
    it("shows only the fields switched on as columns, labelling non-option values", () => {
        expect(buildCardSummary([industry, { ...city, show_in_table: true }], record, [industry])).toBe("City: Memphis");
    });

    it("uses the fallback when no field is switched on", () => {
        expect(buildCardSummary([industry, city], record, [industry])).toBe("Education");
        expect(buildCardSummary([industry, city], record)).toBe("");
    });
});
