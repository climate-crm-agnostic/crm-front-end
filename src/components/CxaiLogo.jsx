import { AI_NAME } from "@/lib/brand";

/**
 * The full "Intelligence by CodeX Academy" (CXAI) logo. The light file swaps in
 * for dark mode. Set the height with className (e.g. "h-9"); width follows.
 * Files are built by climate-web-site/scripts/generate-logo-assets.mjs.
 */
export default function CxaiLogo({ className = "h-9", alt = AI_NAME }) {
    return (
        <>
            <img src="/cxai-logo.webp" alt={alt} className={`${className} w-auto dark:hidden`} />
            <img src="/cxai-logo-light.webp" alt="" aria-hidden="true" className={`${className} w-auto hidden dark:block`} />
        </>
    );
}
