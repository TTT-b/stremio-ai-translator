/** Release notes shown once on the first launch after an update. Pure helpers: no Electron imports. */

export type NotesLang = 'he' | 'en';

/**
 * A plain line, a short title with an explanation that opens on click, or the one-sentence
 * summary of the whole release (shown first, above the cards).
 * `show` (optional, latest two releases only, at most 5 per release) names a screen element in
 * `NEWS_TARGETS` (src/web/newsTargets.ts) that the "show me what is new" tour points at.
 */
export type ReleaseNote =
  string | { title: string; text: string; show?: string } | { summary: string };

export interface WhatsNew {
  version: string;
  notes: ReleaseNote[];
}

/** Bundled with the app so the popup works offline. Add an entry (both languages) for every release. */
export const RELEASE_NOTES: Record<string, Record<NotesLang, ReleaseNote[]>> = {
  '2.1.3': {
    en: [
      {
        summary:
          "The app now offers to translate the next episode, the main card tidies itself up, and saving a video keeps the video's own subtitles.",
      },
      {
        title: 'Next episode, only if you want it',
        text: 'When an episode is done, the card asks "Translate episode N now too?". Pick Yes, Not now, or Don\'t offer again. You can change this any time in Settings, Translation, Next episode: Ask me, Automatic or Off.',
        show: 'nextOffer',
      },
      {
        title: 'A card that tidies itself',
        text: 'A small ✕ clears the main card, and it clears itself after 5 quiet minutes. Errors and anything still running are never hidden.',
        show: 'clearCard',
      },
      {
        title: 'Saving a video is safer',
        text: "The video's own subtitle tracks are kept, and the new one is first and named TTT Sub. An SRT you already have next to the video is never replaced. Cancel really stops the save.",
      },
      {
        title: 'Clearer buttons and hints',
        text: 'The sound check has its own Stop check button, right next to its progress bar (the subtitle stays as it is). The labels on the card, such as From cache or OpenSubtitles, now explain themselves when you hover over them.',
        show: 'stopCheck',
      },
      {
        title: 'More even names',
        text: 'For long files, the app first makes a short list of names, so a name is spelled the same way all through the episode.',
      },
    ],
    he: [
      {
        summary:
          'התוכנה מציעה עכשיו לתרגם את הפרק הבא, הכרטיס הראשי מתנקה לבד, ושמירת סרטון שומרת את הכתוביות שכבר יש בו.',
      },
      {
        title: 'הפרק הבא, רק אם בא לך',
        text: 'כשפרק מסתיים, הכרטיס שואל "לתרגם עכשיו גם את פרק N?". אפשר לענות כן, לא עכשיו, או אל תציע לי שוב. אפשר לשנות בכל רגע בהגדרות, תרגום, הפרק הבא: לשאול אותי, אוטומטי או כבוי.',
        show: 'nextOffer',
      },
      {
        title: 'כרטיס שמסדר את עצמו',
        text: 'כפתור ✕ קטן מנקה את הכרטיס הראשי, והוא מתנקה לבד אחרי 5 דקות של שקט. שגיאות ומשהו שעדיין רץ לא מוסתרים לעולם.',
        show: 'clearCard',
      },
      {
        title: 'שמירת סרטון בטוחה יותר',
        text: 'הכתוביות שכבר יש בסרטון נשמרות, והחדשה באה ראשונה ונקראת TTT Sub. קובץ SRT שכבר יש לך ליד הסרטון לא מוחלף. ביטול באמת עוצר את השמירה.',
      },
      {
        title: 'כפתורים והסברים ברורים יותר',
        text: 'לבדיקת הסאונד יש כפתור משלה, "עצור בדיקה", ממש ליד סרגל ההתקדמות (הכתובית נשארת כמו שהיא). התגיות בכרטיס, כמו "מהמטמון" או OpenSubtitles, מסבירות את עצמן עכשיו כשמרחפים מעליהן.',
        show: 'stopCheck',
      },
      {
        title: 'שמות עקביים יותר',
        text: 'בקבצים ארוכים התוכנה מכינה קודם רשימה קצרה של שמות, כדי ששם ייכתב באותו אופן לאורך כל הפרק.',
      },
    ],
  },
  '2.1.2': {
    en: [
      {
        summary:
          'Connection checks are smarter: the app tests its own add-on, and Stremio shows as "waiting" instead of a fault. There is also a new switch to translate only after you pick the subtitle.',
      },
      {
        title: 'TTT Sub add-on check',
        text: 'A new row in the connection checks: the app tests by itself that its add-on works. It uses no quota and sends nothing out.',
        show: 'selftest',
      },
      {
        title: 'Stremio waiting is not a fault',
        text: 'Until the add-on is picked in Stremio, the row is grey and "waiting". That is not a fault, so there is no red alert.',
        show: 'stremio',
      },
      {
        title: 'Translate only after you pick',
        text: 'A new switch (in Settings and on the main screen): translation starts only when Stremio really asks for the subtitle. Off by default.',
        show: 'askToggle',
      },
      {
        title: 'Better installer',
        text: 'The setup file has its own icon, and an old installer refuses to install over a newer version. Updates inside the app work as before.',
      },
    ],
    he: [
      {
        summary:
          'בדיקות החיבור חכמות יותר: יש בדיקה לתוסף של התוכנה עצמה, ו-Stremio מוצג כ"ממתין" ולא כתקלה. יש גם מתג חדש לתרגום רק אחרי בחירה.',
      },
      {
        title: 'בדיקת חיבור לתוסף TTT Sub',
        text: 'שורה חדשה בבדיקות החיבור: התוכנה בודקת בעצמה שהתוסף שלה עובד. הבדיקה לא משתמשת במכסה ולא שולחת כלום החוצה.',
        show: 'selftest',
      },
      {
        title: 'Stremio ממתין, לא תקלה',
        text: 'כשהתוסף עוד לא נבחר ב-Stremio, השורה אפורה ו"ממתינה". זה לא נחשב תקלה: אין התראה אדומה.',
        show: 'stremio',
      },
      {
        title: 'לתרגם רק אחרי שבוחרים TTT Sub',
        text: 'מתג חדש (בהגדרות ובמסך הראשי): התרגום מתחיל רק כש-Stremio באמת מבקש את הכתובית. כבוי כברירת מחדל.',
        show: 'askToggle',
      },
      {
        title: 'קובץ התקנה משופר',
        text: 'לקובץ ההתקנה יש אייקון משלו, ומתקין ישן מסרב להתקין מעל גרסה חדשה. עדכונים מתוך התוכנה עובדים כמו קודם.',
      },
    ],
  },
  '2.1.1': {
    en: [
      {
        summary:
          'A small fix release: the app is now called TTT Sub, and the Settings screen is clearer about the version and the update check.',
      },
      {
        title: 'New name: TTT Sub',
        text: 'The installed app, its shortcuts and the installer file are now called TTT Sub. Your settings and data stay exactly where they were.',
      },
      {
        title: 'Version always shown',
        text: 'Settings > About always shows the installed version.',
      },
      {
        title: 'Check for updates reacts at once',
        text: 'The button shows that it is checking right away. If the link to the window is missing, a message explains what to do instead of staying silent.',
      },
    ],
    he: [
      {
        summary:
          'גרסת תיקון קטנה: התוכנה נקראת עכשיו TTT Sub, ומסך ההגדרות ברור יותר לגבי הגרסה ובדיקת העדכונים.',
      },
      {
        title: 'שם חדש: TTT Sub',
        text: 'התוכנה המותקנת, הקיצורים וקובץ ההתקנה נקראים עכשיו TTT Sub. ההגדרות והנתונים שלך נשארים בדיוק במקום שהיו.',
      },
      {
        title: 'הגרסה תמיד מוצגת',
        text: 'בהגדרות > אודות תמיד מופיעה הגרסה המותקנת.',
      },
      {
        title: 'בדיקת עדכונים מגיבה מיד',
        text: 'הכפתור מראה מיד שהוא בודק. אם החיבור לחלון חסר, מופיעה הודעה שמסבירה מה לעשות במקום שתיקה.',
      },
    ],
  },
  '2.1.0': {
    en: [
      {
        summary:
          'This version makes the app smarter and cheaper to run: you can swap a subtitle that does not fit, you see the status from the tray, and fewer downloads are wasted from your quota.',
      },
      {
        title: 'Try another subtitle',
        text: 'When the sound check shows the subtitle comes from another version of the video, a button offers the next best subtitle. After it finishes, select the subtitle again in Stremio.',
      },
      {
        title: 'Tray shows the status',
        text: 'The tray icon gets a coloured dot and a tooltip with the current state and progress. A floating notice appears when a better subtitle is ready.',
      },
      {
        title: 'Faster and cheaper',
        text: 'Stremio asks twice for each video and plays only the first answer. The second request now joins the first job, so a subtitle is downloaded once and your daily quota is not wasted. The wait for a subtitle file is shortened to 8 seconds, before Stremio gives up. Switching to another source stops the old one from listening to its video.',
      },
      {
        title: 'More small improvements',
        text: 'Names of characters are kept consistent across episodes (a glossary), old data is cleaned after 90 days, and English subtitles are tried before Japanese ones.',
      },
    ],
    he: [
      {
        summary:
          'הגרסה הזו הופכת את התוכנה לחכמה וחסכונית יותר: אפשר להחליף כתובית שלא מתאימה, רואים את המצב מהמגש, ופחות הורדות מתבזבזות מהמכסה.',
      },
      {
        title: 'נסה כתובית אחרת',
        text: 'כשבדיקת הצליל מראה שהכתובית היא מגרסה אחרת של הסרט, כפתור מציע את הכתובית הבאה בתור. אחרי שהיא מוכנה, בוחרים את הכתובית שוב בסטרימיו.',
      },
      {
        title: 'המגש מציג את המצב',
        text: 'לאייקון במגש נוספת נקודה צבעונית והסבר קופץ עם המצב וההתקדמות. הודעה צפה מופיעה כשכתובית טובה יותר מוכנה.',
      },
      {
        title: 'מהיר וחסכוני יותר',
        text: 'סטרימיו מבקש פעמיים לכל סרטון ומנגן רק את התשובה הראשונה. הבקשה השנייה מצטרפת עכשיו לעבודה הראשונה, כך שכתובית יורדת פעם אחת והמכסה היומית לא מתבזבזת. ההמתנה לקובץ הכתובית קוצרה ל-8 שניות, לפני שסטרימיו מוותר. מעבר למקור אחר מפסיק את ההאזנה לסרטון הישן.',
      },
      {
        title: 'עוד שיפורים קטנים',
        text: 'שמות הדמויות נשמרים עקביים בין פרקים (מילון שמות), נתונים ישנים מנוקים אחרי 90 יום, וכתוביות באנגלית נבדקות לפני יפנית.',
      },
    ],
  },
  '2.0.2': {
    en: [
      {
        title: 'Quieter quota card',
        text: 'The low-quota warning shows once each time the app opens, with a small button to dismiss it. A small i icon explains that the count is only for this computer and is not synced with other devices.',
      },
      {
        title: 'Waiting for the video stops when you leave',
        text: 'If you leave the video while the app waits for its own subtitle, the wait ends instead of running to the end.',
      },
      'Chunks that kept some original lines are remembered, so a retry does not pay for the same lines again. The README is much shorter.',
    ],
    he: [
      {
        title: 'כרטיס מכסה פחות מציק',
        text: 'אזהרת המכסה הנמוכה מופיעה פעם אחת בכל פתיחה של האפליקציה, עם כפתור קטן לסגירה. אייקון i קטן מסביר שהמספר הוא של המחשב הזה בלבד ולא מסונכרן עם מכשירים אחרים.',
      },
      {
        title: 'ההמתנה לסרט נעצרת כשיוצאים ממנו',
        text: 'אם יוצאים מהסרט בזמן שהאפליקציה מחכה לכתובית שבתוכו, ההמתנה מסתיימת במקום להימשך עד הסוף.',
      },
      'קטעים ששמרו חלק מהשורות המקוריות נזכרים, כך שניסיון חוזר לא משלם שוב על אותן שורות. ה-README קצר בהרבה.',
    ],
  },
  '2.0.1': {
    en: [
      {
        title: 'Cleaner ready-made subtitles',
        text: 'Ready-made Hebrew subtitles get correct right-to-left punctuation, even ones stored in reverse order. The dashes at the start and end of lines and the music note symbols are removed.',
      },
      {
        title: 'Saves your OpenSubtitles quota',
        text: 'The app now waits for the check of the subtitle inside the video before downloading anything, so nothing is downloaded when the video already has one. Skip ends the wait.',
      },
      {
        title: 'My subtitles, simpler',
        text: 'Films get the same coloured square as series, with the title next to it. Each episode has its own X, and one button at the bottom deletes everything, or only the selected ones.',
      },
      {
        title: 'Fewer failed episodes',
        text: 'When the AI keeps skipping a few lines, the app retries with a stronger model, then line by line, and finally keeps the original text instead of failing the episode.',
      },
      'The sync-to-sound button only appears when the sound check found a problem.',
    ],
    he: [
      {
        title: 'כתוביות מוכנות נקיות יותר',
        text: 'כתוביות מוכנות בעברית מקבלות פיסוק תקין מימין לשמאל, גם כשהן שמורות בסדר הפוך. המקפים בתחילת השורה ובסופה וסימן ה-♪ מוסרים.',
      },
      {
        title: 'חוסך מהמכסה של OpenSubtitles',
        text: 'האפליקציה מחכה עכשיו לבדיקת הכתובית שבתוך הסרט לפני שהיא מורידה משהו, כך שלא יורד כלום כשכבר יש כתובית בסרט. "דלג" מסיים את ההמתנה.',
      },
      {
        title: 'הכתוביות שלי, פשוט יותר',
        text: 'לסרטים יש אותו ריבוע צבעוני כמו לסדרות, והשם לידו. לכל פרק יש X משלו, וכפתור אחד למטה מוחק הכל או רק את הנבחרות.',
      },
      {
        title: 'פחות פרקים שנכשלים',
        text: 'כשה-AI מדלג על כמה שורות, האפליקציה מנסה שוב עם מודל חזק יותר, אחר כך שורה אחר שורה, ולבסוף משאירה את הטקסט המקורי במקום להכשיל את הפרק.',
      },
      'כפתור הסנכרון לצליל מופיע רק כשבדיקת הצליל מצאה בעיה.',
    ],
  },
  '2.0.0': {
    en: [
      {
        title: 'Fully automatic',
        text: 'Request a subtitle and wait. If the AI is busy or its daily limit is used up, the app waits and continues by itself, and Windows tells you once when the subtitle is ready.',
      },
      {
        title: 'Better translation',
        text: 'A new prompt keeps male and female forms and names consistent, marks songs, and fixes lines that slid out of place.',
      },
      {
        title: 'Steadier progress and layout',
        text: 'The sound-check bar no longer jumps from a third to the end, and My subtitles fits narrow windows.',
      },
      {
        title: 'New look',
        text: 'Settings, My subtitles and the setup wizard now match the home screen. The connection checks are grouped into rows with a clear status for each service, and the SubDL key is optional and collapsed in setup.',
      },
      {
        title: 'Choose your model',
        text: 'Pick the translation model (Gemini, Claude, OpenAI). If a Gemini model is busy the app switches to another by itself, and names are written in Hebrew letters.',
      },
      {
        title: 'More reliable sources',
        text: 'If the OpenSubtitles quota is used up the app falls back to another source, two requests for the same file share one download, and the 1-second sync fix reaches the twin job too.',
      },
    ],
    he: [
      {
        title: 'אוטומטי לגמרי',
        text: 'מבקשים כתובית וממתינים. אם ה-AI עמוס או שהמכסה היומית נגמרה, האפליקציה ממתינה וממשיכה לבד, ו-Windows מודיע פעם אחת כשהכתובית מוכנה.',
      },
      {
        title: 'תרגום טוב יותר',
        text: 'הנחיה חדשה שומרת על לשון זכר ונקבה ועל שמות באופן עקבי, מסמנת שירים ומתקנת שורות שהוזזו ממקומן.',
      },
      {
        title: 'התקדמות והתאמה למסך',
        text: 'פס בדיקת הסאונד כבר לא קופץ משליש לסוף, והספרייה מתאימה את עצמה לחלונות צרים.',
      },
      {
        title: 'מראה חדש',
        text: 'ההגדרות, הכתוביות שלי והאשף תואמים עכשיו למסך הבית. בדיקות החיבור מסודרות בשורות עם סטטוס ברור לכל שירות, ומפתח SubDL אופציונלי וסגור באשף.',
      },
      {
        title: 'בוחרים מודל',
        text: 'אפשר לבחור את מודל התרגום (Gemini, Claude, OpenAI). אם מודל Gemini עמוס האפליקציה עוברת לאחר לבד, ושמות נכתבים באותיות עבריות.',
      },
      {
        title: 'מקורות יציבים יותר',
        text: 'כשמכסת OpenSubtitles נגמרת האפליקציה עוברת למקור אחר, שתי בקשות לאותו קובץ חולקות הורדה אחת, ותיקון הסנכרון של שנייה מגיע גם לבקשה התאומה.',
      },
    ],
  },
  '1.9.1': {
    en: [
      {
        title: 'Clear messages in Stremio',
        text: 'While the subtitle is being made, Stremio now shows "TTT Sub: Translating... when it is done, select the subtitle again". If it fails, it says that no subtitle was found or that something went wrong, and the reason is in the app.',
      },
      {
        title: 'Windows notifications',
        text: 'You get one notification when a subtitle you need to select again is ready, and one when a translation fails. If nothing changed, nothing pops up.',
      },
      {
        title: 'Easier status card',
        text: 'The buttons on the status card work directly, each subtitle shows where it came from, and the card now says plainly whether the timing was moved, was already right, or could not be checked.',
      },
    ],
    he: [
      {
        title: 'הודעות ברורות ב-Stremio',
        text: 'בזמן שהכתובית נוצרת, Stremio מציג עכשיו "TTT Sub: מתרגם... בסיום בחר שוב את הכתובית". אם נכשל, כתוב שלא נמצאה כתובית או שמשהו השתבש, והסיבה מופיעה באפליקציה.',
      },
      {
        title: 'התראות Windows',
        text: 'מקבלים התראה אחת כשכתובית שצריך לבחור שוב מוכנה, ואחת כשתרגום נכשל. אם שום דבר לא השתנה, לא קופצת הודעה.',
      },
      {
        title: 'כרטיס מצב נוח יותר',
        text: 'הכפתורים בכרטיס המצב עובדים ישירות, כל כתובית מראה מאיפה היא הגיעה, והכרטיס אומר בפשטות אם התזמון הוזז, היה תקין כבר, או שלא הצלחתי לבדוק אותו.',
      },
    ],
  },
  '1.9.0': {
    en: [
      {
        title: 'Choose the translation model',
        text: 'Settings, Translation model: pick the model your key uses (Google Gemini, Claude or OpenAI) from a short list of the models that work for translation, read with your own key. Press Refresh list to update it.',
      },
      {
        title: 'Switches model when it is busy (Gemini)',
        text: 'If the free Gemini model is overloaded, the app moves to the next model by itself and tells you on the main screen. You can turn this off in the same place.',
      },
      {
        title: 'Gentler on a busy AI service',
        text: 'While the provider is overloaded the app sends one request at a time, then speeds up again. This helps against "the AI did not answer in time" errors.',
      },
    ],
    he: [
      {
        title: 'בחירת מודל התרגום',
        text: 'בהגדרות, "מודל התרגום": בוחרים את המודל של המפתח שלך (Google Gemini, Claude או OpenAI) מתוך רשימה קצרה של המודלים שמתאימים לתרגום, שנקראת עם המפתח שלך. הכפתור "רענן רשימה" מעדכן אותה.',
      },
      {
        title: 'מעבר אוטומטי למודל אחר כשהוא עמוס (Gemini)',
        text: 'אם מודל ה-Gemini החינמי עמוס, התוכנה עוברת בעצמה למודל הבא ומודיעה במסך הראשי. אפשר לכבות את זה באותו מקום.',
      },
      {
        title: 'עדינה יותר כששירות ה-AI עמוס',
        text: 'כשהספק עמוס התוכנה שולחת בקשה אחת בכל פעם ומאיצה שוב כשהוא מתאושש. זה עוזר נגד השגיאה "ה-AI לא ענה בזמן".',
      },
    ],
  },
  '1.8.0': {
    en: [
      {
        title: 'New name: TTT Sub',
        text: 'The app and the add-on in Stremio are now called TTT Sub. In Stremio the add-on shows as TTT Sub · כתוביות AI. If the old name still shows there, remove the add-on and install it again.',
      },
      {
        title: 'More sources, in the order you choose',
        text: 'SubDL (with season packs) and Jimaku (Japanese, for anime) join OpenSubtitles. Every subtitle in My subtitles shows where it came from, and Developer settings (Settings, About) lets you order the sources and ask again from one source.',
      },
      {
        title: 'Start with Windows, pause, and time left',
        text: 'Settings, General (and the last step of the setup) can start the app with Windows, optionally minimized to the icon near the clock. The tray menu can pause and resume translating and shows the time until the subtitle is complete, sound check included.',
      },
      {
        title: 'Save a video with progress',
        text: 'Each subtitle in My subtitles has two buttons: Subtitles (SRT file) and Video, with a small menu for MKV or MP4 and its approximate size. Saving shows a progress bar with the time left, a cancel button, and a done row with Show in folder. Videos are saved to Downloads by default.',
      },
      {
        title: 'Cleaner subtitles',
        text: 'After translating, the app quietly checks each line, and a line that came back with a stray English word is translated once more on its own. Position tags such as {\\an8} are removed, and signs/songs tracks are skipped.',
      },
      {
        title: 'Translation starts at once; the sound check goes on in the background',
        text: 'The main screen shows how far the sound check is and whether it moved the subtitle. The progress bar no longer wobbles, and SubDL and Jimaku checks appear only when you saved a key for them.',
      },
      {
        title: 'Clearer screens',
        text: 'Timing labels have different colors and icons, a set key can be removed with a small x (it asks first), the password eye appears only when you type, and clickable things show a hand cursor.',
      },
    ],
    he: [
      {
        title: 'שם חדש: TTT Sub',
        text: 'האפליקציה והתוסף ב-Stremio נקראים עכשיו TTT Sub. ב-Stremio התוסף מופיע כ-TTT Sub · כתוביות AI. אם עדיין מופיע השם הישן, הסר את התוסף והתקן אותו מחדש.',
      },
      {
        title: 'עוד מקורות, בסדר שאתה בוחר',
        text: 'SubDL (כולל חבילות עונה) ו-Jimaku (יפנית, לאנימה) מצטרפים ל-OpenSubtitles. כל כתובית ב"הכתוביות שלי" מראה מאיפה הגיעה, וב"הגדרות מפתח" (הגדרות, אודות) אפשר לסדר את המקורות ולבקש שוב ממקור אחד.',
      },
      {
        title: 'הפעלה עם Windows, השהיה וזמן משוער',
        text: 'בהגדרות (כללי) ובשלב האחרון של האשף אפשר להפעיל את התוכנה עם Windows, אם רוצים גם ממוזערת לסמל ליד השעון. בתפריט הסמל אפשר להשהות ולהמשיך תרגום, ורואים את הזמן עד כתובית מלאה, כולל סנכרון הקול.',
      },
      {
        title: 'שמירת סרטון עם התקדמות',
        text: 'לכל כתובית ב"הכתוביות שלי" יש שני כפתורים: כתוביות (קובץ SRT) וסרטון, עם תפריט קטן ל-MKV או ל-MP4 וגודל משוער. השמירה מציגה פס התקדמות עם הזמן שנשאר, כפתור ביטול, ובסיום שורה עם הצג בתיקייה. סרטונים נשמרים כברירת מחדל בהורדות.',
      },
      {
        title: 'כתוביות נקיות יותר',
        text: 'אחרי התרגום התוכנה בודקת בשקט כל שורה, ושורה שחזרה עם מילה באנגלית שלא שייכת אליה מתורגמת שוב פעם אחת בנפרד. תגי מיקום כמו {\\an8} מוסרים, ומסלולי שלטים ושירים מדולגים.',
      },
      {
        title: 'התרגום מתחיל מיד, בדיקת הקול ממשיכה ברקע',
        text: 'המסך הראשי מראה כמה בדיקת הקול התקדמה והאם הכתובית הוזזה. פס ההתקדמות כבר לא רועד, ובדיקות SubDL ו-Jimaku מופיעות רק אם שמרת להן מפתח.',
      },
      {
        title: 'מסכים ברורים יותר',
        text: 'לתגיות התזמון יש צבעים ואייקונים שונים, אפשר להסיר מפתח שהוגדר עם איקס קטן (שואל קודם), העין בסיסמה מופיעה רק כשמקלידים, ולכל מה שלוחצים עליו יש סמן יד.',
      },
    ],
  },
  '1.7.0': {
    en: [
      {
        title: 'Save a video with the subtitle inside',
        text: 'In My subtitles, the new button saves a copy of the video (MKV) with the translated subtitle as an extra track, plus an SRT file next to it. If the video is on Stremio, it is taken from there; otherwise you pick the file. Picture and sound are copied with no loss of quality.',
      },
      {
        title: 'No more waiting on a stuck sound check',
        text: 'If the video does not send its sound for 45 seconds, the app goes on with the subtitle as it is. The Continue button also skips that step.',
      },
      {
        title: 'Cleaner subtitles and clearer window buttons',
        text: 'Translator credits and site adverts are removed from subtitles, and the window buttons are bigger.',
      },
    ],
    he: [
      {
        title: 'שמירת סרטון עם הכתובית בתוכו',
        text: 'ב"הכתוביות שלי" הכפתור החדש שומר עותק של הסרטון (MKV) עם הכתובית המתורגמת כרצועה נוספת, וגם קובץ SRT לידו. אם הסרטון ב-Stremio הוא נלקח משם, ואחרת בוחרים את הקובץ. התמונה והקול מועתקים בלי פגיעה באיכות.',
      },
      {
        title: 'לא מחכים יותר על בדיקת קול תקועה',
        text: 'אם הסרטון לא שולח שמע במשך 45 שניות, האפליקציה ממשיכה עם הכתובית כמו שהיא. גם כפתור "המשך תרגום" מדלג על השלב הזה.',
      },
      {
        title: 'כתוביות נקיות יותר וכפתורי חלון ברורים',
        text: 'קרדיט של מתרגמים ופרסומות אתרים מוסרים מהכתוביות, וכפתורי החלון גדולים יותר.',
      },
    ],
  },
  '1.6.0': {
    en: [
      {
        title: 'Timing that follows the sound',
        text: 'When the video has no subtitle of its own, the app listens to a few short parts of the audio and shifts or stretches the subtitle to match. If it is not sure, it leaves the subtitle as it is.',
      },
      {
        title: 'Exact subtitle from the video, even if it arrives late',
        text: 'The app waits up to 15 seconds for the subtitle inside the video. If it arrives later, it is translated in the background and replaces the shown one. You get a notice, then select the subtitle again in Stremio.',
      },
      {
        title: 'Continue translation button',
        text: 'If the AI gets stuck, the button nudges it or starts the job again.',
      },
      {
        title: 'Cleaner subtitles',
        text: 'Speaker names, sound notes and translator credits are removed before translation. You can turn this off in Settings.',
      },
      {
        title: 'New look and more',
        text: 'Wider two-column screen that fits any monitor, F11 for full screen, language picker with flags, target language on the main screen, a button that opens Stremio, and a Download SRT link for each subtitle in My subtitles.',
      },
    ],
    he: [
      {
        title: 'תזמון לפי הקול',
        text: 'כשאין לסרטון כתובית משלו, האפליקציה מאזינה לכמה קטעים קצרים מהשמע ומזיזה או מותחת את הכתובית שתתאים. אם היא לא בטוחה, היא משאירה את הכתובית כמו שהיא.',
      },
      {
        title: 'כתובית מדויקת מהסרטון, גם אם היא מגיעה באיחור',
        text: 'האפליקציה ממתינה עד 15 שניות לכתובית שבתוך הסרטון. אם היא מגיעה אחר כך, היא מתורגמת ברקע ומחליפה את המוצגת. תקבל הודעה, ואז תבחר שוב את הכתובית ב-Stremio.',
      },
      {
        title: 'כפתור "המשך תרגום"',
        text: 'אם ה-AI נתקע, הכפתור דוחף אותו או מתחיל את העבודה מחדש.',
      },
      {
        title: 'כתוביות נקיות יותר',
        text: 'שמות דוברים, הערות קול וקרדיט של מתרגמים מוסרים לפני התרגום. אפשר לכבות את זה בהגדרות.',
      },
      {
        title: 'מראה חדש ועוד',
        text: 'מסך רחב בשתי עמודות שמתאים לכל מסך, F11 למסך מלא, בחירת שפה עם דגלים, שפת יעד במסך הראשי, כפתור שפותח את Stremio וקישור "הורד SRT" לכל כתובית ב"הכתוביות שלי".',
      },
    ],
  },
  '1.5.1': {
    en: [
      {
        title: 'Skip button for slow steps',
        text: 'When a step takes too long (looking for a subtitle, listening to the video), a Skip button lets you move on to the next one instead of waiting.',
      },
      {
        title: 'Install link on the main screen',
        text: 'The Stremio install button and the add-on address with a Copy button now sit at the bottom of the main screen, so you no longer need to reopen the setup wizard.',
      },
      {
        title: 'Cancel and start again',
        text: 'A cancelled request can be started again after 20 seconds.',
      },
      {
        title: 'Better subtitle reading from the video',
        text: 'While a video is still loading, the app keeps trying to read its built-in subtitle for up to 2 minutes before it falls back to another source.',
      },
      {
        title: 'Test mode for developers',
        text: 'Under Advanced settings. Made-up subtitles and a pretend AI run through the real queue, without using your keys or download limits.',
      },
    ],
    he: [
      {
        title: 'כפתור "דלג" לשלבים איטיים',
        text: 'כששלב לוקח יותר מדי זמן (חיפוש כתובית, האזנה לסרטון), כפתור "דלג" מאפשר לעבור לשלב הבא במקום לחכות.',
      },
      {
        title: 'קישור ההתקנה במסך הראשי',
        text: 'כפתור ההתקנה ב-Stremio וכתובת התוסף עם כפתור "העתק" נמצאים עכשיו בתחתית המסך הראשי, ואין צורך לפתוח שוב את אשף ההגדרה.',
      },
      {
        title: 'ביטול והתחלה מחדש',
        text: 'בקשה שבוטלה אפשר להתחיל שוב אחרי 20 שניות.',
      },
      {
        title: 'קריאה טובה יותר של כתובית מתוך הסרטון',
        text: 'כל עוד הסרטון עדיין נטען, האפליקציה ממשיכה לנסות לקרוא את הכתובית המוטמעת בו עד 2 דקות לפני שהיא עוברת למקור אחר.',
      },
      {
        title: 'מצב בדיקות למפתחים',
        text: 'בהגדרות מתקדמות. כתוביות מומצאות ו-AI מדומה עוברים דרך התור האמיתי, בלי להשתמש במפתחות או במכסות ההורדה שלך.',
      },
    ],
  },
  '1.5.0': {
    en: [
      {
        title: 'Ask before translating (optional)',
        text: 'Settings > Translation > "Ask me before translating". When you pick an episode the app says Received and waits for you to press Translate. A queue on the main screen shows what is waiting or running, each with a Cancel button. Picking another episode replaces the waiting one.',
      },
      {
        title: 'Tidier settings',
        text: 'Settings are grouped into cards: Accounts and keys, Translation. Maintenance and Advanced settings are folded away until you open them.',
      },
      {
        title: 'Precise sync by speech (optional)',
        text: 'Under Advanced settings. The app listens to the video and puts every subtitle line exactly when it is said. Free, runs on your computer, one-time 87 MB download that you confirm. For videos played through Stremio that have no subtitle of their own.',
      },
      {
        title: 'Daily download meters',
        text: 'The main screen shows how many OpenSubtitles downloads you used today and how many are left.',
      },
      {
        title: 'Saves your quota',
        text: 'Subtitles are compared only when 30 or more downloads are left, and two identical requests from Stremio now share one translation instead of paying twice.',
      },
      {
        title: 'SubDL as a second source',
        text: 'Optional. Add a free SubDL key in the setup wizard or in Settings. It is used when OpenSubtitles has no subtitle or its daily downloads are used up.',
      },
      {
        title: 'Exact or estimated timing',
        text: 'In My subtitles, each subtitle says whether its timing came from the video itself (exact) or is an estimate.',
      },
      {
        title: 'New look and fixes',
        text: 'A new app icon and colours that match the app, a clearer update row, and a fix for the main screen showing 0% after a subtitle was already translated.',
      },
    ],
    he: [
      {
        title: 'לשאול לפני שמתרגמים (אופציונלי)',
        text: 'הגדרות > תרגום > "שאל אותי לפני שמתרגמים". כשבוחרים פרק, האפליקציה אומרת "התקבל" ומחכה ללחיצה על "תרגם". תור במסך הראשי מראה מה ממתין או רץ, ולכל אחד כפתור "בטל". בחירת פרק אחר מחליפה את זה שממתין.',
      },
      {
        title: 'הגדרות מסודרות',
        text: 'ההגדרות מקובצות בכרטיסים: חשבונות ומפתחות, תרגום. תחזוקה והגדרות מתקדמות סגורות עד שתפתח אותן.',
      },
      {
        title: 'סנכרון מדויק לפי הקול (אופציונלי)',
        text: 'בהגדרות מתקדמות. האפליקציה מקשיבה לסרטון ומציבה כל שורה בדיוק ברגע שהיא נאמרת. חינמי, רץ על המחשב שלך, הורדה חד-פעמית של 87 MB שאתה מאשר. לסרטונים שמנוגנים דרך Stremio ואין להם כתובית משלהם.',
      },
      {
        title: 'מדי הורדות יומיים',
        text: 'המסך הראשי מציג כמה הורדות מ-OpenSubtitles ניצלת היום וכמה נשארו.',
      },
      {
        title: 'חוסך מכסה',
        text: 'משווים כתוביות רק כשנשארו 30 הורדות ומעלה, ושתי בקשות זהות מ-Stremio חולקות עכשיו תרגום אחד במקום לשלם פעמיים.',
      },
      {
        title: 'SubDL כמקור שני',
        text: 'אופציונלי. הוסף מפתח SubDL חינמי באשף ההגדרה או בהגדרות. משתמשים בו כשב-OpenSubtitles אין כתובית או שההורדות להיום נגמרו.',
      },
      {
        title: 'תזמון מדויק או משוער',
        text: 'ב"הכתוביות שלי" כל כתובית אומרת אם התזמון שלה נלקח מהסרטון עצמו (מדויק) או שהוא הערכה.',
      },
      {
        title: 'מראה חדש ותיקונים',
        text: 'אייקון חדש וצבעים שמתאימים לאפליקציה, שורת עדכונים ברורה יותר, ותיקון: המסך הראשי הציג 0% אחרי שהכתובית כבר תורגמה.',
      },
    ],
  },
  '1.4.9': {
    en: [
      'Fixes "quota exceeded" errors that were really OpenSubtitles saying "too many requests at once": requests are now spaced out and retried, so jobs no longer fail for that.',
      'Saves your OpenSubtitles download quota: comparing several subtitles is skipped when few downloads are left today.',
      'The main screen now says where a subtitle is (waiting, checking the video, searching, translating) and why the last one failed.',
      'A stuck step can no longer block everything: every step has a time limit.',
      'New "Copy diagnostics" button in Settings: copy and send it to the author if something does not work (no keys, no subtitle text).',
      'The bell lists only the newest three versions; earlier ones are behind a "Show earlier versions" button.',
    ],
    he: [
      'תוקנו שגיאות "חרגת מהמכסה" שהיו בעצם OpenSubtitles שאומר "יותר מדי בקשות בבת אחת": הבקשות מרווחות עכשיו ונשלחות שוב, ולכן משימות כבר לא נכשלות בגלל זה.',
      'חיסכון במכסת ההורדות שלך מ-OpenSubtitles: השוואת כמה כתוביות מדולגת כשנשארו מעט הורדות להיום.',
      'המסך הראשי אומר עכשיו איפה הכתובית נמצאת (ממתינה, בודק את הסרטון, מחפש, מתרגם) ולמה האחרונה נכשלה.',
      'שלב תקוע כבר לא יכול לחסום הכול: לכל שלב יש הגבלת זמן.',
      'כפתור חדש בהגדרות: "העתק פרטי אבחון". אם משהו לא עובד, העתק ושלח ליוצר (בלי מפתחות ובלי טקסט כתוביות).',
      'הפעמון מציג רק את שלוש הגרסאות האחרונות; הקודמות מאחורי כפתור "הצג גרסאות קודמות".',
    ],
  },
  '1.4.8': {
    en: [
      'Fixes translations that stayed on "Translating..." with no line count. Looking for a subtitle inside the video or its torrent now has a 30-second limit, and the normal search takes over after that.',
      'The quick subtitle file in the torrent is tried before reading the video itself.',
      "A subtitle taken from OpenSubtitles is replaced by the video's own subtitle as soon as that is available, instead of being kept.",
      'New bell: messages and updates from the author, and the notes of every version, always in one place that does not disappear.',
      'Removed the - and + timing buttons from My subtitles: they did not take effect.',
    ],
    he: [
      'תוקנו תרגומים שנתקעו על "מתרגם..." בלי מספר שורות. לחיפוש כתובית בתוך הסרטון או בטורנט שלו יש עכשיו הגבלה של 30 שניות, ואחריה החיפוש הרגיל ממשיך.',
      'קובץ הכתוביות המהיר שבטורנט נבדק לפני קריאת הסרטון עצמו.',
      'כתובית שנלקחה מ-OpenSubtitles מוחלפת בכתובית של הסרטון עצמו ברגע שהיא זמינה, במקום להישמר.',
      'פעמון חדש: הודעות ועדכונים מהיוצר, ומה חדש בכל גרסה, תמיד במקום אחד ולא נעלם.',
      'הוסרו כפתורי ההזזה − ו-+ מ"הכתוביות שלי": הם לא עבדו.',
    ],
  },
  '1.4.7': {
    en: [
      'Exact subtitle timing for torrents: when the video file has a text subtitle track inside it, or the torrent ships a subtitle file for it, that one is used (no drift, no OpenSubtitles download).',
      'Videos without one still use OpenSubtitles, where the timing can be off. Use the new - and + buttons to fix a single episode.',
      'New "Use subtitles embedded in the video file" switch in Settings (on by default).',
      'Fine-tune timing per episode in My subtitles with − and + buttons (half a second each).',
    ],
    he: [
      'תזמון מדויק לטורנטים: כשבקובץ הווידאו יש מסלול כתוביות טקסט מובנה, או שהטורנט כולל קובץ כתוביות עבורו, משתמשים בו (בלי סטיות ובלי הורדה מ-OpenSubtitles).',
      'סרטונים בלי אחד כזה עדיין משתמשים ב-OpenSubtitles, ושם התזמון עלול להיות לא מדויק. אפשר לתקן פרק בודד עם כפתורי − ו-+.',
      'מתג חדש בהגדרות: "השתמש בכתוביות שמוטמעות בקובץ הווידאו" (פעיל כברירת מחדל).',
      'כוונון תזמון לכל פרק ב"הכתוביות שלי" עם כפתורי − ו-+ (חצי שנייה בכל לחיצה).',
    ],
  },
  '1.4.6': {
    en: [
      'Hebrew or English: choose the interface language in Settings. Everything follows it, including these notes and the tray menu.',
      'New "My subtitles" screen: see every translated subtitle by series, season and episode, and delete the ones you pick or all of them.',
      'The connection checks are now on the main screen.',
      'You can leave the setup wizard with Cancel when you opened it by mistake.',
      'Smarter source choice: when there is no exact file match, the subtitle whose timing most other candidates share is used, so fewer subtitles drift out of sync.',
    ],
    he: [
      'עברית או אנגלית: בחר את שפת הממשק בהגדרות. הכול עוקב אחריה, כולל ההערות האלה ותפריט המגש.',
      'מסך חדש "הכתוביות שלי": כל הכתוביות שתורגמו לפי סדרה, עונה ופרק, עם מחיקה של מה שתבחר או של הכול.',
      'בדיקות החיבור עברו למסך הראשי.',
      'אפשר לצאת מאשף ההגדרה עם "ביטול" אם נכנסת אליו בטעות.',
      'בחירת מקור חכמה יותר: כשאין התאמה מדויקת לקובץ, נבחרת הכתובית שהתזמון שלה משותף לרוב המועמדות, כך שפחות כתוביות יוצאות מסנכרון.',
    ],
  },
  '1.4.5': {
    en: [
      'New update button in the top bar: appears when an update is ready, one click installs it.',
      'Check for updates from Preferences at any time.',
      'Clear Translation Cache moved into Live status.',
      'Status messages now sit on their own line below the buttons.',
      'Cleaner, calmer look and a new app icon.',
    ],
    he: [
      'כפתור עדכון חדש בסרגל העליון: מופיע כשעדכון מוכן, ולחיצה אחת מתקינה אותו.',
      'אפשר לבדוק עדכונים בכל רגע מההגדרות.',
      'ניקוי מטמון התרגומים עבר אל מצב הפעילות.',
      'הודעות המצב מופיעות עכשיו בשורה נפרדת מתחת לכפתורים.',
      'מראה נקי ורגוע יותר ואייקון חדש לאפליקציה.',
    ],
  },
};

/**
 * What to show after startup, in the given language. `lastSeen` is the version stored the last
 * time the app ran (undefined on a fresh install, where there is nothing "new" to announce).
 */
export function pickWhatsNew(
  lastSeen: string | undefined,
  current: string,
  lang: NotesLang = 'en',
  notes: Record<string, Record<NotesLang, ReleaseNote[]>> = RELEASE_NOTES,
): WhatsNew | undefined {
  if (!lastSeen || lastSeen === current) return undefined;
  const entry = notes[current];
  const list = entry?.[lang] ?? entry?.en;
  return list && list.length > 0 ? { version: current, notes: list } : undefined;
}
