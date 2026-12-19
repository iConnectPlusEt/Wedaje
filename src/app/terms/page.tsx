import Link from "next/link";
import { LegalPage } from "@/components/LegalPage";
import { contactPhone } from "@/lib/contact-info";
import { feeRate } from "@/lib/fees";
import { paymentsMode } from "@/lib/config";

export const metadata = { title: "Terms | Wedaj", description: "The rules everyone agrees to on Wedaj: platonic, public, respectful." };

export default function TermsPage() {
  const fee = Math.round(feeRate() * 100);
  const paymentTerms = paymentsMode() === "cbe"
    ? [
        "After a companion accepts a booking, the customer transfers the agreed total to Wedaj’s CBE account using the instructions on the booking page. Wedaj confirms receipt before the meeting.",
        "After the meeting is completed, the companion may request a payout on the booking page. Wedaj reviews eligible requests and records the CBE transfer there. Never send money directly to a person or share your PIN or verification codes.",
      ]
    : [
        "For now, customers pay the local friend directly at the meeting (cash or Telebirr), exactly the agreed price.",
        `After each completed meeting, the local friend sends Wedaj ${fee}% of the price by Telebirr. Customers pay no fee. Local friends with fees more than 7 days late are paused until they pay.`,
      ];
  return (
    <LegalPage
      title="Terms of use"
      updated="21 November 2026"
      amharic="ወዳጅ ጓደኝነት ብቻ ነው። ቀጠሮዎች በሕዝብ ቦታ ብቻ ከጠዋቱ 2 እስከ ምሽቱ 3 ሰዓት ይካሄዳሉ። የፍቅር ወይም የወሲብ ጥያቄ፣ በቤት ወይም በሆቴል ክፍል መገናኘት፣ ከተስማማችሁበት ዋጋ በላይ ገንዘብ መስጠት ወይም መቀበል የተከለከለ ነው፤ ይህን የጣሰ ሰው በቋሚነት ይታገዳል። አጋሮች ከእያንዳንዱ የተጠናቀቀ ቀጠሮ 10% ለወዳጅ ይከፍላሉ።"
      sections={[
        { h: "What Wedaj is", items: [
          "Wedaj connects people who want company for an activity (coffee, a city tour, a museum, an event, language practice, help in a new city) with verified local friends in Addis Ababa.",
          "Wedaj is strictly platonic. It is not a dating, romance, escort or sexual service, and it must never be used as one.",
          "You must be 18 or older and give true information about yourself, including your ID and date of birth.",
        ] },
        { h: "Code of conduct (everyone)", items: [
          "Meet only in public places: cafés, restaurants, parks, malls, museums, event venues. Never in homes, offices, hotel rooms or cars.",
          "Meetings are between 8 am and 9 pm.",
          "No romantic or sexual requests, touching beyond a handshake, alcohol pressure, photos without consent, or asking for personal contact details before a confirmed booking.",
          "No payment outside the agreed price: no tips, gifts or \"extras\".",
          "Either person can end a meeting at any time without giving a reason.",
          "Breaking these rules leads to a warning, suspension or a permanent ban, and we may share information with the police when someone is in danger.",
        ] },
        { h: "Prices, payment and the Wedaj fee", items: [
          "Each local friend sets their own price per hour. The total for a meeting is shown before you send a request.",
          ...paymentTerms,
          "Joining Wedaj is free for everyone.",
        ] },
        { h: "Cancellations and no-shows", items: [
          "Free to cancel until 24 hours before the meeting.",
          "Cancelling within 24 hours, or not showing up, means the customer owes the local friend one hour's price.",
          "If the local friend doesn't show up, the customer owes nothing. Report it on the booking page.",
          "If a meeting didn't happen, either person can say so on the booking page within 12 hours after the meeting time; no fee is owed.",
        ] },
        { h: "Reviews and reports", items: [
          "Reviews must be honest and about the meeting. We remove reviews that are abusive or share private information.",
          <>Report anything that worries you on the booking page or by calling <a className="underline" href={`tel:${contactPhone()}`}>{contactPhone()}</a>. A person reads every report.</>,
        ] },
        { h: "Our responsibility", items: [
          "We check identities and remove people who break the rules, but we can't guarantee how anyone will behave. Always meet in public and use the safety tools.",
          <>How we handle your information is explained in the <Link className="underline" href="/privacy">Privacy policy</Link>.</>,
        ] },
      ]}
    />
  );
}
