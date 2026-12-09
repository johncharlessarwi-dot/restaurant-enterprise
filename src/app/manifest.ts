import type { MetadataRoute } from "next";
export default function manifest(): MetadataRoute.Manifest {
 return { name: "Restaurant Enterprise RMS", short_name: "Restaurant RMS", description: "Restaurant orders, kitchen, billing, reservations and stock management.", start_url: "/", display: "standalone", background_color: "#090d13", theme_color: "#090d13", lang: "en-TZ" };
}
