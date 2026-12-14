import { createElement } from "react";
import { AttributeCell } from "@/components/OptionChip";
import { formatAttributeValue } from "@/utils/attributeTypes";

/**
 * Table columns for an entity's custom fields. Honours each field's "Column in tables" switch; when none is
 * switched on (a tenant that never set it) every field is shown, as before.
 */
export const buildAttributeColumns = (attributes = []) => {
    const flagged = attributes.filter((attr) => attr.show_in_table);
    return (flagged.length ? flagged : attributes).map((attr) => ({
        key: attr.name, label: attr.label, render: (value) => createElement(AttributeCell, { attr, value }),
    }));
};

/**
 * One-line summary for a card list: the fields switched on as "Column in tables", or `fallback` when none
 * is. Option labels stand on their own; every other value is prefixed with its field label.
 */
export const buildCardSummary = (attributes = [], record = {}, fallback = []) => {
    const flagged = attributes.filter((attr) => attr.show_in_table);
    return (flagged.length ? flagged : fallback)
        .map((attr) => {
            const value = formatAttributeValue(attr, record[attr.name]);
            if (!value) return "";
            return attr.type === "list" || attr.type === "multiselect" ? value : `${attr.label}: ${value}`;
        })
        .filter(Boolean)
        .join(" · ");
};
