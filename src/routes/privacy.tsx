import type { ReactNode } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Link } from "@/lib/router-compat";

const TITLE = "سياسة الخصوصية — تعريب الألعاب";
const DESCRIPTION = "ما يحفظه موقع وتطبيق تعريب الألعاب عنك، ومن يستلمه، وكيف تحذف حسابك.";
// The contact section appears once the owner's contact address is set here.
const CONTACT_EMAIL: string = "alazi.900@gmail.com";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "article" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: PrivacyPage,
});

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="font-display text-xl font-bold">{title}</h2>
      <div className="space-y-3 font-body leading-8 text-muted-foreground">{children}</div>
    </section>
  );
}

function PrivacyPage() {
  return (
    <main className="min-h-screen bg-background px-4 py-10 text-foreground" dir="rtl">
      <article className="mx-auto max-w-2xl space-y-8">
        <header className="space-y-3">
          <Link to="/" className="text-sm text-primary hover:underline">
            العودة إلى المكتبة
          </Link>
          <h1 className="font-display text-3xl font-bold">سياسة الخصوصية</h1>
          <p className="font-body leading-8 text-muted-foreground">
            تشرح هذه الصفحة ما يحفظه موقع «تعريب الألعاب» وتطبيق أندرويد «تعريب الألعاب» عنك، ومن يستلمه. التطبيق يعرض
            صفحات الموقع نفسها، فكل ما يرد هنا ينطبق عليهما معاً.
          </p>
          <p className="text-sm text-muted-foreground">آخر تحديث: 20 ديسمبر 2026</p>
        </header>

        <Section title="الحساب">
          <p>
            استخدام الأدوات لا يحتاج حساباً. إذا أنشأت حساباً لمزامنة ترجماتك، نحفظ بريدك الإلكتروني وكلمة المرور التي
            تختارها. وإذا سجّلت الدخول بحساب Google، نستلم من Google بريدك الإلكتروني وبيانات ملفك الأساسية.
          </p>
          <p>تبقى جلسة تسجيل الدخول محفوظة في متصفحك أو في التطبيق حتى تسجّل الخروج.</p>
        </Section>

        <Section title="ما نحفظه في حسابك">
          <p>
            مشاريع الترجمة التي تحفظها في حسابك (اسم المشروع والنصوص المترجمة وعددها) والقواميس التي تحفظها (الاسم
            والمحتوى). تُحفظ في قاعدة بيانات الموقع لدى Lovable Cloud، ولا يصل إليها غير حسابك.
          </p>
        </Section>

        <Section title="ما يبقى على جهازك">
          <p>
            مشاريعك الحالية وإعدادات الأدوات تُحفظ في تخزين المتصفح على جهازك ولا تُرسل إلينا. تطبيق أندرويد يحفظ على
            هاتفك أيضاً قائمة آخر الألعاب التي فتحتها، والملفات الناتجة تُحفظ في المكان الذي تختاره.
          </p>
        </Section>

        <Section title="ملفات الألعاب">
          <p>
            معظم الأدوات تعالج ملفاتك داخل متصفحك. بعض الأدوات ترسل الملف إلى خادمنا لاستخراج نصوصه أو لبناء الملف
            النهائي، ثم تعيده إليك، ولا نخزّنه.
          </p>
        </Section>

        <Section title="الترجمة الآلية">
          <p>
            عندما تطلب ترجمة آلية أو مراجعة، تُرسل النصوص التي اخترتها إلى خدمة الترجمة التي تختارها، وهي تعالجها وفق
            سياستها: Lovable AI، Google (Gemini وGoogle Translate)، DeepSeek، Cerebras، GMI Cloud، CodeCraft،
            TokenRouter، MyMemory، والبريهي.
          </p>
        </Section>

        <Section title="إحصاءات الزيارات">
          <p>
            نستخدم إحصاءات الزيارات من Lovable. هي لا تستخدم ملفات تعريف الارتباط، ولا تحفظ شيئاً على جهازك، ولا تحتفظ
            بعناوين IP، ولا تتعرّف على هوية الزائر. Lovable تجمع هذه البيانات لنا، و
            <a href="https://lovable.dev/privacy" target="_blank" rel="noreferrer" className="text-primary underline">
              سياسة خصوصية Lovable
            </a>{" "}
            توضّح كيف تتعامل معها.
          </p>
          <p>
            ما تسجّله: الصفحات التي تزورها، ومن أين أتيت، وبلدك، ومتصفحك، ونظام التشغيل، ونوع الجهاز، ومدة بقائك، وسرعة
            تحميل الصفحات، والأخطاء، والأزرار والروابط التي تنقرها. تُحفظ البيانات التفصيلية 90 يوماً، والملخصات اليومية
            سنة.
          </p>
          <p>
            نسجّل النقرات والإجراءات الأخرى لكل زائر، إلا إذا أرسل متصفحك إشارة Global Privacy Control. ونحسب إحصاءات
            الزيارة الأساسية لكل زائر: الصفحات التي يزورها، والوقت في الصفحة، وسرعة الصفحة، والأخطاء. هذا لا يستخدم
            ملفات تعريف الارتباط ولا يحدّد هويتك.
          </p>
        </Section>

        <Section title="ملفات تعريف الارتباط">
          <p>
            يضع مزوّد الاستضافة ملف تعريف ارتباط واحداً ضرورياً. وظيفته أن تأتي كل صفحة تفتحها من النسخة نفسها من
            الموقع. لا يحمل أي معلومات عنك وتنتهي صلاحيته خلال 7 أيام.
          </p>
        </Section>

        <Section title="الخطوط">
          <p>يحمّل الموقع خطوطه من Google Fonts، فيتصل متصفحك بخوادم Google ويصلها عنوان IP الخاص بك.</p>
        </Section>

        <Section title="حذف حسابك">
          <p>
            يمكنك حذف حسابك وكل ما حُفظ فيه في أي وقت من{" "}
            <Link to="/account" className="text-primary underline">
              صفحة الحساب
            </Link>
            . الحذف فوري ونهائي.
          </p>
        </Section>

        {CONTACT_EMAIL ? (
          <Section title="التواصل">
            <p>
              لأي سؤال عن خصوصيتك راسلنا على{" "}
              <a href={`mailto:${CONTACT_EMAIL}`} className="text-primary underline" dir="ltr">
                {CONTACT_EMAIL}
              </a>
              .
            </p>
          </Section>
        ) : null}
      </article>
    </main>
  );
}
