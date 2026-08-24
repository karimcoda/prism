const ARABIC_DAYS = ["الأحد", "الاثنين", "الثلاثاء", "الأربعاء", "الخميس", "الجمعة", "السبت"];

export function arabicGreeting(now = new Date()): string {
  const hour = now.getHours();
  const timeGreeting = hour < 12 ? "صباح الخير" : hour < 18 ? "مساء الخير" : "مساء الخير";
  return `${timeGreeting} — ${ARABIC_DAYS[now.getDay()]}`;
}
