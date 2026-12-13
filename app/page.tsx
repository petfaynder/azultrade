import { permanentRedirect } from "next/navigation";
import { DEFAULT_LOCALE } from "@/lib/site-config";

export default function RootRedirectPage() {
  permanentRedirect(`/${DEFAULT_LOCALE}`);
}
