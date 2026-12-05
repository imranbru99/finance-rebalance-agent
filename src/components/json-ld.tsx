import { SITE_DESCRIPTION, SITE_NAME, siteUrl } from "@/lib/site";

export function JsonLd() {
  const url = siteUrl().origin;
  const data = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebSite",
        name: SITE_NAME,
        url,
        description: SITE_DESCRIPTION,
      },
      {
        "@type": "Organization",
        name: SITE_NAME,
        url,
        email: "hello@rebalance.test",
        description: "A worksheet for target allocations in basis points and holding values in cents.",
      },
    ],
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data) }} />;
}
