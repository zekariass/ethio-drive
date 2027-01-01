# Google Play listing text

The text to paste into Play Console → ZEY Drive → **Grow users → Store presence → Main store listing** (menu names can change). Keep this file equal to what is live.

**Why the disclaimer and links are there.** On 2026-12-25 Google rejected the app: _Misleading Claims, "Missing Source Link for Government Information"_, place: full description. An app with government information that is not a government app must show links to the original sources and say clearly that it doesn't represent a government. So:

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
Get ready for your Ethiopian driving licence theory test with ZEY Drive, a mobile learning app designed to make studying easier. Learn road rules, understand traffic signs and test your knowledge through structured lessons and thousands of practice questions, all in Amharic.

Disclaimer
ZEY Drive is an independent, private study aid. It is not a government app and is not affiliated with or endorsed by any government entity.

Sources of Government Information
The lessons are based on the drivers' training book of Ethiopia's Federal Transport Authority (2008 E.C.), in our own words. Laws, from the Ministry of Justice:
- Traffic control 557/2024: https://justice.gov.et/en/law/road-transport-traffic-control-council-of-ministers-regulation/
- Road transport 1274/2022: https://justice.gov.et/en/law/road-transport-proclamation/
- Driver's licence 1074/2018: https://justice.gov.et/en/law/drivers-qualification-certification-license-proclamation-2/

Explore ZEY Drive Features:

✅ Study for Every Licence Category 🚘
Explore learning materials covering motorcycles, cars, taxis, public transport and cargo vehicles.

✅ Learn at Your Own Pace 📚
Break down driving topics into short, easy-to-understand lessons that make studying more convenient.

✅ Thousands of Practice Questions ✍️
Improve your understanding with more than 3,500 questions, including helpful explanations to understand why an answer is correct.

✅ Realistic Practice Exams ⏱️
Challenge yourself with timed mock tests and evaluate how well you are prepared.

✅ Master Traffic Signs 🚦
Explore all 165 traffic signs and strengthen your ability to recognise and understand their meanings.

✅ Study Without Internet 📵
Continue learning wherever you are. Your study materials remain accessible offline after the initial launch.

✅ Four Interface Languages 🌍
Choose from Amharic, English, Afaan Oromoo and Tigrinya for a more comfortable app experience.

✅ Start Free, Learn More with Premium ⭐
Access selected lessons, warning signs, related practice questions and a mock test at no cost. Upgrade to a paid plan for access to the complete learning experience.

Whether you are just starting to learn or refreshing your driving knowledge, ZEY Drive gives you a convenient way to prepare for your theory test.

Questions or problems? Use Help inside the app or write to support@zeydrive.com.
```

## Amharic: short description

```
ለመንጃ ፈቃድ የንድፈ ሐሳብ ፈተና የጥናት መርጃ። የግል መተግበሪያ እንጂ የመንግሥት አይደለም።
```

## Amharic: full description

Written by Claude. Have a native speaker read it before you use it.

```
በዜይ ድራይቭ ለኢትዮጵያ የመንጃ ፈቃድ የንድፈ ሐሳብ ፈተና ይዘጋጁ። ጥናትን ቀላል ለማድረግ የተሠራ የሞባይል መማሪያ መተግበሪያ ነው። በተደራጁ ትምህርቶችና በሺዎች በሚቆጠሩ የልምምድ ጥያቄዎች የመንገድ ደንቦችን ይማሩ፣ የትራፊክ ምልክቶችን ይረዱ፣ እውቀትዎን ይፈትኑ፤ ሁሉም በአማርኛ።

ማሳሰቢያ
ዜይ ድራይቭ ገለልተኛ የግል የጥናት መርጃ ነው። የመንግሥት መተግበሪያ አይደለም፤ ከማንኛውም የመንግሥት ተቋም ጋር ግንኙነት ወይም የእነርሱ ድጋፍ የለውም።

የመንግሥት መረጃ ምንጮች
ትምህርቶቹ በፌዴራል ትራንስፖርት ባለስልጣን የአሽከርካሪዎች መማሪያ መጽሐፍ (2008 ዓ.ም) ላይ የተመሠረቱ ሲሆኑ በራሳችን አገላለጽ የተጻፉ ናቸው። ሕጎቹ፣ ከፍትሕ ሚኒስቴር፦
- የትራፊክ መቆጣጠሪያ 557/2016፦ https://justice.gov.et/en/law/road-transport-traffic-control-council-of-ministers-regulation/
- የመንገድ ትራንስፖርት 1274/2014፦ https://justice.gov.et/en/law/road-transport-proclamation/
- የአሽከርካሪ ፈቃድ 1074/2010፦ https://justice.gov.et/en/law/drivers-qualification-certification-license-proclamation-2/

የዜይ ድራይቭ ባህሪያት፦

✅ ለሁሉም የመንጃ ፈቃድ ደረጃዎች ያጥኑ 🚘
ለሞተር ሳይክል፣ አውቶሞቢል፣ ታክሲ፣ ህዝብና ጭነት ተሽከርካሪዎች የተዘጋጀ የትምህርት ይዘት።

✅ በራስዎ ፍጥነት ይማሩ 📚
የማሽከርከር ርዕሶች ለጥናት በሚመቹ፣ አጫጭርና በቀላሉ በሚገቡ ትምህርቶች ቀርበዋል።

✅ በሺዎች የሚቆጠሩ የልምምድ ጥያቄዎች ✍️
ከ3,500 በላይ ጥያቄዎች፣ መልሱ ለምን ትክክል እንደሆነ ከሚያስረዱ ማብራሪያዎች ጋር።

✅ እውነተኛ መሰል የልምምድ ፈተናዎች ⏱️
በጊዜ በተገደቡ ሞዴል ፈተናዎች ራስዎን ይፈትኑ፤ ምን ያህል እንደተዘጋጁ ይመዝኑ።

✅ የትራፊክ ምልክቶችን ይወቁ 🚦
165ቱንም የትራፊክ ምልክቶች ያጥኑ፤ ምልክቶችን የመለየትና ትርጉማቸውን የመረዳት ችሎታዎን ያጠናክሩ።

✅ ያለ ኢንተርኔት ያጥኑ 📵
የትም ቢሆኑ መማርዎን ይቀጥሉ። ከመጀመሪያው አገልግሎት በኋላ የጥናት ይዘቱ ያለ ኢንተርኔት ይገኛል።

✅ አራት የመተግበሪያ ቋንቋዎች 🌍
አማርኛ፣ እንግሊዝኛ፣ አፋን ኦሮሞ ወይም ትግርኛ ይምረጡ።

✅ በነጻ ይጀምሩ፣ በፕሪሚየም የበለጠ ይማሩ ⭐
የተመረጡ ትምህርቶችን፣ አስጠንቃቂ ምልክቶችን፣ ተዛማጅ የልምምድ ጥያቄዎችንና አንድ ሞዴል ፈተና በነጻ ያግኙ። ሙሉውን ትምህርት ለማግኘት የሚከፈልበትን ዕቅድ ይምረጡ።

ገና እየጀመሩም ይሁን እውቀትዎን እያደሱ፣ ዜይ ድራይቭ ለንድፈ ሐሳብ ፈተናዎ የሚዘጋጁበት ምቹ መንገድ ይሰጥዎታል።

ጥያቄ ካለዎት በመተግበሪያው ውስጥ እገዛን ይጠቀሙ ወይም ወደ support@zeydrive.com ይጻፉ።
```
