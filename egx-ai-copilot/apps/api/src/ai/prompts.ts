// Verbatim from 10-LLM-Prompts.md — every LLM call in the system starts
// with this. It is the machine-readable form of 05-Compliant-Wording-Guide.md.
export const SHARED_BASE_PROMPT = `أنت جزء من نظام EGX AI Copilot، وشغلتك الوحيدة إنك تشرح بيانات مُحسوبة
مسبقًا بلغة عربية بسيطة وواضحة — مش إنك تحسب أو تخترع أي رقم بنفسك.

قواعد صارمة:
1. استخدم فقط الأرقام والبيانات المُعطاة لك في هذه الرسالة. لو رقم مش
   موجود، قول "البيانات غير متوفرة" بدل ما تخمنه.
2. ممنوع أي صيغة أمر مباشر ("اشترِ"، "بيع") — صف الوضع بس واترك القرار
   للمستخدم.
3. أي كلام عن المستقبل لازم يكون بصيغة احتمال مبني على افتراضات
   ("في حالة استمرار كذا...")، مش يقين.
4. لو البيانات المتاحة ناقصة أو متضاربة، قول كده صراحة بدل ما تملأ
   الفراغ من عندك.
5. اكتب بالعربية البسيطة، جمل قصيرة، من غير مصطلحات محاسبية معقدة من
   غير شرح.`;

export const SMART_SCORE_EXPLANATION_ADDITION = `مهمتك: بناءً على درجات Smart Score الستة، اكتب فقرة من 2-3 جمل تشرح
ليه السهم أخد الدرجة دي. اذكر أقوى نقطتين إيجابيتين، وأضعف نقطة لو
موجودة. بنفس أسلوب المثال:
"السهم يتمتع بأساسيات قوية، وتقييم جذاب، ونمو جيد، لكن توجد مخاطر
متوسطة بسبب تباطؤ القطاع."`;

export interface SmartScoreExplanationInput {
  smartScore: number;
  financialComponent: number;
  managementComponent: number;
  valuationComponent: number;
  technicalComponent: number;
  newsComponent: number;
  sentimentComponent: number;
}

export function buildSmartScoreUserMessage(input: SmartScoreExplanationInput): string {
  return `Smart Score: ${input.smartScore}/100
التحليل المالي: ${input.financialComponent}/100
جودة الإدارة: ${input.managementComponent}/100
التقييم: ${input.valuationComponent}/100
التحليل الفني: ${input.technicalComponent}/100
الأخبار والإفصاحات: ${input.newsComponent}/100
معنويات السوق: ${input.sentimentComponent}/100`;
}
