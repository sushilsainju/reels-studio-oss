import type { ProjectSettings, Script } from "./script";

/** First-run examples: written scripts (no AI call) a new user can render in one click. */
type Scene = Omit<Script["scenes"][number], "id">;
export type Example = { id: string; ne: { title: string; scenes: Scene[] }; en: { title: string; scenes: Scene[] } };
export type ExampleLanguage = "ne" | "en";

export const EXAMPLES: Example[] = [
  {
    id: "pressure-cooker",
    ne: {
      title: "प्रेसर कुकरको सिट्ठी",
      scenes: [
        { say: "प्रेसर कुकर किन सिट्ठी बजाउँछ? उत्तर बाफमा लुकेको छ।", heading: "सिट्ठीको रहस्य", accent: "सिट्ठीको", labels: ["बाफ"] },
        { say: "ढक्कन कसिएपछि भित्रको बाफ बाहिर जान पाउँदैन, त्यसैले चाप बढ्छ।", heading: "चाप बढ्छ", accent: "चाप", labels: ["बाफ", "चाप"] },
        { say: "बढी चापमा पानी सय डिग्रीभन्दा तातो भएपछि मात्र उम्लन्छ, त्यसैले खाना छिटो पाक्छ।", caption: "बढी चापमा पानी १०० डिग्रीभन्दा तातो भएपछि मात्र उम्लन्छ, त्यसैले खाना छिटो पाक्छ।", heading: "खाना छिटो पाक्छ", accent: "छिटो", labels: ["१२० °C"] },
        { say: "चाप धेरै भएपछि सिट्ठीको भार उचालिन्छ, र थप बाफ आवाजसहित निस्कन्छ।", heading: "सिट्ठी बज्छ", accent: "सिट्ठी" },
        { say: "त्यसैले भित्र चाप हुँदा कहिल्यै ढक्कन जबर्जस्ती नखोल्नुहोस्।", heading: "सुरक्षा पहिला", accent: "सुरक्षा" },
      ],
    },
    en: {
      title: "Why the pressure cooker whistles",
      scenes: [
        { say: "Why does a pressure cooker whistle? The answer is in the steam.", heading: "The whistle's secret", accent: "secret", labels: ["Steam"] },
        { say: "With the lid locked, steam can't escape, so the pressure inside rises.", heading: "Pressure builds", accent: "Pressure", labels: ["Steam", "Pressure"] },
        { say: "Under that pressure, water only boils above one hundred degrees, so food cooks faster.", caption: "Under that pressure, water only boils above 100 °C, so food cooks faster.", heading: "Food cooks faster", accent: "faster", labels: ["120 °C"] },
        { say: "When the pressure gets high enough, it lifts the weight, and the extra steam escapes with a whistle.", heading: "The whistle blows", accent: "whistle" },
        { say: "So never force the lid open while there is pressure inside.", heading: "Safety first", accent: "Safety" },
      ],
    },
  },
  {
    id: "save-data",
    ne: {
      title: "मोबाइल डाटा बचाउने तीन उपाय",
      scenes: [
        { say: "मोबाइल डाटा छिट्टै सकिन्छ? यी तीन उपायले बचत गर्नुहोस्।", heading: "डाटा बचाउनुहोस्", accent: "डाटा" },
        { say: "पहिलो, भिडियो अटोप्ले बन्द गर्नुहोस्। फेसबुक र टिकटकको सेटिङमा यो विकल्प हुन्छ।", heading: "अटोप्ले बन्द", accent: "अटोप्ले", labels: ["सेटिङ"] },
        { say: "दोस्रो, एपहरू वाइफाइमा मात्र अपडेट हुने बनाउनुहोस्।", heading: "वाइफाइमा मात्र अपडेट", accent: "वाइफाइमा" },
        { say: "तेस्रो, फोनको डाटा सेभर खोल्नुहोस्, ताकि पृष्ठभूमिमा चल्ने एपले डाटा नखाऊन्।", heading: "डाटा सेभर", accent: "सेभर" },
        { say: "यी तीन कुरा आजै गर्नुहोस्, र महिनाको अन्त्यसम्म डाटा बचाउनुहोस्।", heading: "आजै सुरु गर्नुहोस्", accent: "आजै" },
      ],
    },
    en: {
      title: "Three ways to save mobile data",
      scenes: [
        { say: "Running out of mobile data? These three settings help.", heading: "Save your data", accent: "data" },
        { say: "First, turn off video autoplay. Facebook and TikTok both have it in their settings.", heading: "Autoplay off", accent: "Autoplay", labels: ["Settings"] },
        { say: "Second, let apps update only on Wi-Fi.", heading: "Update on Wi-Fi", accent: "Wi-Fi" },
        { say: "Third, switch on your phone's data saver, so background apps can't use your data.", heading: "Data saver on", accent: "saver" },
        { say: "Do all three today, and your data will last the whole month.", heading: "Start today", accent: "today" },
      ],
    },
  },
  {
    id: "remember",
    ne: {
      title: "पढेको कुरा कसरी सम्झने",
      scenes: [
        { say: "पढेको कुरा भोलिपल्टै बिर्सनुहुन्छ? यो सामान्य हो, तर उपाय छ।", heading: "किन बिर्सन्छौं?", accent: "बिर्सन्छौं" },
        { say: "पढिसकेपछि किताब बन्द गरेर आफैंलाई प्रश्न सोध्नुहोस्। सम्झन खोज्दा कुरा पक्का हुन्छ।", heading: "आफैंलाई सोध्नुहोस्", accent: "सोध्नुहोस्", labels: ["प्रश्न"] },
        { say: "अनि एक दिन, तीन दिन र एक हप्तापछि फेरि पढ्नुहोस्।", caption: "अनि १ दिन, ३ दिन र १ हप्तापछि फेरि पढ्नुहोस्।", heading: "फेरि पढ्नुहोस्", accent: "फेरि", labels: ["१ दिन", "३ दिन", "१ हप्ता"] },
        { say: "थोरै थोरै तर बारम्बार पढ्नु, एकै रात धेरै पढ्नुभन्दा राम्रो हुन्छ।", heading: "थोरै, तर बारम्बार", accent: "बारम्बार" },
        { say: "आज पढेको एउटा कुरा अहिले नै सम्झेर हेर्नुहोस्।", heading: "अहिले नै", accent: "अहिले" },
      ],
    },
    en: {
      title: "How to remember what you study",
      scenes: [
        { say: "Forget what you studied by the next day? That's normal, and there's a fix.", heading: "Why we forget", accent: "forget" },
        { say: "After reading, close the book and quiz yourself. Trying to recall is what makes it stick.", heading: "Quiz yourself", accent: "Quiz", labels: ["Recall"] },
        { say: "Then review it again after one day, three days and one week.", caption: "Then review it again after 1 day, 3 days and 1 week.", heading: "Review again", accent: "Review", labels: ["1 day", "3 days", "1 week"] },
        { say: "A little, often, beats one long night of cramming.", heading: "A little, often", accent: "often" },
        { say: "Try it now: recall one thing you learned today.", heading: "Try it now", accent: "now" },
      ],
    },
  },
];

const VOICE: Record<ExampleLanguage, string> = { ne: "ne-NP-HemkalaNeural", en: "en-US-AvaNeural" };

export function exampleProject(ex: Example, language: ExampleLanguage, newSceneId: () => string): { script: Script; settings: ProjectSettings } {
  const copy = ex[language];
  return {
    script: { title: copy.title, language, scenes: copy.scenes.map((s) => ({ ...s, id: newSceneId() })) },
    settings: { aspect: "9:16", styleId: "paper-steps", voice: { provider: "edge", id: VOICE[language], rate: 1 }, music: 0.5 },
  };
}
