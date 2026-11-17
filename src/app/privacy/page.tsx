export const metadata = { title: "Privacy | Wedaj" };

export default function PrivacyPage() {
  return (
    <div className="mx-auto max-w-2xl space-y-4">
      <h1 className="text-3xl font-bold">How we protect your information</h1>
      <p className="muted">Plain-language summary for this demo. A full policy in Amharic and English, reviewed by an Ethiopian lawyer, is needed before launch.</p>
      <ul className="list-disc space-y-2 pl-5">
        <li><strong>ID photos and selfies</strong> are seen only by our safety team and are deleted as soon as they are checked. We keep only the result (verified or not).</li>
        <li><strong>Phone numbers and emails</strong> are never shown to other users.</li>
        <li><strong>Location</strong> is shared with our safety team only if you press SOS.</li>
        <li><strong>Chat messages</strong> are screened for contact details and risky requests. Our moderators can read flagged messages.</li>
        <li><strong>Staff access</strong> to your information is logged.</li>
        <li><strong>Delete my data:</strong> contact the safety team and we will remove your account and information.</li>
      </ul>
    </div>
  );
}
