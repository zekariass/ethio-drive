# Google Play listing text

The text to paste into Play Console → Zey Drive → **Grow users → Store presence → Main store listing** (menu names can change). Keep this file equal to what is live.

**Why the disclaimer and links are there.** On 2026-12-25 Google rejected the app: *Misleading Claims, "Missing Source Link for Government Information"*, place: full description. An app with government information that is not a government app must show links to the original sources and say clearly that it doesn't represent a government. So:

- never remove the "not a government app" line or the Sources links;
- never call our app, book, questions or mock tests "official", in any language, in the text, the pictures or the app;
- check that the three links open before each submission. The same links are in the app (`zey-drive-mobile/src/constants/lawSources.ts`) and on the website (`zey-drive-fe/lib/config/law-sources.ts`). `lawSources.test.ts` checks that the three lists match.

Limits: short description 80 characters, full description 4,000.

## English: short description

```
Study aid for Ethiopia's driving theory test. Independent, not a government app.
```

## English: full description

```
Zey Drive helps you prepare for the driving licence theory test in Ethiopia, in Amharic and on your phone.

DISCLAIMER
Zey Drive is an independent, private study aid. It is not a government app. It does not represent, and is not affiliated with or endorsed by, any government entity.

SOURCES OF GOVERNMENT INFORMATION
The lessons are based on the drivers' training book prepared by Ethiopia's Federal Transport Authority (2008 E.C.), rewritten in our own words. The laws on traffic and driving licences are published by the Ministry of Justice of Ethiopia. You can read them here:
- Traffic control, Regulation No. 557/2024: https://justice.gov.et/en/law/road-transport-traffic-control-council-of-ministers-regulation/
- Road transport, Proclamation No. 1274/2022: https://justice.gov.et/en/law/road-transport-proclamation/
- Driver's licence, Proclamation No. 1074/2018: https://justice.gov.et/en/law/drivers-qualification-certification-license-proclamation-2/
If anything in the app differs from the law, the law applies. The same links are in the app under Profile > About.

WHAT YOU GET
- Over 3,500 practice questions covering the whole study book, chapter by chapter
- Clear explanations, so you learn why an answer is right
- Timed mock tests to check how ready you are
- Traffic signs with pictures, grouped so they are easy to learn
- The full reading material, organised by chapter and lesson, with search and bookmarks

PRACTISE YOUR WAY
- Practise by topic or by lesson
- Redo the questions you got wrong
- Flag hard questions and come back to them
- Random questions for a quick revision
- Choose your licence category, or study all of them

LEARN ANYWHERE
After the first launch, the questions, book and signs are stored on your phone. You can study without an internet connection, and the app updates your content when you are online.

YOUR PROGRESS
Sign in with your phone number, your email or your Google account. Your progress and bookmarks are saved to your account, so you can pick up where you left off.

FREE AND FULL ACCESS
Free: the lessons on warning signs, the warning signs with their practice questions, the first paragraph of every other lesson, and one mock test. A paid plan unlocks all chapters, all practice questions and all mock tests. You see the price before you pay, and you pay with the local payment options shown in the app.

LANGUAGES
The study content is in Amharic. The app menus are available in Amharic, English, Afaan Oromoo and Tigrinya.

Zey Drive does not issue licences or book exams, and using it does not guarantee that you will pass. The questions are our own practice questions.

Questions or problems? Use Help inside the app or write to support@zeydrive.com.
```

## Amharic: short description

```
ለመንጃ ፈቃድ የንድፈ ሐሳብ ፈተና የጥናት መርጃ። የግል መተግበሪያ እንጂ የመንግሥት አይደለም።
```

## Amharic: full description

Written by Claude. Have a native speaker read it before you use it.

```
ዜይ ድራይቭ በኢትዮጵያ ለሚሰጠው የመንጃ ፈቃድ የንድፈ ሐሳብ ፈተና በአማርኛ፣ በስልክዎ እንዲዘጋጁ ይረዳዎታል።

ማሳሰቢያ
ዜይ ድራይቭ ገለልተኛ የግል የጥናት መርጃ ነው። የመንግሥት መተግበሪያ አይደለም። ማንኛውንም የመንግሥት ተቋም አይወክልም፤ ከማንኛውም የመንግሥት ተቋም ጋር ግንኙነት ወይም የእነርሱ ድጋፍ የለውም።

የመንግሥት መረጃ ምንጮች
ትምህርቶቹ የፌዴራል ትራንስፖርት ባለስልጣን በ2008 ዓ.ም ባዘጋጀው የአሽከርካሪዎች መማሪያ መጽሐፍ ላይ የተመሠረቱ ሲሆኑ፣ በራሳችን አገላለጽ የተጻፉ ናቸው። የትራፊክና የመንጃ ፈቃድ ሕጎች በኢትዮጵያ የፍትሕ ሚኒስቴር ድረ-ገጽ ላይ ታትመዋል። እዚህ ማንበብ ይችላሉ፦
- የትራፊክ መቆጣጠሪያ፣ ደንብ ቁጥር 557/2016፦ https://justice.gov.et/en/law/road-transport-traffic-control-council-of-ministers-regulation/
- የመንገድ ትራንስፖርት፣ አዋጅ ቁጥር 1274/2014፦ https://justice.gov.et/en/law/road-transport-proclamation/
- የአሽከርካሪ ፈቃድ፣ አዋጅ ቁጥር 1074/2010፦ https://justice.gov.et/en/law/drivers-qualification-certification-license-proclamation-2/
በመተግበሪያው ያለው ከሕጉ ጋር ልዩነት ካለው ሕጉ ተፈጻሚ ይሆናል። እነዚህን አገናኞች በመተግበሪያው ውስጥ በመገለጫ > ስለ መተግበሪያው ያገኛሉ።

የሚያገኙት
- ሙሉውን የጥናት መጽሐፍ በምዕራፍ የሚሸፍኑ ከ3,500 በላይ የልምምድ ጥያቄዎች
- መልሱ ለምን ትክክል እንደሆነ የሚያስረዱ ግልጽ ማብራሪያዎች
- ዝግጁነትዎን የሚለኩባቸው በጊዜ የተገደቡ ሞዴል ፈተናዎች
- የትራፊክ ምልክቶች ከሥዕሎቻቸው ጋር
- በምዕራፍና በትምህርት የተደራጀ ሙሉ የንባብ ይዘት፣ ከፍለጋና ከዕልባት ጋር

ያለ ኢንተርኔት ይማሩ
ከመጀመሪያው አገልግሎት በኋላ ጥያቄዎቹ፣ መጽሐፉና ምልክቶቹ በስልክዎ ላይ ይቀመጣሉ።

ነጻና ሙሉ አገልግሎት
በነጻ፦ ስለ አስጠንቃቂ ምልክቶች ያሉት ትምህርቶች፣ አስጠንቃቂ ምልክቶችና ጥያቄዎቻቸው፣ የሌሎቹ ትምህርቶች የመጀመሪያ አንቀጽ እና አንድ ሞዴል ፈተና። የሚከፈልበት ዕቅድ ሁሉንም ምዕራፎች፣ ጥያቄዎችና ሞዴል ፈተናዎች ይከፍታል። ዋጋውን ከመክፈልዎ በፊት ያያሉ።

ዜይ ድራይቭ መንጃ ፈቃድ አይሰጥም፣ ፈተናም አያስይዝም፤ መጠቀሙም ፈተናውን እንደሚያልፉ ዋስትና አይሰጥም። ጥያቄዎቹ የእኛ የልምምድ ጥያቄዎች ናቸው።

ጥያቄ ካለዎት በመተግበሪያው ውስጥ እገዛን ይጠቀሙ ወይም ወደ support@zeydrive.com ይጻፉ።
```
