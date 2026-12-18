// Tutorials shown on the Education page (/education).
//
// The same list is on the public website's /education/ page
// (climate-web-site/src/tutorials.js): keep the two in step.
//
// When a tutorial video is ready, set `videoUrl` to its YouTube or Vimeo link.
// Until then the card shows "Video coming soon". `icon` is a lucide-react name.
export const TUTORIALS = [
    {
        id: "getting-started",
        title: "Getting started",
        description: "Navigate Climate, find your way around the sidebar and top bar, and set up your workspace.",
        category: "Basics",
        icon: "Compass",
        videoUrl: null,
    },
    {
        id: "managing-leads",
        title: "Managing leads",
        description: "Add leads, move them through custom pipeline stages, and keep activity up to date.",
        category: "Sales",
        icon: "Magnet",
        videoUrl: null,
    },
    {
        id: "clients-and-services",
        title: "Clients and services",
        description: "Create clients, connect services, and see every follow-up for a client in one tab.",
        category: "Customers",
        icon: "Building2",
        videoUrl: null,
    },
    {
        id: "invoices-and-payments",
        title: "Invoices and payments",
        description: "Build invoices with taxes and discounts, send them through Stripe, and record payments.",
        category: "Finance",
        icon: "Receipt",
        videoUrl: null,
    },
    {
        id: "custom-fields",
        title: "Custom fields",
        description: "Shape Climate around your business with your own attributes on clients, leads and more.",
        category: "Setup",
        icon: "SlidersHorizontal",
        videoUrl: null,
    },
    {
        id: "intelligence",
        title: "Asking Intelligence",
        description: "Ask CXAI (Intelligence by CodeX Academy) questions about your CRM data in plain language.",
        category: "Intelligence",
        icon: "Sparkles",
        videoUrl: null,
    },
];

/** A YouTube or Vimeo link as an embeddable player URL, or null when it is neither. */
export function embedUrl(url) {
    if (!url) return null;
    const youtube = url.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{11})/);
    if (youtube) return `https://www.youtube-nocookie.com/embed/${youtube[1]}`;
    const vimeo = url.match(/vimeo\.com\/(?:video\/)?(\d+)/);
    if (vimeo) return `https://player.vimeo.com/video/${vimeo[1]}`;
    return null;
}
