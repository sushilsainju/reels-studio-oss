import type { Metadata } from "next";
import Link from "next/link";
import { CONTACT_EMAIL, LegalPage } from "@/components/LegalPage";
import { BRAND_NAME } from "@/lib/brand";

export const metadata: Metadata = { title: `सेवाका सर्तहरू / Terms of Service · ${BRAND_NAME}` };

export default function Page() {
  return (
    <LegalPage
      title={{ ne: "सेवाका सर्तहरू", en: "Terms of Service" }}
      updated="19 Dec 2026"
      sections={[
        {
          ne: { title: "सेवा", body: <p>{BRAND_NAME} ले स्क्रिप्ट लेख्न, आवाज थप्न र छोटो भिडियो (रिल) बनाउन मद्दत गर्छ। खाता खोलेर वा प्रयोग गरेर तपाईं यी सर्त र <Link className="text-accent underline" href="/privacy">गोपनीयता नीति</Link> मान्नुहुन्छ।</p> },
          en: { title: "The service", body: <p>{BRAND_NAME} helps you write scripts, add voices and make short videos (reels). By creating an account or using it you agree to these terms and the <Link className="text-accent underline" href="/privacy">Privacy Policy</Link>.</p> },
        },
        {
          ne: { title: "तपाईंको खाता", body: <p>सही इमेल प्रयोग गर्नुहोस् र पासवर्ड सुरक्षित राख्नुहोस्। तपाईंको खाताबाट भएका कामको जिम्मा तपाईंकै हो। १६ वर्षभन्दा कम उमेरका लागि यो सेवा होइन।</p> },
          en: { title: "Your account", body: <p>Use a real email and keep your password safe. You are responsible for what happens under your account. The service is not for anyone under 16.</p> },
        },
        {
          ne: { title: "तपाईंको सामग्री", body: <p>तपाईंले बनाउनुभएका स्क्रिप्ट र भिडियो तपाईंकै हुन्। सेवा चलाउन (भिडियो बनाउन, भण्डारण गर्न, तपाईंलाई देखाउन) मात्र हामी तिनलाई प्रयोग गर्छौं। AI ले लेखेको पाठ र आवाज गलत हुन सक्छन्: प्रकाशन गर्नुअघि जाँच्ने जिम्मा तपाईंको हो।</p> },
          en: { title: "Your content", body: <p>The scripts and videos you make are yours. We use them only to run the service (rendering, storing and showing them to you). AI-written text and voices can be wrong: checking them before you publish is up to you.</p> },
        },
        {
          ne: { title: "गर्न नपाइने काम", body: (
            <ul className="list-disc space-y-1 pl-5">
              <li>घृणा, हिंसा वा कुनै समूहविरुद्ध भेदभाव फैलाउने सामग्री।</li>
              <li>कसैलाई हैरानी, धम्की वा बदनाम गर्ने सामग्री।</li>
              <li>अर्को व्यक्ति वा संस्था भएको बहाना, वा अनुमतिबिना कसैको आवाज वा अनुहारको नक्कल।</li>
              <li>लगानी वा सेयरबारे निश्चित नाफाको दाबी, वा व्यक्तिगत वित्तीय सल्लाहजस्तो देखिने सामग्री।</li>
              <li>गैरकानुनी, ठगी वा अरूको प्रतिलिपि अधिकार मिच्ने सामग्री।</li>
              <li>सेवामा आक्रमण, स्वचालित दुरुपयोग वा सीमा छल्ने प्रयास।</li>
            </ul>
          ) },
          en: { title: "What you may not do", body: (
            <ul className="list-disc space-y-1 pl-5">
              <li>Content that spreads hate, violence or discrimination against any group.</li>
              <li>Harassing, threatening or defaming anyone.</li>
              <li>Impersonating a person or organisation, or copying someone&apos;s voice or face without permission.</li>
              <li>Promising returns on investments or shares, or presenting content as personal financial advice.</li>
              <li>Illegal content, scams, or content that infringes someone else&apos;s copyright.</li>
              <li>Attacking the service, abusing it with automation, or getting around its limits.</li>
            </ul>
          ) },
        },
        {
          ne: { title: "सेवा रोक्ने र खाता बन्द", body: <p>यी सर्त तोडेमा हामी सामग्री हटाउन वा खाता रोक्न सक्छौं। तपाईं जुनसुकै बेला <Link className="text-accent underline" href="/settings/account">खाता सेटिङ</Link> बाट खाता मेटाउन सक्नुहुन्छ।</p> },
          en: { title: "Suspension and closing your account", body: <p>If these terms are broken we may remove content or suspend the account. You can delete your account at any time from <Link className="text-accent underline" href="/settings/account">account settings</Link>.</p> },
        },
        {
          ne: { title: "जिम्मेवारीको सीमा", body: <p>सेवा “जस्तो छ त्यस्तै” दिइन्छ। हामी सधैं चलिरहने वा त्रुटिरहित हुने ग्यारेन्टी दिँदैनौं, र कानुनले अनुमति दिएसम्म अप्रत्यक्ष क्षतिको जिम्मा लिँदैनौं। यी सर्त परिवर्तन भएमा इमेल वा यही पृष्ठमार्फत जानकारी दिइनेछ।</p> },
          en: { title: "Limits of liability", body: <p>The service is provided “as is”. We don&apos;t promise it will always be available or free of errors, and to the extent the law allows we are not liable for indirect losses. If these terms change we will tell you by email or on this page.</p> },
        },
        {
          ne: { title: "सम्पर्क", body: <p><a className="text-accent underline" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></p> },
          en: { title: "Contact", body: <p><a className="text-accent underline" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a></p> },
        },
      ]}
    />
  );
}
