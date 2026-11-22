import Link from "next/link";
import { LegalPage } from "@/components/LegalPage";
import { founderName } from "@/lib/contact-info";

export const metadata = { title: "About | Wedaj", description: "Who runs Wedaj and why." };

export default function AboutPage() {
  return (
    <LegalPage
      title="About Wedaj"
      amharic="ወዳጅ በአዲስ አበባ ሰዎችን ከተረጋገጡ የአካባቢ ሰዎች ጋር ለቡና፣ ለከተማ ጉብኝት፣ ለዝግጅቶች እና ለሌሎችም የሚያገናኝ፣ ጓደኝነት ብቻ የሆነ አገልግሎት ነው።"
      sections={[
        { h: "Why Wedaj exists", items: [
          "Moving to Addis, visiting home after years abroad, practising a language, or wanting a parent to have good company: often you just need a friendly, trustworthy local for a few hours.",
          "Wedaj makes that safe and simple: verified people, public places, clear prices and a team that answers.",
          "It also gives students, graduates and others a fair way to earn: local friends set their own price and keep 90%.",
        ] },
        { h: "Who runs it", items: [
          <>Wedaj was founded in Addis Ababa by <strong>{founderName()}</strong>, who runs the safety team during the pilot.</>,
          <>Questions, partnerships or press: see <Link className="underline" href="/contact">Contact</Link>.</>,
        ] },
        { h: "What we believe", items: [
          "Strictly platonic, always in public, always respectful.",
          "Honest about what we check and what we can't promise.",
          "Free to browse and free to join.",
        ] },
      ]}
    />
  );
}
