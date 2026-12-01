/* Editable game content. Later this moves to Firebase so the admin page can change it
   without a code release. */

export const AD_EMAIL = "admin@ilmstation.com";

/** Every billboard has its own id, name and advert. Leave `ad` empty and the board
    shows the "advertise here" message. */
export type Advert = {
  brand: string;
  headline: string;
  line: string;
  bg: string;
  fg: string;
  imageUrl?: string; // a real uploaded banner (1000 × 400) replaces the drawn design
  videoUrl?: string; // optional, plays only when a player taps the board
  link?: string;
};
/** A billboard belongs to an area; the game places it beside the main street. */
export type Billboard = { id: string; name: string; district: string; ad?: Advert };

const COMING_SOON =
  "Biography coming soon. The IlmStation team will add it after review by our scholars panel.";

const HOMES =
  "A quiet residential street. Look for TO LET signs on the gates for houses you can rent, and LAND FOR SALE boards for plots you can buy and build on.";

const MSSN_ST =
  "The Muslim students' road on campus: the central mosque, the MSSN secretariat, the sports field and the meeting point where brothers and sisters gist, plan programmes and remind one another.";

export type Street = { id: string; name: string; bio: string };
const ILORIN_ST =
  "A street in Ilorin, Kwara State: the city of scholars, known for its Islamic learning.";
const ABUJA_ST = "An Abuja street: neat roads, offices, shops and homes, and a mosque never far.";
const KANO_ST =
  "A Kano street: traders, taxis, the call to prayer from many mosques and the smell of suya.";
const KANO_OLD =
  "Inside the old city walls: Hausa family houses of red earth, with horned roof corners and carved doorways.";
const MADINAH_ST =
  "A street in Madinah, named after a Companion of the Prophet ﷺ: villas, apartments and date palms.";
const IUM_ST =
  "The heart of campus: the university mosque, the student office, the sports field and the shaded meeting point.";
export const STREETS: Record<string, Street> = {
  ibrahimkhalil: {
    id: "ibrahimkhalil",
    name: "Ibrahim Al-Khalil Road",
    bio: "The road from the south up to Al-Masjid Al-Haram, lined with hotels for pilgrims.",
  },
  ajyad: {
    id: "ajyad",
    name: "Ajyad Street",
    bio: "Hotels and shops a short walk from the Haram.",
  },
  aziziyahroad: {
    id: "aziziyahroad",
    name: "Aziziyah Road",
    bio: "Where many pilgrims stay, between the Haram and Mina.",
  },
  masjidalkhayf: {
    id: "masjidalkhayf",
    name: "Al-Khayf Street",
    bio: "A street of hotels and eateries in Aziziyah.",
  },
  mina: {
    id: "mina",
    name: "Mina Road",
    bio: "The road out to Mina, where pilgrims stay during Hajj.",
  },
  jamaratroad: {
    id: "jamaratroad",
    name: "Jamarat Road",
    bio: "The road through Mina to the Jamarat, where pilgrims stone the three pillars.",
  },
  minatents: {
    id: "minatents",
    name: "Tent City Street",
    bio: "Rows of white tents where pilgrims stay in Mina during the days of Hajj.",
  },
  khayf: {
    id: "khayf",
    name: "Masjid Al-Khayf Street",
    bio: "By Masjid Al-Khayf, where many Prophets prayed.",
  },
  arafatroad: {
    id: "arafatroad",
    name: "Arafat Road",
    bio: "Across the plain of Arafat to Jabal ar-Rahmah.",
  },
  namirah: {
    id: "namirah",
    name: "Namirah Street",
    bio: "By Masjid Namirah, where the khutbah of Arafat is given.",
  },
  muzdalifah: {
    id: "muzdalifah",
    name: "Muzdalifah Road",
    bio: "Muzdalifah, where pilgrims spend the night and gather pebbles.",
  },
  jeddahairportroad: {
    id: "jeddahairportroad",
    name: "Airport Road, Jeddah",
    bio: "The road to King Abdulaziz International Airport.",
  },
  jeddahcargo: {
    id: "jeddahcargo",
    name: "Hajj Terminal Road",
    bio: "Shops and eateries for travellers.",
  },
  kingfaisal: {
    id: "kingfaisal",
    name: "King Faisal Road",
    bio: "The ring road around Al-Masjid An-Nabawi, lined with hotels.",
  },
  abudharr: {
    id: "abudharr",
    name: "Abu Dharr Street",
    bio: "Hotels, dates and perfume shops near the Prophet's Mosque.",
  },
  qubaroad: {
    id: "qubaroad",
    name: "Quba Road",
    bio: "The road from the Prophet's Mosque to Masjid Quba, walked by the Prophet ﷺ every Saturday.",
  },
  awali: {
    id: "awali",
    name: "Al-Awali Street",
    bio: "Date farms and homes on the south side of Madinah.",
  },
  uhud: { id: "uhud", name: "Uhud Road", bio: "The road north towards Mount Uhud." },
  madinahairportroad: {
    id: "madinahairportroad",
    name: "Airport Road, Madinah",
    bio: "The road to Prince Mohammad bin Abdulaziz Airport.",
  },
  madinahcargo: {
    id: "madinahcargo",
    name: "Airport Market Road",
    bio: "Shops and eateries for travellers.",
  },
  onikijipa: {
    id: "onikijipa",
    name: "Mufti Sheikh Sulaiman Farooq Onikijipa Street",
    bio: COMING_SOON,
  },
  alaro: { id: "alaro", name: "Sheikh Prof. AbdulMajeed Alaro Street", bio: COMING_SOON },
  lafiaji: { id: "lafiaji", name: "Dr. Sanusi Lafiaji Street", bio: COMING_SOON },
  emirsroad: {
    id: "emirsroad",
    name: "Emir's Road",
    bio: "The road to the palace of the Emir of Ilorin and the Ilorin Central Mosque, in the old heart of the city.",
  },
  ojaoba: {
    id: "ojaoba",
    name: "Oja-Oba Road",
    bio: "Beside Oja-Oba, the old king's market of Ilorin, near the Emir's palace.",
  },
  okelele: { id: "okelele", name: "Okelele Road", bio: ILORIN_ST },
  unilorinroad: {
    id: "unilorinroad",
    name: "University Road (Unilorin)",
    bio: "The main road through the University of Ilorin, past the faculties.",
  },
  mssnunilorin: { id: "mssnunilorin", name: "MSSN Avenue (Unilorin)", bio: MSSN_ST },
  tankeroad: {
    id: "tankeroad",
    name: "Tanke Road",
    bio: "Student lodges, eateries and cyber cafés outside the University of Ilorin.",
  },
  faterd: { id: "faterd", name: "Fate Road", bio: ILORIN_ST },
  gra: {
    id: "gra",
    name: "GRA Road",
    bio: "Big houses behind high walls in the Government Reserved Area.",
  },
  airportrd: {
    id: "airportrd",
    name: "Airport Road",
    bio: "The road out to Ilorin International Airport.",
  },
  adewoleroad: { id: "adewoleroad", name: "Adewole Road", bio: ILORIN_ST },
  kwasuroad: {
    id: "kwasuroad",
    name: "University Road (KWASU)",
    bio: "The road through Kwara State University, Malete, past the faculties.",
  },
  mssnkwasu: { id: "mssnkwasu", name: "MSSN Avenue (KWASU)", bio: MSSN_ST },
  malete: {
    id: "malete",
    name: "Malete Road",
    bio: "Student lodges, eateries and shops outside Kwara State University, Malete.",
  },
  akeroad: {
    id: "akeroad",
    name: "Ake Road",
    bio: "In the old heart of Abeokuta, near the Ake palace and the Abeokuta Central Mosque.",
  },
  kutoroad: {
    id: "kutoroad",
    name: "Kuto Road",
    bio: "Kuto market and the busy road to Olumo Rock.",
  },
  itokuroad: {
    id: "itokuroad",
    name: "Itoku Road",
    bio: "The adire (tie-dye) market of Itoku, famous all over Nigeria.",
  },
  crescentroad: {
    id: "crescentroad",
    name: "University Road (Crescent)",
    bio: "The road through Crescent University, Abeokuta, past the colleges.",
  },
  mssncrescent: { id: "mssncrescent", name: "MSSN Avenue (Crescent)", bio: MSSN_ST },
  crescentlodge: {
    id: "crescentlodge",
    name: "Bola Ajibola Road",
    bio: "Student lodges and shops outside Crescent University, Abeokuta.",
  },
  /* Madinah neighbourhoods */
  sultanahroad: {
    id: "sultanahroad",
    name: "Sultanah Road",
    bio: "Madinah's busy high street: cafés, restaurants, perfume shops and family villas behind.",
  },
  khudri: { id: "khudri", name: "Abu Sa'id Al-Khudri Street", bio: MADINAH_ST },
  salmanfarsi: { id: "salmanfarsi", name: "Salman Al-Farsi Street", bio: MADINAH_ST },
  /* the new neighbourhoods: villas with pools, the business district and the starter homes */
  rawdahroad: {
    id: "rawdahroad",
    name: "Ar-Rawdah Boulevard",
    bio: "Madinah's finest villas: private pools, gardens and palm-lined driveways. Villas here are for sale.",
  },
  yasminstreet: { id: "yasminstreet", name: "Al-Yasmin Street", bio: "Quiet villas with pools and gardens." },
  nakheelstreet: { id: "nakheelstreet", name: "An-Nakheel Street", bio: "Quiet villas with pools and gardens." },
  kingsalmanroad: {
    id: "kingsalmanroad",
    name: "King Salman Road",
    bio: "Madinah's business district: glass towers, company offices, AlBaik, ½ Million and the busiest coffee corner in town.",
  },
  marifahstreet: {
    id: "marifahstreet",
    name: "Al-Ma'rifah Street",
    bio: "Restaurants and coffee shops between the office towers.",
  },
  tijarahstreet: {
    id: "tijarahstreet",
    name: "At-Tijarah Street",
    bio: "Cafés, a decor studio and more restaurants behind the towers.",
  },
  hijrahroad: {
    id: "hijrahroad",
    name: "Al-Hijrah Gardens Road",
    bio: "Neat small houses for new families in Madinah. Every new player is given a home in a neighbourhood they choose.",
  },
  ansarstreet: { id: "ansarstreet", name: "Al-Ansar Street", bio: "Small family houses and a corner shop." },
  muhajirstreet: { id: "muhajirstreet", name: "Al-Muhajirin Street", bio: "Small family houses and a corner shop." },
  aqiqroad: {
    id: "aqiqroad",
    name: "Wadi Al-Aqiq Road",
    bio: "Big villas with swimming pools by the blessed valley of Al-Aqiq.",
  },
  zahrastreet: { id: "zahrastreet", name: "Az-Zahra Street", bio: "Villas with pools and gardens." },
  wardstreet: { id: "wardstreet", name: "Al-Ward Street", bio: "Villas with pools and gardens." },
  shuranroad: {
    id: "shuranroad",
    name: "Shuran Road",
    bio: "Apartment buildings, bakeries and corner shops: homes for young families and students.",
  },
  bilalstreet: { id: "bilalstreet", name: "Bilal ibn Rabah Street", bio: MADINAH_ST },
  ammarstreet: { id: "ammarstreet", name: "Ammar ibn Yasir Street", bio: MADINAH_ST },
  awaliroad: {
    id: "awaliroad",
    name: "Al-Awali Road",
    bio: "Quiet roads of white villas among the date farms south of the Prophet's Mosque ﷺ.",
  },
  anasstreet: { id: "anasstreet", name: "Anas ibn Malik Street", bio: MADINAH_ST },
  saadstreet: { id: "saadstreet", name: "Sa'd ibn Mu'adh Street", bio: MADINAH_ST },
  khalidiyyahroad: {
    id: "khalidiyyahroad",
    name: "Al-Khalidiyyah Road",
    bio: "Family villas, parks and a busy coffee corner.",
  },
  musabstreet: { id: "musabstreet", name: "Mus'ab ibn Umair Street", bio: MADINAH_ST },
  ubayystreet: { id: "ubayystreet", name: "Ubayy ibn Ka'b Street", bio: MADINAH_ST },
  iumroad: {
    id: "iumroad",
    name: "University Road (Brothers)",
    bio: "The road through the brothers' campus of the Islamic University of Madinah.",
  },
  iumavenue: { id: "iumavenue", name: "Students' Avenue (Brothers)", bio: IUM_ST },
  iumlodge: {
    id: "iumlodge",
    name: "Al-Jamiah Street",
    bio: "Student residences, bookshops and eateries outside the brothers' campus.",
  },
  iumsroad: {
    id: "iumsroad",
    name: "Taibah University Road",
    bio: "The road through the female campus of Taibah University.",
  },
  iumsavenue: {
    id: "iumsavenue",
    name: "Taibah Avenue",
    bio: "The avenue of Taibah University's colleges, between the gate and the star roundabout.",
  },
  iumslodge: {
    id: "iumslodge",
    name: "Al-Ilm Street",
    bio: "Sisters' residences, bookshops and cafés outside Taibah University.",
  },
  miqatroad: {
    id: "miqatroad",
    name: "Miqat Road, Abyar Ali",
    bio: "The road to Masjid Dhul Hulayfah, the miqat of the people of Madinah, and the highway to Makkah.",
  },
  miqatbus: {
    id: "miqatbus",
    name: "Makkah Bus Station Road",
    bio: "Buses to Makkah leave from here, full of pilgrims in ihram saying the talbiyah.",
  },
  /* more of Madinah */
  iskanroad: {
    id: "iskanroad",
    name: "Al-Iskan Road",
    bio: "Blocks of family apartments, a busy bakery and a corner mosque on every street.",
  },
  zubairstreet: { id: "zubairstreet", name: "Az-Zubair ibn Al-Awwam Street", bio: MADINAH_ST },
  talhastreet: { id: "talhastreet", name: "Talhah ibn Ubaydillah Street", bio: MADINAH_ST },
  hariharoad: {
    id: "hariharoad",
    name: "Bani Harithah Road",
    bio: "Old Madinah families, date gardens and new villas side by side.",
  },
  jabirstreet: { id: "jabirstreet", name: "Jabir ibn Abdillah Street", bio: MADINAH_ST },
  usaidstreet: { id: "usaidstreet", name: "Usaid ibn Hudair Street", bio: MADINAH_ST },
  rawabiroad: {
    id: "rawabiroad",
    name: "Ar-Rawabi Road",
    bio: "New villas on the green edge of the city, with parks and wide pavements.",
  },
  abuayyub: {
    id: "abuayyub",
    name: "Abu Ayyub Al-Ansari Street",
    bio: "Named after the Companion who hosted the Prophet ﷺ when he arrived in Madinah.",
  },
  hassanstreet: { id: "hassanstreet", name: "Hassan ibn Thabit Street", bio: MADINAH_ST },
  qurbanroad: {
    id: "qurbanroad",
    name: "Qurban Road",
    bio: "Between Quba and the city: date farms, villas and the famous Quba walkway.",
  },
  muadhstreet: { id: "muadhstreet", name: "Mu'adh ibn Jabal Street", bio: MADINAH_ST },
  zaidstreet: { id: "zaidstreet", name: "Zaid ibn Thabit Street", bio: MADINAH_ST },
  aziziyahmroad: {
    id: "aziziyahmroad",
    name: "Al-Aziziyah Road, Madinah",
    bio: "Apartment towers, supermarkets and hotels for pilgrims a short drive from the Haram.",
  },
  abuhurairah: { id: "abuhurairah", name: "Abu Hurairah Street", bio: MADINAH_ST },
  aishahstreet: { id: "aishahstreet", name: "Umm Al-Mu'minin Aishah Street", bio: MADINAH_ST },
  uyunroad: {
    id: "uyunroad",
    name: "Al-Uyun Road",
    bio: "Springs once watered these date farms; now villas and quiet family streets.",
  },
  ibnumarstreet: { id: "ibnumarstreet", name: "Abdullah ibn Umar Street", bio: MADINAH_ST },
  ibnabbas: { id: "ibnabbas", name: "Abdullah ibn Abbas Street", bio: MADINAH_ST },
  uhudroad: {
    id: "uhudroad",
    name: "Sayyid Ash-Shuhada Road",
    bio: "The road to Mount Uhud, where the Battle of Uhud was fought in 3 AH, and the graves of the martyrs.",
  },
  hamzastreet: {
    id: "hamzastreet",
    name: "Hamzah ibn Abdil-Muttalib Street",
    bio: "Named after the uncle of the Prophet ﷺ, the Master of the Martyrs, buried at the foot of Uhud.",
  },
  rumah: {
    id: "rumah",
    name: "Jabal Ar-Rumah Street",
    bio: "Below the Archers' Hill, where the Prophet ﷺ placed fifty archers on the day of Uhud.",
  },
  khandaqroad: {
    id: "khandaqroad",
    name: "Al-Khandaq Road",
    bio: "Where the Muslims dug the Trench to defend Madinah in 5 AH. The Seven Mosques stand here by Mount Sal'.",
  },
  salmanstreet: {
    id: "salmanstreet",
    name: "Salman Al-Farsi Road (Khandaq)",
    bio: "Salman Al-Farsi suggested digging the trench; may Allah be pleased with him.",
  },
  fathstreet: { id: "fathstreet", name: "Al-Fath Street", bio: MADINAH_ST },
  abubakrroad: {
    id: "abubakrroad",
    name: "Abu Bakr As-Siddiq Road",
    bio: "Hotel towers, perfume and date shops, and pilgrims walking to the Haram day and night.",
  },
  /* Abuja */
  shehushagari: {
    id: "shehushagari",
    name: "Shehu Shagari Way",
    bio: "Abuja's grand avenue past the National Mosque and the Federal Secretariat.",
  },
  independenceave: { id: "independenceave", name: "Independence Avenue", bio: ABUJA_ST },
  constitutionave: { id: "constitutionave", name: "Constitution Avenue", bio: ABUJA_ST },
  aguiyiironsi: {
    id: "aguiyiironsi",
    name: "Aguiyi Ironsi Street, Maitama",
    bio: "Wide quiet roads of big walled mansions, embassies and gardens.",
  },
  ibbway: {
    id: "ibbway",
    name: "IBB Way, Maitama",
    bio: "Mansions behind high gates, and the green of Maitama.",
  },
  gana: {
    id: "gana",
    name: "Gana Street, Maitama",
    bio: "Leafy Maitama: villas, a juma'at mosque and flowering trees.",
  },
  aminukano: {
    id: "aminukano",
    name: "Aminu Kano Crescent, Wuse 2",
    bio: "Wuse's busy road of shops, eateries, banks and storey buildings.",
  },
  wusemarket: {
    id: "wusemarket",
    name: "Wuse Market Road",
    bio: "The road to Wuse Market, Abuja's biggest market.",
  },
  tafawabalewa: { id: "tafawabalewa", name: "Tafawa Balewa Way, Garki", bio: ABUJA_ST },
  gwarinpaave: {
    id: "gwarinpaave",
    name: "First Avenue, Gwarinpa",
    bio: "The main avenue of Gwarinpa estate, one of the biggest housing estates in Africa.",
  },
  gwarinpa3rd: {
    id: "gwarinpa3rd",
    name: "Third Avenue, Gwarinpa",
    bio: "Estate bungalows and duplexes with gardens, close by close.",
  },
  gwarinpa6th: {
    id: "gwarinpa6th",
    name: "Sixth Avenue, Gwarinpa",
    bio: "Estate homes, a market square and the estate mosque.",
  },
  kubwaexpress: {
    id: "kubwaexpress",
    name: "Kubwa Expressway",
    bio: "Kubwa's main road: shops, taxis and homes people can afford.",
  },
  kubwavillage: { id: "kubwavillage", name: "Kubwa Village Road", bio: ABUJA_ST },
  byazhin: { id: "byazhin", name: "Byazhin Road", bio: ABUJA_ST },
  nyanyaroad: {
    id: "nyanyaroad",
    name: "Nyanya–Keffi Road",
    bio: "Nyanya's busy road out of Abuja: buses, traders and cheaper rooms.",
  },
  nyanyamarket: { id: "nyanyamarket", name: "Nyanya Market Road", bio: ABUJA_ST },
  maraba: { id: "maraba", name: "Mararaba Street", bio: ABUJA_ST },
  abujaairportroad: {
    id: "abujaairportroad",
    name: "Airport Road, Abuja",
    bio: "The road to Nnamdi Azikiwe International Airport.",
  },
  abujacargo: { id: "abujacargo", name: "Airport Cargo Road, Abuja", bio: ABUJA_ST },
  uniabujaroad: {
    id: "uniabujaroad",
    name: "University Road (UniAbuja)",
    bio: "The road through the University of Abuja, past the faculties.",
  },
  mssnuniabuja: { id: "mssnuniabuja", name: "MSSN Avenue (UniAbuja)", bio: MSSN_ST },
  gwagwalada: {
    id: "gwagwalada",
    name: "Gwagwalada Road",
    bio: "Student lodges, eateries and shops outside the University of Abuja.",
  },
  /* Kano */
  kofarkudu: {
    id: "kofarkudu",
    name: "Kofar Kudu Road",
    bio: "The heart of the old walled city: the Emir's palace and the Central Mosque.",
  },
  kurmi: {
    id: "kurmi",
    name: "Kurmi Market Road",
    bio: "Kurmi Market: traders have sold cloth, leather and spices here for over 500 years.",
  },
  gidanmakama: { id: "gidanmakama", name: "Gidan Makama Street", bio: KANO_OLD },
  kofarmataroad: {
    id: "kofarmataroad",
    name: "Kofar Mata Road",
    bio: "The old dye pits of Kofar Mata, where indigo cloth is still dyed by hand.",
  },
  dala: {
    id: "dala",
    name: "Dala Hill Road",
    bio: "Below Dala Hill, where Kano began: old Hausa family houses of mud.",
  },
  yakasai: { id: "yakasai", name: "Yakasai Street", bio: KANO_OLD },
  nassarawagra: {
    id: "nassarawagra",
    name: "Lugard Avenue, Nassarawa GRA",
    bio: "Kano's GRA: big walled houses, wide roads and shady trees.",
  },
  racecourse: {
    id: "racecourse",
    name: "Race Course Road",
    bio: "Nassarawa GRA: villas, the club and government houses.",
  },
  audubako: { id: "audubako", name: "Audu Bako Way", bio: KANO_ST },
  sabongariroad: {
    id: "sabongariroad",
    name: "Francis Road, Sabon Gari",
    bio: "Sabon Gari: busy shops, the market and storey buildings.",
  },
  sabongarimkt: { id: "sabongarimkt", name: "Sabon Gari Market Road", bio: KANO_ST },
  fagge: { id: "fagge", name: "Fagge Road", bio: KANO_ST },
  dorayiroad: {
    id: "dorayiroad",
    name: "Dorayi Road",
    bio: "On the edge of Kano: cheaper homes, farms and a busy mosque.",
  },
  gwarzoroad: { id: "gwarzoroad", name: "Gwarzo Road", bio: KANO_ST },
  kabuga: { id: "kabuga", name: "Kabuga Street", bio: KANO_ST },
  kanoairportroad: {
    id: "kanoairportroad",
    name: "Airport Road, Kano",
    bio: "The road to Mallam Aminu Kano International Airport.",
  },
  kanocargo: { id: "kanocargo", name: "Airport Cargo Road, Kano", bio: KANO_ST },
  bukroad: {
    id: "bukroad",
    name: "University Road (BUK)",
    bio: "The road through Bayero University, Kano, past the faculties.",
  },
  mssnbuk: { id: "mssnbuk", name: "MSSN Avenue (BUK)", bio: MSSN_ST },
  rimingata: {
    id: "rimingata",
    name: "Rimin Gata Road",
    bio: "Student lodges, eateries and bookshops outside Bayero University.",
  },
  hikmahuniroad: {
    id: "hikmahuniroad",
    name: "Al-Hikmah University Road",
    bio: "The road into Al-Hikmah University, Adewole, Ilorin: a university with Islamic values.",
  },
  mssnhikmah: { id: "mssnhikmah", name: "MSSN Avenue (Al-Hikmah)", bio: MSSN_ST },
  hikmahlodge: {
    id: "hikmahlodge",
    name: "Hikmah Lodge Street",
    bio: "Student lodges, eateries and bookshops outside Al-Hikmah University.",
  },
  hikmahroad: {
    id: "hikmahroad",
    name: "Al-Hikmah Road",
    bio: "The road to Al-Hikmah University, Adewole.",
  },
  asadamroad: { id: "asadamroad", name: "Asa Dam Road", bio: ILORIN_ST },
  taiworoad: {
    id: "taiworoad",
    name: "Ibrahim Taiwo Road",
    bio: "Ilorin's busy business road: banks, shops and offices near the Post Office.",
  },
  ahmadubello: { id: "ahmadubello", name: "Ahmadu Bello Way", bio: ILORIN_ST },
  sulugambari: { id: "sulugambari", name: "Sulu Gambari Road", bio: ILORIN_ST },
  gaaakanbi: { id: "gaaakanbi", name: "Gaa-Akanbi Road", bio: ILORIN_ST },
  sangoroad: { id: "sangoroad", name: "Sango Road", bio: ILORIN_ST },
  mmiaroad: {
    id: "mmiaroad",
    name: "Airport Road, Ikeja",
    bio: "The road to Murtala Muhammed International Airport.",
  },
  mmiacargo: {
    id: "mmiacargo",
    name: "Cargo Road",
    bio: "Behind the airport: shops, eateries and offices for travellers.",
  },
  ilorinairportroad: {
    id: "ilorinairportroad",
    name: "Airport Road, Ilorin",
    bio: "The road to Ilorin International Airport.",
  },
  ilorincargo: { id: "ilorincargo", name: "Airport Cargo Road", bio: ILORIN_ST },
  offaroad: {
    id: "offaroad",
    name: "Offa Garage Road",
    bio: "Where the motor parks and mechanics are, and taxis wait for passengers.",
  },
  ridwanjamiu: { id: "ridwanjamiu", name: "Imam Ridwan Jamiu Street", bio: COMING_SOON },
  alilory: {
    id: "alilory",
    name: "Sheikh Adam Abdullahi Al-Ilory Street",
    bio: "Sheikh Adam Abdullahi Al-Ilory was a Nigerian scholar and author who founded the Markaz Arabic and Islamic Training Centre, later based in Agege, Lagos. He wrote many books in Arabic and trained generations of teachers. He passed away in 1992. May Allah have mercy on him.",
  },
  adewuyi: { id: "adewuyi", name: "Sheikh Yusuf Adewuyi Street", bio: COMING_SOON },
  ahmadsad: { id: "ahmadsad", name: "Sheikh Ahmad Sad Street", bio: COMING_SOON },
  habeebadewuyi: { id: "habeebadewuyi", name: "Sheikh Habeeb Adewuyi Street", bio: COMING_SOON },
  najmudeen: { id: "najmudeen", name: "Sheikh Najmudeen Street", bio: COMING_SOON },
  // quiet residential streets
  amin: { id: "amin", name: "Al-Amin Close", bio: HOMES },
  salam: { id: "salam", name: "Salam Crescent", bio: HOMES },
  nur: { id: "nur", name: "Nur Avenue", bio: HOMES },
  barakah: { id: "barakah", name: "Barakah Close", bio: HOMES },
  hikmah: { id: "hikmah", name: "Hikmah Street", bio: HOMES },
  ihsan: { id: "ihsan", name: "Ihsan Close", bio: HOMES },
  rahmah: { id: "rahmah", name: "Rahmah Street", bio: HOMES },
  taqwa: { id: "taqwa", name: "Taqwa Close", bio: HOMES },
  sabr: { id: "sabr", name: "Sabr Avenue", bio: HOMES },
  // Ikorodu
  agbabiaka: { id: "agbabiaka", name: "Sheikh Dr Habeebullahi Agbabiaka Street", bio: COMING_SOON },
  devjaytech: {
    id: "devjaytech",
    name: "Techie Jamiu Adewuyi (Devjaytech) Street",
    bio: "Named after Jamiu Adewuyi (Devjaytech), the developer who built IlmStation, OutingStation and IlmWorld. His offices are on this street.",
  },
  jabata: { id: "jabata", name: "Sheikh Alli Jabata Street", bio: COMING_SOON },
  najeeb: { id: "najeeb", name: "Imam Najeeb Street", bio: COMING_SOON },
  souq: {
    id: "souq",
    name: "Souq Road",
    bio: "The road through Ikorodu Market. Businesses rent stalls here and show their products to every player who walks by.",
  },
  ummah: { id: "ummah", name: "Ummah Close", bio: HOMES },
  iman: { id: "iman", name: "Iman Street", bio: HOMES },
  firdaus: { id: "firdaus", name: "Firdaus Close", bio: HOMES },
  huda: { id: "huda", name: "Huda Avenue", bio: HOMES },
  kaysanni: { id: "kaysanni", name: "Imam Kay Yusuf Sanni Street", bio: COMING_SOON },
  abdullateef: {
    id: "abdullateef",
    name: "Hon. Iyepe Dr. Abdul Hakeem Abdul Lateef Street",
    bio: COMING_SOON,
  },
  sakinah: { id: "sakinah", name: "Sakinah Close", bio: HOMES },
  graavenue: {
    id: "graavenue",
    name: "GRA Avenue",
    bio: "The main road of Ikeja GRA: glass towers, storey buildings and duplexes for players to rent and buy.",
  },
  grafirdaus: { id: "grafirdaus", name: "Firdaus Crescent", bio: HOMES },
  granoor: { id: "granoor", name: "Noor Close", bio: HOMES },
  mgavenue: {
    id: "mgavenue",
    name: "Manaar Gardens Avenue",
    bio: "The main road of Manaar Gardens Estate in Igbe Laara: ready houses to let, a mosque and a quiet, gated street life.",
  },
  mgrahmah: { id: "mgrahmah", name: "Rahmah Crescent", bio: HOMES },
  mgbarakah: { id: "mgbarakah", name: "Barakah Close", bio: HOMES },
  tawfiq: { id: "tawfiq", name: "Tawfiq Street", bio: HOMES },
  rayyan: { id: "rayyan", name: "Rayyan Close", bio: HOMES },
  safa: { id: "safa", name: "Safa Street", bio: HOMES },
  kabir: { id: "kabir", name: "Sheikh Kabir Alasfar Street", bio: COMING_SOON },
  eleha: { id: "eleha", name: "Sheikh Imran Eleha Street", bio: COMING_SOON },
  ridwan: { id: "ridwan", name: "Ridwan Close", bio: HOMES },
  falah: { id: "falah", name: "Falah Street", bio: HOMES },
  amanah: { id: "amanah", name: "Amanah Close", bio: HOMES },
  shukr: { id: "shukr", name: "Shukr Street (new layout)", bio: HOMES },
  rida: { id: "rida", name: "Rida Close (new layout)", bio: HOMES },
  // university areas
  unilagroad: {
    id: "unilagroad",
    name: "University Road, Akoka",
    bio: "The road into the University of Lagos (UNILAG) at Akoka. Faculties line the road; the MSSN mosque, field and meeting point are on MSSN Avenue behind them.",
  },
  lasuroad: {
    id: "lasuroad",
    name: "LASU Road, Ojo",
    bio: "The road into Lagos State University (LASU) at Ojo, off the Lagos–Badagry Expressway.",
  },
  lasustechroad: {
    id: "lasustechroad",
    name: "LASUSTECH Road, First Gate",
    bio: "The road into Lagos State University of Science and Technology (LASUSTECH) at First Gate, Ikorodu.",
  },
  mssnunilag: { id: "mssnunilag", name: "MSSN Avenue (UNILAG)", bio: MSSN_ST },
  mssnlasu: { id: "mssnlasu", name: "MSSN Avenue (LASU)", bio: MSSN_ST },
  mssnlasustech: { id: "mssnlasustech", name: "MSSN Avenue (LASUSTECH)", bio: MSSN_ST },
  yaqeen: { id: "yaqeen", name: "Yaqeen Close", bio: HOMES },
  ilm: { id: "ilm", name: "Ilm Street", bio: HOMES },
  ikhlas: { id: "ikhlas", name: "Ikhlas Avenue", bio: HOMES },
};

/* ---------------- areas ----------------
   To add an area: copy one block, give it streets (main street first, z = 0;
   a second street sits at z = -55) and landmarks placed along a street by x. */
export type LandmarkKind =
  | "masjid"
  | "school"
  | "home"
  | "souq"
  | "campus"
  | "mansion"
  | "office"
  | "market"
  /** a university lecture building: entering it means you are in class */
  | "faculty"
  /** a sports field */
  | "field"
  /** a covered meeting point with mats where students sit and gist */
  | "hangout"
  /** the city's airport: fly to another city */
  | "airport"
  /** Al-Masjid Al-Haram with the Kaaba, Maqam Ibrahim, Zamzam and Safa and Marwah */
  | "haram"
  /** Al-Masjid An-Nabawi with the Green Dome */
  | "nabawi"
  /** the Jamarat bridge in Mina with its three pillars */
  | "jamarat"
  /** Jabal ar-Rahmah, the Mount of Mercy on Arafat */
  | "rahmah"
  /** a clock tower (Madinah) */
  | "clocktower"
  /** a Haramain high-speed railway station, with a train at the platform */
  | "station";
export type Landmark = {
  id: string;
  kind: LandmarkKind;
  name: string;
  street: string;
  x: number;
  /** which side of the street: north (default) or south */
  side?: "n" | "s";
  /** width along the street and depth away from it (campus, mansion, office) */
  width?: number;
  depth?: number;
  /** classes in a school campus (or a Qur'an centre) */
  classes?: string[];
  /** only these subjects in its classes (default: all) */
  subjects?: string[];
  floors?: number;
  /** a short description for the info panel */
  about?: string;
  brand?: { color: number; accent: number; link?: string };
  /** set back from its street: stands at this z instead, front facing south (+z) */
  at?: { z: number };
};
export type District = {
  id: string;
  name: string;
  state: string;
  /** Where the area sits on the one big Lagos map (world units, north is negative z). */
  origin: { x: number; z: number };
  /** The expressway that joins this area to the City Junction. */
  highway: string;
  lagoon?: boolean;
  /** half the area's size (default 112 × 100) */
  half?: { x: number; z: number };
  /** the town this area's bus stops belong to (e.g. Ikorodu), on the entrance area */
  region?: string;
  /** reached by road from this area instead of by its own expressway */
  parent?: string;
  /** which way the road runs from the parent area (default north) */
  link?: "north" | "east" | "south";
  /** the name of its bus stop */
  busStop?: string;
  /** share of empty plots that are shops and land (default 0.08 and 0.13) */
  shops?: number;
  land?: number;
  /** how built-up and how rich the area looks: 1 = Lekki and Ikeja, 4 = Ajegunle */
  tier?: 1 | 2 | 3 | 4;
  /** share of houses that are to let (default 0.3) */
  toLet?: number;
  /** decor: palms, flower beds and flags along a beautified street; land and toLet
      override the area's shares on that street */
  streets: { id: string; z: number; decor?: boolean; land?: number; toLet?: number }[];
  landmarks: Landmark[];
  /** the city this area is in (default Lagos); each city is its own map */
  city?: string;
  /** Makkah and Madinah: no football pitch, police station or sisters' corner */
  holy?: boolean;
  /** a walled university campus behind the main road, entered through a named gate */
  campus?: { gate: string; z: number; arabic?: string; style?: "ium" | "taibah" };
  /** the name the area's layout was first built from, if it has been renamed since (so its
      houses and shops keep their numbers) */
  seedName?: string;
  /** a campus for brothers only or sisters only */
  only?: "brothers" | "sisters";
  /** the students' society that runs the hostels (default MSSN) */
  club?: string;
};
/** The name of a student hostel, and whether it is for sisters. */
export function hostelInfo(area: string, k: number) {
  const D = districtById(area);
  const club = D.club ?? "MSSN";
  const ab = ["A", "B", "C"][k] ?? "A";
  // the Islamic University of Madinah: Student Hostels 1, 2 and 3 inside the campus
  if (D.only === "sisters") return { name: `Taibah Student Housing ${k + 1}`, sisters: true };
  if (D.only === "brothers") return { name: `Student Hostel ${k + 1}`, sisters: false };
  return k === 1
    ? { name: `${club} Sisters' Hostel`, sisters: true }
    : { name: `${club} Brothers' Hostel ${k === 0 ? "A" : "B"}`, sisters: false };
}

/** The colleges of the Islamic University of Madinah. The words after "College of" pick
    each college's departments, so they stay as they were. */
const IUM_COLLEGES = [
  "College of Sharia",
  "College of Da'wah and Usul ad-Din",
  "College of the Noble Qur'an",
  "College of Hadith",
  "College of Arabic Language",
  "College of Science",
  "College of Engineering",
  "College of Computer Science",
];

/** The colleges of Taibah University (its female campus). */
const TAIBAH_COLLEGES = [
  "College of Medicine",
  "College of Pharmacy",
  "College of Engineering",
  "College of Computer Science and Engineering",
  "College of Science",
  "College of Education",
  "College of Arts and Humanities",
  "College of Business Administration",
];

/** A university area: faculties on the main road, and the MSSN mosque, secretariat,
    field and meeting point on MSSN Avenue behind them. */
function universityArea(o: {
  id: string;
  name: string;
  uni: string;
  short: string;
  origin: { x: number; z: number };
  highway: string;
  busStop: string;
  parent?: string;
  road: string;
  avenue: string;
  homes: string;
  faculties: string[];
  /** more faculties: each gets its own building too (up to 12 in all) */
  more?: string[];
  about: string;
  state?: string;
  city?: string;
  region?: string;
  /** the name on the gate, e.g. UNIVERSITY OF LAGOS */
  gate?: string;
  /** the name in Arabic on a gate built in the Madinah style */
  gateArabic?: string;
  /** which university's buildings: the Islamic University's (default) or Taibah's */
  style?: "ium" | "taibah";
  /** the area's first name, if renamed (keeps the layout) */
  seedName?: string;
  /** more places in the area */
  extra?: Landmark[];
  link?: "north" | "east" | "south";
  only?: "brothers" | "sisters";
  /** the students' society (default MSSN), and what its office is about */
  club?: string;
  clubAbout?: string;
  half?: { x: number; z: number };
  /** the Islamic University's layout: an open forecourt behind the gate, the colleges
      either side of it, and the Faculties Complex at the back by the hostels */
  ium?: boolean;
}): District {
  // the faculties face MSSN Avenue, inside the campus wall; the main road outside is town
  // every faculty has its own building: eight along the south of MSSN Avenue, four more on
  // the north side; the Faculties Complex (for faculties the team adds) sits near the gate
  const slots: { x: number; side: "n" | "s" }[] = [
    ...[-26, 26, -50, 50, -74, 74, -98, 98].map((x) => ({ x, side: "s" as const })),
    ...[-52, 26, -76, 116].map((x) => ({ x, side: "n" as const })),
  ];
  if (o.ium)
    // well back from the gate (20 m of gardens), with room between the colleges
    [-49, 49, -72, 72, -95, 95, -118, 118].forEach((x, i) => (slots[i] = { x, side: "s" }));
  const facW = o.ium ? 17 : 22;
  const allFaculties = [...o.faculties, ...(o.more ?? [])].slice(0, slots.length);
  return {
    id: o.id,
    name: o.name,
    state: o.state ?? "Lagos",
    city: o.city,
    region: o.region,
    origin: o.origin,
    highway: o.highway,
    busStop: o.busStop,
    parent: o.parent,
    link: o.link,
    half: o.half ?? { x: 140, z: 140 },
    only: o.only,
    club: o.club,
    tier: 2,
    toLet: 0.5,
    shops: 0.3,
    land: 0.12,
    seedName: o.seedName,
    campus: {
      gate: (o.gate ?? o.short).toUpperCase(),
      z: -34,
      arabic: o.gateArabic,
      style: o.style,
    },
    streets: [
      { id: o.road, z: 0, decor: true },
      { id: o.avenue, z: -75 },
      { id: o.homes, z: 75 },
    ],
    landmarks: [
      ...allFaculties.map((f, i): Landmark => ({
        id: `${o.id}-fac-${i}`,
        kind: "faculty",
        name: `${f} · ${o.short}`,
        street: o.avenue,
        side: slots[i].side,
        x: slots[i].x,
        width: facW,
        depth: 26,
        floors: 3,
        about: `${f}, ${o.uni}.`,
      })),
      {
        id: `${o.id}-complex`,
        kind: "faculty",
        name: `${o.short} Faculties Complex`,
        street: o.avenue,
        x: o.ium ? 106 : -28,
        width: o.ium ? 28 : 22,
        depth: o.ium ? 18 : 26,
        at: o.ium ? { z: -127 } : undefined,
        floors: 4,
        about: `The Faculties Complex of ${o.uni}: lecture halls for its newest faculties. Choose your faculty inside.`,
      },
      {
        id: `${o.id}-mosque`,
        kind: "masjid",
        name: `${o.short} Central Mosque`,
        street: o.avenue,
        x: 56,
      },
      {
        id: `${o.id}-library`,
        kind: "faculty",
        name: `${o.short} Library`,
        street: o.avenue,
        x: 88,
        width: 22,
        depth: 30,
        floors: 2,
        about: `The main library of ${o.uni}: quiet reading rooms, books and journals.`,
      },
      {
        id: `${o.id}-field`,
        kind: "field",
        name: `${o.short} Sports Field`,
        street: o.avenue,
        x: -110,
        width: 44,
        depth: 44,
      },
      {
        id: `${o.id}-mssn`,
        kind: "office",
        name: o.club ? `${o.club} Office` : `MSSN ${o.short} Secretariat`,
        street: o.avenue,
        // the Madinah campuses: at the back by the hostels, leaving the avenue to the colleges
        x: o.ium ? 128 : 122,
        side: "s",
        width: o.ium ? 15 : 22,
        depth: o.ium ? 16 : 18,
        at: o.ium ? { z: -128 } : undefined,
        floors: 1,
        brand: { color: 0x1f6f63, accent: 0xfdf8ec },
        about:
          o.clubAbout ??
          `The Muslim Students' Society of Nigeria (MSSN), ${o.short} branch. Jumu'ah on campus, tutorials before exams, da'wah week, Ramadan iftar and registration for the Islamic Vacation Course (IVC). Every Muslim student is welcome, brothers and sisters.`,
      },
      {
        id: `${o.id}-meet`,
        kind: "hangout",
        name: `MSSN ${o.short} Meeting Point`,
        street: o.avenue,
        x: o.ium ? 84 : -122,
        side: "s",
        width: o.ium ? 13 : 22,
        depth: o.ium ? 16 : 18,
        at: o.ium ? { z: -128 } : undefined,
        about: o.about,
      },
      ...(o.extra ?? []),
    ],
  };
}

/* ---------------- restaurants and coffee shops ---------------- */
/** Real Saudi favourites, by name only (no logos). Each neighbourhood gets one fast-food
    place and one coffee shop; the business district has them all. */
export type Brand = {
  id: string;
  name: string;
  kind: "food" | "coffee";
  bg: number;
  fg: number;
  about: string;
};
export const BRANDS: Brand[] = [
  { id: "albaik", name: "AlBaik", kind: "food", bg: 0xc8102e, fg: 0xffffff, about: "Broasted chicken, garlic sauce and shrimp: the taste of the Hijaz. Queue up and order." },
  { id: "kudu", name: "Kudu", kind: "food", bg: 0xd52b1e, fg: 0xffd200, about: "Burgers, sandwiches and breakfast, Saudi style." },
  { id: "tazaj", name: "Al Tazaj", kind: "food", bg: 0x0b7a3e, fg: 0xffffff, about: "Charcoal-grilled chicken, rice and fresh bread." },
  { id: "halfmillion", name: "½ Million", kind: "coffee", bg: 0x1b1b1b, fg: 0xf4e9d4, about: "Specialty coffee and the famous Spanish latte. Grab a cup and sit with friends." },
  { id: "barns", name: "Barn's", kind: "coffee", bg: 0x5a3a22, fg: 0xf2c230, about: "Coffee, cold drinks and pastries on every corner of the city." },
  { id: "drcafe", name: "Dr.Cafe Coffee", kind: "coffee", bg: 0x8b1a1a, fg: 0xffffff, about: "Hot coffee, iced drinks and cakes." },
  { id: "dunkin", name: "Dunkin'", kind: "coffee", bg: 0xff671f, fg: 0xffffff, about: "Donuts and coffee." },
];
export const DISTRICTS: District[] = [
  {
    id: "lekki",
    tier: 1,
    name: "Lekki",
    state: "Lagos",
    origin: { x: 425, z: 450 },
    highway: "Lekki–Epe Expressway",
    lagoon: true,
    streets: [
      { id: "ridwanjamiu", z: 0, decor: true },
      { id: "amin", z: -66, decor: true },
    ],
    landmarks: [
      {
        id: "lekki-central",
        kind: "masjid",
        name: "Lekki Central Mosque",
        street: "ridwanjamiu",
        x: -36,
      },
      { id: "home", kind: "home", name: "Your Home", street: "ridwanjamiu", x: 24 },
      { id: "souq", kind: "souq", name: "Souq al-Barakah", street: "ridwanjamiu", x: 60 },
    ],
  },
  {
    id: "agege",
    tier: 3,
    toLet: 0.95,
    name: "Agege",
    state: "Lagos",
    origin: { x: -325, z: -450 },
    highway: "Agege Motor Road",
    half: { x: 112, z: 140 },
    streets: [
      { id: "alilory", z: 0, decor: true },
      { id: "salam", z: -95 },
      { id: "nur", z: 95 },
    ],
    landmarks: [
      { id: "markaz", kind: "school", name: "Markaz Arabic School", street: "alilory", x: -32 },
      { id: "markaz-mosque", kind: "masjid", name: "Markaz Mosque", street: "alilory", x: 40 },
      {
        id: "adam-house",
        kind: "mansion",
        name: "House of Sheikh Adam Abdullahi Al-Ilory",
        street: "alilory",
        x: -35,
        side: "s",
        width: 44,
        depth: 44,
        floors: 3,
      },
      {
        id: "habeeb-adam-house",
        kind: "mansion",
        name: "House of Sheikh Habeeb Adam Al-Ilory",
        street: "alilory",
        x: 30,
        side: "s",
        width: 30,
        depth: 26,
        floors: 2,
      },
      {
        id: "thaoban-house",
        kind: "mansion",
        name: "House of Sheikh Thaoban",
        street: "alilory",
        x: 78,
        side: "s",
        width: 30,
        depth: 26,
        floors: 2,
      },
      {
        id: "abdullah-house",
        kind: "mansion",
        name: "House of Sheikh Abdullah",
        street: "alilory",
        x: 85,
        width: 26,
        depth: 26,
        floors: 2,
      },
    ],
  },
  {
    id: "ajegunle",
    tier: 4,
    toLet: 0.7,
    name: "Ajegunle",
    state: "Lagos",
    origin: { x: -275, z: 375 },
    highway: "Apapa–Oshodi Expressway",
    half: { x: 112, z: 150 },
    streets: [
      { id: "adewuyi", z: 0, decor: true },
      { id: "ahmadsad", z: -100 },
      { id: "barakah", z: 100 },
    ],
    landmarks: [
      { id: "ibaadullah", kind: "masjid", name: "Ibaadullah Mosque", street: "adewuyi", x: -40 },
      {
        id: "ibaadullah-school",
        kind: "campus",
        name: "Ibaadullah School",
        street: "adewuyi",
        x: -35,
        side: "s",
        width: 48,
        depth: 44,
        floors: 2,
        classes: [
          "Primary 1",
          "Primary 2",
          "Primary 3",
          "Primary 4",
          "Primary 5",
          "Primary 6",
          "JSS 1",
          "JSS 2",
          "JSS 3",
        ],
        about:
          "Ibaadullah School on Sheikh Yusuf Adewuyi Street teaches the Qur'an, Arabic and Islamic studies with the school subjects.",
      },
      {
        id: "alaruf-house",
        kind: "mansion",
        name: "House of Sheikh Alaruf",
        street: "adewuyi",
        x: 30,
        width: 30,
        depth: 26,
        floors: 2,
      },
      {
        id: "mudeer-house",
        kind: "mansion",
        name: "The Mudeer's House",
        street: "adewuyi",
        x: 75,
        width: 30,
        depth: 26,
        floors: 2,
      },
      {
        id: "abubakr-house",
        kind: "mansion",
        name: "House of Sheikh Abubakr",
        street: "adewuyi",
        x: -85,
        width: 26,
        depth: 26,
        floors: 2,
      },
      {
        id: "ummusoffiyah-house",
        kind: "mansion",
        name: "House of Ummu Soffiyah",
        street: "adewuyi",
        x: 30,
        side: "s",
        width: 30,
        depth: 26,
        floors: 2,
      },
      {
        id: "habeeb-ajegunle-house",
        kind: "mansion",
        name: "House of Sheikh Habeeb Adewuyi",
        street: "adewuyi",
        x: 78,
        side: "s",
        width: 30,
        depth: 26,
        floors: 2,
      },
      { id: "as-sirat", kind: "school", name: "As-Sirat Schools", street: "ahmadsad", x: 30 },
    ],
  },
  {
    id: "ikorodu",
    tier: 2,
    toLet: 0.55,
    name: "Igbe Laara",
    region: "Ikorodu",
    state: "Lagos",
    origin: { x: 575, z: -425 },
    highway: "Ikorodu Road",
    busStop: "Igbe Laara",
    half: { x: 140, z: 170 },
    shops: 0.3,
    streets: [
      { id: "devjaytech", z: 0 },
      { id: "habeebadewuyi", z: -110 },
      { id: "agbabiaka", z: 110 },
    ],
    landmarks: [
      {
        id: "maktab",
        kind: "masjid",
        name: "Maktab (Saudi) Mosque",
        street: "habeebadewuyi",
        x: -40,
      },
      {
        id: "habeeb-house",
        kind: "mansion",
        name: "House of Sheikh Habeeb Adewuyi",
        street: "habeebadewuyi",
        x: 50,
        width: 48,
        depth: 34,
        floors: 3,
      },
      {
        id: "manaar-primary",
        kind: "campus",
        name: "Manaar International Primary School",
        street: "habeebadewuyi",
        x: -50,
        side: "s",
        width: 64,
        depth: 46,
        floors: 2,
        classes: ["Primary 1", "Primary 2", "Primary 3", "Primary 4", "Primary 5"],
        about:
          "The primary building of Manaar International Schools: Qur'an, Arabic and Islamic studies alongside English, Mathematics and the other school subjects, Primary 1 to 5.",
      },
      {
        id: "manaar-college",
        kind: "campus",
        name: "Manaar International College",
        street: "habeebadewuyi",
        x: 52,
        side: "s",
        width: 64,
        depth: 50,
        floors: 3,
        classes: ["JSS 1", "JSS 2", "JSS 3", "SS 1", "SS 2", "SS 3"],
        about:
          "The college building of Manaar International Schools, JSS 1 to SS 3: Islamic and Western education side by side.",
      },
      {
        id: "miqmep",
        kind: "office",
        name: "Manaar Qur'an Memorisation Programme (MIQMEP)",
        street: "habeebadewuyi",
        x: -102,
        width: 34,
        depth: 28,
        floors: 3,
        brand: { color: 0x1f6f63, accent: 0xfdf8ec },
        classes: ["Beginners", "Juz 'Amma", "Juz 1–10", "Juz 11–20", "Juz 21–30"],
        subjects: ["quran", "arabic", "tawheed"],
        about:
          "MIQMEP is Manaar's Qur'an memorisation programme. Students memorise with Tajweed in small halaqahs, from beginners to the full Qur'an.",
      },
      {
        id: "manaar-hajj",
        kind: "office",
        name: "Manaar Hajj & Umrah Company",
        street: "habeebadewuyi",
        x: 100,
        width: 30,
        depth: 26,
        floors: 2,
        brand: { color: 0x2a1c05, accent: 0xe6b84a },
        about:
          "Manaar Hajj & Umrah Company takes pilgrims from Lagos to Makkah and Madinah for Hajj and Umrah, with guidance on the rites before and during the journey.",
      },
      {
        id: "ilmstation",
        kind: "office",
        name: "IlmStation",
        street: "devjaytech",
        x: -48,
        width: 28,
        depth: 26,
        floors: 5,
        brand: { color: 0x1f6f63, accent: 0xe6b84a, link: "https://ilmstation.com" },
        about:
          "IlmStation is a learning app for Muslims: Qur'an, Islamic studies and quizzes with rewards. IlmWorld is part of IlmStation.",
      },
      {
        id: "outingstation",
        kind: "office",
        name: "OutingStation",
        street: "devjaytech",
        x: 50,
        width: 28,
        depth: 26,
        floors: 4,
        brand: { color: 0xf2b84b, accent: 0x2a1c05, link: "https://outingstation.com" },
        about:
          "OutingStation helps you discover events, experiences, shortlets and rides near you. Made by OutingStation Limited.",
      },
      {
        id: "devjaytech-hq",
        kind: "office",
        name: "Devjaytech",
        street: "devjaytech",
        x: -36,
        side: "s",
        width: 24,
        depth: 24,
        floors: 3,
        brand: { color: 0x10201e, accent: 0x45b8a8 },
        about:
          "The office of Techie Jamiu Adewuyi (Devjaytech), the developer behind IlmStation, OutingStation and IlmWorld.",
      },
      {
        id: "daarulquran-mosque",
        kind: "masjid",
        name: "Daarul Quran Mosque",
        street: "agbabiaka",
        x: 50,
      },
      {
        id: "daarulquran",
        kind: "campus",
        name: "Daarul Quran Madrasah",
        street: "agbabiaka",
        x: -44,
        width: 60,
        depth: 40,
        floors: 2,
        classes: ["Primary 1", "Primary 2", "Primary 3", "JSS 1", "JSS 2", "JSS 3"],
        about:
          "Daarul Quran Madrasah teaches Qur'an memorisation, Tajweed, Arabic and Islamic studies, with English and Mathematics.",
      },
      {
        id: "agbabiaka-house",
        kind: "mansion",
        name: "House of Sheikh Dr Habeebullahi Agbabiaka",
        street: "agbabiaka",
        x: -44,
        side: "s",
        width: 46,
        depth: 32,
        floors: 3,
      },
    ],
  },
  {
    // a gated housing estate just south of Igbe Laara, every house ready to let
    id: "manaargardens",
    tier: 2,
    name: "Manaar Gardens Estate",
    state: "Lagos",
    origin: { x: 575, z: -65 },
    highway: "Manaar Gardens Road",
    parent: "ikorodu",
    link: "south",
    busStop: "Manaar Gardens Gate",
    half: { x: 145, z: 150 },
    shops: 0.08,
    land: 0.04,
    streets: [
      { id: "mgavenue", z: 0, decor: true },
      { id: "mgrahmah", z: -75, decor: true },
      { id: "mgbarakah", z: 75, decor: true },
    ],
    landmarks: [
      {
        id: "manaargardens-mosque",
        kind: "masjid",
        name: "Manaar Gardens Mosque",
        street: "mgavenue",
        x: -40,
      },
    ],
  },
  {
    id: "agric",
    tier: 2,
    toLet: 0.55,
    name: "Agric",
    state: "Lagos",
    origin: { x: 575, z: -735 },
    highway: "Ikorodu Road",
    parent: "ikorodu",
    busStop: "Agric",
    half: { x: 112, z: 110 },
    shops: 0.3,
    land: 0.25,
    streets: [
      { id: "jabata", z: 0 },
      { id: "ummah", z: -66 },
      { id: "iman", z: 66 },
    ],
    landmarks: [
      {
        id: "jabata-mosque",
        kind: "masjid",
        name: "Sheikh Alli Jabata Mosque",
        street: "jabata",
        x: -40,
      },
      {
        id: "jabata-house",
        kind: "mansion",
        name: "House of Sheikh Alli Jabata",
        street: "jabata",
        x: -42,
        side: "s",
        width: 44,
        depth: 30,
        floors: 2,
      },
    ],
  },
  {
    id: "secondgate",
    tier: 2,
    toLet: 0.55,
    name: "Second Gate",
    state: "Lagos",
    origin: { x: 575, z: -1275 },
    highway: "Ikorodu Road",
    parent: "firstgate",
    busStop: "Second Gate",
    half: { x: 112, z: 110 },
    shops: 0.25,
    land: 0.22,
    streets: [
      { id: "najeeb", z: 0 },
      { id: "firdaus", z: -66 },
      { id: "huda", z: 66 },
    ],
    landmarks: [
      { id: "banualli-mosque", kind: "masjid", name: "Banu Alli Mosque", street: "najeeb", x: -40 },
      {
        id: "banualli",
        kind: "campus",
        name: "Banu Alli School",
        street: "najeeb",
        x: -40,
        side: "s",
        width: 58,
        depth: 40,
        floors: 2,
        classes: [
          "Primary 1",
          "Primary 2",
          "Primary 3",
          "Primary 4",
          "Primary 5",
          "Primary 6",
          "JSS 1",
          "JSS 2",
          "JSS 3",
        ],
        about:
          "Banu Alli School gives children a strong Islamic and Western education on Imam Najeeb Street.",
      },
    ],
  },
  {
    id: "market",
    tier: 2,
    name: "Ikorodu Market",
    state: "Lagos",
    origin: { x: 575, z: -1505 },
    highway: "Ikorodu Road",
    parent: "secondgate",
    busStop: "Ikorodu Market",
    half: { x: 112, z: 100 },
    streets: [
      { id: "souq", z: 0 },
      { id: "shukr", z: -66, land: 0.45, toLet: 0.7 },
      { id: "rida", z: 66, land: 0.45, toLet: 0.7 },
    ],
    landmarks: [
      { id: "souq-ikorodu", kind: "market", name: "Ikorodu Market", street: "souq", x: 0 },
    ],
  },
  {
    id: "egbeda",
    tier: 2,
    name: "Egbeda",
    state: "Lagos",
    origin: { x: -560, z: -195 },
    highway: "Egbeda–Idimu Road",
    streets: [
      { id: "najmudeen", z: 0 },
      { id: "rahmah", z: -66 },
      { id: "taqwa", z: 63 },
    ],
    landmarks: [
      {
        id: "abdulazeez",
        kind: "masjid",
        name: "Abdulazeez Central Mosque",
        street: "najmudeen",
        x: -36,
      },
    ],
  },
  {
    id: "badore",
    tier: 1,
    name: "Badore",
    state: "Lagos",
    origin: { x: 689, z: 450 },
    highway: "Ajah–Badore Road",
    parent: "lekki",
    link: "east",
    busStop: "Badore",
    lagoon: true,
    shops: 0.2,
    land: 0.2,
    streets: [
      { id: "kabir", z: 0, decor: true },
      { id: "ridwan", z: -66, decor: true },
    ],
    landmarks: [
      {
        id: "alasfar-mosque",
        kind: "masjid",
        name: "Sheikh Kabir Alasfar Mosque",
        street: "kabir",
        x: -40,
      },
      {
        id: "alasfar-house",
        kind: "mansion",
        name: "House of Sheikh Kabir Alasfar",
        street: "kabir",
        x: 40,
        side: "s",
        width: 40,
        depth: 30,
        floors: 3,
      },
    ],
  },
  {
    id: "powerline",
    tier: 2,
    name: "Powerline",
    state: "Lagos",
    origin: { x: -560, z: -425 },
    highway: "Isheri–Igando Road",
    parent: "egbeda",
    busStop: "Powerline",
    shops: 0.2,
    land: 0.2,
    streets: [
      { id: "eleha", z: 0, decor: true },
      { id: "falah", z: -66 },
      { id: "amanah", z: 66 },
    ],
    landmarks: [
      {
        id: "daarunnaim-mosque",
        kind: "masjid",
        name: "Daarul Na'im Central Mosque",
        street: "eleha",
        x: -40,
      },
      {
        id: "daarunnaim-school",
        kind: "campus",
        name: "Daarul Na'im School",
        street: "eleha",
        x: -40,
        side: "s",
        width: 52,
        depth: 40,
        floors: 2,
        classes: [
          "Primary 1",
          "Primary 2",
          "Primary 3",
          "Primary 4",
          "Primary 5",
          "Primary 6",
          "JSS 1",
          "JSS 2",
          "JSS 3",
        ],
        about:
          "Daarul Na'im School on Sheikh Imran Eleha Street, beside Daarul Na'im Central Mosque.",
      },
      {
        id: "eleha-house",
        kind: "mansion",
        name: "House of Sheikh Imran Eleha",
        street: "eleha",
        x: 50,
        width: 40,
        depth: 28,
        floors: 3,
      },
    ],
  },
  {
    id: "okeeletu",
    tier: 2,
    toLet: 0.55,
    name: "Oke Eletu",
    state: "Lagos",
    origin: { x: 887, z: -425 },
    highway: "Ikorodu–Ijede Road",
    parent: "ikorodu",
    link: "east",
    busStop: "Oke Eletu",
    shops: 0.22,
    land: 0.2,
    streets: [
      { id: "kaysanni", z: 0, decor: true },
      { id: "sakinah", z: -66 },
      { id: "tawfiq", z: 66 },
    ],
    landmarks: [
      { id: "alfaoz-mosque", kind: "masjid", name: "Alfaoz Mosque", street: "kaysanni", x: -40 },
      {
        id: "alfaoz-madrasah",
        kind: "campus",
        name: "Alfaoz Madrasah",
        street: "kaysanni",
        x: -40,
        side: "s",
        width: 52,
        depth: 40,
        floors: 2,
        classes: ["Primary 1", "Primary 2", "Primary 3", "Primary 4", "Primary 5", "Primary 6"],
        about:
          "Alfaoz Madrasah on Imam Kay Yusuf Sanni Street teaches Qur'an, Arabic and Islamic studies.",
      },
      {
        id: "alfaoz-counselling",
        kind: "office",
        name: "Alfaoz Counselling Home",
        street: "kaysanni",
        x: 50,
        width: 32,
        depth: 26,
        floors: 2,
        brand: { color: 0x5a7f8f, accent: 0xfdf8ec },
        about:
          "A quiet, private place for advice and counselling for individuals, couples and families, guided by Islamic teaching. Everything said here stays here.",
      },
    ],
  },
  {
    id: "ikeja",
    tier: 1,
    name: "Ikeja",
    state: "Lagos",
    origin: { x: 130, z: -470 },
    highway: "Ikeja–Ojodu Road",
    busStop: "Ojodu",
    shops: 0.22,
    streets: [
      { id: "abdullateef", z: 0, decor: true },
      { id: "rayyan", z: -66, decor: true },
      { id: "safa", z: 66, decor: true },
    ],
    landmarks: [
      {
        id: "abdullateef-mosque",
        kind: "masjid",
        name: "Dr. Abdul Hakeem Abdul Lateef Mosque",
        street: "abdullateef",
        x: -40,
      },
      {
        id: "markaz-abdullateef",
        kind: "office",
        name: "Markaz Abdullateef",
        street: "abdullateef",
        x: 50,
        width: 34,
        depth: 28,
        floors: 3,
        brand: { color: 0x1f6f63, accent: 0xe6b84a },
        classes: ["Beginners", "Juz 'Amma", "Juz 1–10", "Juz 11–20", "Juz 21–30"],
        subjects: ["quran", "arabic", "tawheed"],
        about:
          "Markaz Abdullateef is a centre for Qur'an memorisation, from beginners to the full Qur'an.",
      },
      {
        id: "abdullateef-house",
        kind: "mansion",
        name: "House of Hon. Dr. Abdul Hakeem Abdul Lateef",
        street: "abdullateef",
        x: -42,
        side: "s",
        width: 44,
        depth: 32,
        floors: 3,
      },
      {
        id: "abdullateef-hajj",
        kind: "office",
        name: "Abdul Lateef Hajj & Umrah Tours",
        street: "abdullateef",
        x: 48,
        side: "s",
        width: 30,
        depth: 26,
        floors: 2,
        brand: { color: 0x2a1c05, accent: 0xe6b84a },
        about: "Hajj and Umrah packages from Lagos to Makkah and Madinah.",
      },
    ],
  },
  universityArea({
    id: "firstgate",
    gate: "LASUSTECH, Ikorodu",
    name: "First Gate",
    uni: "Lagos State University of Science and Technology (LASUSTECH), Ikorodu",
    short: "LASUSTECH",
    origin: { x: 575, z: -1005 },
    highway: "Ikorodu Road",
    parent: "agric",
    busStop: "First Gate",
    road: "lasustechroad",
    avenue: "mssnlasustech",
    homes: "yaqeen",
    faculties: [
      "Faculty of Engineering",
      "Faculty of Applied Sciences",
      "Faculty of Environmental Studies",
      "Faculty of Agriculture",
    ],
    more: [
      "Faculty of Computing",
      "Faculty of Management Sciences",
      "Faculty of Basic Medical Sciences",
    ],
    about:
      "Where LASUSTECH Muslim students meet between lectures: brothers and sisters gist, plan MSSN programmes, share notes and remind one another.",
  }),
  universityArea({
    id: "akoka",
    gate: "University of Lagos",
    name: "Akoka",
    uni: "the University of Lagos (UNILAG), Akoka",
    short: "UNILAG",
    origin: { x: 280, z: 25 },
    highway: "Herbert Macaulay Way",
    busStop: "UNILAG Gate",
    road: "unilagroad",
    avenue: "mssnunilag",
    homes: "ilm",
    faculties: [
      "Faculty of Arts",
      "Faculty of Science",
      "Faculty of Engineering",
      "Faculty of Law",
    ],
    more: [
      "Faculty of Social Sciences",
      "Faculty of Management Sciences",
      "Faculty of Education",
      "Faculty of Environmental Sciences",
      "Faculty of Pharmacy",
      "College of Medicine",
      "Faculty of Computing",
    ],
    about:
      "Where UNILAG Muslim students meet between lectures: brothers and sisters gist, plan MSSN programmes, share notes and remind one another.",
  }),
  universityArea({
    id: "ojo",
    gate: "Lagos State University",
    name: "Ojo",
    uni: "Lagos State University (LASU), Ojo",
    short: "LASU",
    origin: { x: -620, z: 250 },
    highway: "Lagos–Badagry Expressway",
    busStop: "LASU Gate",
    road: "lasuroad",
    avenue: "mssnlasu",
    homes: "ikhlas",
    faculties: [
      "Faculty of Arts",
      "Faculty of Science",
      "Faculty of Management Sciences",
      "Faculty of Education",
    ],
    more: [
      "Faculty of Law",
      "Faculty of Social Sciences",
      "Faculty of Engineering",
      "Faculty of Communication and Media Studies",
      "College of Medicine",
      "Faculty of Computing",
    ],
    about:
      "Where LASU Muslim students meet between lectures: brothers and sisters gist, plan MSSN programmes, share notes and remind one another.",
  }),
  /* ---------------- Lagos airport, up the road from Ikeja ---------------- */
  {
    id: "lagosairport",
    tier: 1,
    name: "Lagos Airport",
    state: "Lagos",
    origin: { x: 130, z: -725 },
    half: { x: 112, z: 90 },
    highway: "Airport Road, Ikeja",
    parent: "ikeja",
    busStop: "Lagos Airport",
    toLet: 0,
    land: 0,
    shops: 0.7,
    streets: [
      { id: "mmiaroad", z: 0, decor: true },
      { id: "mmiacargo", z: 55 },
    ],
    landmarks: [
      {
        id: "lagos",
        kind: "airport",
        name: "Murtala Muhammed International Airport",
        street: "mmiaroad",
        x: -52,
        width: 72,
        depth: 40,
        floors: 2,
        brand: { color: 0x2f4a7a, accent: 0xffffff },
        about:
          "Flights from Lagos to Ilorin and, soon, other cities. Fly in minutes instead of hours on the road.",
      },
      {
        id: "mmia-mosque",
        kind: "masjid",
        name: "Airport Mosque, Ikeja",
        street: "mmiaroad",
        x: 60,
      },
    ],
  },

  /* ---------------- Ikeja GRA: towers, storey buildings and duplexes ---------------- */
  {
    id: "ikejagra",
    tier: 1,
    name: "GRA",
    state: "Lagos",
    origin: { x: 130, z: -975 },
    half: { x: 120, z: 110 },
    highway: "GRA Road",
    parent: "lagosairport",
    busStop: "Ikeja GRA",
    land: 0.05,
    shops: 0.06,
    streets: [
      { id: "graavenue", z: 0, decor: true },
      { id: "grafirdaus", z: -70, decor: true },
      { id: "granoor", z: 70, decor: true },
    ],
    landmarks: [
      { id: "gra-mosque", kind: "masjid", name: "GRA Central Mosque", street: "graavenue", x: -40 },
    ],
  },

  /* ---------------- Ilorin, Kwara State: its own map, east of Lagos ---------------- */
  {
    id: "ilorincentral",
    city: "ilorin",
    tier: 2,
    name: "Ilorin Central",
    state: "Kwara",
    region: "Ilorin",
    origin: { x: 3870, z: -780 },
    highway: "Unity Road",
    busStop: "Oja-Oba",
    shops: 0.3,
    toLet: 0.45,
    streets: [
      { id: "emirsroad", z: 0, decor: true },
      { id: "ojaoba", z: -66 },
      { id: "onikijipa", z: 66 },
    ],
    landmarks: [
      {
        id: "ilorin-central-mosque",
        kind: "masjid",
        name: "Ilorin Central Mosque",
        street: "emirsroad",
        x: -40,
      },
      {
        id: "emirs-palace",
        kind: "mansion",
        name: "Palace of the Emir of Ilorin",
        street: "emirsroad",
        x: 50,
        width: 48,
        depth: 34,
        floors: 2,
      },
      { id: "oja-oba", kind: "souq", name: "Oja-Oba Market", street: "ojaoba", x: 40 },
      {
        id: "ilorin-madrasah",
        kind: "school",
        name: "Ilorin Arabic and Islamic School",
        street: "onikijipa",
        x: -40,
      },
      {
        id: "onikijipa-house",
        kind: "mansion",
        name: "House of Mufti Sheikh Sulaiman Farooq Onikijipa",
        street: "onikijipa",
        x: 50,
        width: 44,
        depth: 30,
        floors: 2,
      },
    ],
  },
  {
    id: "taiwo",
    city: "ilorin",
    tier: 2,
    name: "Taiwo Road",
    state: "Kwara",
    region: "Ilorin",
    origin: { x: 3870, z: -470 },
    highway: "Post Office Road",
    busStop: "Post Office",
    shops: 0.4,
    toLet: 0.4,
    streets: [
      { id: "taiworoad", z: 0, decor: true },
      { id: "ahmadubello", z: -66 },
      { id: "sulugambari", z: 66 },
    ],
    landmarks: [
      {
        id: "taiwo-mosque",
        kind: "masjid",
        name: "Taiwo Road Juma'at Mosque",
        street: "taiworoad",
        x: -40,
      },
      {
        id: "ilorin-post-office",
        kind: "office",
        name: "Post Office, Ilorin",
        street: "taiworoad",
        x: 50,
        width: 34,
        depth: 26,
        floors: 2,
        brand: { color: 0x1d6b3a, accent: 0xfdf8ec },
        about: "The Post Office roundabout is the heart of Ilorin's business district.",
      },
      {
        id: "taiwo-quran",
        kind: "office",
        name: "Taiwo Road Qur'an Centre",
        street: "ahmadubello",
        x: 46,
        width: 30,
        depth: 24,
        floors: 2,
        brand: { color: 0x1f6f63, accent: 0xe6b84a },
        classes: ["Beginners", "Juz 'Amma", "Juz 1–10", "Juz 11–20", "Juz 21–30"],
        subjects: ["quran", "arabic", "tawheed"],
        about: "Qur'an memorisation and Arabic, morning and evening classes.",
      },
    ],
  },
  {
    id: "gaa",
    city: "ilorin",
    tier: 4,
    name: "Gaa-Akanbi",
    state: "Kwara",
    region: "Ilorin",
    origin: { x: 3870, z: -170 },
    highway: "Offa Road",
    busStop: "Gaa-Akanbi",
    shops: 0.35,
    land: 0.2,
    toLet: 0.55,
    streets: [
      { id: "gaaakanbi", z: 0 },
      { id: "sangoroad", z: -66 },
      { id: "lafiaji", z: 66 },
    ],
    landmarks: [
      {
        id: "gaa-mosque",
        kind: "masjid",
        name: "Gaa-Akanbi Central Mosque",
        street: "gaaakanbi",
        x: -40,
      },
      { id: "sango-market", kind: "souq", name: "Sango Market", street: "sangoroad", x: 40 },
      {
        id: "gaa-madrasah",
        kind: "school",
        name: "Gaa-Akanbi Madrasah",
        street: "lafiaji",
        x: -40,
      },
      {
        id: "lafiaji-house",
        kind: "mansion",
        name: "House of Dr. Sanusi Lafiaji",
        street: "lafiaji",
        x: 50,
        width: 44,
        depth: 30,
        floors: 2,
      },
    ],
  },
  universityArea({
    id: "tanke",
    gate: "University of Ilorin",
    name: "Tanke",
    uni: "the University of Ilorin (Unilorin)",
    short: "Unilorin",
    origin: { x: 4540, z: -790 },
    highway: "Tanke Road",
    busStop: "Unilorin Gate",
    road: "unilorinroad",
    avenue: "mssnunilorin",
    homes: "alaro",
    extra: [
      {
        id: "alaro-house",
        kind: "mansion",
        name: "House of Sheikh Prof. AbdulMajeed Alaro",
        street: "alaro",
        x: 50,
        side: "s",
        width: 44,
        depth: 30,
        floors: 2,
      },
    ],
    state: "Kwara",
    city: "ilorin",
    region: "Ilorin",
    faculties: [
      "Faculty of Arts",
      "Faculty of Science",
      "Faculty of Engineering",
      "Faculty of Education",
    ],
    more: [
      "Faculty of Law",
      "Faculty of Social Sciences",
      "Faculty of Management Sciences",
      "Faculty of Agriculture",
      "Faculty of Communication and Information Sciences",
      "Faculty of Pharmaceutical Sciences",
      "College of Health Sciences",
      "Faculty of Environmental Sciences",
    ],
    about:
      "Where Unilorin Muslim students meet between lectures: brothers and sisters gist, plan MSSN programmes, share notes and remind one another.",
  }),
  universityArea({
    id: "alhikmah",
    gate: "Al-Hikmah University, Ilorin",
    name: "Al-Hikmah University",
    uni: "Al-Hikmah University, Adewole, Ilorin",
    short: "Al-Hikmah",
    origin: { x: 4830, z: -170 },
    highway: "Al-Hikmah Road",
    parent: "adewole",
    link: "east",
    busStop: "Al-Hikmah Gate",
    road: "hikmahuniroad",
    avenue: "mssnhikmah",
    homes: "hikmahlodge",
    state: "Kwara",
    city: "ilorin",
    region: "Ilorin",
    faculties: [
      "Faculty of Natural and Applied Sciences",
      "Faculty of Humanities",
      "Faculty of Law",
      "Faculty of Education",
    ],
    more: [
      "Faculty of Management Sciences",
      "Faculty of Social Sciences",
      "Faculty of Health Sciences",
      "Faculty of Computing",
    ],
    about:
      "Where Al-Hikmah Muslim students meet between lectures: brothers and sisters gist, plan MSSN programmes, share notes and remind one another.",
  }),
  universityArea({
    id: "malete",
    gate: "Kwara State University, Malete",
    name: "KWASU, Malete",
    uni: "Kwara State University (KWASU), Malete",
    short: "KWASU",
    origin: { x: 4840, z: -790 },
    highway: "Malete Road",
    parent: "tanke",
    link: "east",
    busStop: "KWASU Gate",
    road: "kwasuroad",
    avenue: "mssnkwasu",
    homes: "malete",
    state: "Kwara",
    city: "ilorin",
    region: "Ilorin",
    faculties: [
      "Faculty of Pure and Applied Sciences",
      "Faculty of Engineering and Technology",
      "Faculty of Education",
      "Faculty of Law",
    ],
    more: [
      "Faculty of Humanities",
      "Faculty of Management Sciences",
      "Faculty of Social Sciences",
      "Faculty of Agriculture",
      "Faculty of Information and Communication Technology",
      "College of Health Sciences",
    ],
    about:
      "Where KWASU Muslim students meet between lectures: brothers and sisters gist, plan MSSN programmes, share notes and remind one another.",
  }),
  {
    id: "fate",
    city: "ilorin",
    tier: 1,
    name: "Fate / GRA",
    state: "Kwara",
    region: "Ilorin",
    origin: { x: 4530, z: -470 },
    highway: "Fate Road",
    busStop: "Fate",
    shops: 0.2,
    toLet: 0.35,
    streets: [
      { id: "faterd", z: 0, decor: true },
      { id: "gra", z: -66, decor: true },
      { id: "asadamroad", z: 66 },
    ],
    landmarks: [
      { id: "fate-mosque", kind: "masjid", name: "Fate Juma'at Mosque", street: "faterd", x: -40 },
      {
        id: "kwara-mall",
        kind: "office",
        name: "Kwara Mall",
        street: "faterd",
        x: 50,
        width: 40,
        depth: 30,
        floors: 2,
        brand: { color: 0xb8573a, accent: 0xfdf8ec },
        about: "Shopping, food and a cinema hall on Fate Road.",
      },
      {
        id: "metropolitan-square",
        kind: "hangout",
        name: "Metropolitan Square",
        street: "asadamroad",
        x: -46,
        side: "s",
        width: 30,
        depth: 18,
        about: "Ilorin's big open square for events, Eid gatherings and outings.",
      },
    ],
  },
  {
    id: "adewole",
    city: "ilorin",
    tier: 3,
    name: "Adewole",
    state: "Kwara",
    region: "Ilorin",
    origin: { x: 4530, z: -170 },
    highway: "Murtala Mohammed Way",
    busStop: "Adewole",
    shops: 0.25,
    land: 0.18,
    toLet: 0.5,
    streets: [
      { id: "adewoleroad", z: 0 },
      { id: "hikmahroad", z: -66 },
      { id: "airportrd", z: 66 },
    ],
    landmarks: [
      {
        id: "adewole-mosque",
        kind: "masjid",
        name: "Adewole Central Mosque",
        street: "adewoleroad",
        x: -40,
      },
    ],
  },
  {
    id: "ilorinairport",
    city: "ilorin",
    tier: 1,
    name: "Ilorin Airport",
    state: "Kwara",
    region: "Ilorin",
    origin: { x: 4815, z: -470 },
    half: { x: 112, z: 90 },
    highway: "Airport Road, Ilorin",
    parent: "fate",
    link: "east",
    busStop: "Ilorin Airport",
    toLet: 0,
    land: 0,
    shops: 0.7,
    streets: [
      { id: "ilorinairportroad", z: 0, decor: true },
      { id: "ilorincargo", z: 55 },
    ],
    landmarks: [
      {
        id: "ilorin",
        kind: "airport",
        name: "Ilorin International Airport",
        street: "ilorinairportroad",
        x: -52,
        width: 72,
        depth: 40,
        floors: 2,
        brand: { color: 0x1d6b3a, accent: 0xffffff },
        about: "Flights from Ilorin to Lagos. Fly in minutes instead of hours on the road.",
      },
      {
        id: "ilorin-airport-mosque",
        kind: "masjid",
        name: "Airport Mosque, Ilorin",
        street: "ilorinairportroad",
        x: 60,
      },
    ],
  },

  /* ---------------- Makkah: the Haram and the Kaaba ---------------- */
  {
    id: "haram",
    city: "makkah",
    holy: true,
    tier: 1,
    name: "Al-Haram",
    state: "Makkah",
    region: "Makkah",
    origin: { x: -5330, z: -480 },
    half: { x: 230, z: 230 },
    highway: "Ibrahim Al-Khalil Road",
    busStop: "Al-Haram",
    toLet: 0.3,
    shops: 0.5,
    land: 0,
    streets: [
      { id: "ibrahimkhalil", z: 0, decor: true },
      { id: "ajyad", z: 100 },
    ],
    landmarks: [
      {
        id: "masjid-al-haram",
        kind: "haram",
        name: "Al-Masjid Al-Haram",
        street: "ibrahimkhalil",
        x: 0,
        about:
          "The Sacred Mosque around the Kaaba, the first house of worship built for mankind. Make tawaf, pray behind Maqam Ibrahim, drink Zamzam and walk between Safa and Marwah.",
      },
      {
        id: "haram-barber",
        kind: "office",
        name: "Barber · Halq and Taqsir",
        street: "ajyad",
        x: -50,
        width: 22,
        depth: 18,
        floors: 1,
        brand: { color: 0xf7f7f2, accent: 0x1f6f63 },
        about: "Shave or shorten your hair to complete your Umrah.",
      },
      {
        id: "makkah-station",
        kind: "station",
        name: "Makkah Station · Haramain Railway",
        street: "ajyad",
        x: -130,
        width: 40,
        depth: 22,
        floors: 2,
        brand: { color: 0xf4f1ea, accent: 0x9a7a3a },
        about: "The Haramain High Speed Railway: Jeddah, Makkah and Madinah, fast and comfortable.",
      },
    ],
  },
  {
    id: "aziziyah",
    city: "makkah",
    holy: true,
    tier: 2,
    name: "Aziziyah",
    state: "Makkah",
    region: "Makkah",
    origin: { x: -4680, z: -480 },
    highway: "King Abdulaziz Road",
    busStop: "Aziziyah",
    toLet: 0.45,
    shops: 0.45,
    land: 0,
    streets: [
      { id: "aziziyahroad", z: 0, decor: true },
      { id: "masjidalkhayf", z: -66 },
      { id: "mina", z: 66 },
    ],
    landmarks: [
      {
        id: "aziziyah-mosque",
        kind: "masjid",
        name: "Aziziyah Mosque",
        street: "aziziyahroad",
        x: -40,
      },
      {
        id: "abdullateef-hajj-makkah",
        kind: "office",
        name: "Abdul Lateef Hajj & Umrah Tours · Makkah",
        street: "aziziyahroad",
        x: 48,
        width: 30,
        depth: 24,
        floors: 3,
        brand: { color: 0x2a1c05, accent: 0xe6b84a },
        about:
          "Hajj and Umrah from Nigeria: your hotel, guides and transport in Makkah and Madinah.",
      },
    ],
  },
  {
    id: "jeddahairport",
    city: "makkah",
    holy: true,
    tier: 1,
    name: "Jeddah Airport",
    state: "Makkah",
    region: "Makkah",
    origin: { x: -4395, z: -480 },
    half: { x: 112, z: 90 },
    highway: "Airport Road, Jeddah",
    parent: "aziziyah",
    link: "east",
    busStop: "Jeddah Airport",
    toLet: 0,
    land: 0,
    shops: 0.7,
    streets: [
      { id: "jeddahairportroad", z: 0, decor: true },
      { id: "jeddahcargo", z: 55 },
    ],
    landmarks: [
      {
        id: "makkah",
        kind: "airport",
        name: "King Abdulaziz International Airport",
        street: "jeddahairportroad",
        x: -52,
        width: 72,
        depth: 40,
        floors: 2,
        brand: { color: 0x1d6b3a, accent: 0xffffff },
        about: "The airport for pilgrims to Makkah. Flights to Lagos, Ilorin and Madinah.",
      },
      {
        id: "jeddah-station",
        kind: "station",
        name: "Jeddah Airport Station · Haramain Railway",
        street: "jeddahcargo",
        x: 40,
        width: 40,
        depth: 22,
        floors: 2,
        brand: { color: 0xf4f1ea, accent: 0x9a7a3a },
        about: "The Haramain High Speed Railway: Jeddah, Makkah and Madinah, fast and comfortable.",
      },
    ],
  },

  /* ---------------- Mina and Arafat: the sites of Hajj ---------------- */
  {
    id: "mina",
    city: "makkah",
    holy: true,
    tier: 2,
    name: "Mina",
    state: "Makkah",
    region: "Makkah",
    origin: { x: -4680, z: -730 },
    half: { x: 140, z: 110 },
    highway: "King Faisal Road",
    parent: "aziziyah",
    busStop: "Mina",
    toLet: 0,
    land: 0,
    shops: 0.12,
    streets: [
      { id: "jamaratroad", z: 0, decor: true },
      { id: "minatents", z: -70 },
      { id: "khayf", z: 70 },
    ],
    landmarks: [
      {
        id: "jamarat",
        kind: "jamarat",
        name: "The Jamarat",
        street: "jamaratroad",
        x: 0,
        about:
          "The three pillars of Mina: Al-Jamrah Al-Ula, Al-Wusta and Al-Aqabah. Pilgrims throw seven small pebbles at each, saying Allahu Akbar, following the Sunnah of Ibrahim ﷺ.",
      },
      {
        id: "masjid-al-khayf",
        kind: "masjid",
        name: "Masjid Al-Khayf",
        street: "khayf",
        x: -40,
        about: "The mosque of Mina. The Prophet ﷺ said seventy Prophets prayed here.",
      },
    ],
  },
  {
    id: "arafat",
    city: "makkah",
    holy: true,
    tier: 3,
    name: "Arafat",
    state: "Makkah",
    region: "Makkah",
    origin: { x: -4680, z: -990 },
    half: { x: 150, z: 120 },
    highway: "Arafat Road",
    parent: "mina",
    busStop: "Arafat",
    toLet: 0,
    land: 0,
    shops: 0.1,
    streets: [
      { id: "arafatroad", z: 0, decor: true },
      { id: "muzdalifah", z: -72 },
      { id: "namirah", z: 72 },
    ],
    landmarks: [
      {
        id: "jabal-rahmah",
        kind: "rahmah",
        name: "Jabal ar-Rahmah",
        street: "arafatroad",
        x: 0,
        about:
          'The Mount of Mercy on the plain of Arafat. Standing at Arafat on the 9th of Dhul Hijjah is the heart of Hajj: "Hajj is Arafah."',
      },
      {
        id: "masjid-namirah",
        kind: "masjid",
        name: "Masjid Namirah",
        street: "namirah",
        x: -40,
        about: "Where the khutbah of Arafat is given and Dhuhr and Asr are prayed together.",
      },
      {
        id: "mashar-al-haram",
        kind: "masjid",
        name: "Al-Mash'ar Al-Haram, Muzdalifah",
        street: "muzdalifah",
        x: 40,
        about: "The mosque of Muzdalifah, where pilgrims spend the night and gather pebbles.",
      },
    ],
  },

  /* ---------------- Madinah: the Prophet's Mosque ﷺ ---------------- */
  {
    id: "nabawi",
    city: "madinah",
    holy: true,
    tier: 1,
    name: "Al-Masjid An-Nabawi",
    state: "Madinah",
    region: "Madinah",
    origin: { x: -5330, z: -3480 },
    half: { x: 230, z: 230 },
    highway: "King Faisal Road",
    busStop: "Al-Masjid An-Nabawi",
    toLet: 0.3,
    shops: 0.5,
    land: 0,
    streets: [
      { id: "kingfaisal", z: 0, decor: true },
      { id: "abudharr", z: 100 },
      { id: "abubakrroad", z: 180 },
    ],
    landmarks: [
      {
        id: "masjid-an-nabawi",
        kind: "nabawi",
        name: "Al-Masjid An-Nabawi",
        street: "kingfaisal",
        x: 0,
        about:
          "The Mosque of the Prophet ﷺ in Madinah, with the Green Dome over his resting place and the Rawdah, a garden from the gardens of Paradise.",
      },
      {
        id: "madinah-station",
        kind: "station",
        name: "Madinah Station · Haramain Railway",
        street: "abudharr",
        x: 130,
        width: 40,
        depth: 22,
        floors: 2,
        brand: { color: 0xf4f1ea, accent: 0x9a7a3a },
        about: "The Haramain High Speed Railway: Jeddah, Makkah and Madinah, fast and comfortable.",
      },
      {
        id: "madinah-clock",
        kind: "clocktower",
        name: "Madinah Clock Tower",
        street: "kingfaisal",
        x: -130,
      },
      {
        id: "hotel-ansar",
        kind: "office",
        name: "Al-Ansar Grand Hotel",
        street: "kingfaisal",
        x: -175,
        side: "s",
        width: 40,
        depth: 30,
        floors: 14,
        brand: { color: 0x0f3a2e, accent: 0xc9a227 },
        about:
          "A hotel a few minutes' walk from Al-Masjid An-Nabawi. Book a room for the night: budget, standard or a suite with a view of the Haram.",
      },
      {
        id: "hotel-taibah",
        kind: "office",
        name: "Taibah Suites",
        street: "kingfaisal",
        x: -105,
        side: "s",
        width: 40,
        depth: 30,
        floors: 12,
        brand: { color: 0xf3efe4, accent: 0x9a7a3a },
        about:
          "A hotel a few minutes' walk from Al-Masjid An-Nabawi. Book a room for the night: budget, standard or a suite with a view of the Haram.",
      },
      {
        id: "hotel-rawdah",
        kind: "office",
        name: "Rawdah View Hotel",
        street: "kingfaisal",
        x: 105,
        side: "s",
        width: 40,
        depth: 30,
        floors: 15,
        brand: { color: 0xe8e0d0, accent: 0x1d6b3a },
        about:
          "A hotel a few minutes' walk from Al-Masjid An-Nabawi. Book a room for the night: budget, standard or a suite with a view of the Haram.",
      },
      {
        id: "hotel-muhajirin",
        kind: "office",
        name: "Al-Muhajirin Hotel",
        street: "kingfaisal",
        x: 175,
        side: "s",
        width: 40,
        depth: 30,
        floors: 10,
        brand: { color: 0xd9cfb8, accent: 0x6b4428 },
        about:
          "A hotel a few minutes' walk from Al-Masjid An-Nabawi. Book a room for the night: budget, standard or a suite with a view of the Haram.",
      },
      {
        id: "hotel-hijrah",
        kind: "office",
        name: "Al-Hijrah Towers",
        street: "abubakrroad",
        x: -150,
        side: "n",
        width: 40,
        depth: 30,
        floors: 13,
        brand: { color: 0xf3efe4, accent: 0x0f3a2e },
        about:
          "A hotel a few minutes' walk from Al-Masjid An-Nabawi. Book a room for the night: budget, standard or a suite with a view of the Haram.",
      },
      {
        id: "hotel-salam",
        kind: "office",
        name: "Bab As-Salam Hotel",
        street: "abubakrroad",
        x: -60,
        side: "n",
        width: 40,
        depth: 30,
        floors: 9,
        brand: { color: 0xe6dccb, accent: 0x9a7a3a },
        about:
          "A hotel a few minutes' walk from Al-Masjid An-Nabawi. Book a room for the night: budget, standard or a suite with a view of the Haram.",
      },
      {
        id: "hotel-noor",
        kind: "office",
        name: "Nur Al-Madinah Hotel",
        street: "abubakrroad",
        x: 60,
        side: "n",
        width: 40,
        depth: 30,
        floors: 11,
        brand: { color: 0xf6f2ea, accent: 0x2a4a7a },
        about:
          "A hotel a few minutes' walk from Al-Masjid An-Nabawi. Book a room for the night: budget, standard or a suite with a view of the Haram.",
      },
      {
        id: "hotel-taqwa",
        kind: "office",
        name: "Dar At-Taqwa Hotel",
        street: "abubakrroad",
        x: 150,
        side: "n",
        width: 40,
        depth: 30,
        floors: 8,
        brand: { color: 0xd4c3a3, accent: 0x1d6b3a },
        about:
          "A hotel a few minutes' walk from Al-Masjid An-Nabawi. Book a room for the night: budget, standard or a suite with a view of the Haram.",
      },
      {
        id: "masjid-ghamamah",
        kind: "masjid",
        name: "Masjid Al-Ghamamah",
        street: "abudharr",
        x: -150,
        about:
          "Where the Prophet ﷺ prayed the Eid prayer and the prayer for rain, and a cloud (ghamamah) came to shade the people.",
      },
    ],
  },
  {
    id: "quba",
    city: "madinah",
    holy: true,
    tier: 2,
    name: "Quba",
    state: "Madinah",
    region: "Madinah",
    origin: { x: -4680, z: -3480 },
    highway: "Quba Road",
    busStop: "Quba",
    toLet: 0.45,
    shops: 0.4,
    land: 0,
    streets: [
      { id: "qubaroad", z: 0, decor: true },
      { id: "awali", z: -66 },
      { id: "uhud", z: 66 },
    ],
    landmarks: [
      {
        id: "masjid-quba",
        kind: "masjid",
        name: "Masjid Quba",
        street: "qubaroad",
        x: -40,
        about:
          "The first mosque built in Islam. Praying two rak'ahs here is like the reward of an Umrah.",
      },
      {
        id: "masjid-qiblatayn",
        kind: "masjid",
        name: "Masjid Al-Qiblatayn",
        street: "uhud",
        x: 40,
        about:
          "The Mosque of the Two Qiblahs, where the Prophet ﷺ was commanded in salah to turn from Jerusalem to the Kaaba.",
      },
    ],
  },
  {
    id: "madinahairport",
    city: "madinah",
    holy: true,
    tier: 1,
    name: "Madinah Airport",
    state: "Madinah",
    region: "Madinah",
    origin: { x: -4395, z: -3480 },
    half: { x: 112, z: 90 },
    highway: "Airport Road, Madinah",
    parent: "quba",
    link: "east",
    busStop: "Madinah Airport",
    toLet: 0,
    land: 0,
    shops: 0.7,
    streets: [
      { id: "madinahairportroad", z: 0, decor: true },
      { id: "madinahcargo", z: 55 },
    ],
    landmarks: [
      {
        id: "madinah",
        kind: "airport",
        name: "Prince Mohammad bin Abdulaziz Airport",
        street: "madinahairportroad",
        x: -52,
        width: 72,
        depth: 40,
        floors: 2,
        brand: { color: 0x1d6b3a, accent: 0xffffff },
        about: "Madinah's airport. Flights to Lagos, Ilorin and Makkah (Jeddah).",
      },
    ],
  },
  /* ---------------- Abeokuta, Ogun State ---------------- */
  {
    id: "abeokuta",
    city: "abeokuta",
    tier: 2,
    name: "Ake, Abeokuta",
    state: "Ogun",
    region: "Abeokuta",
    origin: { x: 2070, z: 2400 },
    highway: "Ibara Road",
    busStop: "Kuto",
    shops: 0.3,
    toLet: 0.5,
    streets: [
      { id: "akeroad", z: 0, decor: true },
      { id: "kutoroad", z: -66 },
      { id: "itokuroad", z: 66 },
    ],
    landmarks: [
      {
        id: "abeokuta-central-mosque",
        kind: "masjid",
        name: "Abeokuta Central Mosque",
        street: "akeroad",
        x: -40,
      },
      {
        id: "ake-palace",
        kind: "mansion",
        name: "Ake Palace of the Alake of Egbaland",
        street: "akeroad",
        x: 50,
        width: 48,
        depth: 34,
        floors: 2,
      },
      { id: "kuto-market", kind: "souq", name: "Kuto Market", street: "kutoroad", x: 40 },
      {
        id: "abeokuta-madrasah",
        kind: "school",
        name: "Abeokuta Arabic and Islamic School",
        street: "itokuroad",
        x: -40,
      },
    ],
  },
  universityArea({
    id: "crescent",
    gate: "Crescent University, Abeokuta",
    name: "Crescent University",
    uni: "Crescent University, Abeokuta",
    short: "Crescent",
    origin: { x: 2740, z: 2400 },
    highway: "Lafenwa Road",
    busStop: "Crescent Gate",
    road: "crescentroad",
    avenue: "mssncrescent",
    homes: "crescentlodge",
    state: "Ogun",
    city: "abeokuta",
    region: "Abeokuta",
    faculties: [
      "College of Natural and Applied Sciences",
      "College of Social and Management Sciences",
      "Bola Ajibola College of Law",
      "College of Environmental Sciences",
    ],
    more: [
      "College of Information and Communication Technology",
      "College of Health Sciences",
      "College of Arts and Humanities",
    ],
    about:
      "Where Crescent Muslim students meet between lectures: brothers and sisters gist, plan MSSN programmes, share notes and remind one another.",
  }),
  /* ---------------- Abuja, FCT: the capital ---------------- */
  {
    id: "abujacentral",
    city: "abuja",
    tier: 1,
    name: "Central Area",
    state: "FCT",
    region: "Abuja",
    origin: { x: 1170, z: -3620 },
    half: { x: 140, z: 170 },
    highway: "Shehu Shagari Way",
    busStop: "Central Area",
    shops: 0.3,
    toLet: 0.3,
    streets: [
      { id: "shehushagari", z: 0, decor: true },
      { id: "independenceave", z: -66, decor: true },
      { id: "constitutionave", z: 66 },
    ],
    landmarks: [
      {
        id: "abuja-national-mosque",
        kind: "masjid",
        name: "Abuja National Mosque",
        street: "shehushagari",
        x: -40,
      },
      {
        id: "federal-secretariat",
        kind: "office",
        name: "Federal Secretariat",
        street: "shehushagari",
        x: 50,
        width: 40,
        depth: 30,
        floors: 4,
        brand: { color: 0x1d6b3a, accent: 0xfdf8ec },
        about: "The Federal Secretariat: ministries of the government of Nigeria.",
      },
      {
        id: "millennium-park",
        kind: "hangout",
        name: "Millennium Park",
        street: "constitutionave",
        x: -46,
        side: "s",
        width: 30,
        depth: 18,
        about: "Abuja's biggest park: lawns, fountains and families on weekend outings.",
      },
      {
        id: "abuja-islamic-centre",
        kind: "office",
        name: "Abuja Islamic Centre",
        street: "independenceave",
        x: 46,
        width: 30,
        depth: 24,
        floors: 2,
        brand: { color: 0x1f6f63, accent: 0xe6b84a },
        about: "Islamic lectures, Qur'an classes and a library beside the National Mosque.",
      },
    ],
  },
  {
    id: "maitama",
    city: "abuja",
    tier: 1,
    name: "Maitama",
    state: "FCT",
    region: "Abuja",
    origin: { x: 1170, z: -3200 },
    half: { x: 140, z: 170 },
    highway: "Maitama Road",
    busStop: "Maitama",
    shops: 0.1,
    toLet: 0.45,
    streets: [
      { id: "aguiyiironsi", z: 0, decor: true },
      { id: "ibbway", z: -66, decor: true },
      { id: "gana", z: 66, decor: true },
    ],
    landmarks: [
      {
        id: "maitama-mosque",
        kind: "masjid",
        name: "Maitama Juma'at Mosque",
        street: "aguiyiironsi",
        x: -40,
      },
      {
        id: "maitama-villa",
        kind: "mansion",
        name: "Maitama Villa",
        street: "ibbway",
        x: 50,
        width: 52,
        depth: 36,
        floors: 2,
      },
    ],
  },
  {
    id: "wuse",
    city: "abuja",
    tier: 2,
    name: "Wuse and Garki",
    state: "FCT",
    region: "Abuja",
    origin: { x: 1170, z: -2780 },
    half: { x: 140, z: 170 },
    highway: "Herbert Macaulay Way",
    busStop: "Wuse",
    shops: 0.4,
    toLet: 0.45,
    streets: [
      { id: "aminukano", z: 0, decor: true },
      { id: "wusemarket", z: -66 },
      { id: "tafawabalewa", z: 66 },
    ],
    landmarks: [
      {
        id: "wuse-mosque",
        kind: "masjid",
        name: "Wuse Juma'at Mosque",
        street: "aminukano",
        x: -40,
      },
      { id: "wuse-market", kind: "souq", name: "Wuse Market", street: "wusemarket", x: 40 },
      {
        id: "garki-madrasah",
        kind: "school",
        name: "Garki Arabic and Islamic School",
        street: "tafawabalewa",
        x: -40,
      },
    ],
  },
  {
    id: "gwarinpa",
    city: "abuja",
    tier: 2,
    name: "Gwarinpa Estate",
    state: "FCT",
    region: "Abuja",
    origin: { x: 1830, z: -3620 },
    half: { x: 140, z: 170 },
    highway: "Gwarinpa Road",
    busStop: "Gwarinpa",
    shops: 0.2,
    toLet: 0.6,
    streets: [
      { id: "gwarinpaave", z: 0, decor: true },
      { id: "gwarinpa3rd", z: -66 },
      { id: "gwarinpa6th", z: 66 },
    ],
    landmarks: [
      {
        id: "gwarinpa-mosque",
        kind: "masjid",
        name: "Gwarinpa Estate Mosque",
        street: "gwarinpaave",
        x: -40,
      },
      {
        id: "gwarinpa-market",
        kind: "souq",
        name: "Gwarinpa Market",
        street: "gwarinpa6th",
        x: 40,
      },
    ],
  },
  {
    id: "kubwa",
    city: "abuja",
    tier: 3,
    name: "Kubwa",
    state: "FCT",
    region: "Abuja",
    origin: { x: 1830, z: -3200 },
    half: { x: 140, z: 170 },
    highway: "Kubwa Expressway",
    busStop: "Kubwa",
    shops: 0.3,
    land: 0.2,
    toLet: 0.6,
    streets: [
      { id: "kubwaexpress", z: 0 },
      { id: "kubwavillage", z: -66 },
      { id: "byazhin", z: 66 },
    ],
    landmarks: [
      {
        id: "kubwa-mosque",
        kind: "masjid",
        name: "Kubwa Central Mosque",
        street: "kubwaexpress",
        x: -40,
      },
      {
        id: "kubwa-market",
        kind: "souq",
        name: "Kubwa Village Market",
        street: "kubwavillage",
        x: 40,
      },
      {
        id: "kubwa-madrasah",
        kind: "school",
        name: "Kubwa Qur'an School",
        street: "byazhin",
        x: -40,
      },
    ],
  },
  {
    id: "nyanya",
    city: "abuja",
    tier: 4,
    name: "Nyanya",
    state: "FCT",
    region: "Abuja",
    origin: { x: 1830, z: -2780 },
    half: { x: 140, z: 170 },
    highway: "Nyanya–Keffi Road",
    busStop: "Nyanya",
    shops: 0.35,
    land: 0.2,
    toLet: 0.6,
    streets: [
      { id: "nyanyaroad", z: 0 },
      { id: "nyanyamarket", z: -66 },
      { id: "maraba", z: 66 },
    ],
    landmarks: [
      {
        id: "nyanya-mosque",
        kind: "masjid",
        name: "Nyanya Central Mosque",
        street: "nyanyaroad",
        x: -40,
      },
      { id: "nyanya-market", kind: "souq", name: "Nyanya Market", street: "nyanyamarket", x: 40 },
    ],
  },
  {
    id: "abujaairport",
    city: "abuja",
    tier: 1,
    name: "Abuja Airport",
    state: "FCT",
    region: "Abuja",
    origin: { x: 2115, z: -3200 },
    half: { x: 112, z: 90 },
    highway: "Airport Road, Abuja",
    parent: "kubwa",
    link: "east",
    busStop: "Abuja Airport",
    toLet: 0,
    land: 0,
    shops: 0.7,
    streets: [
      { id: "abujaairportroad", z: 0, decor: true },
      { id: "abujacargo", z: 55 },
    ],
    landmarks: [
      {
        id: "abuja",
        kind: "airport",
        name: "Nnamdi Azikiwe International Airport",
        street: "abujaairportroad",
        x: -52,
        width: 72,
        depth: 40,
        floors: 2,
        brand: { color: 0x1d6b3a, accent: 0xffffff },
        about: "Abuja's airport. Flights to Lagos, Kano, Ilorin and Makkah (Jeddah).",
      },
      {
        id: "abuja-airport-mosque",
        kind: "masjid",
        name: "Airport Mosque, Abuja",
        street: "abujaairportroad",
        x: 60,
      },
    ],
  },
  universityArea({
    id: "uniabuja",
    gate: "University of Abuja",
    name: "University of Abuja",
    uni: "the University of Abuja",
    short: "UniAbuja",
    origin: { x: 2130, z: -3620 },
    highway: "Gwagwalada Road",
    parent: "gwarinpa",
    link: "east",
    busStop: "UniAbuja Gate",
    road: "uniabujaroad",
    avenue: "mssnuniabuja",
    homes: "gwagwalada",
    state: "FCT",
    city: "abuja",
    region: "Abuja",
    faculties: ["Faculty of Science", "Faculty of Arts", "Faculty of Law", "Faculty of Education"],
    more: [
      "Faculty of Engineering",
      "Faculty of Social Sciences",
      "Faculty of Management Sciences",
      "Faculty of Agriculture",
      "College of Health Sciences",
    ],
    about:
      "Where UniAbuja Muslim students meet between lectures: brothers and sisters gist, plan MSSN programmes, share notes and remind one another.",
  }),
  /* ---------------- Kano: the old walled city ---------------- */
  {
    id: "kanocity",
    city: "kano",
    tier: 3,
    name: "Kano Old City",
    state: "Kano",
    region: "Kano",
    origin: { x: 3870, z: -4020 },
    half: { x: 140, z: 170 },
    highway: "Kofar Nassarawa Road",
    busStop: "Kurmi",
    shops: 0.35,
    toLet: 0.5,
    streets: [
      { id: "kofarkudu", z: 0, decor: true },
      { id: "kurmi", z: -66 },
      { id: "gidanmakama", z: 66 },
    ],
    landmarks: [
      {
        id: "kano-central-mosque",
        kind: "masjid",
        name: "Kano Central Mosque",
        street: "kofarkudu",
        x: -40,
      },
      {
        id: "gidan-rumfa",
        kind: "mansion",
        name: "Gidan Rumfa, Palace of the Emir of Kano",
        street: "kofarkudu",
        x: 50,
        width: 52,
        depth: 36,
        floors: 2,
        about: "The Emir's palace, built in the 1400s by Sarkin Kano Muhammad Rumfa.",
      },
      { id: "kurmi-market", kind: "souq", name: "Kurmi Market", street: "kurmi", x: 40 },
      {
        id: "kano-tsangaya",
        kind: "school",
        name: "Kano Tsangaya Qur'an School",
        street: "gidanmakama",
        x: -40,
      },
    ],
  },
  {
    id: "kofarmata",
    city: "kano",
    tier: 4,
    name: "Kofar Mata and Dala",
    state: "Kano",
    region: "Kano",
    origin: { x: 3870, z: -3600 },
    half: { x: 140, z: 170 },
    highway: "Kofar Mata Road",
    busStop: "Kofar Mata",
    shops: 0.3,
    land: 0.15,
    toLet: 0.55,
    streets: [
      { id: "kofarmataroad", z: 0 },
      { id: "dala", z: -66 },
      { id: "yakasai", z: 66 },
    ],
    landmarks: [
      {
        id: "kofarmata-mosque",
        kind: "masjid",
        name: "Kofar Mata Juma'at Mosque",
        street: "kofarmataroad",
        x: -40,
      },
      {
        id: "kofar-mata-dye-pits",
        kind: "hangout",
        name: "Kofar Mata Dye Pits",
        street: "kofarmataroad",
        x: 46,
        side: "s",
        width: 30,
        depth: 18,
        about: "Kano's 500-year-old dye pits, where indigo cloth is dyed by hand.",
      },
      {
        id: "dala-madrasah",
        kind: "school",
        name: "Dala Islamiyya School",
        street: "dala",
        x: -40,
      },
    ],
  },
  {
    id: "dorayi",
    city: "kano",
    tier: 4,
    name: "Dorayi",
    state: "Kano",
    region: "Kano",
    origin: { x: 3870, z: -3180 },
    half: { x: 140, z: 170 },
    highway: "Gwarzo Road",
    busStop: "Dorayi",
    shops: 0.3,
    land: 0.25,
    toLet: 0.6,
    streets: [
      { id: "dorayiroad", z: 0 },
      { id: "gwarzoroad", z: -66 },
      { id: "kabuga", z: 66 },
    ],
    landmarks: [
      {
        id: "dorayi-mosque",
        kind: "masjid",
        name: "Dorayi Central Mosque",
        street: "dorayiroad",
        x: -40,
      },
      { id: "dorayi-market", kind: "souq", name: "Dorayi Market", street: "gwarzoroad", x: 40 },
    ],
  },
  {
    id: "nassarawa",
    city: "kano",
    tier: 1,
    name: "Nassarawa GRA",
    state: "Kano",
    region: "Kano",
    origin: { x: 4530, z: -4020 },
    half: { x: 140, z: 170 },
    highway: "Bompai Road",
    busStop: "Nassarawa",
    shops: 0.15,
    toLet: 0.4,
    streets: [
      { id: "nassarawagra", z: 0, decor: true },
      { id: "racecourse", z: -66, decor: true },
      { id: "audubako", z: 66 },
    ],
    landmarks: [
      {
        id: "nassarawa-mosque",
        kind: "masjid",
        name: "Nassarawa GRA Mosque",
        street: "nassarawagra",
        x: -40,
      },
      {
        id: "kano-mall",
        kind: "office",
        name: "Ado Bayero Mall",
        street: "audubako",
        x: 50,
        width: 40,
        depth: 30,
        floors: 2,
        brand: { color: 0xb8573a, accent: 0xfdf8ec },
        about: "Kano's big mall: shopping, food and a family play area.",
      },
    ],
  },
  {
    id: "sabongari",
    city: "kano",
    tier: 3,
    name: "Sabon Gari",
    state: "Kano",
    region: "Kano",
    origin: { x: 4530, z: -3600 },
    half: { x: 140, z: 170 },
    highway: "Fagge Road",
    busStop: "Sabon Gari",
    shops: 0.45,
    toLet: 0.5,
    streets: [
      { id: "sabongariroad", z: 0 },
      { id: "sabongarimkt", z: -66 },
      { id: "fagge", z: 66 },
    ],
    landmarks: [
      {
        id: "fagge-mosque",
        kind: "masjid",
        name: "Fagge Juma'at Mosque",
        street: "sabongariroad",
        x: -40,
      },
      {
        id: "sabongari-market",
        kind: "souq",
        name: "Sabon Gari Market",
        street: "sabongarimkt",
        x: 40,
      },
      {
        id: "fagge-madrasah",
        kind: "school",
        name: "Fagge Arabic School",
        street: "fagge",
        x: -40,
      },
    ],
  },
  {
    id: "kanoairport",
    city: "kano",
    tier: 1,
    name: "Kano Airport",
    state: "Kano",
    region: "Kano",
    origin: { x: 4815, z: -4020 },
    half: { x: 112, z: 90 },
    highway: "Airport Road, Kano",
    parent: "nassarawa",
    link: "east",
    busStop: "Kano Airport",
    toLet: 0,
    land: 0,
    shops: 0.7,
    streets: [
      { id: "kanoairportroad", z: 0, decor: true },
      { id: "kanocargo", z: 55 },
    ],
    landmarks: [
      {
        id: "kano",
        kind: "airport",
        name: "Mallam Aminu Kano International Airport",
        street: "kanoairportroad",
        x: -52,
        width: 72,
        depth: 40,
        floors: 2,
        brand: { color: 0x1d6b3a, accent: 0xffffff },
        about:
          "Kano's airport. Flights to Lagos, Abuja and Makkah (Jeddah); many pilgrims fly from here.",
      },
      {
        id: "kano-airport-mosque",
        kind: "masjid",
        name: "Airport Mosque, Kano",
        street: "kanoairportroad",
        x: 60,
      },
    ],
  },
  universityArea({
    id: "buk",
    gate: "Bayero University, Kano",
    name: "Bayero University",
    uni: "Bayero University, Kano (BUK)",
    short: "BUK",
    origin: { x: 4830, z: -3600 },
    highway: "BUK Road",
    parent: "sabongari",
    link: "east",
    busStop: "BUK Gate",
    road: "bukroad",
    avenue: "mssnbuk",
    homes: "rimingata",
    state: "Kano",
    city: "kano",
    region: "Kano",
    faculties: [
      "Faculty of Science",
      "Faculty of Arts and Islamic Studies",
      "Faculty of Law",
      "Faculty of Education",
    ],
    more: [
      "Faculty of Engineering",
      "Faculty of Social and Management Sciences",
      "Faculty of Agriculture",
      "Faculty of Computer Science and Information Technology",
      "College of Health Sciences",
      "Faculty of Communication",
    ],
    about:
      "Where BUK Muslim students meet between lectures: brothers and sisters gist, plan MSSN programmes, share notes and remind one another.",
  }),
  /* ---------------- Madinah: the neighbourhoods round the Prophet's Mosque ﷺ ---------------- */
  {
    id: "sultanah",
    city: "madinah",
    tier: 1,
    name: "Sultanah",
    state: "Madinah",
    region: "Madinah",
    origin: { x: -5330, z: -3900 },
    half: { x: 140, z: 170 },
    highway: "King Abdullah Road",
    busStop: "Sultanah",
    shops: 0.3,
    toLet: 0.55,
    streets: [
      { id: "sultanahroad", z: 0, decor: true },
      { id: "khudri", z: -66, decor: true },
      { id: "salmanfarsi", z: 66, decor: true },
    ],
    landmarks: [
      {
        id: "sultanah-mosque",
        kind: "masjid",
        name: "Sultanah Mosque",
        street: "sultanahroad",
        x: -40,
      },
      {
        id: "sultanah-park",
        kind: "hangout",
        name: "Sultanah Family Park",
        street: "salmanfarsi",
        x: -46,
        side: "s",
        width: 30,
        depth: 18,
        about: "Lawns, fountains and benches: families picnic here after Asr.",
      },
    ],
  },
  {
    id: "shuran",
    city: "madinah",
    tier: 2,
    name: "Shuran",
    state: "Madinah",
    region: "Madinah",
    origin: { x: -4680, z: -3900 },
    half: { x: 140, z: 170 },
    highway: "Shuran Road",
    busStop: "Shuran",
    shops: 0.3,
    toLet: 0.6,
    streets: [
      { id: "shuranroad", z: 0, decor: true },
      { id: "bilalstreet", z: -66 },
      { id: "ammarstreet", z: 66 },
    ],
    landmarks: [
      { id: "shuran-mosque", kind: "masjid", name: "Shuran Mosque", street: "shuranroad", x: -40 },
      { id: "shuran-souq", kind: "souq", name: "Shuran Souq", street: "bilalstreet", x: 40 },
      {
        id: "shuran-tahfiz",
        kind: "school",
        name: "Shuran Tahfiz School",
        street: "ammarstreet",
        x: -40,
      },
    ],
  },
  {
    id: "awali",
    city: "madinah",
    tier: 1,
    name: "Al-Awali",
    state: "Madinah",
    region: "Madinah",
    origin: { x: -5330, z: -3060 },
    half: { x: 140, z: 170 },
    highway: "Al-Awali Road",
    busStop: "Al-Awali",
    shops: 0.2,
    toLet: 0.55,
    streets: [
      { id: "awaliroad", z: 0, decor: true },
      { id: "anasstreet", z: -66, decor: true },
      { id: "saadstreet", z: 66 },
    ],
    landmarks: [
      { id: "awali-mosque", kind: "masjid", name: "Al-Awali Mosque", street: "awaliroad", x: -40 },
      {
        id: "awali-dates",
        kind: "souq",
        name: "Al-Awali Date Market",
        street: "anasstreet",
        x: 40,
      },
    ],
  },
  {
    id: "khalidiyyah",
    city: "madinah",
    tier: 2,
    name: "Al-Khalidiyyah",
    state: "Madinah",
    region: "Madinah",
    origin: { x: -4680, z: -3060 },
    half: { x: 140, z: 170 },
    highway: "Al-Khalidiyyah Road",
    busStop: "Al-Khalidiyyah",
    shops: 0.25,
    toLet: 0.6,
    streets: [
      { id: "khalidiyyahroad", z: 0, decor: true },
      { id: "musabstreet", z: -66 },
      { id: "ubayystreet", z: 66, decor: true },
    ],
    landmarks: [
      {
        id: "khalidiyyah-mosque",
        kind: "masjid",
        name: "Al-Khalidiyyah Mosque",
        street: "khalidiyyahroad",
        x: -40,
      },
      {
        id: "khalidiyyah-school",
        kind: "school",
        name: "Al-Khalidiyyah Qur'an School",
        street: "musabstreet",
        x: -40,
      },
      {
        id: "khalidiyyah-park",
        kind: "hangout",
        name: "Al-Khalidiyyah Park",
        street: "ubayystreet",
        x: 46,
        side: "s",
        width: 30,
        depth: 18,
        about: "A park with shade, a playground and a walking track.",
      },
    ],
  },
  universityArea({
    id: "iumbrothers",
    gate: "Islamic University of Madinah · Brothers",
    gateArabic: "الجامعة الإسلامية بالمدينة المنورة",
    ium: true,
    name: "Islamic University (Brothers)",
    uni: "the Islamic University of Madinah (brothers' campus)",
    short: "IUM Brothers",
    origin: { x: -5330, z: -4320 },
    highway: "University Road",
    parent: "sultanah",
    busStop: "IUM Brothers Gate",
    road: "iumroad",
    avenue: "iumavenue",
    homes: "iumlodge",
    state: "Madinah",
    city: "madinah",
    region: "Madinah",
    only: "brothers",
    club: "Student Affairs",
    clubAbout:
      "Student Affairs of the Islamic University of Madinah: registration, free residences for students, scholarships, Qur'an circles and trips to the masjids of Madinah.",
    faculties: IUM_COLLEGES.slice(0, 4),
    more: IUM_COLLEGES.slice(4),
    about:
      "Where students of the Islamic University meet between lectures: they revise together, share notes and remind one another.",
  }),
  universityArea({
    id: "iumsisters",
    gate: "Taibah University",
    gateArabic: "جامعة طيبة",
    ium: true,
    style: "taibah",
    name: "Taibah University (Female)",
    seedName: "Islamic University (Sisters)",
    uni: "Taibah University (female campus)",
    short: "Taibah",
    origin: { x: -4680, z: -4320 },
    highway: "University Road",
    parent: "shuran",
    busStop: "Taibah University Gate",
    road: "iumsroad",
    avenue: "iumsavenue",
    homes: "iumslodge",
    state: "Madinah",
    city: "madinah",
    region: "Madinah",
    only: "sisters",
    club: "Student Affairs",
    clubAbout:
      "Student Affairs of Taibah University (female campus): registration, free student housing, scholarships, Qur'an circles and trips to the masjids of Madinah.",
    faculties: TAIBAH_COLLEGES.slice(0, 4),
    more: TAIBAH_COLLEGES.slice(4),
    about:
      "Where the students of Taibah University meet between lectures: they revise together, share notes and remind one another.",
  }),
  {
    id: "dhulhulayfah",
    city: "madinah",
    tier: 2,
    name: "Dhul Hulayfah (Abyar Ali)",
    state: "Madinah",
    region: "Madinah",
    origin: { x: -5330, z: -2640 },
    half: { x: 112, z: 90 },
    highway: "Hijrah Road",
    parent: "awali",
    link: "south",
    busStop: "Miqat",
    toLet: 0,
    land: 0,
    shops: 0.6,
    streets: [
      { id: "miqatroad", z: 0, decor: true },
      { id: "miqatbus", z: 55 },
    ],
    landmarks: [
      {
        id: "masjid-dhulhulayfah",
        kind: "masjid",
        name: "Masjid Dhul Hulayfah (Miqat)",
        street: "miqatroad",
        x: -40,
      },
      {
        id: "miqat-ihram",
        kind: "office",
        name: "Ihram Shop and Changing Rooms",
        street: "miqatroad",
        x: 50,
        width: 30,
        depth: 22,
        floors: 1,
        brand: { color: 0xf4f4f0, accent: 0x1f6f63 },
        about:
          "Ihram cloths, sandals and unscented soap. Brothers' and sisters' changing rooms to put on ihram before Makkah.",
      },
    ],
  },
  {
    id: "iskan",
    city: "madinah",
    tier: 3,
    name: "Al-Iskan",
    state: "Madinah",
    region: "Madinah",
    origin: { x: -4380, z: -3900 },
    half: { x: 140, z: 170 },
    highway: "Al-Iskan Road",
    parent: "shuran",
    link: "east",
    busStop: "Al-Iskan",
    shops: 0.3,
    toLet: 0.65,
    streets: [
      { id: "iskanroad", z: 0, decor: true },
      { id: "zubairstreet", z: -66 },
      { id: "talhastreet", z: 66 },
    ],
    landmarks: [
      { id: "iskan-mosque", kind: "masjid", name: "Al-Iskan Mosque", street: "iskanroad", x: -40 },
      { id: "iskan-souq", kind: "souq", name: "Al-Iskan Market", street: "zubairstreet", x: 40 },
    ],
  },
  {
    id: "baniharithah",
    city: "madinah",
    tier: 2,
    name: "Bani Harithah",
    state: "Madinah",
    region: "Madinah",
    origin: { x: -4080, z: -3900 },
    half: { x: 140, z: 170 },
    highway: "Bani Harithah Road",
    parent: "iskan",
    link: "east",
    busStop: "Bani Harithah",
    shops: 0.25,
    toLet: 0.6,
    streets: [
      { id: "hariharoad", z: 0, decor: true },
      { id: "jabirstreet", z: -66 },
      { id: "usaidstreet", z: 66 },
    ],
    landmarks: [
      {
        id: "harithah-mosque",
        kind: "masjid",
        name: "Bani Harithah Mosque",
        street: "hariharoad",
        x: -40,
      },
      {
        id: "harithah-school",
        kind: "school",
        name: "Bani Harithah Qur'an School",
        street: "jabirstreet",
        x: -40,
      },
    ],
  },
  {
    id: "rawabi",
    city: "madinah",
    tier: 1,
    name: "Ar-Rawabi",
    state: "Madinah",
    region: "Madinah",
    origin: { x: -4380, z: -3060 },
    half: { x: 140, z: 170 },
    highway: "Ar-Rawabi Road",
    parent: "khalidiyyah",
    link: "east",
    busStop: "Ar-Rawabi",
    shops: 0.2,
    toLet: 0.55,
    streets: [
      { id: "rawabiroad", z: 0, decor: true },
      { id: "abuayyub", z: -66, decor: true },
      { id: "hassanstreet", z: 66 },
    ],
    landmarks: [
      {
        id: "rawabi-mosque",
        kind: "masjid",
        name: "Ar-Rawabi Mosque",
        street: "rawabiroad",
        x: -40,
      },
      {
        id: "rawabi-park",
        kind: "hangout",
        name: "Ar-Rawabi Park",
        street: "hassanstreet",
        x: 46,
        side: "s",
        width: 30,
        depth: 18,
        about:
          "Green lawns, a fountain and a running track: Madinah families come out here in the evening.",
      },
    ],
  },
  {
    id: "qurban",
    city: "madinah",
    tier: 2,
    name: "Qurban",
    state: "Madinah",
    region: "Madinah",
    origin: { x: -4080, z: -3060 },
    half: { x: 140, z: 170 },
    highway: "Qurban Road",
    parent: "rawabi",
    link: "east",
    busStop: "Qurban",
    shops: 0.25,
    toLet: 0.6,
    streets: [
      { id: "qurbanroad", z: 0, decor: true },
      { id: "muadhstreet", z: -66 },
      { id: "zaidstreet", z: 66 },
    ],
    landmarks: [
      { id: "qurban-mosque", kind: "masjid", name: "Qurban Mosque", street: "qurbanroad", x: -40 },
      {
        id: "qurban-dates",
        kind: "souq",
        name: "Qurban Date Farms Market",
        street: "muadhstreet",
        x: 40,
      },
    ],
  },
  {
    id: "aziziyahm",
    city: "madinah",
    tier: 3,
    name: "Al-Aziziyah (Madinah)",
    state: "Madinah",
    region: "Madinah",
    origin: { x: -4680, z: -2700 },
    half: { x: 140, z: 170 },
    highway: "Al-Aziziyah Road",
    parent: "khalidiyyah",
    link: "south",
    busStop: "Al-Aziziyah",
    shops: 0.3,
    toLet: 0.65,
    streets: [
      { id: "aziziyahmroad", z: 0, decor: true },
      { id: "abuhurairah", z: -66 },
      { id: "aishahstreet", z: 66 },
    ],
    landmarks: [
      {
        id: "aziziyahm-mosque",
        kind: "masjid",
        name: "Al-Aziziyah Mosque",
        street: "aziziyahmroad",
        x: -40,
      },
      {
        id: "aziziyahm-souq",
        kind: "souq",
        name: "Al-Aziziyah Supermarket and Souq",
        street: "abuhurairah",
        x: 40,
      },
      {
        id: "aziziyahm-school",
        kind: "school",
        name: "Al-Aziziyah Tahfiz School",
        street: "aishahstreet",
        x: -40,
      },
    ],
  },
  {
    id: "uyun",
    city: "madinah",
    tier: 2,
    name: "Al-Uyun",
    state: "Madinah",
    region: "Madinah",
    origin: { x: -4380, z: -2700 },
    half: { x: 140, z: 170 },
    highway: "Al-Uyun Road",
    parent: "aziziyahm",
    link: "east",
    busStop: "Al-Uyun",
    shops: 0.2,
    toLet: 0.6,
    streets: [
      { id: "uyunroad", z: 0, decor: true },
      { id: "ibnumarstreet", z: -66 },
      { id: "ibnabbas", z: 66 },
    ],
    landmarks: [
      { id: "uyun-mosque", kind: "masjid", name: "Al-Uyun Mosque", street: "uyunroad", x: -40 },
      {
        id: "uyun-park",
        kind: "hangout",
        name: "Al-Uyun Garden",
        street: "ibnabbas",
        x: 46,
        side: "s",
        width: 30,
        depth: 18,
        about: "A shaded garden among the date palms.",
      },
    ],
  },
  {
    id: "uhud",
    city: "madinah",
    tier: 2,
    name: "Uhud",
    state: "Madinah",
    region: "Madinah",
    origin: { x: -4300, z: -4320 },
    half: { x: 220, z: 200 },
    highway: "Sayyid Ash-Shuhada Road",
    parent: "iumsisters",
    link: "east",
    busStop: "Uhud",
    shops: 0.3,
    toLet: 0.5,
    streets: [
      { id: "uhudroad", z: 0, decor: true },
      { id: "hamzastreet", z: 66 },
      { id: "rumah", z: 132 },
    ],
    landmarks: [
      {
        id: "masjid-sayyid-shuhada",
        kind: "masjid",
        name: "Masjid Sayyid Ash-Shuhada",
        street: "uhudroad",
        x: -60,
        about:
          "The mosque at the foot of Mount Uhud, beside the graves of Hamzah ibn Abdil-Muttalib and the martyrs of Uhud. The Prophet ﷺ said: Uhud is a mountain that loves us and we love it.",
      },
      {
        id: "uhud-dates",
        kind: "souq",
        name: "Uhud Date and Gift Market",
        street: "hamzastreet",
        x: 60,
      },
    ],
  },
  {
    id: "khandaq",
    city: "madinah",
    tier: 2,
    name: "Al-Khandaq (Seven Mosques)",
    state: "Madinah",
    region: "Madinah",
    origin: { x: -3920, z: -4320 },
    half: { x: 140, z: 140 },
    highway: "Al-Khandaq Road",
    parent: "uhud",
    link: "east",
    busStop: "Seven Mosques",
    shops: 0.25,
    toLet: 0.55,
    streets: [
      { id: "khandaqroad", z: 0, decor: true },
      { id: "salmanstreet", z: -66 },
      { id: "fathstreet", z: 66 },
    ],
    landmarks: [
      {
        id: "masjid-al-fath",
        kind: "masjid",
        name: "Masjid Al-Fath",
        street: "khandaqroad",
        x: -40,
        about:
          "The largest of the Seven Mosques, on the slope of Mount Sal', where the Prophet ﷺ made du'a during the Battle of the Trench.",
      },
      {
        id: "masjid-salman",
        kind: "masjid",
        name: "Masjid Salman Al-Farsi",
        street: "salmanstreet",
        x: 40,
        about:
          "One of the Seven Mosques, named after Salman Al-Farsi who advised digging the trench.",
      },
    ],
  },
  /* the open land between the neighbourhoods, now built up */
  {
    id: "rawdahvillas",
    city: "madinah",
    tier: 1,
    name: "Ar-Rawdah Villas",
    state: "Madinah",
    region: "Madinah",
    origin: { x: -5005, z: -4320 },
    half: { x: 150, z: 140 },
    highway: "Ar-Rawdah Boulevard",
    parent: "iumbrothers",
    link: "east",
    busStop: "Ar-Rawdah",
    shops: 0.08,
    land: 0.12,
    toLet: 0.5,
    streets: [
      { id: "rawdahroad", z: 0, decor: true },
      { id: "yasminstreet", z: -66, decor: true },
      { id: "nakheelstreet", z: 66, decor: true },
    ],
    landmarks: [
      { id: "rawdah-mosque", kind: "masjid", name: "Ar-Rawdah Mosque", street: "rawdahroad", x: -44 },
      {
        id: "rawdah-park",
        kind: "hangout",
        name: "Ar-Rawdah Park",
        street: "nakheelstreet",
        x: 50,
        side: "s",
        width: 30,
        depth: 18,
        about: "Fountains, lawns and a walking track for the villa families.",
      },
    ],
  },
  {
    id: "bizdistrict",
    city: "madinah",
    tier: 1,
    name: "Madinah Business District",
    state: "Madinah",
    region: "Madinah",
    origin: { x: -5005, z: -3950 },
    half: { x: 110, z: 100 },
    highway: "King Salman Road",
    parent: "sultanah",
    link: "east",
    busStop: "Business District",
    shops: 0.45,
    land: 0.05,
    toLet: 0.3,
    streets: [
      { id: "kingsalmanroad", z: 0, decor: true },
      { id: "marifahstreet", z: -60, decor: true },
      { id: "tijarahstreet", z: 60, decor: true },
    ],
    landmarks: [
      {
        id: "tower-taibah",
        kind: "office",
        name: "Taibah Business Tower",
        street: "kingsalmanroad",
        x: -62,
        width: 30,
        depth: 30,
        floors: 14,
        brand: { color: 0x1f6f63, accent: 0xe6b84a },
        about:
          "Offices to rent for your company. Talk to the building manager at reception: choose an office, name your company and open it every day.",
      },
      {
        id: "tower-noor",
        kind: "office",
        name: "Al-Noor Office Tower",
        street: "kingsalmanroad",
        x: 62,
        side: "s",
        width: 30,
        depth: 30,
        floors: 11,
        brand: { color: 0x2a3a44, accent: 0xffffff },
        about:
          "Offices to rent for your company. Talk to the building manager at reception: choose an office, name your company and open it every day.",
      },
      {
        id: "ilmstation-hq",
        kind: "office",
        name: "IlmStation",
        street: "kingsalmanroad",
        x: 62,
        width: 28,
        depth: 28,
        floors: 8,
        brand: { color: 0x1f6f63, accent: 0xe6b84a, link: "https://ilmstation.com" },
        about:
          "IlmStation is a learning app for Muslims: Qur'an, Islamic studies and quizzes with rewards. IlmWorld is part of IlmStation.",
      },
      {
        id: "outingstation-hq",
        kind: "office",
        name: "OutingStation",
        street: "kingsalmanroad",
        x: -62,
        side: "s",
        width: 28,
        depth: 28,
        floors: 7,
        brand: { color: 0xf2b84b, accent: 0x2a1c05, link: "https://outingstation.com" },
        about:
          "OutingStation helps you discover events, experiences, shortlets and rides near you. Made by OutingStation Limited.",
      },
      {
        id: "hajj-office",
        kind: "office",
        name: "Taibah Hajj & Umrah",
        street: "marifahstreet",
        x: -22,
        width: 16,
        depth: 16,
        floors: 3,
        brand: { color: 0x2a1c05, accent: 0xe6b84a },
        about:
          "Taibah Hajj & Umrah guides pilgrims from all over the world through Hajj and Umrah, from the visa to the last tawaf.",
      },
      ...(
        [
          ["food-albaik", "marifahstreet", -76, "n"],
          ["food-halfmillion", "marifahstreet", -48, "n"],
          ["food-kudu", "marifahstreet", 48, "n"],
          ["food-tazaj", "marifahstreet", 76, "n"],
          ["food-barns", "tijarahstreet", -76, "s"],
          ["decor-studio", "tijarahstreet", -48, "s"],
          ["food-drcafe", "tijarahstreet", 48, "s"],
          ["food-dunkin", "tijarahstreet", 76, "s"],
        ] as const
      ).map(([id, street, x, side]): Landmark => {
        const b = BRANDS.find((q) => "food-" + q.id === id);
        return {
          id,
          kind: "office",
          name: b ? b.name : "Madinah Interiors",
          street,
          x,
          side,
          width: 20,
          depth: 18,
          floors: b ? 1 : 2,
          brand: b ? { color: b.bg, accent: b.fg } : { color: 0x6d4a2b, accent: 0xf4e9d4 },
          about: b
            ? b.about
            : "Madinah Interiors decorates homes, offices and shops. Work here as a decorator and help families make their homes beautiful.",
        };
      }),
    ],
  },
  {
    id: "hijrahgardens",
    city: "madinah",
    tier: 3,
    name: "Al-Hijrah Gardens",
    state: "Madinah",
    region: "Madinah",
    origin: { x: -5005, z: -3010 },
    half: { x: 110, z: 100 },
    highway: "Al-Hijrah Gardens Road",
    parent: "awali",
    link: "east",
    busStop: "Al-Hijrah Gardens",
    shops: 0.15,
    land: 0.12,
    toLet: 0.8,
    streets: [
      { id: "hijrahroad", z: 0, decor: true },
      { id: "ansarstreet", z: -60 },
      { id: "muhajirstreet", z: 60 },
    ],
    landmarks: [
      { id: "hijrah-mosque", kind: "masjid", name: "Al-Hijrah Mosque", street: "hijrahroad", x: -40 },
    ],
  },
  {
    id: "aqiqvillas",
    city: "madinah",
    tier: 1,
    name: "Al-Aqiq Villas",
    state: "Madinah",
    region: "Madinah",
    origin: { x: -5019, z: -2700 },
    half: { x: 150, z: 140 },
    highway: "Wadi Al-Aqiq Road",
    parent: "dhulhulayfah",
    link: "east",
    busStop: "Al-Aqiq",
    shops: 0.08,
    land: 0.15,
    toLet: 0.5,
    streets: [
      { id: "aqiqroad", z: 0, decor: true },
      { id: "zahrastreet", z: -66, decor: true },
      { id: "wardstreet", z: 66, decor: true },
    ],
    landmarks: [
      { id: "aqiq-mosque", kind: "masjid", name: "Al-Aqiq Mosque", street: "aqiqroad", x: 44 },
    ],
  },
];

const BRAND_PICK: Record<string, [string, string]> = {
  sultanah: ["albaik", "halfmillion"],
  shuran: ["albaik", "barns"],
  awali: ["tazaj", "halfmillion"],
  khalidiyyah: ["albaik", "drcafe"],
  iskan: ["kudu", "barns"],
  rawabi: ["albaik", "halfmillion"],
  aziziyahm: ["albaik", "dunkin"],
  hijrahgardens: ["albaik", "barns"],
  bizdistrict: ["albaik", "halfmillion"],
};
const brandById = (id: string) => BRANDS.find((b) => b.id === id)!;
/** The fast-food place and the coffee shop in an area (Saudi cities only). */
export function brandsOf(areaId: string): { food: Brand; coffee: Brand } | null {
  const d = DISTRICTS.find((x) => x.id === areaId);
  if (!d || !["madinah", "makkah"].includes(d.city ?? "")) return null;
  const set = BRAND_PICK[areaId];
  if (set) return { food: brandById(set[0]), coffee: brandById(set[1]) };
  let h = 0;
  for (const c of areaId) h = (h * 31 + c.charCodeAt(0)) >>> 0;
  const food = BRANDS.filter((b) => b.kind === "food"),
    coffee = BRANDS.filter((b) => b.kind === "coffee");
  return { food: food[h % food.length], coffee: coffee[(h >>> 3) % coffee.length] };
}
/** "AlBaik" in Madinah and Makkah, "Al-Barakah Broast" elsewhere. */
export const eateryName = (areaId: string) => brandsOf(areaId)?.food.name ?? "Al-Barakah Broast";
export const cafeName = (areaId: string) => brandsOf(areaId)?.coffee.name ?? "Al-Ma'idah Restaurant";

/* More homes: where an area has room beyond its streets, add a residential street lined
   with houses to let (added after the old streets, so every old house keeps its number). */
const HOME_STREET_NAMES = [
  "Barakah Close",
  "Ihsan Avenue",
  "Sabr Street",
  "Taqwa Crescent",
  "Hikmah Road",
  "Rahmah Close",
  "Nur Avenue",
  "Salam Close",
  "Huda Street",
  "Iman Crescent",
  "Sakinah Close",
  "Ukhuwwah Avenue",
];
{
  let k = 0;
  for (const d of DISTRICTS) {
    if (d.holy || d.campus || d.landmarks.some((l) => l.kind === "airport")) continue;
    const H = d.half ?? { x: 112, z: 100 };
    const zs = d.streets.map((st) => st.z);
    const add = (z: number) => {
      const name = HOME_STREET_NAMES[k++ % HOME_STREET_NAMES.length];
      const id = `${d.id}-homes${d.streets.length}`;
      STREETS[id] = {
        id,
        name,
        bio: "A quiet residential street of family houses, most of them ready to let.",
      };
      d.streets.push({ id, z, toLet: 0.85, land: 0.04 });
    };
    const n = Math.min(...zs) - 66;
    if (n - 31.5 >= -H.z + 4) add(n);
    const sZ = Math.max(...zs) + 66;
    if (!d.lagoon && sZ + 31.5 <= H.z - 4) add(sZ);
  }
}
/** Where each city's junction is on the map; its areas sit around it. */
export const CITY_CENTER: Record<string, { x: number; z: number }> = {
  lagos: { x: 0, z: 0 },
  ilorin: { x: 4200, z: -480 },
  abeokuta: { x: 2400, z: 2400 },
  abuja: { x: 1500, z: -3200 },
  kano: { x: 4200, z: -3600 },
  makkah: { x: -5000, z: -480 },
  madinah: { x: -5000, z: -3480 },
};
export const cityOf = (d: District) => d.city ?? "lagos";
/** Where a new player's world begins: IlmWorld is now one city, Madinah. */
export const DEFAULT_AREA = "sultanah";
/** Is this city open to players? (Lagos, Ilorin, Abeokuta, Abuja and Kano are switched off.) */
export const cityLive = (city: string) => WORLD_CITIES.find((w) => w.id === city)?.live ?? false;
export const centerOf = (d: District) => CITY_CENTER[cityOf(d)] ?? CITY_CENTER.lagos;
/** Junction names, one per city. */
export const JUNCTION_NAME: Record<string, string> = {
  lagos: "City Junction",
  ilorin: "Post Office Roundabout",
  abeokuta: "Panseke Roundabout",
  abuja: "Berger Junction",
  kano: "Kofar Nassarawa Junction",
  makkah: "Makkah Junction",
  madinah: "Madinah Junction",
};
/** Travel between cities, in game units (riyals). */
/** The Haramain train between Jeddah Airport and Makkah (same city): SAR 800. */
export const TRAIN_LOCAL = 800;
/** Areas with a Haramain railway station. */
export const TRAIN_STATIONS = ["jeddahairport", "haram", "nabawi"];
export const INTERCITY = {
  bus: 300,
  fly: 1500,
  business: 4000,
  /** to and from Saudi Arabia */
  abroad: 15000,
  abroadBusiness: 40000,
  /** the Haramain train between Makkah and Madinah */
  train: 1500,
};
export const districtById = (id: string) => DISTRICTS.find((d) => d.id === id) ?? DISTRICTS[0];
export const halfOf = (d: District) => d.half ?? { x: 112, z: 100 };
/** The look of an area's houses, so no two kinds of place look the same. */
/** Lekki and Ikeja: glass towers, storey buildings and duplexes; the newcomers' flats are in
    a tower too. */
export const isPrimeArea = (id: string) => ["lekki", "badore", "ikeja", "ikejagra"].includes(id);
export function houseStyleOf(d: District): import("./buildings").HouseStyle {
  if (d.id === "mina" || d.id === "arafat") return "tents";
  if (d.holy) return d.id === "haram" || d.id === "nabawi" ? "tower" : "saudi";
  if (["shuran", "iskan", "aziziyahm"].includes(d.id)) return "tower";
  if (["rawdahvillas", "aqiqvillas"].includes(d.id)) return "poolvilla";
  if (d.id === "hijrahgardens") return "saudi";
  if (cityOf(d) === "madinah") return "villa";
  if (isPrimeArea(d.id)) return "prime";
  if (
    [
      "fate",
      "lagosairport",
      "ilorinairport",
      "maitama",
      "nassarawa",
      "abujaairport",
      "kanoairport",
    ].includes(d.id)
  )
    return "modern";
  if (d.id === "abujacentral") return "prime";
  if (["wuse", "sabongari"].includes(d.id)) return "storey";
  if (d.id === "gwarinpa") return "cottage";
  if (["kanocity", "kofarmata"].includes(d.id)) return "hausa";
  if (cityOf(d) === "ilorin") return "ilorin";
  if (d.id === "egbeda") return "storey";
  if (d.id === "ajegunle") return "ajegunle";
  if (["agric", "okeeletu"].includes(d.id)) return "cottage";
  return "local";
}
/** "Agric, Ikorodu" or "Badore, Lekki" for areas reached through another area. */
export const rootOf = (d: District): District => (d.parent ? rootOf(districtById(d.parent)) : d);
/** The town an area belongs to: Agric, First Gate and Igbe Laara are all in Ikorodu. */
/* ---------------- cities ---------------- */
/** IlmWorld grows city by city. Lagos is open; the others are being built. Each new city
    gets its own map and areas (District.city), reached from the intercity bus park. */
export type WorldCity = {
  id: string;
  name: string;
  state: string;
  country: string;
  live: boolean;
  /** what it is known for, shown on the travel screen */
  blurb: string;
};
export const WORLD_CITIES: WorldCity[] = [
  {
    id: "lagos",
    name: "Lagos",
    state: "Lagos",
    country: "Nigeria",
    live: false,
    blurb: "The mega city: Lekki, Ikeja, Ikorodu, the lagoon and the bridges.",
  },
  {
    id: "ilorin",
    name: "Ilorin",
    state: "Kwara",
    country: "Nigeria",
    live: false,
    blurb: "The city of scholars: the Central Mosque, Oja-Oba, Unilorin and the Emir's palace.",
  },
  {
    id: "abeokuta",
    name: "Abeokuta",
    state: "Ogun",
    country: "Nigeria",
    live: false,
    blurb: "The rock city: Olumo Rock, Ake palace, adire cloth and Crescent University.",
  },
  {
    id: "abuja",
    name: "Abuja",
    state: "FCT",
    country: "Nigeria",
    live: false,
    blurb: "The capital: the National Mosque, Maitama mansions, Wuse Market and Gwarinpa estate.",
  },
  {
    id: "kano",
    name: "Kano",
    state: "Kano",
    country: "Nigeria",
    live: false,
    blurb:
      "The old walled city: Hausa mud houses, Kurmi Market, the Emir's palace and the Central Mosque.",
  },
  {
    id: "makkah",
    name: "Makkah",
    state: "Makkah",
    country: "Saudi Arabia",
    live: true,
    blurb: "Al-Masjid Al-Haram and the Kaaba: make Umrah, tawaf, sa'i and drink Zamzam.",
  },
  {
    id: "madinah",
    name: "Madinah",
    state: "Madinah",
    country: "Saudi Arabia",
    live: true,
    blurb: "The city of the Prophet ﷺ: Al-Masjid An-Nabawi, the Green Dome and Masjid Quba.",
  },
  {
    id: "accra",
    name: "Accra",
    state: "Greater Accra",
    country: "Ghana",
    live: false,
    blurb: "Our first city outside Nigeria: Nima, Madina and the coast.",
  },
];

export const regionOf = (d: District) => rootOf(d).region ?? rootOf(d).name;
export const fullName = (d: District) =>
  d.parent || d.region ? `${d.name}, ${regionOf(d)}` : d.name;
export const BUS_FARE = 5;
/** A city taxi to another area: across the city, or to the next city (Jeddah Airport to Makkah is
    one city in the game). */
export const TAXI_FARE = { city: 30, far: 150 };

export const BILLBOARDS: Billboard[] = [
  {
    id: "lekki-junction",
    name: "Lekki Junction",
    district: "lekki",
    ad: {
      brand: "IlmStation",
      headline: "Learn daily. Earn rewards.",
      line: "IlmStation Premium · ilmstation.com",
      bg: "#1f6f63",
      fg: "#fdf8ec",
      link: "https://ilmstation.com",
    },
  },
  { id: "lekki-lagoon", name: "Lekki Lagoon Road", district: "lekki" },
  {
    id: "agege-markaz",
    name: "Agege Markaz Gate",
    district: "agege",
    ad: {
      brand: "OutingStation",
      headline: "Find halal outings near you",
      line: "Events · Experiences · outingstation.com",
      bg: "#f2b84b",
      fg: "#2a1c05",
    },
  },
  { id: "agege-junction", name: "Agege Junction", district: "agege" },
  { id: "ajegunle-junction", name: "Ajegunle Junction", district: "ajegunle" },
  { id: "ajegunle-market", name: "Ajegunle Market Road", district: "ajegunle" },
  { id: "ikorodu-garage", name: "Ikorodu Garage", district: "ikorodu" },
  { id: "ikorodu-junction", name: "Ikorodu Junction", district: "ikorodu" },
  { id: "egbeda-junction", name: "Egbeda Junction", district: "egbeda" },
  { id: "egbeda-market", name: "Egbeda Market Road", district: "egbeda" },
  // Ilorin: boards for Ilorin businesses
  {
    id: "ilorin-postoffice",
    name: "Post Office Roundabout",
    district: "taiwo",
    ad: {
      brand: "IlmStation",
      headline: "Ilorin, city of scholars",
      line: "Learn daily on IlmStation · ilmstation.com",
      bg: "#1d6b3a",
      fg: "#fdf8ec",
      link: "https://ilmstation.com",
    },
  },
  { id: "ilorin-ojaoba", name: "Oja-Oba Market Board", district: "ilorincentral" },
  {
    id: "ilorin-unilorin",
    name: "Unilorin Gate Board",
    district: "tanke",
    ad: {
      brand: "OutingStation",
      headline: "Halal outings in Ilorin",
      line: "Events · Experiences · outingstation.com",
      bg: "#5adaee",
      fg: "#062a30",
    },
  },
  { id: "ilorin-fate", name: "Fate Road Board", district: "fate" },
  { id: "ilorin-sango", name: "Sango Market Board", district: "gaa" },
];

// two more boards in each area and three along each road into it
for (const d of DISTRICTS) {
  for (let k = 1; k <= 2; k++)
    BILLBOARDS.push({
      id: `${d.id}-street-${k}`,
      name: `${d.name} Street Board ${k}`,
      district: d.id,
    });
  for (let k = 1; k <= 3; k++)
    BILLBOARDS.push({
      id: `${d.id}-road-${k}`,
      name: `${d.highway} Board ${k}`,
      district: "road:" + d.id,
    });
}

export type Question = { q: string; o: string[]; a: number; e: string };
export const QUESTIONS: Question[] = [
  {
    q: "How many obligatory prayers are there each day?",
    o: ["3", "5", "7", "10"],
    a: 1,
    e: "Fajr, Dhuhr, Asr, Maghrib and Isha.",
  },
  {
    q: "In which month do Muslims fast?",
    o: ["Shawwal", "Rajab", "Ramadan", "Muharram"],
    a: 2,
    e: "Fasting in Ramadan is one of the five pillars of Islam.",
  },
  {
    q: "What is the first surah of the Quran?",
    o: ["Al-Baqarah", "Al-Fatihah", "Al-Ikhlas", "Yasin"],
    a: 1,
    e: "Al-Fatihah is recited in every unit of prayer.",
  },
  {
    q: "How many pillars of Islam are there?",
    o: ["4", "5", "6", "7"],
    a: 1,
    e: "Shahadah, Salah, Zakah, Sawm and Hajj.",
  },
  {
    q: "What is the direction Muslims face in prayer called?",
    o: ["Qiblah", "Minbar", "Mihrab", "Imam"],
    a: 0,
    e: "The Qiblah points to the Ka'bah in Makkah.",
  },
  {
    q: "Which prayer is prayed just after sunset?",
    o: ["Asr", "Isha", "Maghrib", "Fajr"],
    a: 2,
    e: "Maghrib begins right after the sun sets.",
  },
  {
    q: "What is voluntary charity called?",
    o: ["Zakah", "Sadaqah", "Hajj", "Sawm"],
    a: 1,
    e: "Sadaqah can be given any time. Even a smile counts.",
  },
  {
    q: "How many surahs are in the Quran?",
    o: ["99", "100", "114", "124"],
    a: 2,
    e: "The Quran has 114 surahs.",
  },
  {
    q: "What is the washing before prayer called?",
    o: ["Ghusl", "Wudu", "Tayammum", "Adhan"],
    a: 1,
    e: "Wudu is the washing done before salah.",
  },
  {
    q: "Which is the shortest surah in the Quran?",
    o: ["Al-Asr", "Al-Kawthar", "An-Nas", "Al-Ikhlas"],
    a: 1,
    e: "Al-Kawthar has only three verses.",
  },
  {
    q: 'What does "Bismillah" mean?',
    o: ["Praise be to Allah", "Allah is the Greatest", "In the name of Allah", "If Allah wills"],
    a: 2,
    e: "We say Bismillah before eating, reading and starting good things.",
  },
  {
    q: "Which city did the Prophet ﷺ migrate to?",
    o: ["Taif", "Jerusalem", "Madinah", "Damascus"],
    a: 2,
    e: "The Hijrah to Madinah marks the start of the Islamic calendar.",
  },
];

/* ---------------- mosque lectures ----------------
   At these times the lecture plays when a player enters that mosque. Add the audio
   file link (for example from Firebase Storage) once you have the speaker's permission.
   days: 0 = Sunday … 6 = Saturday; leave empty for every day. */
export type Lecture = {
  id: string;
  mosque: string; // landmark id
  title: string;
  speaker: string;
  start: string; // "HH:MM" local time
  minutes: number;
  days?: number[];
  audioUrl?: string;
};
export const LECTURES: Lecture[] = [
  {
    id: "alasfar-morning",
    mosque: "alasfar-mosque",
    title: "Tafsir with Sheikh Kabir Alasfar",
    speaker: "Sheikh Kabir Alasfar",
    start: "10:00",
    minutes: 60,
  },
  {
    id: "alasfar-evening",
    mosque: "alasfar-mosque",
    title: "Evening admonition (Wa'z)",
    speaker: "Sheikh Kabir Alasfar",
    start: "20:30",
    minutes: 45,
  },
  {
    id: "daarunnaim-fiqh",
    mosque: "daarunnaim-mosque",
    title: "Lessons in Fiqh",
    speaker: "Guest Imam",
    start: "16:30",
    minutes: 45,
  },
  {
    id: "daarulquran-tafsir",
    mosque: "daarulquran-mosque",
    title: "Tafsir of Juz 'Amma",
    speaker: "Guest Imam",
    start: "16:45",
    minutes: 45,
  },
  {
    id: "jabata-fiqh",
    mosque: "jabata-mosque",
    title: "Fiqh of Purification",
    speaker: "Guest Imam",
    start: "10:30",
    minutes: 45,
  },
  {
    id: "banualli-seerah",
    mosque: "banualli-mosque",
    title: "Stories of the Prophets",
    speaker: "Guest Imam",
    start: "17:15",
    minutes: 40,
  },
  {
    id: "lekki-tafsir",
    mosque: "lekki-central",
    title: "Tafsir of Surah Al-Kahf",
    speaker: "Guest Imam",
    start: "10:00",
    minutes: 60,
    days: [5],
  },
  {
    id: "lekki-evening",
    mosque: "lekki-central",
    title: "Lessons from the Seerah",
    speaker: "Guest Imam",
    start: "17:00",
    minutes: 45,
  },
  {
    id: "ibaadullah-fiqh",
    mosque: "ibaadullah",
    title: "Fiqh of Salah",
    speaker: "Guest Imam",
    start: "16:30",
    minutes: 45,
  },
  {
    id: "maktab-hadith",
    mosque: "maktab",
    title: "Forty Hadith of Imam Nawawi",
    speaker: "Guest Imam",
    start: "11:00",
    minutes: 60,
  },
  {
    id: "abdulazeez-quran",
    mosque: "abdulazeez",
    title: "Tajweed for beginners",
    speaker: "Guest Imam",
    start: "15:00",
    minutes: 45,
  },
];

/** Learning pays points, but slowly: these are the daily limits. */
export const POINTS = {
  perLectureMinute: 1,
  lectureDailyCap: 30,
  perCorrectAnswer: 2,
  quizPerDay: 5,
  start: 20,
};

/* ---------------- passers-by ----------------
   Short, well-known authentic narrations a neighbour may share when you ask. */
export const REMINDERS: { text: string; source: string }[] = [
  { text: "Smiling in the face of your brother is charity.", source: "Tirmidhi" },
  { text: "The best of you are those who learn the Quran and teach it.", source: "Bukhari" },
  {
    text: "None of you truly believes until he loves for his brother what he loves for himself.",
    source: "Bukhari and Muslim",
  },
  {
    text: "Whoever believes in Allah and the Last Day, let him say what is good or keep silent.",
    source: "Bukhari and Muslim",
  },
  {
    text: "The strong person is not the one who wrestles others down, but the one who controls himself when angry.",
    source: "Bukhari",
  },
  { text: "Make things easy and do not make them difficult.", source: "Bukhari" },
  {
    text: "Whoever takes a path seeking knowledge, Allah makes easy for him a path to Paradise.",
    source: "Muslim",
  },
  {
    text: "Shall I not tell you something that, if you do it, you will love one another? Spread the salam among you.",
    source: "Muslim",
  },
  {
    text: "The deeds most loved by Allah are those done regularly, even if they are small.",
    source: "Bukhari and Muslim",
  },
  {
    text: "Allah does not look at your appearance or your wealth, but He looks at your hearts and your deeds.",
    source: "Muslim",
  },
];

/** What neighbours say about their day. */
export const SMALL_TALK = [
  "Alhamdulillah, I'm well. Just coming back from the market.",
  "Alhamdulillah. I'm going to pick up my children from the madrasah.",
  "Alhamdulillah, everything is fine. This traffic sha!",
  "Alhamdulillah. I'm on my way to visit my mother.",
  "Alhamdulillah. Business is moving, by Allah's grace.",
  "I'm fine, alhamdulillah. Have you seen the new houses for rent on this street?",
  "Alhamdulillah. I just finished my Quran revision for today.",
];

/* ---------------- houses and land ----------------
   Prices in points (earned slowly) or naira (paid with Paystack). Rent you collect
   from tenants is paid in points and cannot be withdrawn. */
export const ECONOMY = {
  rent: {
    week: { days: 7, points: 150, naira: 1500 },
    month: { days: 30, points: 500, naira: 5000 },
  },
  land: { points: 2000, naira: 20000 },
  build: {
    1: { name: "Bungalow", points: 1500, naira: 15000, minutes: 2, tenantPerDay: 10 },
    2: { name: "Duplex", points: 3000, naira: 30000, minutes: 4, tenantPerDay: 20 },
    3: { name: "Storey building", points: 5000, naira: 50000, minutes: 6, tenantPerDay: 35 },
  } as Record<
    number,
    { name: string; points: number; naira: number; minutes: number; tenantPerDay: number }
  >,
};
/** Buying a house outright, by floors; and the weekly rent a tenant pays for one room. */
export const HOUSE_PRICE: Record<number, number> = { 1: 2500, 2: 4500, 3: 7000 };
export const ROOM_RENT_WEEK = 30;
export const TENANTS = [
  "Brother Abdullah's family",
  "Sister Maryam",
  "Abu Khalid and family",
  "Brother Yusuf",
  "The Al-Harbi family",
  "Sister Fatimah and her children",
  "Brother Ibrahim (student at the university)",
  "Sister Ruqayyah (nurse)",
  "Brother Hamzah (student)",
  "Abu Sa'd",
  "Sister Zainab (teacher)",
  "Brother Bilal (trader)",
];

/* ---------------- shops and market stalls ---------------- */
export const SHOP_PRICES = {
  shop: {
    week: { days: 7, points: 200, naira: 2000 },
    month: { days: 30, points: 700, naira: 7000 },
  },
  /** market stalls are paid in naira with Paystack */
  stall: { week: { days: 7, naira: 2000 } },
};
/** Traders already selling in Ikorodu Market (every third stall). */
export const MARKET_TRADERS: { name: string; items: [string, string, string][] }[] = [
  {
    name: "Mama Aisha Dates",
    items: [
      ["🌴", "Ajwa dates", "SAR 45"],
      ["🍯", "Pure honey", "SAR 30"],
    ],
  },
  {
    name: "Barakah Books",
    items: [
      ["📗", "Mushaf (Qur'an)", "SAR 60"],
      ["📚", "Islamic storybooks", "SAR 25"],
    ],
  },
  {
    name: "Al-Noor Perfumes",
    items: [
      ["🧴", "Oud oil", "SAR 50"],
      ["🌸", "White musk", "SAR 20"],
    ],
  },
  {
    name: "Sister Halimah Abayas",
    items: [
      ["👗", "Abaya", "SAR 180"],
      ["🧕", "Jersey hijab", "SAR 35"],
    ],
  },
  {
    name: "Iya Basira Foodstuff",
    items: [
      ["🍚", "Rice (5kg)", "SAR 40"],
      ["🫘", "Beans (paint)", "SAR 30"],
    ],
  },
  {
    name: "Prayer Mat Corner",
    items: [
      ["🕌", "Prayer mat", "SAR 45"],
      ["📿", "Tasbih", "SAR 10"],
    ],
  },
  {
    name: "Fresh Fruits",
    items: [
      ["🍉", "Watermelon", "SAR 25"],
      ["🍌", "Banana (bunch)", "SAR 12"],
    ],
  },
  {
    name: "Phone Gadgets",
    items: [
      ["📱", "Phone case", "SAR 20"],
      ["🔌", "Fast charger", "SAR 40"],
    ],
  },
];

/* ---------------- your home ---------------- */
export type HomeItem = { id: string; name: string; icon: string; naira: number; does: string };
/** Furniture for your flat. Points price = naira ÷ 10. */
export const HOME_ITEMS: HomeItem[] = [
  { id: "prayermat", name: "Prayer mat", icon: "🕌", naira: 100, does: "Pray at home" },
  { id: "rug", name: "Rug", icon: "🟥", naira: 100, does: "A warm floor" },
  { id: "fan", name: "Standing fan", icon: "🌀", naira: 100, does: "Cool air" },
  { id: "curtains", name: "Curtains", icon: "🪟", naira: 100, does: "Privacy" },
  { id: "clock", name: "Wall clock", icon: "🕰️", naira: 100, does: "Never miss salah" },
  {
    id: "bookshelf",
    name: "Bookshelf and Qur'an",
    icon: "📖",
    naira: 200,
    does: "Read the Qur'an at home",
  },
  { id: "radio", name: "Radio", icon: "📻", naira: 200, does: "Listen to lectures at home" },
  { id: "table", name: "Dining table", icon: "🍽️", naira: 200, does: "Eat with family" },
  { id: "wardrobe", name: "Wardrobe", icon: "🚪", naira: 200, does: "Keep your clothes" },
  {
    id: "kitchen",
    name: "Kitchen and cooker",
    icon: "🍳",
    naira: 500,
    does: "Cook and eat at home",
  },
  { id: "fridge", name: "Fridge", icon: "🧊", naira: 500, does: "Food stays fresh" },
  { id: "sofa", name: "Sofa set", icon: "🛋️", naira: 500, does: "Rest and receive guests" },
  { id: "tv", name: "Television", icon: "📺", naira: 400, does: "Watch IlmTV lectures" },
  {
    id: "laptop",
    name: "Desk and laptop",
    icon: "💻",
    naira: 600,
    does: "Plan trips, see the city",
  },
  // decorations
  {
    id: "calligraphy",
    name: "Bismillah calligraphy",
    icon: "🖼️",
    naira: 150,
    does: "Over your bed",
  },
  { id: "kaabaframe", name: "Kaaba picture", icon: "🕋", naira: 150, does: "Over the prayer mat" },
  { id: "plants", name: "Potted plants", icon: "🪴", naira: 100, does: "Green corners" },
  { id: "lamp", name: "Floor lamp", icon: "💡", naira: 100, does: "Warm light by the sofa" },
  { id: "chandelier", name: "Chandelier", icon: "✨", naira: 400, does: "Over the dining table" },
  {
    id: "sidetables",
    name: "Side table and vase",
    icon: "🏺",
    naira: 150,
    does: "Flowers by the door",
  },
  { id: "aquarium", name: "Fish tank", icon: "🐠", naira: 300, does: "Calm and colourful" },
  { id: "teaset", name: "Tea set", icon: "🫖", naira: 150, does: "Tea for your guests" },
  { id: "persian", name: "Persian carpet", icon: "🧶", naira: 300, does: "A grand living room" },
  { id: "shoerack", name: "Shoe rack", icon: "👞", naira: 100, does: "Shoes off at the door" },
  { id: "bakhoor", name: "Bakhoor burner", icon: "🪔", naira: 100, does: "A sweet-smelling home" },
  { id: "photowall", name: "Picture wall", icon: "🖼️", naira: 150, does: "Family memories" },
];
/** Paint your home: wall and floor colours (points per change). */
export const PAINT_PRICE = 30;
export const WALL_COLOURS = [
  0xe9dcc4, 0xf4f1ea, 0xd9e8e2, 0xf2e3c0, 0xe6d3e0, 0xd6e2f0, 0xf0d9c8, 0xc9dcc0,
];
export const FLOOR_COLOURS = [0xb98d5e, 0x8a5a3a, 0xd9d4c8, 0x6d4a2b, 0xc9b28a, 0x9aa3a8];
export const itemPoints = (i: HomeItem) => i.naira / 10;

/* ---------------- a Muslim's day ---------------- */
export const DAY_TASKS: { id: string; text: string; hint: string }[] = [
  { id: "wake", text: "Say the du'a for waking up", hint: "Open My Day → Morning adhkar" },
  { id: "adhkarM", text: "Morning adhkar", hint: "Before Dhuhr" },
  { id: "wudu", text: "Make wudu", hint: "Bathroom at home, or the masjid" },
  { id: "salah", text: "Pray the prayers on time", hint: "Each prayer counts" },
  {
    id: "eat",
    text: "Eat a halal meal (say Bismillah)",
    hint: "Cook at home or buy food at a market",
  },
  { id: "market", text: "Visit a market", hint: "Every area has one" },
  { id: "learn", text: "Learn something", hint: "Lecture, mosque quiz or a class" },
  { id: "salam", text: "Greet 3 people with salam", hint: "Talk to neighbours or players" },
  { id: "quran", text: "Read the Qur'an", hint: "At home or in the masjid" },
  { id: "adhkarE", text: "Evening adhkar", hint: "After Asr" },
  { id: "sleep", text: "Sleep early after Isha", hint: "Your bed at home" },
];
export const TASK_POINTS = 3;
export const DAY_BONUS = 20;

/** Adhkar for morning and evening, with how many times each is said. */
export const ADHKAR: Record<
  "wake" | "morning" | "evening" | "sleep",
  { ar: string; en: string; times: number; src: string }[]
> = {
  wake: [
    {
      ar: "Alhamdu lillahil-ladhi ahyana ba'da ma amatana wa ilayhin-nushur",
      en: "All praise is for Allah who gave us life after causing us to die, and to Him is the return.",
      times: 1,
      src: "Bukhari",
    },
  ],
  morning: [
    {
      ar: "Ayat al-Kursi (Al-Baqarah 2:255)",
      en: "Allah — there is no god except Him, the Ever-Living, the Sustainer of all existence…",
      times: 1,
      src: "Qur'an",
    },
    {
      ar: "Surah Al-Ikhlas, Al-Falaq and An-Nas",
      en: "The three protecting surahs.",
      times: 3,
      src: "Abu Dawud, Tirmidhi",
    },
    {
      ar: "Bismillahil-ladhi la yadurru ma'asmihi shay'un fil-ardi wa la fis-sama'i wa huwas-sami'ul-'alim",
      en: "In the name of Allah, with whose name nothing on earth or in the heavens can cause harm, and He is the All-Hearing, the All-Knowing.",
      times: 3,
      src: "Abu Dawud, Tirmidhi",
    },
    {
      ar: "SubhanAllahi wa bihamdihi",
      en: "Glory be to Allah and praise be to Him.",
      times: 100,
      src: "Muslim",
    },
  ],
  evening: [
    {
      ar: "Ayat al-Kursi (Al-Baqarah 2:255)",
      en: "Allah — there is no god except Him, the Ever-Living, the Sustainer of all existence…",
      times: 1,
      src: "Qur'an",
    },
    {
      ar: "Surah Al-Ikhlas, Al-Falaq and An-Nas",
      en: "The three protecting surahs.",
      times: 3,
      src: "Abu Dawud, Tirmidhi",
    },
    {
      ar: "A'udhu bikalimatillahit-tammati min sharri ma khalaq",
      en: "I seek refuge in the perfect words of Allah from the evil of what He has created.",
      times: 3,
      src: "Muslim",
    },
  ],
  sleep: [
    {
      ar: "Bismika Allahumma amutu wa ahya",
      en: "In Your name, O Allah, I die and I live.",
      times: 1,
      src: "Bukhari",
    },
  ],
};

/** The steps of wudu, in order. */
export const WUDU_STEPS: { name: string; how: string; times: number }[] = [
  {
    name: "Intention and Bismillah",
    how: "Make the intention in your heart and say Bismillah.",
    times: 1,
  },
  { name: "Wash your hands", how: "Wash both hands up to the wrists.", times: 3 },
  { name: "Rinse your mouth", how: "Take water into your mouth and rinse it.", times: 3 },
  { name: "Rinse your nose", how: "Sniff water into the nose and blow it out.", times: 3 },
  { name: "Wash your face", how: "From the hairline to the chin, ear to ear.", times: 3 },
  {
    name: "Wash your right arm",
    how: "From the fingertips up to and including the elbow.",
    times: 3,
  },
  {
    name: "Wash your left arm",
    how: "From the fingertips up to and including the elbow.",
    times: 3,
  },
  {
    name: "Wipe your head",
    how: "Wet hands from the front of the head to the back and return.",
    times: 1,
  },
  {
    name: "Wipe your ears",
    how: "Inside with the index fingers, behind with the thumbs.",
    times: 1,
  },
  {
    name: "Wash your right foot",
    how: "Up to and including the ankle, between the toes.",
    times: 3,
  },
  {
    name: "Wash your left foot",
    how: "Up to and including the ankle, between the toes.",
    times: 3,
  },
  {
    name: "The du'a after wudu",
    how: "Ash-hadu an la ilaha illallah wahdahu la sharika lah, wa ash-hadu anna Muhammadan 'abduhu wa rasuluh. (Muslim)",
    times: 1,
  },
];

/* ---------------- work ---------------- */
export type JobQ = { q: string; o: string[]; a: number };
export type Job = {
  id: string;
  name: string;
  place: string;
  /** where you report for work: a zone id prefix */
  at: string;
  area: string;
  pay: number;
  /** shift hours in Lagos time; null = any time */
  hours: [number, number] | null;
  about: string;
  tasks: JobQ[];
  /** a job you do with your hands in the city rather than by answering questions */
  play?: "porter" | "caretaker" | "rider";
  /** places starting with `at` that are not this workplace */
  atNot?: string;
};
const J = (q: string, a: string, ...w: string[]): JobQ => {
  const o = [a, ...w];
  const k = q.length % o.length;
  [o[0], o[k]] = [o[k], o[0]];
  return { q, o, a: k };
};
export const JOBS: Job[] = [
  {
    id: "teacher",
    name: "Class teacher",
    place: "Al-Khalidiyyah School",
    at: "door:madrasah:khalidiyyah-school",
    area: "khalidiyyah",
    pay: 50,
    hours: [8, 15],
    about: "Teach Primary pupils and mark their work.",
    tasks: [
      J(
        "A pupil wrote 7 + 5 = 13. What do you say?",
        "Kindly show them it is 12",
        "Mark it right",
        "Send them home",
      ),
      J(
        "It is time for Dhuhr during school. You…",
        "Lead the pupils to pray",
        "Keep teaching",
        "Close the school",
      ),
      J(
        "Two pupils are fighting. First you…",
        "Separate them and calm them",
        "Shout at the class",
        "Ignore it",
      ),
      J(
        "A shy pupil has not spoken today. You…",
        "Give them an easy question to answer",
        "Mock them",
        "Leave them out",
      ),
      J("Which is a noun?", "School", "Run", "Quickly", "Happy"),
      J(
        "The pupils finish early. You…",
        "Revise a short surah together",
        "Let them roam outside",
        "End school",
      ),
    ],
  },
  {
    id: "developer",
    name: "App developer",
    place: "IlmStation",
    at: "office:ilmstation-hq",
    area: "bizdistrict",
    pay: 60,
    hours: [9, 17],
    about: "Fix bugs and build features for the IlmStation app.",
    tasks: [
      J(
        "A user says the quiz shows the wrong answer. First you…",
        "Reproduce the bug and check the data",
        "Delete the quiz",
        "Blame the user",
      ),
      J(
        "Before releasing a feature you should…",
        "Test it",
        "Release it on Friday night untested",
        "Hide it",
      ),
      J(
        "Prayer times look wrong in Riyadh. You check…",
        "The time zone and calculation method",
        "The font",
        "The colour",
      ),
      J("A teammate asks for help. You…", "Help them kindly", "Ignore them", "Laugh at them"),
      J(
        "Users' passwords should be…",
        "Never stored in plain text",
        "Shared in the group chat",
        "Printed",
      ),
    ],
  },
  {
    id: "events",
    name: "Events coordinator",
    place: "OutingStation",
    at: "office:outingstation-hq",
    area: "bizdistrict",
    pay: 55,
    hours: [9, 17],
    about: "Help businesses list events and help people book them.",
    tasks: [
      J(
        "An event clashes with Jumu'ah. You suggest…",
        "Starting after Jumu'ah",
        "Ignoring it",
        "Cancelling Jumu'ah",
      ),
      J(
        "A customer paid but got no ticket. You…",
        "Check the payment and send the ticket",
        "Tell them to pay again",
        "Block them",
      ),
      J(
        "A venue asks to list a mixed party with alcohol. You…",
        "Politely decline",
        "Approve it",
        "Hide the details",
      ),
      J(
        "A family wants a halal outing. You suggest…",
        "A park picnic or a museum",
        "A nightclub",
        "Nothing",
      ),
      J(
        "An event's photos look fake. You…",
        "Ask the organiser for real photos",
        "Approve it anyway",
        "Post it twice",
      ),
    ],
  },
  {
    id: "hajj",
    name: "Hajj & Umrah consultant",
    place: "Taibah Hajj & Umrah",
    at: "office:hajj-office",
    area: "bizdistrict",
    pay: 55,
    hours: [9, 17],
    about: "Guide pilgrims through their Hajj and Umrah plans.",
    tasks: [
      J("Ihram for Umrah starts at the…", "Miqat", "Hotel lobby", "Airport shop"),
      J("Tawaf is going round the Ka'bah how many times?", "7", "3", "5"),
      J("Sa'i is walking between…", "Safa and Marwah", "Mina and Arafah", "Makkah and Madinah"),
      J(
        "The most important day of Hajj is…",
        "The day of Arafah",
        "The day of travel",
        "The last day of Ramadan",
      ),
      J(
        "A pilgrim's passport expires next month. You…",
        "Tell them to renew it first",
        "Book them anyway",
        "Ignore it",
      ),
    ],
  },
  {
    id: "quranteacher",
    name: "Qur'an teacher",
    place: "Shuran Tahfiz School",
    at: "door:madrasah:shuran-tahfiz",
    area: "shuran",
    pay: 50,
    hours: [7, 13],
    about: "Listen to students recite and correct their memorisation.",
    tasks: [
      J(
        "A student skips a verse. You…",
        "Stop and help them repeat it",
        "Let it pass",
        "End the class",
      ),
      J("Noon sakinah before ب is read with…", "Iqlab", "Izhar", "Idgham"),
      J("How many surahs are in Juz 'Amma?", "37", "30", "114"),
      J(
        "A student is tired. You…",
        "Give a short break and encourage them",
        "Shout",
        "Send them away",
      ),
      J(
        "The best revision is…",
        "Little and often, every day",
        "Once a month",
        "Only before exams",
      ),
    ],
  },
  {
    id: "counsellor",
    name: "Counsellor",
    place: "Sakinah Counselling, Taibah Business Tower",
    at: "office:tower-taibah",
    area: "bizdistrict",
    pay: 50,
    hours: [10, 18],
    about: "Listen to people and give gentle, private advice.",
    tasks: [
      J(
        "Someone is sharing a problem. You first…",
        "Listen without interrupting",
        "Tell everyone",
        "Judge them",
      ),
      J("What is said in counselling is…", "Kept private", "Posted online", "Told to neighbours"),
      J(
        "A couple argues about money. You suggest…",
        "Make a budget together",
        "Divorce",
        "Borrow more",
      ),
      J(
        "Someone feels low. You…",
        "Show care and suggest they also see a doctor",
        "Laugh it off",
        "Ignore them",
      ),
    ],
  },
  {
    id: "decorator",
    name: "Interior decorator",
    place: "Madinah Interiors",
    at: "office:decor-studio",
    area: "bizdistrict",
    pay: 55,
    hours: [10, 18],
    about: "Help families decorate their homes: colours, furniture, lights and plants.",
    tasks: [
      J("A small living room feels tight. You suggest…", "Light walls and a big mirror", "Dark paint everywhere", "More big sofas"),
      J("A family wants a majlis. You plan…", "Floor cushions round the walls and a carpet", "One office chair", "A bed in the middle"),
      J("Where does the prayer mat corner go?", "A clean, quiet spot facing the qiblah", "In the kitchen", "By the front gate"),
      J("The customer's budget is small. You…", "Reuse what they have and add a few plants", "Make them buy everything new", "Refuse the job"),
      J("Warm lights make a room feel…", "Calm and welcoming", "Cold", "Smaller"),
      J("You finish a job. Before you leave you…", "Clean up and show the family every change", "Leave the boxes behind", "Ask for double pay"),
    ],
  },
  {
    id: "albaik",
    name: "AlBaik crew",
    place: "Any AlBaik (or the area's restaurant) in Madinah and Makkah",
    at: "door:restaurant:food:",
    area: "",
    pay: 45,
    hours: [11, 23],
    about: "Take orders, pack the broast and keep the queue moving with a smile.",
    tasks: [
      J("A long queue at Maghrib time. You…", "Pause for salah, then serve quickly and politely", "Keep serving through salah", "Close for the night"),
      J("A customer's order is wrong. You…", "Apologise and fix it straight away", "Argue with them", "Ignore them"),
      J("Before handling food you…", "Wash your hands and wear gloves", "Wipe them on your clothes", "Nothing"),
      J("A child drops their meal. You…", "Give them a new one", "Laugh", "Charge them again"),
      J("The kitchen floor is wet. You…", "Put up a sign and mop it", "Leave it", "Run across it"),
    ],
  },
  {
    id: "barista",
    name: "Barista",
    place: "Any ½ Million (or the area's café) in Madinah and Makkah",
    at: "door:restaurant:",
    atNot: "door:restaurant:food:",
    area: "",
    pay: 45,
    hours: [7, 15],
    about: "Make Spanish lattes, cold brews and Arabic coffee for the morning rush.",
    tasks: [
      J("A Spanish latte is made with…", "Espresso, milk and sweetened condensed milk", "Tea and lemon", "Cola"),
      J("Arabic coffee is served with…", "Dates", "Ketchup", "Chips"),
      J("A regular comes in. You…", "Greet them with salam and remember their order", "Ignore them", "Make them wait last"),
      J("The milk smells off. You…", "Throw it away and open a fresh one", "Use it anyway", "Add more sugar"),
      J("A customer can't pay today. You…", "Be kind; maybe the coffee is on you", "Shout", "Call the police"),
    ],
  },
  {
    id: "hotel",
    name: "Hotel receptionist",
    place: "Ansar Hotel, by Al-Masjid An-Nabawi",
    at: "office:hotel-ansar",
    area: "nabawi",
    pay: 50,
    hours: [8, 16],
    about: "Welcome pilgrims and visitors from all over the world and help them settle in.",
    tasks: [
      J("Pilgrims arrive tired from the airport. You…", "Greet them warmly and give them water and their keys", "Make them wait", "Send them to another hotel"),
      J("A guest asks the way to the Rawdah. You…", "Explain the gate and the women's and men's times", "Say you don't know", "Charge for directions"),
      J("A guest speaks only Urdu. You…", "Find a colleague or use simple words and gestures", "Ignore them", "Laugh"),
      J("A guest lost their room key. You…", "Check their name and give a new key", "Refuse", "Give any key"),
      J("A family needs a wheelchair for the masjid. You…", "Arrange one for them", "Say no", "Tell them to walk"),
    ],
  },
  {
    id: "caretaker",
    name: "Mosque caretaker",
    place: "Any mosque",
    at: "door:masjid:",
    area: "",
    pay: 35,
    hours: null,
    about: "Sweep the masjid yard with a broom before the people come to pray.",
    play: "caretaker",
    tasks: [
      J(
        "Before Jumu'ah you should…",
        "Clean and lay out the mats",
        "Lock the doors",
        "Turn off the fans",
      ),
      J("Shoes go…", "On the shoe rack", "On the prayer mats", "In the mihrab"),
      J(
        "A traveller asks for the Qiblah. You…",
        "Show them the direction",
        "Ignore them",
        "Point anywhere",
      ),
      J("The adhan begins with…", "Allahu Akbar", "Bismillah", "Alhamdulillah"),
    ],
  },
  {
    id: "porter",
    name: "Market porter",
    place: "Any market",
    at: "stall:",
    area: "",
    pay: 25,
    hours: null,
    about: "Carry baskets of goods on your head from stall to stall at the market.",
    play: "porter",
    tasks: [
      J(
        "A woman has heavy bags. You…",
        "Offer to help and agree a fair price",
        "Grab them",
        "Walk away",
      ),
      J("A trader gives you too much change. You…", "Give it back", "Keep it", "Run"),
      J(
        "Rice bags should be lifted with…",
        "Bent knees and a straight back",
        "Your back bent",
        "One finger",
      ),
      J("It is time for salah. You…", "Pause and pray", "Keep working through it", "Sleep"),
    ],
  },
  {
    id: "rider",
    name: "Dispatch rider",
    place: "Any shop",
    at: "shop:",
    area: "",
    pay: 40,
    hours: null,
    about: "Collect parcels at a shop and deliver them to houses on your street.",
    play: "rider",
    tasks: [
      J(
        "A customer isn't home when you deliver. You…",
        "Call them and wait a little, or bring it back",
        "Leave it on the road",
        "Keep the parcel",
      ),
      J(
        "Riding through traffic, you…",
        "Wear a helmet and ride carefully",
        "Speed between cars",
        "Ride on the walkway",
      ),
      J(
        "A parcel was damaged on the way. You…",
        "Tell the shop and the customer honestly",
        "Hide it",
        "Blame the customer",
      ),
      J(
        "Before starting deliveries you check…",
        "Fuel, brakes and lights",
        "Your music",
        "Nothing",
      ),
      J(
        "The customer gives you extra money by mistake. You…",
        "Return it",
        "Keep it quietly",
        "Ask for more",
      ),
    ],
  },
];
export const STREAK_REWARDS: Record<number, number> = { 3: 20, 7: 50, 14: 100, 30: 200 };
export const STREAK_TASKS = 5;
/** A trader's shop with a name and products sells this much a day. */
export const SHOP_SALES_PER_DAY = 20;

/* ---------------- adhkar at places ---------------- */
export type PlaceDhikr = {
  title: string;
  arabic: string;
  say: string;
  meaning: string;
  source: string;
  tip?: string;
};
export const PLACE_DHIKR: Record<string, PlaceDhikr> = {
  niyyahUmrah: {
    title: "The intention for Umrah",
    arabic: "لَبَّيْكَ اللَّهُمَّ عُمْرَةً",
    say: "Labbayk Allahumma 'Umrah.",
    meaning: "Here I am, O Allah, for Umrah.",
    source: "Muslim",
    tip: "Say it once as you enter ihram at the miqat, then keep saying the Talbiyah.",
  },
  niyyahHajj: {
    title: "The intention for Hajj",
    arabic: "لَبَّيْكَ اللَّهُمَّ حَجًّا",
    say: "Labbayk Allahumma Hajjan.",
    meaning: "Here I am, O Allah, for Hajj.",
    source: "Muslim",
    tip: "On the 8th of Dhul Hijjah, from where you are staying in Makkah. Then the Talbiyah.",
  },
  enterHaram: {
    title: "Entering Al-Masjid Al-Haram",
    arabic:
      "بِسْمِ اللَّهِ وَالصَّلَاةُ وَالسَّلَامُ عَلَى رَسُولِ اللَّهِ، اللَّهُمَّ افْتَحْ لِي أَبْوَابَ رَحْمَتِكَ",
    say: "Bismillah, was-salatu was-salamu 'ala Rasulillah. Allahumma-ftah li abwaba rahmatik.",
    meaning:
      "In the name of Allah, and peace and blessings be upon the Messenger of Allah. O Allah, open for me the doors of Your mercy.",
    source: "Muslim, Ibn Majah",
    tip: "Step in with your right foot. Keep your eyes ahead: the Kaaba is about to come into view.",
  },
  seeKaaba: {
    title: "Your first sight of the Kaaba",
    arabic: "اللَّهُ أَكْبَرُ",
    say: "Allahu Akbar.",
    meaning: "Allah is the Greatest.",
    source: "The practice of the Companions",
    tip: "Raise your hands and ask Allah for whatever you wish, for yourself, your family and the Ummah.",
  },
  blackStone: {
    title: "At the Black Stone line",
    arabic: "بِسْمِ اللَّهِ وَاللَّهُ أَكْبَرُ",
    say: "Bismillahi wallahu akbar.",
    meaning: "In the name of Allah, and Allah is the Greatest.",
    source: "Al-Bayhaqi, from Ibn 'Umar",
    tip: "Face the Black Stone. Touch or kiss it only if it is easy; otherwise raise your right hand towards it and say Allahu Akbar. Do this at the start of every round.",
  },
  safaDhikr: {
    title: "On Safa and on Marwah",
    arabic:
      "اللَّهُ أَكْبَرُ، اللَّهُ أَكْبَرُ، اللَّهُ أَكْبَرُ، لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَىٰ كُلِّ شَيْءٍ قَدِيرٌ، لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ، أَنْجَزَ وَعْدَهُ، وَنَصَرَ عَبْدَهُ، وَهَزَمَ الْأَحْزَابَ وَحْدَهُ",
    say: "Allahu Akbar (3 times). La ilaha illallahu wahdahu la sharika lah, lahul-mulku wa lahul-hamdu wa huwa 'ala kulli shay'in qadir. La ilaha illallahu wahdah, anjaza wa'dah, wa nasara 'abdah, wa hazamal-ahzaba wahdah.",
    meaning:
      "Allah is the Greatest. None has the right to be worshipped but Allah alone, without partner. His is the dominion and the praise, and He has power over all things. None but Allah alone: He fulfilled His promise, gave victory to His servant and alone defeated the confederates.",
    source: "Muslim, from Jabir",
    tip: "Face the Kaaba and raise your hands. Say it three times, making du'a in between.",
  },
  greenLights: {
    title: "Between the green lights",
    arabic: "رَبِّ اغْفِرْ وَارْحَمْ، إِنَّكَ أَنْتَ الْأَعَزُّ الْأَكْرَمُ",
    say: "Rabbighfir warham, innaka antal-a'azzul-akram.",
    meaning: "My Lord, forgive and have mercy. You are the Most Mighty, the Most Generous.",
    source: "Reported from Ibn Mas'ud and Ibn 'Umar (Ibn Abi Shaybah)",
    tip: "Brothers hasten here, as Hajar ran looking for water for Isma'il. Sisters walk normally.",
  },
  maqamAyah: {
    title: "At Maqam Ibrahim",
    arabic: "وَاتَّخِذُوا مِن مَّقَامِ إِبْرَاهِيمَ مُصَلًّى",
    say: "Wattakhidhu min maqami Ibrahima musalla.",
    meaning: "And take the station of Ibrahim as a place of prayer.",
    source: "Al-Baqarah 2:125, recited by the Prophet ﷺ (Muslim)",
    tip: "Pray two short rak'ahs behind it if you can: Al-Kafirun in the first and Al-Ikhlas in the second. Anywhere in the Haram is fine if it is crowded.",
  },
  zamzamDrink: {
    title: "Drinking Zamzam",
    arabic: "بِسْمِ اللَّهِ",
    say: "Bismillah.",
    meaning: "In the name of Allah.",
    source: '"Zamzam water is for whatever it is drunk for." (Ibn Majah)',
    tip: "Face the Kaaba, drink in three breaths, praise Allah after, and ask Him for what you need.",
  },
  arafahDua: {
    title: "The du'a of the Day of Arafah",
    arabic:
      "لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ وَهُوَ عَلَىٰ كُلِّ شَيْءٍ قَدِيرٌ",
    say: "La ilaha illallahu wahdahu la sharika lah, lahul-mulku wa lahul-hamdu wa huwa 'ala kulli shay'in qadir.",
    meaning:
      "None has the right to be worshipped but Allah alone, without partner. His is the dominion and the praise, and He has power over all things.",
    source: "\"The best du'a is the du'a of the Day of Arafah.\" (Tirmidhi)",
    tip: "Face the qibla with raised hands and make du'a until sunset. You do not need to climb the mountain.",
  },
  jamrah: {
    title: "Stoning the Jamrah",
    arabic: "اللَّهُ أَكْبَرُ",
    say: "Allahu Akbar (with each of the 7 pebbles).",
    meaning: "Allah is the Greatest.",
    source: "Bukhari, Muslim",
    tip: "Throw seven small pebbles one at a time into the basin. After Al-Ula and Al-Wusta, step aside, face the qibla and make a long du'a. After Al-Aqabah, move on without stopping.",
  },
  talbiyah: {
    title: "Talbiyah · entering ihram",
    arabic:
      "لَبَّيْكَ اللَّهُمَّ لَبَّيْكَ، لَبَّيْكَ لَا شَرِيكَ لَكَ لَبَّيْكَ، إِنَّ الْحَمْدَ وَالنِّعْمَةَ لَكَ وَالْمُلْكَ، لَا شَرِيكَ لَكَ",
    say: "Labbayk Allahumma labbayk, labbayka la sharika laka labbayk, innal-hamda wan-ni'mata laka wal-mulk, la sharika lak.",
    meaning:
      "Here I am, O Allah, here I am. Here I am, You have no partner, here I am. All praise, blessing and dominion are Yours. You have no partner.",
    source: "Bukhari, Muslim",
    tip: "Make the intention for Umrah in your heart. Keep saying the Talbiyah until you begin tawaf.",
  },
  tawafDua: {
    title: "Between the Yemeni Corner and the Black Stone",
    arabic:
      "رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ",
    say: "Rabbana atina fid-dunya hasanah, wa fil-akhirati hasanah, wa qina 'adhaban-nar.",
    meaning:
      "Our Lord, give us good in this world and good in the Hereafter, and protect us from the punishment of the Fire.",
    source: "Abu Dawud · Al-Baqarah 2:201",
    tip: "In the rest of each round, make any dua or dhikr you like.",
  },
  safa: {
    title: "At Safa",
    arabic: "إِنَّ الصَّفَا وَالْمَرْوَةَ مِن شَعَائِرِ اللَّهِ",
    say: "Innas-Safa wal-Marwata min sha'a'irillah.",
    meaning: "Indeed, Safa and Marwah are among the symbols of Allah.",
    source: "Al-Baqarah 2:158, recited by the Prophet ﷺ at Safa (Muslim)",
    tip: "Face the Kaaba, say Allahu Akbar and make dua. Do the same on Marwah.",
  },
  salamProphet: {
    title: "Greeting the Prophet ﷺ",
    arabic: "السَّلَامُ عَلَيْكَ يَا رَسُولَ اللَّهِ",
    say: "As-salamu 'alayka ya Rasulallah.",
    meaning: "Peace be upon you, O Messenger of Allah.",
    source: "The practice of Ibn 'Umar (Muwatta Malik)",
    tip: "Then greet Abu Bakr and 'Umar, may Allah be pleased with them, and turn to the qibla to make dua to Allah.",
  },
  leaveHome: {
    title: "Leaving the house",
    arabic:
      "بِسْمِ اللَّهِ، تَوَكَّلْتُ عَلَى اللَّهِ، وَلَا حَوْلَ وَلَا قُوَّةَ إِلَّا بِاللَّهِ",
    say: "Bismillah, tawakkaltu 'alallah, wa la hawla wa la quwwata illa billah.",
    meaning:
      "In the name of Allah, I put my trust in Allah, and there is no power and no strength except with Allah.",
    source: "Abu Dawud, Tirmidhi",
  },
  enterHome: {
    title: "Entering the house",
    arabic:
      "بِسْمِ اللَّهِ وَلَجْنَا، وَبِسْمِ اللَّهِ خَرَجْنَا، وَعَلَى اللَّهِ رَبِّنَا تَوَكَّلْنَا",
    say: "Bismillahi walajna, wa bismillahi kharajna, wa 'ala Allahi rabbina tawakkalna.",
    meaning:
      "In the name of Allah we enter, in the name of Allah we leave, and upon Allah our Lord we rely.",
    source: "Abu Dawud",
    tip: "Then greet the people of the house with salam.",
  },
  enterMasjid: {
    title: "Entering the masjid",
    arabic: "اللَّهُمَّ افْتَحْ لِي أَبْوَابَ رَحْمَتِكَ",
    say: "Allahumma-ftah li abwaba rahmatik.",
    meaning: "O Allah, open for me the doors of Your mercy.",
    source: "Muslim",
    tip: "Enter with your right foot.",
  },
  leaveMasjid: {
    title: "Leaving the masjid",
    arabic: "اللَّهُمَّ إِنِّي أَسْأَلُكَ مِنْ فَضْلِكَ",
    say: "Allahumma inni as'aluka min fadlik.",
    meaning: "O Allah, I ask You from Your bounty.",
    source: "Muslim",
    tip: "Leave with your left foot.",
  },
  ride: {
    title: "Riding a vehicle",
    arabic:
      "سُبْحَانَ الَّذِي سَخَّرَ لَنَا هَٰذَا وَمَا كُنَّا لَهُ مُقْرِنِينَ وَإِنَّا إِلَىٰ رَبِّنَا لَمُنقَلِبُونَ",
    say: "Subhanalladhi sakhkhara lana hadha wa ma kunna lahu muqrinin, wa inna ila rabbina lamunqalibun.",
    meaning:
      "Glory be to the One who made this subservient to us, and we could never have done it ourselves. And to our Lord we will surely return.",
    source: "Qur'an 43:13–14",
  },
  market: {
    title: "Entering the market",
    arabic:
      "لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، لَهُ الْمُلْكُ وَلَهُ الْحَمْدُ، يُحْيِي وَيُمِيتُ وَهُوَ حَيٌّ لَا يَمُوتُ، بِيَدِهِ الْخَيْرُ، وَهُوَ عَلَىٰ كُلِّ شَيْءٍ قَدِيرٌ",
    say: "La ilaha illallahu wahdahu la sharika lah, lahul-mulku wa lahul-hamd, yuhyi wa yumit, wa huwa hayyun la yamut, biyadihil-khayr, wa huwa 'ala kulli shay'in qadir.",
    meaning:
      "None has the right to be worshipped but Allah alone, without partner. His is the dominion and His is the praise. He gives life and causes death, and He is Ever-Living and does not die. In His hand is all good, and He has power over all things.",
    source: "Tirmidhi",
  },
  study: {
    title: "Before class",
    arabic: "رَبِّ زِدْنِي عِلْمًا",
    say: "Rabbi zidni 'ilma.",
    meaning: "My Lord, increase me in knowledge.",
    source: "Qur'an 20:114",
    tip: "Make your intention to learn for Allah and to benefit people.",
  },
  beforeEating: {
    title: "Before eating",
    arabic: "بِسْمِ اللَّهِ",
    say: "Bismillah.",
    meaning: "In the name of Allah.",
    source: "Abu Dawud, Tirmidhi",
    tip: "If you forget at the start, say: Bismillahi awwalahu wa akhirahu.",
  },
  enterToilet: {
    title: "Entering the toilet",
    arabic: "بِسْمِ اللَّهِ، اللَّهُمَّ إِنِّي أَعُوذُ بِكَ مِنَ الْخُبُثِ وَالْخَبَائِثِ",
    say: "Bismillah. Allahumma inni a'udhu bika minal-khubuthi wal-khaba'ith.",
    meaning: "In the name of Allah. O Allah, I seek refuge with You from all evil and evil-doers.",
    source: "Bukhari, Muslim; Bismillah: Tirmidhi",
    tip: "Enter with your left foot.",
  },
  leaveToilet: {
    title: "Leaving the toilet",
    arabic: "غُفْرَانَكَ",
    say: "Ghufranak.",
    meaning: "I ask You for Your forgiveness.",
    source: "Abu Dawud, Tirmidhi",
    tip: "Leave with your right foot.",
  },
  afterWudu: {
    title: "After wudu",
    arabic:
      "أَشْهَدُ أَنْ لَا إِلَٰهَ إِلَّا اللَّهُ وَحْدَهُ لَا شَرِيكَ لَهُ، وَأَشْهَدُ أَنَّ مُحَمَّدًا عَبْدُهُ وَرَسُولُهُ",
    say: "Ash-hadu an la ilaha illallahu wahdahu la sharika lah, wa ash-hadu anna Muhammadan 'abduhu wa rasuluh.",
    meaning:
      "I bear witness that none has the right to be worshipped but Allah alone, without partner, and I bear witness that Muhammad is His servant and Messenger.",
    source: "Muslim",
    tip: "The eight gates of Paradise are opened for the one who says this.",
  },
  afterEating: {
    title: "After eating",
    arabic:
      "الْحَمْدُ لِلَّهِ الَّذِي أَطْعَمَنِي هَٰذَا وَرَزَقَنِيهِ مِنْ غَيْرِ حَوْلٍ مِنِّي وَلَا قُوَّةٍ",
    say: "Alhamdu lillahil-ladhi at'amani hadha wa razaqanihi min ghayri hawlin minni wa la quwwah.",
    meaning:
      "All praise is for Allah who fed me this and provided it for me without any might or power from me.",
    source: "Abu Dawud, Tirmidhi",
  },
};

/** What Muslim students talk about at the meeting point. */
export const CAMPUS_GIST = [
  "Jumu'ah khutbah this week is on time management for students. Come early, the mosque fills up.",
  "MSSN tutorials for first-year maths start on Monday after Asr, in the library.",
  "Who is going for IVC this December? Registration is at the secretariat.",
  "Da'wah week is next month. We need volunteers for the welcome desk.",
  "Exams are close. Sleep early, pray Fajr, then revise. Barakah is in the morning.",
  "Sisters' halaqah is on Wednesday and brothers' halaqah on Thursday, both after Maghrib.",
  "Iftar on campus every Monday and Thursday for anyone fasting.",
  "Remember the du'a before lectures: Rabbi zidni 'ilma.",
  "Football match on the field on Saturday: Engineering vs Science.",
  "Book club is reading a seerah book this month. Ask at the secretariat.",
];

/* ---------------- lost things, police and bail ---------------- */
export const FOUND_ITEMS = {
  wallet: { name: "wallet", value: 20 },
  phone: { name: "phone", value: 30 },
  bag: { name: "bag", value: 25 },
  ring: { name: "gold ring", value: 40 },
} as const;
export type FoundKind = keyof typeof FOUND_ITEMS;
export const POLICE = {
  /** reward for handing in something you found */
  handInPoints: 5,
  handInIlm: 5,
  /** Ilm lost for keeping it */
  keepIlm: 5,
  bailPoints: 30,
  bailIlm: 15,
  /** minutes in the cell if you don't pay bail */
  cellMinutes: 2,
  /** road offences: the car is towed to the station until the fine is paid */
  hitFine: 40,
  crashFine: 20,
  towFee: 15,
};

/* ---------------- university students ---------------- */
export const UNIVERSITIES = [
  { area: "iumbrothers", name: "Islamic University of Madinah", full: "Brothers' campus", only: "brothers" },
  { area: "iumsisters", name: "Islamic University of Madinah", full: "Sisters' campus", only: "sisters" },
];
/** The faculties of a university area (from its faculty buildings). */
export const facultiesOf = (area: string) => {
  const d = districtById(area);
  return [
    ...d.landmarks
      .filter((l) => l.kind === "faculty" && isFacultyBuilding(l.id))
      .map((l) => ({ id: l.id, name: l.name.split(" · ")[0] })),
  ];
};
/** a faculty's own building (not the library or the Faculties Complex) */
export const isFacultyBuilding = (id: string) =>
  !id.endsWith("-library") && !id.endsWith("-complex");

export type FQ = { q: string; o: string[]; a: number };
const fq = (q: string, a: string, ...w: string[]): FQ => {
  const o = [a, ...w];
  // put the answer in a fixed but varied place
  const k = q.length % o.length;
  [o[0], o[k]] = [o[k], o[0]];
  return { q, o, a: k };
};
/** Questions for each faculty, matched by a word in its name. */
export const FACULTY_QUESTIONS: Record<string, FQ[]> = {
  Arts: [
    fq(
      "Who wrote the novel 'Things Fall Apart'?",
      "Chinua Achebe",
      "Wole Soyinka",
      "Chimamanda Adichie",
      "Ben Okri",
    ),
    fq(
      "Which language family does Yoruba belong to?",
      "Niger-Congo",
      "Afro-Asiatic",
      "Nilo-Saharan",
      "Indo-European",
    ),
    fq(
      "A word that means the opposite of another is called an…",
      "antonym",
      "synonym",
      "homophone",
      "acronym",
    ),
    fq(
      "Ajami is African languages written in which script?",
      "Arabic",
      "Latin",
      "Ge'ez",
      "Cyrillic",
    ),
    fq(
      "Who was the first African to win the Nobel Prize in Literature?",
      "Wole Soyinka",
      "Chinua Achebe",
      "Naguib Mahfouz",
      "Nadine Gordimer",
    ),
  ],
  Science: [
    fq("What is the chemical formula of water?", "H₂O", "CO₂", "O₂", "NaCl"),
    fq("Which part of the cell contains the DNA?", "Nucleus", "Ribosome", "Cell wall", "Vacuole"),
    fq(
      "What is the speed of light, roughly?",
      "300,000 km per second",
      "3,000 km per second",
      "30,000 km per hour",
      "300 km per second",
    ),
    fq("What is the pH of pure water?", "7", "0", "14", "1"),
    fq(
      "Which gas do plants take in for photosynthesis?",
      "Carbon dioxide",
      "Oxygen",
      "Nitrogen",
      "Hydrogen",
    ),
  ],
  Engineering: [
    fq("What is the unit of electrical resistance?", "Ohm", "Volt", "Ampere", "Watt"),
    fq("Ohm's law says V equals…", "I × R", "I ÷ R", "R ÷ I", "I + R"),
    fq("What is the SI unit of force?", "Newton", "Joule", "Pascal", "Watt"),
    fq("Which material is a good electrical conductor?", "Copper", "Rubber", "Glass", "Wood"),
    fq("Power is the rate of doing…", "work", "speed", "pressure", "charge"),
  ],
  Law: [
    fq(
      "What is the highest court in Nigeria?",
      "The Supreme Court",
      "The Court of Appeal",
      "The Federal High Court",
      "The Magistrate Court",
    ),
    fq(
      "A person accused of a crime is presumed…",
      "innocent until proven guilty",
      "guilty until proven innocent",
      "neither",
      "guilty if arrested",
    ),
    fq(
      "In which year did Nigeria's current constitution come into force?",
      "1999",
      "1979",
      "1963",
      "2010",
    ),
    fq(
      "A contract needs offer, acceptance and…",
      "consideration",
      "a lawyer",
      "a stamp",
      "a witness only",
    ),
    fq(
      "In Islamic law, the main sources are the Qur'an, the Sunnah, ijma' and…",
      "qiyas",
      "custom only",
      "opinion polls",
      "dreams",
    ),
  ],
  Education: [
    fq(
      "Who is known for the idea of the 'zone of proximal development'?",
      "Lev Vygotsky",
      "Jean Piaget",
      "B. F. Skinner",
      "John Dewey",
    ),
    fq(
      "Bloom's taxonomy sorts learning goals from remembering up to…",
      "creating",
      "listening",
      "copying",
      "testing",
    ),
    fq(
      "A test given at the end of a course is a…",
      "summative assessment",
      "formative assessment",
      "diagnostic test only",
      "placement test",
    ),
    fq(
      "Which is the first stage in Piaget's theory?",
      "Sensorimotor",
      "Formal operational",
      "Concrete operational",
      "Preoperational",
    ),
    fq(
      "The first word revealed in the Qur'an, about learning, is…",
      "Iqra (Read)",
      "Qul (Say)",
      "Ya ayyuha (O you)",
      "Alhamdu (Praise)",
    ),
  ],
  Management: [
    fq("Profit equals revenue minus…", "costs", "assets", "tax only", "sales"),
    fq(
      "What does SWOT stand for?",
      "Strengths, Weaknesses, Opportunities, Threats",
      "Sales, Work, Orders, Targets",
      "Staff, Wages, Output, Time",
      "Supply, Want, Offer, Trade",
    ),
    fq(
      "In Islamic finance, charging interest on loans (riba) is…",
      "forbidden",
      "encouraged",
      "required",
      "only for banks",
    ),
    fq(
      "A business owned by shareholders is a…",
      "company",
      "sole proprietorship",
      "partnership only",
      "cooperative only",
    ),
    fq("Money set aside for future use is called…", "savings", "debt", "expense", "loss"),
  ],
  Applied: [
    fq("What does a microbiologist mainly study?", "Microorganisms", "Rocks", "Stars", "Languages"),
    fq("Which instrument measures temperature?", "Thermometer", "Barometer", "Ammeter", "Odometer"),
    fq("Stainless steel is mainly iron mixed with…", "chromium", "gold", "silver", "lead"),
    fq(
      "What is the main gas in the air we breathe?",
      "Nitrogen",
      "Oxygen",
      "Carbon dioxide",
      "Argon",
    ),
    fq(
      "A food scientist checks food for safety and…",
      "quality",
      "colour only",
      "price only",
      "packaging only",
    ),
  ],
  Environmental: [
    fq(
      "What do architects draw before a building is built?",
      "Plans",
      "Maps of the sea",
      "Recipes",
      "Circuits",
    ),
    fq("Planting trees helps to reduce…", "erosion", "rainfall", "sunlight", "gravity"),
    fq("A quantity surveyor estimates a building's…", "cost", "colour", "height only", "owner"),
    fq(
      "Urban planning is about planning…",
      "towns and cities",
      "farms only",
      "the sea",
      "the weather",
    ),
    fq("Which is a renewable source of energy?", "Solar", "Coal", "Diesel", "Petrol"),
  ],
  Agriculture: [
    fq(
      "Which crop is Nigeria a top producer of in the world?",
      "Cassava",
      "Wheat",
      "Apples",
      "Barley",
    ),
    fq("Adding nutrients to soil is done with…", "fertiliser", "sand", "plastic", "salt"),
    fq(
      "Rearing fish in ponds is called…",
      "aquaculture",
      "apiculture",
      "horticulture",
      "sericulture",
    ),
    fq("Rotating crops on the same land helps keep the soil…", "fertile", "dry", "salty", "hard"),
    fq(
      "Keeping bees for honey is called…",
      "apiculture",
      "aquaculture",
      "viticulture",
      "floriculture",
    ),
  ],
};
export function facultyQuestions(faculty: string): FQ[] {
  const key = Object.keys(FACULTY_QUESTIONS).find((k) => faculty.includes(k)) ?? "Science";
  return FACULTY_QUESTIONS[key];
}

/** Points for a football match: per goal, and for the win. */
export const FOOTBALL = { perGoal: 2, win: 8 };

/* ---------------- food: order on the phone, or eat at the eatery ---------------- */
export type Dish = { id: string; name: string; icon: string; points: number; fills: number };
/** Delivered by IlmDash. The eatery charges more for the same food. */
export const MENU: Dish[] = [
  { id: "broast", name: "Broast chicken & fries", icon: "🍗", points: 13, fills: 85 },
  { id: "jollof", name: "Mandi rice & chicken", icon: "🍛", points: 12, fills: 80 },
  { id: "kabsa", name: "Kabsa", icon: "🍚", points: 14, fills: 90 },
  { id: "shawarma", name: "Chicken shawarma", icon: "🌯", points: 9, fills: 60 },
  { id: "amala", name: "Mutabbaq", icon: "🥙", points: 10, fills: 70 },
  { id: "suya", name: "Spanish latte & date cake", icon: "☕", points: 8, fills: 45 },
];
export const EATERY_MARKUP = 1.5;
/** Price levels the admin sets (1 = normal); see applyPrices in prices.ts. */
export const PRICE_X = { rent: 1, buy: 1, land: 1, shop: 1, stall: 1, food: 1 };
export const eateryPrice = (d: Dish) => Math.ceil(d.points * EATERY_MARKUP * PRICE_X.food);
/** At or below this, you're too hungry to do anything but eat (and pray). */
export const HUNGRY_AT = 5;

/** Areas in the cities players can go to now (Madinah and Makkah). The admin lists only these. */
export const LIVE_DISTRICTS: District[] = DISTRICTS.filter(
  (d) => WORLD_CITIES.find((c) => c.id === (d.city ?? "lagos"))?.live,
);
