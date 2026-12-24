import { DESTINATIONS } from './destinations'
import type { Destination } from './types'
import { LANG } from '../i18n'

/**
 * Where to fly in the coming months: a short, hand-written list of cities and their best season.
 * The text is written by hand on purpose (no live generation), so facts and tips stay right.
 * Photos come from Wikipedia (useCityPhoto) and popular places from Google (explore), both live.
 */

type Both = { he: string; en: string }
const t = (s: Both) => s[LANG]

interface IdeaData {
  id: string
  /** Best months, 1–12 */
  months: number[]
  flight: Both
  currency: Both
  days: string
  about: Both
  why: Both[]
  tips: Both[]
}

const IDEAS: IdeaData[] = [
  {
    id: 'vienna',
    months: [12],
    flight: { he: 'כ-4 שעות', en: 'About 4 h' },
    currency: { he: 'אירו', en: 'Euro' },
    days: '3–4',
    about: {
      he: 'בירת אוסטריה, עיר של ארמונות קיסריים, בתי קפה ותיאטראות על גדות הדנובה. מרכז העיר ההיסטורי הוא אתר מורשת עולמית, ורוב המקומות החשובים קרובים זה לזה, ברגל או בכמה תחנות של רכבת תחתית.',
      en: "Austria's capital: imperial palaces, coffee houses and concert halls on the Danube. The historic centre is a World Heritage Site, and most sights are a short walk or a few metro stops apart.",
    },
    why: [
      { he: 'שווקי חג המולד בכל העיר, הגדול שבהם מול העירייה', en: 'Christmas markets all over the city, the biggest in front of City Hall' },
      { he: 'קר וחושך מוקדם. כדאי לתכנן מקומות בפנים לאחר הצהריים', en: 'Cold, and dark early: plan indoor places for the afternoon' },
    ],
    tips: [
      { he: 'כרטיס תחבורה ל-24, 48 או 72 שעות משתלם אם נוסעים הרבה ברכבת התחתית ובחשמליות.', en: 'A 24, 48 or 72-hour transport pass pays off if you ride the metro and trams a lot.' },
      { he: 'בשנברון הכניסה היא בשעה קבועה. כדאי להזמין מראש, בעיקר בסופי שבוע ובחגים.', en: 'Schönbrunn has timed entry. Book ahead, especially at weekends and holidays.' },
      { he: 'בשווקי חג המולד משלמים פיקדון על ספל היין החם, ומקבלים אותו בחזרה כשמחזירים את הספל.', en: 'At the Christmas markets you pay a deposit on the mulled-wine mug and get it back when you return it.' },
    ],
  },
  {
    id: 'prague',
    months: [1, 2],
    flight: { he: 'כ-4 שעות', en: 'About 4 h' },
    currency: { he: 'קרונה צ׳כית', en: 'Czech koruna' },
    days: '3',
    about: {
      he: 'בירת צ׳כיה, עם עיר עתיקה מימי הביניים, גשר קארל והמצודה שמעל נהר הוולטבה. העיר קומפקטית ונוחה מאוד להליכה.',
      en: 'The Czech capital: a medieval old town, Charles Bridge and the castle above the Vltava. Compact and very walkable.',
    },
    why: [
      { he: 'פחות תיירים ומחירי מלונות נמוכים יותר מבשאר השנה', en: 'Fewer tourists and lower hotel prices than the rest of the year' },
      { he: 'קר מאוד. כדאי לשלב מוזיאונים, בתי קפה וקונצרטים', en: 'Very cold: mix in museums, cafés and concerts' },
    ],
    tips: [
      { he: 'בגשר קארל כדאי להיות מוקדם בבוקר, לפני שהוא מתמלא.', en: 'Cross Charles Bridge early in the morning, before it fills up.' },
      { he: 'כשמשלמים בכרטיס אשראי, בוחרים לשלם בקרונות ולא בשקלים או באירו. ההמרה של בית העסק יקרה יותר.', en: "When paying by card, choose koruna, not your home currency: the shop's conversion costs more." },
      { he: 'יש כרטיסי תחבורה ל-24 ול-72 שעות. כרטיס נייר מתקפים במכונה בפעם הראשונה.', en: 'There are 24 and 72-hour transport passes. Validate a paper ticket in the machine the first time.' },
    ],
  },
  {
    id: 'budapest',
    months: [2],
    flight: { he: 'כ-3 שעות', en: 'About 3 h' },
    currency: { he: 'פורינט', en: 'Forint' },
    days: '3–4',
    about: {
      he: 'בירת הונגריה, שתי ערים משני צדי הדנובה: בודה ההררית ופשט השטוחה. מפורסמת בבנייני הפרלמנט, בגשרים ובמרחצאות התרמיים.',
      en: "Hungary's capital, two cities on either side of the Danube: hilly Buda and flat Pest. Famous for its parliament, bridges and thermal baths.",
    },
    why: [
      { he: 'המרחצאות התרמיים במיטבם כשקר בחוץ', en: 'The thermal baths are at their best when it is cold outside' },
      { he: 'עונה שקטה, עם מחירים נוחים במלונות', en: 'A quiet season, with good hotel prices' },
    ],
    tips: [
      { he: 'למרחצאות כדאי להביא כפכפים ומגבת, או לשכור במקום.', en: 'Bring flip-flops and a towel to the baths, or rent them there.' },
      { he: 'חשמלית 2 נוסעת לאורך הדנובה ועוברת ליד הפרלמנט. נסיעה יפה במחיר כרטיס רגיל.', en: 'Tram 2 runs along the Danube past the parliament: a scenic ride for the price of a normal ticket.' },
      { he: 'כשמשלמים בכרטיס, בוחרים לשלם בפורינט ולא בשקלים.', en: 'When paying by card, choose forint, not your home currency.' },
    ],
  },
  {
    id: 'rome',
    months: [3, 4],
    flight: { he: 'כ-3.5 שעות', en: 'About 3.5 h' },
    currency: { he: 'אירו', en: 'Euro' },
    days: '4',
    about: {
      he: 'בירת איטליה, עם הקולוסיאום, הפורום הרומי, הוותיקן ומזרקות וכיכרות בכל פינה. הרבה מהמקומות החשובים נמצאים במרחק הליכה זה מזה.',
      en: "Italy's capital: the Colosseum, the Roman Forum, the Vatican, and fountains and piazzas on every corner. Many of the big sights are within walking distance.",
    },
    why: [
      { he: 'מזג אוויר נעים להליכה, לפני החום של הקיץ', en: 'Pleasant walking weather, before the summer heat' },
      { he: 'בתקופת חג הפסחא העיר עמוסה מאוד. כדאי להזמין מראש', en: 'Very busy around Easter: book ahead' },
    ],
    tips: [
      { he: 'למוזיאוני הוותיקן ולקולוסיאום כדאי להזמין כרטיסים מראש, לשעה קבועה.', en: 'Book timed tickets ahead for the Vatican Museums and the Colosseum.' },
      { he: 'מוזיאוני הוותיקן סגורים ברוב ימי ראשון.', en: 'The Vatican Museums are closed on most Sundays.' },
      { he: 'בברזיות הציבוריות שברחובות המים ראויים לשתייה. כדאי להסתובב עם בקבוק.', en: 'The public street fountains have drinking water: carry a bottle.' },
    ],
  },
  {
    id: 'amalfi',
    months: [5],
    flight: { he: 'כ-3.5 שעות לנאפולי', en: 'About 3.5 h to Naples' },
    currency: { he: 'אירו', en: 'Euro' },
    days: '4–5',
    about: {
      he: 'רצועת חוף תלולה בדרום איטליה, עם עיירות צבעוניות כמו פוזיטאנו, אמלפי ורוולו שבנויות על הצוקים מעל הים.',
      en: 'A steep stretch of coast in southern Italy, with colourful towns such as Positano, Amalfi and Ravello built on cliffs above the sea.',
    },
    why: [
      { he: 'חם ונעים, והמעבורות בין העיירות כבר פועלות', en: 'Warm, and the ferries between the towns are running' },
      { he: 'פחות עמוס מאשר ביולי ובאוגוסט', en: 'Less crowded than July and August' },
    ],
    tips: [
      { he: 'בין העיירות נוח לנסוע במעבורת. הכביש צר ונוטה להיפקק.', en: 'Take the ferry between towns: the road is narrow and often jammed.' },
      { he: 'שביל האלים, מבומרנו לנוצ׳לה מעל פוזיטאנו, הוא אחד המסלולים היפים בחוף.', en: 'The Path of the Gods, from Bomerano to Nocelle above Positano, is one of the finest walks on the coast.' },
      { he: 'כדאי לבחור עיירה אחת כבסיס ולצאת ממנה לטיולי יום.', en: 'Pick one town as a base and make day trips from there.' },
    ],
  },
  {
    id: 'amsterdam',
    months: [4],
    flight: { he: 'כ-5 שעות', en: 'About 5 h' },
    currency: { he: 'אירו', en: 'Euro' },
    days: '3–4',
    about: {
      he: 'בירת הולנד, עיר של תעלות, גשרים ובתים צרים, עם מוזיאונים מהטובים באירופה ותרבות של אופניים.',
      en: 'The Dutch capital: canals, bridges and narrow houses, with some of Europe’s best museums and a cycling culture.',
    },
    why: [
      { he: 'עונת הצבעונים: גני קויקנהוף פתוחים באביב', en: 'Tulip season: the Keukenhof gardens open in spring' },
      { he: 'יום המלך בסוף אפריל: העיר כולה חוגגת, ועמוסה מאוד', en: "King's Day at the end of April: the whole city celebrates, and it gets very busy" },
    ],
    tips: [
      { he: 'כרטיסים לבית אנה פרנק נמכרים רק באתר, ונגמרים מהר.', en: 'Anne Frank House tickets are sold only online and sell out fast.' },
      { he: 'לקויקנהוף כדאי לקנות כרטיס מראש באתר.', en: 'Buy Keukenhof tickets online in advance.' },
      { he: 'שבילי האופניים מיועדים לאופניים בלבד. כדאי לא ללכת בהם.', en: 'Bike lanes are for bikes only: don’t walk in them.' },
    ],
  },
  {
    id: 'barcelona',
    months: [6],
    flight: { he: 'כ-4.5 שעות', en: 'About 4.5 h' },
    currency: { he: 'אירו', en: 'Euro' },
    days: '4',
    about: {
      he: 'עיר נמל בצפון מזרח ספרד, עם הבניינים של גאודי, הרובע הגותי וחופים בתוך העיר.',
      en: "A port city in north-east Spain, with Gaudí's buildings, the Gothic Quarter and beaches right in town.",
    },
    why: [
      { he: 'ימים ארוכים וים חם, לפני השיא של יולי ואוגוסט', en: 'Long days and a warm sea, before the July and August peak' },
      { he: 'ליל סן חואן ב-23 ביוני: מדורות וזיקוקים על החוף', en: 'Sant Joan on 23 June: bonfires and fireworks on the beach' },
    ],
    tips: [
      { he: 'לסגרדה פמיליה ולפארק גואל קונים כרטיס מראש, לשעה קבועה.', en: 'Buy timed tickets ahead for the Sagrada Família and Park Güell.' },
      { he: 'ברמבלס וברכבת התחתית יש הרבה כייסים. כדאי לשמור על התיק קרוב.', en: 'Pickpockets work Las Ramblas and the metro: keep your bag close.' },
      { he: 'ארוחת ערב מתחילה מאוחר, בדרך כלל אחרי 20:30.', en: 'Dinner starts late, usually after 20:30.' },
    ],
  },
  {
    id: 'lisbon',
    months: [9, 10],
    flight: { he: 'כ-5.5 שעות', en: 'About 5.5 h' },
    currency: { he: 'אירו', en: 'Euro' },
    days: '4',
    about: {
      he: 'בירת פורטוגל, בנויה על גבעות מעל שפך הטז׳ו, עם חשמליות צהובות, אריחים צבעוניים ונקודות תצפית.',
      en: 'Portugal’s capital, built on hills above the Tagus estuary, with yellow trams, painted tiles and viewpoints.',
    },
    why: [
      { he: 'עדיין חם, אבל פחות עמוס מאשר בקיץ', en: 'Still warm, but less crowded than summer' },
      { he: 'מזג אוויר טוב לטיול יום לסינטרה', en: 'Good weather for a day trip to Sintra' },
    ],
    tips: [
      { he: 'חשמלית 28 עמוסה מאוד. כדאי לעלות בה מוקדם בבוקר, בתחנה הראשונה.', en: 'Tram 28 gets packed: ride it early in the morning from the first stop.' },
      { he: 'העיר תלולה והמדרכות חלקות. כדאי ללכת בנעליים נוחות.', en: 'The city is steep and the pavements slippery: wear comfortable shoes.' },
      { he: 'כרטיס Viva Viagem נטען ומשמש לרכבת התחתית, לחשמליות ולאוטובוסים.', en: 'A rechargeable Viva Viagem card works on the metro, trams and buses.' },
    ],
  },
]

export interface Idea {
  id: string
  dest: Destination
  months: number[]
  flight: string
  currency: string
  days: string
  about: string
  why: string[]
  tips: string[]
}

const make = (d: IdeaData): Idea | null => {
  const dest = DESTINATIONS.find((x) => x.id === d.id)
  if (!dest) return null
  const { region: _region, ...plain } = dest as Destination & { region?: string }
  void _region
  return {
    id: d.id,
    dest: plain,
    months: d.months,
    flight: t(d.flight),
    currency: t(d.currency),
    days: d.days,
    about: t(d.about),
    why: d.why.map(t),
    tips: d.tips.map(t),
  }
}

const ALL = IDEAS.map(make).filter((x): x is Idea => !!x)

export const idea = (id: string) => ALL.find((i) => i.id === id) ?? null

/** Months from now until the idea's season starts (0 = in season now) */
const monthsAway = (i: Idea, month: number) => Math.min(...i.months.map((m) => (m - month + 12) % 12))

/** The ideas whose season is now or in the next few months, soonest first */
export function upcomingIdeas(now = new Date(), count = 5) {
  const month = now.getMonth() + 1
  return [...ALL].sort((a, b) => monthsAway(a, month) - monthsAway(b, month)).slice(0, count)
}

export const inSeason = (i: Idea, now = new Date()) => i.months.includes(now.getMonth() + 1)

/** "December", "January–February" in the app's language */
export function seasonLabel(i: Idea) {
  const name = (m: number) => new Date(2026, m - 1, 1).toLocaleDateString(LANG === 'he' ? 'he-IL' : 'en-GB', { month: 'long' })
  return i.months.length > 1 ? `${name(i.months[0])}–${name(i.months[i.months.length - 1])}` : name(i.months[0])
}
