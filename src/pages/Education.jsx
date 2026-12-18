import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, GraduationCap, PlayCircle } from "lucide-react";
import { PageHeader } from "@/components/PageHeader";
import { Card } from "@/components/SectionCard";
import { iconFor } from "@/components/shell/useShellNav";
import { TUTORIALS, embedUrl } from "@/lib/tutorials";

const ALL = "All";

const chipClass = (active) =>
    `inline-flex h-9 cursor-pointer items-center rounded-full px-4 text-sm font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-ring ${
        active ? "bg-[var(--nav-active)] text-[var(--nav-active-fg)]" : "border bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
    }`;

function TutorialCard({ tutorial }) {
    const src = embedUrl(tutorial.videoUrl);
    const Icon = iconFor(tutorial.icon);
    return (
        <Card className="flex flex-col overflow-hidden">
            <div className="relative aspect-video border-b bg-muted">
                {src ? (
                    <iframe
                        src={src} title={tutorial.title} loading="lazy" className="absolute inset-0 h-full w-full"
                        allow="accelerometer; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                        allowFullScreen
                    />
                ) : (
                    <div className="absolute inset-0 flex flex-col items-center justify-center gap-2 text-muted-foreground">
                        <Icon className="size-8" style={{ color: "var(--secondary-text)" }} aria-hidden="true" />
                        <span className="inline-flex items-center gap-1.5 text-sm font-semibold">
                            <PlayCircle className="size-4" aria-hidden="true" />Video coming soon
                        </span>
                    </div>
                )}
            </div>
            <div className="flex flex-1 flex-col gap-1.5 p-5">
                <span className="text-xs font-semibold uppercase tracking-wide" style={{ color: "var(--secondary-text)" }}>{tutorial.category}</span>
                <h2 className="font-heading text-lg font-bold leading-snug">{tutorial.title}</h2>
                <p className="text-sm text-muted-foreground">{tutorial.description}</p>
            </div>
        </Card>
    );
}

/** Education: tutorial videos for everyday work in the CRM. Opened from the top bar's graduation-cap button. */
export const Education = () => {
    const [category, setCategory] = useState(ALL);
    const categories = [ALL, ...new Set(TUTORIALS.map((t) => t.category))];
    const shown = category === ALL ? TUTORIALS : TUTORIALS.filter((t) => t.category === category);

    return (
        <div className="mx-auto w-full max-w-6xl space-y-6 p-6">
            <PageHeader icon={GraduationCap} title="Education" description="Short tutorials and videos for everyday work in Climate CRM." />

            <div role="group" aria-label="Filter by topic" className="flex flex-wrap gap-2">
                {categories.map((c) => (
                    <button key={c} type="button" aria-pressed={category === c} onClick={() => setCategory(c)} className={chipClass(category === c)}>
                        {c}
                    </button>
                ))}
            </div>

            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
                {shown.map((t) => <TutorialCard key={t.id} tutorial={t} />)}
            </div>

            <Card className="flex flex-col gap-3 p-5 sm:flex-row sm:items-center sm:justify-between">
                <div>
                    <p className="font-heading text-base font-semibold">Looking for a quick answer?</p>
                    <p className="text-sm text-muted-foreground">The FAQ covers common questions about every part of the CRM.</p>
                </div>
                <Link to="/faq" className="inline-flex items-center gap-1.5 text-sm font-semibold" style={{ color: "var(--secondary-text)" }}>
                    Open the FAQ<ArrowRight className="size-4" aria-hidden="true" />
                </Link>
            </Card>
        </div>
    );
};
