import { LangRedirect } from "@/components/LangRedirect";

const base = process.env.NEXT_PUBLIC_BASE_PATH ?? "";

export default function Home() {
  return (
    <>
      <noscript>
        <meta httpEquiv="refresh" content={`0;url=${base}/nl/`} />
      </noscript>
      <LangRedirect />
      <p>
        <a href={`${base}/nl/`}>Nederlands</a> · <a href={`${base}/fr/`}>Français</a> · <a href={`${base}/en/`}>English</a>
      </p>
    </>
  );
}
