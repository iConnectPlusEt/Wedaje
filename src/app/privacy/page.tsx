import Link from "next/link";
import { LegalPage } from "@/components/LegalPage";

export const metadata = { title: "Privacy | Wedaj", description: "What Wedaj collects, why, how long we keep it and how to delete it." };

export default function PrivacyPage() {
  return (
    <LegalPage
      title="Privacy policy"
      updated="18 December 2026"
      amharic="የመታወቂያ ፎቶዎችዎን እና ሰልፊዎን የወዳጅ የደህንነት ቡድን ብቻ ያያቸዋል፤ በፈቃድዎ እስከ መለያዎ መሰረዝ ድረስ በደህና እናቆያቸዋለን። ስልክ ቁጥርዎ ለሌሎች አይታይም። መረጃዎ እንዲሰረዝ በማንኛውም ጊዜ መጠየቅ ይችላሉ።"
      sections={[
        { h: "What we collect and why", items: [
          <><strong>Account:</strong> name, phone or email, password (stored scrambled), gender and date of birth, to run your account and keep Wedaj 18+.</>,
          <><strong>ID check:</strong> a photo of your ID and a selfie, to confirm who you are. We ask for consent to check them. A separate optional checkbox lets you choose whether we keep the images private until your account is deleted.</>,
          <><strong>Profile (local friends):</strong> photos, description, activities, areas, price and free times, shown to customers.</>,
          <><strong>Messages and bookings:</strong> to arrange meetings, screened automatically for contact details and risky requests.</>,
          <><strong>Location:</strong> only when you check in at a meeting, press SOS or &quot;I need to leave&quot;, or turn on live location for a meeting. For live location we keep only your latest point, never a route. When you opt in, the other person in that booking and anyone with your trusted-contact link can see your latest point. The safety team can see it after an alert. It is deleted 12 hours after the meeting.</>,
          <><strong>Product analytics:</strong> We use Vercel Web Analytics for page views and Wedaj analytics for screen visits, button categories, form progress, validation failures, repeated clicks and forms left open for 90 seconds. We store a short-lived session key and a one-way account hash so we can compare aggregate funnels. We keep these events for 90 days. They never include typed fields, message text, names, contact details, booking details or precise location. Query strings and identifiers are removed from page paths.</>,
        ] },
        { h: "Who can see it", items: [
          "Your phone number and email are never shown to other members.",
          "ID photos and selfies are seen only by the Wedaj safety team. Every time staff open them, it is logged. Images are stored privately and are never shown on public profiles.",
          "Customer photos are shown only to local friends they have booked.",
          "When you message a local friend, they can see your name, ID check status, selected activities, interests and languages in that conversation. Your phone, email, area and budget are not shown. Your profile photo is shown only to a verified local friend after a booking.",
        ] },
        { h: "How long we keep it", items: [
          "If you separately opt in at upload, ID photos and selfies are kept until your account deletion is completed. Otherwise, they are deleted after review. Older submissions made under the previous delete-after-review consent are still deleted after review. Images already deleted cannot be restored.",
          "Account, booking and message records are kept while your account is open and for up to 12 months after, for safety investigations.",
        ] },
        { h: "Where it is stored", items: [
          "Our servers and photo storage are run by providers outside Ethiopia (Neon and Vercel). By agreeing at the ID check, you agree to this transfer.",
        ] },
        { h: "Your rights", items: [
          <>See, correct or delete your information: use <strong>Ask to delete my account</strong> on your Profile page, or <Link className="underline" href="/contact">contact us</Link>. We answer within 30 days.</>,
          "If we ever have a data breach that affects you, we will tell you and the authorities within 72 hours.",
        ] },
      ]}
    />
  );
}
