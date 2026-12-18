import { describe, it, expect } from "vitest";
import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { Education } from "../Education.jsx";
import { TUTORIALS, embedUrl } from "@/lib/tutorials";

const renderPage = () => render(<MemoryRouter><Education /></MemoryRouter>);

describe("Education", () => {
    it("lists every tutorial, with 'Video coming soon' when there is no video yet", () => {
        renderPage();
        for (const t of TUTORIALS) expect(screen.getByRole("heading", { name: t.title })).toBeTruthy();
        expect(screen.getAllByText("Video coming soon")).toHaveLength(TUTORIALS.filter((t) => !t.videoUrl).length);
    });

    it("filters the cards by topic", () => {
        renderPage();
        fireEvent.click(screen.getByRole("button", { name: "Finance" }));
        expect(screen.getByRole("heading", { name: "Invoices and payments" })).toBeTruthy();
        expect(screen.queryByRole("heading", { name: "Managing leads" })).toBeNull();
        fireEvent.click(screen.getByRole("button", { name: "All" }));
        expect(screen.getByRole("heading", { name: "Managing leads" })).toBeTruthy();
    });

    it("links to the FAQ", () => {
        renderPage();
        expect(screen.getByRole("link", { name: /Open the FAQ/ }).getAttribute("href")).toBe("/faq");
    });
});

describe("embedUrl", () => {
    it("turns YouTube and Vimeo links into player URLs", () => {
        expect(embedUrl("https://www.youtube.com/watch?v=dQw4w9WgXcQ")).toBe("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
        expect(embedUrl("https://youtu.be/dQw4w9WgXcQ")).toBe("https://www.youtube-nocookie.com/embed/dQw4w9WgXcQ");
        expect(embedUrl("https://vimeo.com/123456789")).toBe("https://player.vimeo.com/video/123456789");
    });

    it("returns null for no link or an unknown site", () => {
        expect(embedUrl(null)).toBeNull();
        expect(embedUrl("https://example.com/video.mp4")).toBeNull();
    });
});
