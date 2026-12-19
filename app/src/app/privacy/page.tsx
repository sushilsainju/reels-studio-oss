import type { Metadata } from "next";
import Link from "next/link";
import { CONTACT_EMAIL, LegalPage } from "@/components/LegalPage";
import { BRAND_NAME } from "@/lib/brand";

export const metadata: Metadata = { title: `गोपनीयता नीति / Privacy Policy · ${BRAND_NAME}` };

const settings = <Link className="text-accent underline" href="/settings/account">Settings › Account</Link>;

export default function Page() {
  return (
    <LegalPage
      title={{ ne: "गोपनीयता नीति", en: "Privacy Policy" }}
      updated="19 Dec 2026"
      sections={[
        {
          ne: { title: "हामीले राख्ने जानकारी", body: <p>तपाईंको नाम, इमेल र पासवर्ड (पासवर्ड इन्क्रिप्ट गरेर मात्र), Google बाट साइन इन गर्दा Google ले दिने नाम र इमेल, तपाईंले लेख्ने वा बनाउने स्क्रिप्ट र प्रोजेक्ट, र तपाईंका लागि बनाइएका आवाज, भिडियो, पोस्टर र सबटाइटल। साइन इन राख्न ब्राउजर कुकी र सुरक्षाका लागि IP ठेगाना पनि राखिन्छ।</p> },
          en: { title: "What we store", body: <p>Your name, email and password (only as a one-way hash); the name and email Google shares if you sign in with Google; the scripts and projects you write or generate; and the voice audio, videos, posters and subtitles made for you. A browser cookie keeps you signed in, and IP addresses are kept for security.</p> },
        },
        {
          ne: { title: "किन प्रयोग गर्छौं", body: <p>सेवा चलाउन मात्र: तपाईंलाई साइन इन गराउन, स्क्रिप्ट लेख्न, आवाज र भिडियो बनाउन, र खाताबारे इमेल (पुष्टि, पासवर्ड रिसेट) पठाउन। हामी तपाईंको डाटा बेच्दैनौं र विज्ञापनका लागि प्रयोग गर्दैनौं।</p> },
          en: { title: "Why we use it", body: <p>Only to run the service: signing you in, writing scripts, making voices and videos, and sending account emails (confirmation, password reset). We don&apos;t sell your data or use it for advertising.</p> },
        },
        {
          ne: { title: "अरूलाई पठाइने डाटा", body: (
            <>
              <p>काम गर्न केही जानकारी यी सेवाहरूमा पठाइन्छ:</p>
              <ul className="list-disc space-y-1 pl-5">
                <li>स्क्रिप्ट लेख्ने AI (तपाईंले छान्नुभएको: Anthropic, OpenAI वा Google): तपाईंको विषय र स्क्रिप्ट।</li>
                <li>आवाज सेवा (तपाईंले छान्नुभएको आवाज अनुसार Microsoft, Google वा OpenAI): बोलिने पाठ। केही आवाज हाम्रै सर्भरमा बन्छन्।</li>
                <li>Amazon Web Services: सर्भर र फाइल भण्डारण।</li>
                <li>Resend वा Amazon SES: खाताबारे इमेल पठाउन, तपाईंको इमेल ठेगाना।</li>
                <li>Google: तपाईंले Google बाट साइन इन रोज्नुभयो भने मात्र।</li>
              </ul>
            </>
          ) },
          en: { title: "Who else receives data", body: (
            <>
              <p>To do the work, some data goes to these services:</p>
              <ul className="list-disc space-y-1 pl-5">
                <li>The script-writing AI you pick (Anthropic, OpenAI or Google): your topic and script.</li>
                <li>The voice provider for the voice you pick (Microsoft, Google or OpenAI): the text to be read. Some voices are made on our own servers.</li>
                <li>Amazon Web Services: servers and file storage.</li>
                <li>Resend or Amazon SES: your email address, to send account emails.</li>
                <li>Google: only if you choose to sign in with Google.</li>
              </ul>
            </>
          ) },
        },
        {
          ne: { title: "कति समय राख्छौं र मेटाउने तरिका", body: <p>तपाईंले खाता राखुन्जेल डाटा रहन्छ। {settings} मा गएर आफ्नो सबै डाटा डाउनलोड गर्न र खाता मेटाउन सक्नुहुन्छ। खाता मेटाउँदा प्रोजेक्ट, भिडियो र फाइल तुरुन्तै मेटिन्छन्; ब्याकअपबाट ३० दिनभित्र हट्छन्। एउटै पाठका आवाज सबै प्रयोगकर्ताका लागि साझा क्यासमा रहन सक्छन्; तिनमा तपाईंको नाम वा खाता जोडिएको हुँदैन।</p> },
          en: { title: "How long we keep it, and deleting it", body: <p>We keep your data while you have an account. In {settings} you can download all of it and delete your account. Deleting removes your projects, videos and files at once; backups clear within 30 days. Voice audio for a given text may stay in a cache shared by all users; it isn&apos;t linked to your name or account.</p> },
        },
        {
          ne: { title: "सम्पर्क", body: <p>गोपनीयताबारे प्रश्न भए <a className="text-accent underline" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a> मा लेख्नुहोस्।</p> },
          en: { title: "Contact", body: <p>Questions about privacy: <a className="text-accent underline" href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>.</p> },
        },
      ]}
    />
  );
}
