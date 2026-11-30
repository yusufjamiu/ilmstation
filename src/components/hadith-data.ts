/* Imam an-Nawawi's Forty Hadith, for the Hadith quiz.
   Each "text" is a key sentence copied word for word from the Arabic of the collection
   (fawazahmed0/hadith-api, edition ara-nawawi), punctuation removed. Narrator, the collection
   that reported it, and the topic are given for each. Left out: 8 and 14 (need a teacher's
   explanation), and 30, 31, 39 and 41 (graded weak by some scholars), so the quiz only uses
   hadith accepted as authentic. */
export type Hadith = { n: number; text: string; narrator: [string, string]; source: [string, string]; topic: [string, string] };
export const NAWAWI: Hadith[] = [
 { "n": 1, "text": "إنَّمَا الْأَعْمَالُ بِالنِّيَّاتِ وَإِنَّمَا لِكُلِّ امْرِئٍ مَا نَوَى", "narrator": [  "Umar ibn al-Khattab",  "عمر بن الخطاب" ], "source": [  "Bukhari & Muslim",  "البخاري ومسلم" ], "topic": [  "Actions are judged by intentions",  "الأعمال بالنيات" ]
 },
 { "n": 2, "text": "أَنْ تَعْبُدَ اللَّهَ كَأَنَّك تَرَاهُ فَإِنْ لَمْ تَكُنْ تَرَاهُ فَإِنَّهُ يَرَاك", "narrator": [  "Umar ibn al-Khattab",  "عمر بن الخطاب" ], "source": [  "Muslim",  "مسلم" ], "topic": [  "Islam, Iman and Ihsan",  "الإسلام والإيمان والإحسان" ]
 },
 { "n": 3, "text": "بُنِيَ الْإِسْلَامُ عَلَى خَمْسٍ شَهَادَةِ أَنْ لَا إلَهَ إلَّا اللَّهُ وَأَنَّ مُحَمَّدًا رَسُولُ اللَّهِ", "narrator": [  "Abdullah ibn Umar",  "عبد الله بن عمر" ], "source": [  "Bukhari & Muslim",  "البخاري ومسلم" ], "topic": [  "The five pillars of Islam",  "أركان الإسلام" ]
 },
 { "n": 4, "text": "إنَّ أَحَدَكُمْ يُجْمَعُ خَلْقُهُ فِي بَطْنِ أُمِّهِ أَرْبَعِينَ يَوْمًا نُطْفَةً", "narrator": [  "Abdullah ibn Mas'ud",  "عبد الله بن مسعود" ], "source": [  "Bukhari & Muslim",  "البخاري ومسلم" ], "topic": [  "Our creation and destiny",  "خلق الإنسان والقدر" ]
 },
 { "n": 5, "text": "مَنْ أَحْدَثَ فِي أَمْرِنَا هَذَا مَا لَيْسَ مِنْهُ فَهُوَ رَدٌّ", "narrator": [  "Aishah",  "عائشة" ], "source": [  "Bukhari & Muslim",  "البخاري ومسلم" ], "topic": [  "Rejecting new things in the religion",  "رد البدع" ]
 },
 { "n": 6, "text": "إنَّ الْحَلَالَ بَيِّنٌ وَإِنَّ الْحَرَامَ بَيِّنٌ وَبَيْنَهُمَا أُمُورٌ مُشْتَبِهَاتٌ", "narrator": [  "An-Nu'man ibn Bashir",  "النعمان بن بشير" ], "source": [  "Bukhari & Muslim",  "البخاري ومسلم" ], "topic": [  "The halal and the haram are clear",  "الحلال بين والحرام بين" ]
 },
 { "n": 7, "text": "الدِّينُ النَّصِيحَةُ قُلْنَا لِمَنْ قَالَ لِلَّهِ وَلِكِتَابِهِ وَلِرَسُولِهِ وَلِأَئِمَّةِ الْمُسْلِمِينَ وَعَامَّتِهِمْ", "narrator": [  "Tamim ad-Dari",  "تميم الداري" ], "source": [  "Muslim",  "مسلم" ], "topic": [  "Religion is sincere advice",  "الدين النصيحة" ]
 },
 { "n": 9, "text": "مَا نَهَيْتُكُمْ عَنْهُ فَاجْتَنِبُوهُ وَمَا أَمَرْتُكُمْ بِهِ فَأْتُوا مِنْهُ مَا اسْتَطَعْتُمْ", "narrator": [  "Abu Hurayrah",  "أبو هريرة" ], "source": [  "Bukhari & Muslim",  "البخاري ومسلم" ], "topic": [  "Do what you can of what is commanded",  "فأتوا منه ما استطعتم" ]
 },
 { "n": 10, "text": "إنَّ اللَّهَ طَيِّبٌ لَا يَقْبَلُ إلَّا طَيِّبًا", "narrator": [  "Abu Hurayrah",  "أبو هريرة" ], "source": [  "Muslim",  "مسلم" ], "topic": [  "Allah accepts only what is good",  "إن الله طيب لا يقبل إلا طيبا" ]
 },
 { "n": 11, "text": "دَعْ مَا يُرِيبُك إلَى مَا لَا يُرِيبُك", "narrator": [  "Al-Hasan ibn Ali",  "الحسن بن علي" ], "source": [  "Tirmidhi & An-Nasa'i",  "الترمذي والنسائي" ], "topic": [  "Leave what makes you doubt",  "دع ما يريبك" ]
 },
 { "n": 12, "text": "مِنْ حُسْنِ إسْلَامِ الْمَرْءِ تَرْكُهُ مَا لَا يَعْنِيهِ", "narrator": [  "Abu Hurayrah",  "أبو هريرة" ], "source": [  "Tirmidhi",  "الترمذي" ], "topic": [  "Leaving what does not concern you",  "ترك ما لا يعني" ]
 },
 { "n": 13, "text": "لَا يُؤْمِنُ أَحَدُكُمْ حَتَّى يُحِبَّ لِأَخِيهِ مَا يُحِبُّ لِنَفْسِهِ", "narrator": [  "Anas ibn Malik",  "أنس بن مالك" ], "source": [  "Bukhari & Muslim",  "البخاري ومسلم" ], "topic": [  "Love for your brother what you love for yourself",  "حب الخير للمسلمين" ]
 },
 { "n": 15, "text": "مَنْ كَانَ يُؤْمِنُ بِاَللَّهِ وَالْيَوْمِ الْآخِرِ فَلْيَقُلْ خَيْرًا أَوْ لِيَصْمُتْ", "narrator": [  "Abu Hurayrah",  "أبو هريرة" ], "source": [  "Bukhari & Muslim",  "البخاري ومسلم" ], "topic": [  "Speak good or stay silent",  "فليقل خيرا أو ليصمت" ]
 },
 { "n": 16, "text": "أَوْصِنِي قَالَ لَا تَغْضَبْ فَرَدَّدَ مِرَارًا قَالَ لَا تَغْضَبْ", "narrator": [  "Abu Hurayrah",  "أبو هريرة" ], "source": [  "Bukhari",  "البخاري" ], "topic": [  "Do not get angry",  "لا تغضب" ]
 },
 { "n": 17, "text": "إنَّ اللَّهَ كَتَبَ الْإِحْسَانَ عَلَى كُلِّ شَيْءٍ", "narrator": [  "Shaddad ibn Aws",  "شداد بن أوس" ], "source": [  "Muslim",  "مسلم" ], "topic": [  "Excellence in everything",  "الإحسان في كل شيء" ]
 },
 { "n": 18, "text": "اتَّقِ اللَّهَ حَيْثُمَا كُنْت وَأَتْبِعْ السَّيِّئَةَ الْحَسَنَةَ تَمْحُهَا وَخَالِقْ النَّاسَ بِخُلُقٍ حَسَنٍ", "narrator": [  "Abu Dharr & Mu'adh ibn Jabal",  "أبو ذر ومعاذ بن جبل" ], "source": [  "Tirmidhi",  "الترمذي" ], "topic": [  "Fear Allah wherever you are",  "اتق الله حيثما كنت" ]
 },
 { "n": 19, "text": "احْفَظْ اللَّهَ يَحْفَظْك احْفَظْ اللَّهَ تَجِدْهُ تُجَاهَك إذَا سَأَلْت فَاسْأَلْ اللَّهَ وَإِذَا اسْتَعَنْت فَاسْتَعِنْ بِاَللَّهِ", "narrator": [  "Ibn Abbas",  "ابن عباس" ], "source": [  "Tirmidhi",  "الترمذي" ], "topic": [  "Be mindful of Allah",  "احفظ الله يحفظك" ]
 },
 { "n": 20, "text": "إنَّ مِمَّا أَدْرَكَ النَّاسُ مِنْ كَلَامِ النُّبُوَّةِ الْأُولَى إذَا لَمْ تَسْتَحِ فَاصْنَعْ مَا شِئْت", "narrator": [  "Abu Mas'ud al-Badri",  "أبو مسعود البدري" ], "source": [  "Bukhari",  "البخاري" ], "topic": [  "Modesty",  "الحياء" ]
 },
 { "n": 21, "text": "قُلْ آمَنْت بِاَللَّهِ ثُمَّ اسْتَقِمْ", "narrator": [  "Sufyan ibn Abdullah",  "سفيان بن عبد الله" ], "source": [  "Muslim",  "مسلم" ], "topic": [  "Believe, then be steadfast",  "آمنت بالله ثم استقم" ]
 },
 { "n": 22, "text": "أَرَأَيْت إذَا صَلَّيْت الْمَكْتُوبَاتِ وَصُمْت رَمَضَانَ وَأَحْلَلْت الْحَلَالَ وَحَرَّمْت الْحَرَامَ", "narrator": [  "Jabir ibn Abdullah",  "جابر بن عبد الله" ], "source": [  "Muslim",  "مسلم" ], "topic": [  "The obligations lead to Paradise",  "أداء الفرائض طريق الجنة" ]
 },
 { "n": 23, "text": "الطَّهُورُ شَطْرُ الْإِيمَانِ وَالْحَمْدُ لِلَّهِ تَمْلَأُ الْمِيزَانَ", "narrator": [  "Abu Malik al-Ash'ari",  "أبو مالك الأشعري" ], "source": [  "Muslim",  "مسلم" ], "topic": [  "Purification is half of faith",  "الطهور شطر الإيمان" ]
 },
 { "n": 24, "text": "يَا عِبَادِي إنِّي حَرَّمْت الظُّلْمَ عَلَى نَفْسِي وَجَعَلْته بَيْنَكُمْ مُحَرَّمًا فَلَا تَظَالَمُوا", "narrator": [  "Abu Dharr al-Ghifari",  "أبو ذر الغفاري" ], "source": [  "Muslim",  "مسلم" ], "topic": [  "Oppression is forbidden",  "تحريم الظلم" ]
 },
 { "n": 25, "text": "إنَّ بِكُلِّ تَسْبِيحَةٍ صَدَقَةً وَكُلِّ تَكْبِيرَةٍ صَدَقَةً وَكُلِّ تَحْمِيدَةٍ صَدَقَةً", "narrator": [  "Abu Dharr al-Ghifari",  "أبو ذر الغفاري" ], "source": [  "Muslim",  "مسلم" ], "topic": [  "Every good deed is charity",  "كل معروف صدقة" ]
 },
 { "n": 26, "text": "كُلُّ سُلَامَى مِنْ النَّاسِ عَلَيْهِ صَدَقَةٌ كُلَّ يَوْمٍ تَطْلُعُ فِيهِ الشَّمْسُ", "narrator": [  "Abu Hurayrah",  "أبو هريرة" ], "source": [  "Bukhari & Muslim",  "البخاري ومسلم" ], "topic": [  "Charity is due on every joint",  "الصدقة على كل سلامى" ]
 },
 { "n": 27, "text": "الْبِرُّ حُسْنُ الْخُلُقِ وَالْإِثْمُ مَا حَاكَ فِي صَدْرِك وَكَرِهْت أَنْ يَطَّلِعَ عَلَيْهِ النَّاسُ", "narrator": [  "An-Nawwas ibn Sam'an",  "النواس بن سمعان" ], "source": [  "Muslim",  "مسلم" ], "topic": [  "Righteousness is good character",  "البر حسن الخلق" ]
 },
 { "n": 28, "text": "فَعَلَيْكُمْ بِسُنَّتِي وَسُنَّةِ الْخُلَفَاءِ الرَّاشِدِينَ الْمَهْدِيينَ عَضُّوا عَلَيْهَا بِالنَّوَاجِذِ", "narrator": [  "Al-Irbad ibn Sariyah",  "العرباض بن سارية" ], "source": [  "Abu Dawud & Tirmidhi",  "أبو داود والترمذي" ], "topic": [  "Holding to the Sunnah",  "لزوم السنة" ]
 },
 { "n": 29, "text": "تَعْبُدُ اللَّهَ لَا تُشْرِكْ بِهِ شَيْئًا وَتُقِيمُ الصَّلَاةَ وَتُؤْتِي الزَّكَاةَ", "narrator": [  "Mu'adh ibn Jabal",  "معاذ بن جبل" ], "source": [  "Tirmidhi",  "الترمذي" ], "topic": [  "Deeds that lead to Paradise",  "أعمال تدخل الجنة" ]
 },
 { "n": 32, "text": "لَا ضَرَرَ وَلَا ضِرَارَ", "narrator": [  "Abu Sa'id al-Khudri",  "أبو سعيد الخدري" ], "source": [  "Ibn Majah & Ad-Daraqutni",  "ابن ماجه والدارقطني" ], "topic": [  "No harm and no harming back",  "لا ضرر ولا ضرار" ]
 },
 { "n": 33, "text": "لَكِنَّ الْبَيِّنَةَ عَلَى الْمُدَّعِي وَالْيَمِينَ عَلَى مَنْ أَنْكَرَ", "narrator": [  "Ibn Abbas",  "ابن عباس" ], "source": [  "Al-Bayhaqi",  "البيهقي" ], "topic": [  "Proof is upon the claimant",  "البينة على المدعي" ]
 },
 { "n": 34, "text": "مَنْ رَأَى مِنْكُمْ مُنْكَرًا فَلْيُغَيِّرْهُ بِيَدِهِ فَإِنْ لَمْ يَسْتَطِعْ فَبِلِسَانِهِ", "narrator": [  "Abu Sa'id al-Khudri",  "أبو سعيد الخدري" ], "source": [  "Muslim",  "مسلم" ], "topic": [  "Changing what is wrong",  "تغيير المنكر" ]
 },
 { "n": 35, "text": "لَا تَحَاسَدُوا وَلَا تَنَاجَشُوا وَلَا تَبَاغَضُوا وَلَا تَدَابَرُوا", "narrator": [  "Abu Hurayrah",  "أبو هريرة" ], "source": [  "Muslim",  "مسلم" ], "topic": [  "Brotherhood in Islam",  "أخوة الإسلام" ]
 },
 { "n": 36, "text": "مَنْ نَفَّسَ عَنْ مُؤْمِنٍ كُرْبَةً مِنْ كُرَبِ الدُّنْيَا نَفَّسَ اللَّهُ عَنْهُ كُرْبَةً مِنْ كُرَبِ يَوْمِ الْقِيَامَةِ", "narrator": [  "Abu Hurayrah",  "أبو هريرة" ], "source": [  "Muslim",  "مسلم" ], "topic": [  "Relieving a believer's hardship",  "تفريج الكرب" ]
 },
 { "n": 37, "text": "إنَّ اللَّهَ كَتَبَ الْحَسَنَاتِ وَالسَّيِّئَاتِ ثُمَّ بَيَّنَ ذَلِكَ", "narrator": [  "Ibn Abbas",  "ابن عباس" ], "source": [  "Bukhari & Muslim",  "البخاري ومسلم" ], "topic": [  "Good and bad deeds are recorded",  "كتابة الحسنات والسيئات" ]
 },
 { "n": 38, "text": "مَنْ عَادَى لِي وَلِيًّا فَقْد آذَنْتهُ بِالْحَرْبِ", "narrator": [  "Abu Hurayrah",  "أبو هريرة" ], "source": [  "Bukhari",  "البخاري" ], "topic": [  "The friends of Allah",  "أولياء الله" ]
 },
 { "n": 40, "text": "كُنْ فِي الدُّنْيَا كَأَنَّك غَرِيبٌ أَوْ عَابِرُ سَبِيلٍ", "narrator": [  "Abdullah ibn Umar",  "عبد الله بن عمر" ], "source": [  "Bukhari",  "البخاري" ], "topic": [  "Be in this world like a stranger",  "كن في الدنيا كأنك غريب" ]
 },
 { "n": 42, "text": "يَا ابْنَ آدَمَ إِنَّكَ مَا دَعَوْتنِي وَرَجَوْتنِي غَفَرْتُ لَك عَلَى مَا كَانَ مِنْك وَلَا أُبَالِي", "narrator": [  "Anas ibn Malik",  "أنس بن مالك" ], "source": [  "Tirmidhi",  "الترمذي" ], "topic": [  "Allah's forgiveness is vast",  "سعة مغفرة الله" ]
 }
];
