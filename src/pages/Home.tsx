// بطاقة Kingdom Hearts تستخدم غلاف Final Mix الحقيقي بموضع علوي واضح، مع تدرّج داكن ثابت يحافظ على قراءة النص فوق الصورة على الهاتف.
import { useEffect, useState } from "react";
import { Link } from "@/lib/router-compat";
import { Sparkles, Activity } from "lucide-react";
import { APP_VERSION } from "@/lib/version";
import ChangelogCard from "@/components/ChangelogCard";
import CoverUploadButton from "@/components/CoverUploadButton";
import { readCovers } from "@/lib/game-covers";
import xc3Bg from "@/assets/covers/xc3-cover.jpg";
import risenBg from "@/assets/covers/risen-cover.jpg";
import metroidPrimeBg from "@/assets/covers/metroid-cover.jpg";
import mother3Bg from "@/assets/covers/mother3-cover.jpg";
import dragonSwordBg from "@/assets/dragonsword-hero-bg.jpg";
import pokemonBg from "@/assets/covers/pokemon-cover.jpg";

const games = [
  {
    title: "Crashlands",
    subtitle: "محرر نصوص Crashlands",
    desc: "يرفع ملف JSON القابل للتحرير، ويعرض الأصل الإنجليزي والترجمة العربية في المحرر مع فلاتر (قوائم، حوارات، مهام، عناصر، مخلوقات)، ثم يصدّر ملفاً آمناً جاهزاً للحقن داخل اللعبة.",
    link: "/crashlands",
    image: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='1600' height='900' viewBox='0 0 1600 900'%3E%3Cdefs%3E%3ClinearGradient id='c' x1='0' x2='1' y1='0' y2='1'%3E%3Cstop stop-color='%231c1206'/%3E%3Cstop offset='.55' stop-color='%233a2410'/%3E%3Cstop offset='1' stop-color='%23593a12'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='1600' height='900' fill='url(%23c)'/%3E%3Ccircle cx='1250' cy='220' r='150' fill='%23f2a33c' opacity='.28'/%3E%3Cpath d='M0 700l380-140 240 80 360-200 620 180v280H0z' fill='%230d0803' opacity='.75'/%3E%3Cpath d='M240 240l90-90 90 90-90 90z' fill='%23ffd98a' opacity='.55'/%3E%3C/svg%3E",
    formats: ["JSON", "Android", "APK"],
    cardClass: "border-[hsl(35,85%,50%)]/35 hover:border-[hsl(40,95%,65%)]/70",
    formatClass: "bg-[hsl(35,85%,50%)]/20 text-[hsl(40,95%,76%)] border-[hsl(35,85%,50%)]/35",
    subtitleClass: "text-[hsl(40,95%,76%)]",
    arrowClass: "text-[hsl(40,95%,76%)]",
  },
  {
    title: "9th Dawn Remake",
    subtitle: "محرر نصوص 9th Dawn Remake",
    desc: "يرفع ملف JSON القابل للتحرير، ويعرض الأصل الإنجليزي وأي ترجمة عربية موجودة مسبقاً في حقل الترجمة، مع فلاتر (حوار، مهام، عناصر وصناعة، مهارات وقتال، شخصيات وأماكن، لعبة الورق، قوائم ونظام)، ثم يصدّر ملفاً آمناً جاهزاً للحقن داخل اللعبة.",
    link: "/ninth-dawn-remake",
    image: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='1600' height='900' viewBox='0 0 1600 900'%3E%3Cdefs%3E%3ClinearGradient id='n' x1='0' x2='1' y1='0' y2='1'%3E%3Cstop stop-color='%230b1420'/%3E%3Cstop offset='.55' stop-color='%2314273a'/%3E%3Cstop offset='1' stop-color='%231f3a52'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='1600' height='900' fill='url(%23n)'/%3E%3Ccircle cx='1300' cy='180' r='120' fill='%23eaddb0' opacity='.35'/%3E%3Cpath d='M0 640l340-160 300 90 420-220 540 200v350H0z' fill='%23081018' opacity='.75'/%3E%3Cpath d='M220 300l70-140 70 140-70 60z' fill='%237fb8c9' opacity='.5'/%3E%3C/svg%3E",
    formats: ["JSON", "RPG"],
    cardClass: "border-[hsl(200,45%,45%)]/35 hover:border-[hsl(195,65%,65%)]/70",
    formatClass: "bg-[hsl(200,45%,45%)]/20 text-[hsl(195,65%,78%)] border-[hsl(200,45%,45%)]/35",
    subtitleClass: "text-[hsl(195,65%,78%)]",
    arrowClass: "text-[hsl(195,65%,78%)]",
  },
  {
    title: "Fran Bow",
    subtitle: "محرر نصوص Fran Bow",
    desc: "يرفع ملف JSON القابل للتحرير، ويعرض الأصل الإنجليزي وأي ترجمة عربية موجودة مسبقاً في حقل الترجمة، مع فلاتر (حوار وسرد، فحص الأشياء والتفاعل، النظام والحفظ، الواجهات والأزرار، الإعدادات، القائمة الرئيسية)، ثم يصدّر ملفاً آمناً جاهزاً للحقن داخل اللعبة.",
    link: "/fran-bow",
    image: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='1600' height='900' viewBox='0 0 1600 900'%3E%3Cdefs%3E%3ClinearGradient id='f' x1='0' x2='1' y1='0' y2='1'%3E%3Cstop stop-color='%23140a1a'/%3E%3Cstop offset='.55' stop-color='%232a1233'/%3E%3Cstop offset='1' stop-color='%233d1a4a'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='1600' height='900' fill='url(%23f)'/%3E%3Ccircle cx='1280' cy='200' r='140' fill='%23c98fe0' opacity='.22'/%3E%3Cpath d='M0 680l360-150 300 100 380-210 560 190v290H0z' fill='%230c0710' opacity='.75'/%3E%3Cpath d='M260 260l60-60 60 60-60 60z' fill='%23ff8fd0' opacity='.5'/%3E%3C/svg%3E",
    formats: ["JSON", "Android", "APK"],
    cardClass: "border-[hsl(280,45%,50%)]/35 hover:border-[hsl(285,65%,70%)]/70",
    formatClass: "bg-[hsl(280,45%,50%)]/20 text-[hsl(285,65%,80%)] border-[hsl(280,45%,50%)]/35",
    subtitleClass: "text-[hsl(285,65%,80%)]",
    arrowClass: "text-[hsl(285,65%,80%)]",
  },
  {
    title: "This War of Mine: Stories",
    subtitle: "محرر نصوص This War of Mine: Stories",
    desc: "يرفع ملف JSON الخاص باللعبة (7990 نصاً)، ويعرض الأصل الإنجليزي والترجمات الموجودة مع فلاتر (الحوارات، كلام الشخصيات، الشخصيات والسير، السجلات والراديو، الأماكن والزيارات، العناصر، الواجهة والقوائم). يحمي رموز المحرك ووسوم الجنس {mr|…} ويسمح بترجمة الكلمة التي بداخلها، ثم يصدّر الملف بنفس شكله.",
    link: "/twom-stories",
    image: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='1600' height='900' viewBox='0 0 1600 900'%3E%3Cdefs%3E%3ClinearGradient id='w' x1='0' x2='0' y1='0' y2='1'%3E%3Cstop stop-color='%23262320'/%3E%3Cstop offset='1' stop-color='%23100f0e'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='1600' height='900' fill='url(%23w)'/%3E%3Cpath d='M0 900V560l140-40v-120l90 30v-90l120 20v200l160-60v-160l110 40v220l170-40V380l130-50v240l150 20V420l120 30v200l110-30v330z' fill='%23070606' opacity='.9'/%3E%3Cpath d='M300 620h40v50h-40zM720 560h30v40h-30zM1180 600h40v40h-40z' fill='%23d9a441' opacity='.55'/%3E%3C/svg%3E",
    formats: ["JSON", "Unity"],
    cardClass: "border-[hsl(30,20%,45%)]/35 hover:border-[hsl(38,60%,60%)]/70",
    formatClass: "bg-[hsl(30,20%,45%)]/20 text-[hsl(38,60%,75%)] border-[hsl(30,20%,45%)]/35",
    subtitleClass: "text-[hsl(38,60%,75%)]",
    arrowClass: "text-[hsl(38,60%,75%)]",
  },
  {
    title: "GTA San Andreas",
    subtitle: "محرر نصوص GTA San Andreas",
    desc: "يرفع ملف JSON (17,165 نصاً)، ويعرض الأصل الإنجليزي والترجمة العربية مع فلاتر (أهداف المهام، حوارات المهام، المساعدة والأزرار، رسائل، أسماء وقوائم، الكازينو، مفاتيح داخلية)، ويحمي رموز ~s~ و~n~ و~1~ و~widget_...~ في الحفظ والفحص العميق وتحسين الترجمة بالذكاء الاصطناعي.",
    link: "/gta-sa",
    image: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='1600' height='900' viewBox='0 0 1600 900'%3E%3Cdefs%3E%3ClinearGradient id='s' x1='0' x2='0' y1='0' y2='1'%3E%3Cstop stop-color='%23f2a65a'/%3E%3Cstop offset='.55' stop-color='%23a8455a'/%3E%3Cstop offset='1' stop-color='%231a1020'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='1600' height='900' fill='url(%23s)'/%3E%3Ctext x='800' y='470' font-family='Impact,Arial Black,sans-serif' font-size='150' text-anchor='middle' fill='%23fff' opacity='.92'%3ESAN ANDREAS%3C/text%3E%3C/svg%3E",
    formats: ["JSON", "Android", "GXT"],
    cardClass: "border-[hsl(20,60%,50%)]/35 hover:border-[hsl(30,85%,65%)]/70",
    formatClass: "bg-[hsl(20,60%,50%)]/20 text-[hsl(30,85%,72%)] border-[hsl(20,60%,50%)]/35",
    subtitleClass: "text-[hsl(30,85%,72%)]",
    arrowClass: "text-[hsl(30,85%,72%)]",
  },
  {
    title: "Steins;Gate PSP",
    subtitle: "تعريب القوائم والحوارات",
    desc: "يفتح ISO الإنجليزي محلياً، يستخرج نصوص AFS/BIN إلى المحرر، يحمي وسوم المحرك ويحقن خطاً عربياً متصلاً، ثم يبني ISO معرّباً.",
    link: "/steins-gate-psp",
    image: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='1600' height='900'%3E%3Cdefs%3E%3CradialGradient id='g' cx='72%25' cy='30%25'%3E%3Cstop stop-color='%234a5275'/%3E%3Cstop offset='.5' stop-color='%23151b32'/%3E%3Cstop offset='1' stop-color='%2305060b'/%3E%3C/radialGradient%3E%3C/defs%3E%3Crect width='1600' height='900' fill='url(%23g)'/%3E%3Cg fill='none' stroke='%23e0d7be' opacity='.25'%3E%3Ccircle cx='390' cy='420' r='230' stroke-width='8'/%3E%3Ccircle cx='390' cy='420' r='150'/%3E%3Cpath d='M110 420h560M390 140v560M230 260l320 320M550 260L230 580'/%3E%3C/g%3E%3Cpath d='M1090 120l110 210-105 55-120-205z' fill='%23d9d2ba' opacity='.55'/%3E%3C/svg%3E",
    formats: ["ISO", "AFS / BIN", "PSP"],
    cardClass: "border-[hsl(230,45%,55%)]/35 hover:border-[hsl(42,70%,72%)]/70",
    formatClass: "bg-[hsl(230,45%,55%)]/20 text-[hsl(42,70%,80%)] border-[hsl(230,45%,55%)]/35",
    subtitleClass: "text-[hsl(42,70%,80%)]",
    arrowClass: "text-[hsl(42,70%,80%)]",
  },
  {
    title: "Pokémon Unbreakable Ties",
    subtitle: "نصوص RPG Maker XP",
    desc: "يفتح جدول اللغة الإنجليزي english.dat محلياً، ويعرض الرسائل المنظمة في المحرر مع حماية أوامر Pokémon Essentials. بناء ملف اللعبة مقفل حتى التحقق المستقل من إعادة كتابة Marshal.",
    link: "/pokemon-unbreakable-ties",
    image: pokemonBg,
    formats: ["english.dat", "RPG Maker XP", "READ/EDIT"],
    cardClass: "border-[hsl(48,80%,52%)]/35 hover:border-[hsl(48,90%,65%)]/70",
    formatClass: "bg-[hsl(48,80%,52%)]/20 text-[hsl(52,95%,76%)] border-[hsl(48,80%,52%)]/35",
    subtitleClass: "text-[hsl(52,95%,76%)]",
    arrowClass: "text-[hsl(52,95%,76%)]",
  },
  {
    title: "Grand Theft Auto IV",
    subtitle: "فاحص ملفات لغة GTA IV",
    desc: "يتحقق محلياً من بنية GXT وOXT: الجداول والمفاتيح وكتل النص، من دون تحرير أو بناء قبل فحص خط اللعبة وخريطة ترميز العربية.",
    link: "/gta-iv",
    image: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='1600' height='900' viewBox='0 0 1600 900'%3E%3Cdefs%3E%3ClinearGradient id='b' x1='0' x2='1' y1='0' y2='1'%3E%3Cstop stop-color='%23100e13'/%3E%3Cstop offset='.52' stop-color='%232b2330'/%3E%3Cstop offset='1' stop-color='%2375212f'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='1600' height='900' fill='url(%23b)'/%3E%3Cpath d='M0 670L420 510l215 97 355-260 610 216v337H0z' fill='%23090a0d' opacity='.72'/%3E%3Cpath d='M170 170h450v34H170zm0 70h310v24H170z' fill='%23f2d7b1' opacity='.84'/%3E%3C/svg%3E",
    formats: [".GXT", ".OXT", "GTA IV"],
    cardClass: "border-[hsl(350,55%,48%)]/35 hover:border-[hsl(25,80%,65%)]/70",
    formatClass: "bg-[hsl(350,55%,48%)]/20 text-[hsl(25,85%,74%)] border-[hsl(350,55%,48%)]/35",
    subtitleClass: "text-[hsl(25,85%,74%)]",
    arrowClass: "text-[hsl(25,85%,74%)]",
  },
  {
    title: "Fire Emblem 12",
    subtitle: "ترجمة روم Fire Emblem: Shin Monshou no Nazo (NDS)",
    desc: "يفتح ملف الروم (.nds) محلياً، يستخرج كل نصٍّ قابلٍ للترجمة، ويرسم الحروف العربية داخل خانات خطّ اللعبة غير المستخدمة. البناء يكتب نسخةً معرَّبة من الروم نفسه، بلا قيدٍ على طول الترجمة.",
    link: "/fire-emblem-12",
    image: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='1600' height='900' viewBox='0 0 1600 900'%3E%3Cdefs%3E%3ClinearGradient id='f' x1='0' x2='1' y1='0' y2='1'%3E%3Cstop stop-color='%23131b2e'/%3E%3Cstop offset='.55' stop-color='%23213257'/%3E%3Cstop offset='1' stop-color='%236b2a3a'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='1600' height='900' fill='url(%23f)'/%3E%3Cpath d='M800 120l340 620H460z' fill='%23f2d7b1' opacity='.14'/%3E%3Cpath d='M800 220l40 70-40 34-40-34z' fill='%23cbd8ff' opacity='.65'/%3E%3C/svg%3E",
    formats: [".NDS", "NitroFS", "DS"],
    cardClass: "border-[hsl(225,45%,45%)]/35 hover:border-[hsl(340,50%,60%)]/70",
    formatClass: "bg-[hsl(225,45%,45%)]/20 text-[hsl(220,80%,80%)] border-[hsl(225,45%,45%)]/35",
    subtitleClass: "text-[hsl(220,80%,80%)]",
    arrowClass: "text-[hsl(220,80%,80%)]",
  },
  {
    title: "Kingdom Hearts: Birth by Sleep",
    subtitle: "نصوص كينغدوم هارتس BBS",
    desc: "يفتح كل ملفات CTD دفعة واحدة أو من أرشيف ZIP، ويعرض نصوص كل ملف باسمه، ثم يبني ZIP واحداً بالملفات المعدّلة مع حفظ وسوم التحكم التقنية.",
    link: "/kingdom-hearts-bbs",
    image: "/manus-storage/kingdom-hearts-birth-by-sleep-final-mix-cover_66f0ca57.jpg",
    imageClass: "object-cover object-[50%_15%]",
    formats: [".CTD", "ZIP", "PSP"],
    cardClass: "border-[hsl(38,80%,52%)]/35 hover:border-[hsl(38,80%,60%)]/70",
    formatClass: "bg-[hsl(38,80%,52%)]/20 text-[hsl(42,95%,72%)] border-[hsl(38,80%,52%)]/35",
    subtitleClass: "text-[hsl(42,95%,72%)]",
    arrowClass: "text-[hsl(42,95%,72%)]",
  },
  {
    title: "LumenTale: Memories of Trey",
    subtitle: "جداول ترجمة Unity",
    desc: "يفتح حزمة اللغة الإنجليزية محلياً، ويحفظ اسم كل جدول ومعرّف m_Id كما هما، ويمنع حفظ أي ترجمة تغيّر الوسوم أو الرموز التقنية. تصدير Bundle غير مفعّل حتى التحقق المستقل من سلامة إعادة البناء.",
    link: "/lumentale",
    image: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='1600' height='900' viewBox='0 0 1600 900'%3E%3Cdefs%3E%3CradialGradient id='g' cx='76%25' cy='18%25'%3E%3Cstop stop-color='%23ffd69c'/%3E%3Cstop offset='.38' stop-color='%23885f83'/%3E%3Cstop offset='1' stop-color='%23171a36'/%3E%3C/radialGradient%3E%3C/defs%3E%3Crect width='1600' height='900' fill='url(%23g)'/%3E%3Cpath d='M0 700C260 600 420 790 700 665s390-240 900-110v345H0z' fill='%23102235' opacity='.8'/%3E%3Cpath d='M720 80l24 57 61 4-47 39 15 60-53-32-53 32 15-60-47-39 61-4z' fill='%23fff0c8' opacity='.82'/%3E%3C/svg%3E",
    formats: ["UnityFS", ".bundle", "30 TABLES"],
    cardClass: "border-[hsl(330,45%,58%)]/35 hover:border-[hsl(36,85%,70%)]/70",
    formatClass: "bg-[hsl(330,45%,58%)]/20 text-[hsl(36,90%,80%)] border-[hsl(330,45%,58%)]/35",
    subtitleClass: "text-[hsl(36,90%,80%)]",
    arrowClass: "text-[hsl(36,90%,80%)]",
  },
  {
    title: "Xenoblade Chronicles 3",
    subtitle: "عرّب زينوبليد كرونيكلز 3",
    desc: "استخراج النصوص من ملفات BDAT و MSBT ومعالجتها وربط الحروف العربية وعكس الاتجاه تلقائياً",
    link: "/xenoblade",
    image: xc3Bg,
    formats: ["BDAT", "MSBT"],
    cardClass: "border-[hsl(180,60%,50%)]/30 hover:border-[hsl(180,60%,50%)]/60",
    formatClass: "bg-[hsl(180,60%,50%)]/20 text-[hsl(180,80%,60%)] border-[hsl(180,60%,50%)]/30",
    subtitleClass: "text-[hsl(180,80%,60%)]",
    arrowClass: "text-[hsl(180,80%,60%)]",
  },
  {
    title: "Risen 1",
    subtitle: "عرّب رايزن 1",
    desc: "استخراج نصوص محرك Genome من ملف strings.p00 (المهام، الحوارات، الوثائق) وإعادة بناء الملف تلقائياً — دعم أولي",
    link: "/risen",
    image: risenBg,
    formats: ["strings.p00", "TAB0"],
    cardClass: "border-[hsl(100,35%,40%)]/30 hover:border-[hsl(100,35%,40%)]/60",
    formatClass: "bg-[hsl(100,35%,40%)]/20 text-[hsl(90,50%,60%)] border-[hsl(100,35%,40%)]/30",
    subtitleClass: "text-[hsl(90,50%,60%)]",
    arrowClass: "text-[hsl(90,50%,60%)]",
  },
  {
    title: "Mother 3",
    subtitle: "عرّب مذر 3",
    desc: "فكّ تشفير سكربت النسخة الإنجليزية 1.1 (GBA) مباشرة في المتصفح، تحرير الأسطر وإعادة بناء ROM معرّب — مع رقعة عكس اتجاه النص RTL",
    link: "/mother3",
    image: mother3Bg,
    formats: ["GBA", "Script"],
    cardClass: "border-[hsl(0,60%,45%)]/30 hover:border-[hsl(0,60%,45%)]/60",
    formatClass: "bg-[hsl(0,60%,45%)]/20 text-[hsl(0,70%,62%)] border-[hsl(0,60%,45%)]/30",
    subtitleClass: "text-[hsl(0,70%,62%)]",
    arrowClass: "text-[hsl(0,70%,62%)]",
  },
  {
    title: "DragonSword Awakening",
    subtitle: "عرّب دراغون سورد",
    desc: "يفتح حاوية Unreal‏ (.pak) ويستخرج جداول النصوص الأربعة — ٤٢ ألف سطر — ويعيد بناء الحاوية مترجمة. المحرّك يشكّل العربية ويعكس اتجاهها بنفسه، فلا تحتاج معالجة",
    link: "/dragonsword",
    image: dragonSwordBg,
    formats: [".pak", "UE4"],
    cardClass: "border-[hsl(200,60%,45%)]/30 hover:border-[hsl(200,60%,45%)]/60",
    formatClass: "bg-[hsl(200,60%,45%)]/20 text-[hsl(200,70%,62%)] border-[hsl(200,60%,45%)]/30",
    subtitleClass: "text-[hsl(200,70%,62%)]",
    arrowClass: "text-[hsl(200,70%,62%)]",
  },
  {
    title: "Metroid Prime Remastered",
    subtitle: "أداة خطوط ميترويد برايم ريماسترد",
    desc: "استخراج وعرض خطوط ملفات .pak (RFRM/TXTR/FONT) ورسم حروف عربية حقيقية بواسطة Canvas 2D وإدراجها في أطلس الخط، بالإضافة إلى أداة ترجمة نصوص MSBT الكاملة",
    link: "/metroid-prime",
    image: metroidPrimeBg,
    formats: [".pak", "FONT/TXTR"],
    cardClass: "border-[hsl(270,50%,55%)]/30 hover:border-[hsl(270,50%,55%)]/60",
    formatClass: "bg-[hsl(270,50%,55%)]/20 text-[hsl(270,70%,70%)] border-[hsl(270,50%,55%)]/30",
    subtitleClass: "text-[hsl(270,70%,70%)]",
    arrowClass: "text-[hsl(270,70%,70%)]",
  },
  {
    title: "Pokémon — الجيل الثالث",
    subtitle: "عرّب Ruby Destiny أو Emerald",
    desc: "يتعرّف على اللعبة من ترويسة الروم، ثمّ على كل سطر نصّ داخلها ويفتحه في المحرر، ويكتب الأشكال العربية في خانات لا تطبعها النسخة الإنجليزية، ثم يبني روم ‎.gba‎ معرّباً",
    link: "/pokemon",
    image: pokemonBg,
    formats: [".gba", "GBA ROM"],
    cardClass: "border-[hsl(0,72%,50%)]/30 hover:border-[hsl(0,72%,50%)]/60",
    formatClass: "bg-[hsl(0,72%,50%)]/20 text-[hsl(210,70%,55%)] border-[hsl(0,72%,50%)]/30",
    subtitleClass: "text-[hsl(210,70%,55%)]",
    arrowClass: "text-[hsl(210,70%,55%)]",
  },
  {
    title: "Pokémon Platinum",
    subtitle: "عرّب نصوص لعبة النينتندو DS",
    desc: "يفكّ أرشيف رسائل اللعبة المعمّى داخل الروم — ٤٤٬٨٦٠ سطراً في ٧٢٤ أرشيفاً — ويفتحها في المحرر، ثم يعيد بناء الأرشيف داخل ‎.nds‎ معرّباً. الخطّ وعكس الاتجاه ووصل الحروف في الروم أصلاً",
    link: "/platinum/text",
    image: pokemonBg,
    formats: [".nds", "NDS ROM"],
    cardClass: "border-[hsl(265,60%,50%)]/30 hover:border-[hsl(265,60%,50%)]/60",
    formatClass: "bg-[hsl(265,60%,50%)]/20 text-[hsl(265,70%,65%)] border-[hsl(265,60%,50%)]/30",
    subtitleClass: "text-[hsl(265,70%,65%)]",
    arrowClass: "text-[hsl(265,70%,65%)]",
  },
  {
    title: "Inazuma Eleven",
    subtitle: "عرّب لعبة كرة القدم على النينتندو DS",
    desc: "يقرأ حوارات القصة وقوائم النظام وأوصاف اللاعبين من أرشيفات الروم، ويحقن خطاً عربياً موصول الحروف في خطوط اللعبة الثلاثة، ثم يبني ‎.nds‎ معرّباً",
    link: "/inazuma",
    image: pokemonBg,
    formats: [".nds", "NDS ROM"],
    cardClass: "border-[hsl(200,80%,50%)]/30 hover:border-[hsl(200,80%,50%)]/60",
    formatClass: "bg-[hsl(200,80%,50%)]/20 text-[hsl(200,85%,62%)] border-[hsl(200,80%,50%)]/30",
    subtitleClass: "text-[hsl(200,85%,62%)]",
    arrowClass: "text-[hsl(200,85%,62%)]",
  },
  {
    title: "Golden Sun",
    subtitle: "عرّب لعبة الـGBA — خط عربي وكتابة من اليمين",
    desc: "ارفع الروم بعد تطبيق رقعة الخط وعكس الاتجاه عليه: تُفكّ نصوصه الـ١٠,٧٢٢ المضغوطة بطريقة Huffman إلى المحرر، ثم يُكتب النص المترجم في نفس الروم.",
    link: "/golden-sun",
    image: pokemonBg,
    formats: [".gba", "GBA ROM"],
    cardClass: "border-[hsl(35,80%,50%)]/30 hover:border-[hsl(35,80%,50%)]/60",
    formatClass: "bg-[hsl(35,80%,50%)]/20 text-[hsl(35,85%,62%)] border-[hsl(35,80%,50%)]/30",
    subtitleClass: "text-[hsl(35,85%,62%)]",
    arrowClass: "text-[hsl(35,85%,62%)]",
  },
  {
    title: "شعار عنوان Phantom Hourglass",
    subtitle: "ركّب شعاراً عربياً على شاشة العنوان",
    desc: "ارفع صورة الشعار الذي صممته (أي مقاس) ونسخة الروم — يُحوَّل تلقائياً لصيغة نسيج اللعبة (256×128، NARC مضغوط بLZ10) ويُركَّب في روم جديد. لا رسم هنا، فقط تحويل الصيغة.",
    link: "/ph-logo",
    image: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='1600' height='900' viewBox='0 0 1600 900'%3E%3Cdefs%3E%3ClinearGradient id='p' x1='0' x2='1' y1='0' y2='1'%3E%3Cstop stop-color='%230d1b2e'/%3E%3Cstop offset='.55' stop-color='%23163457'/%3E%3Cstop offset='1' stop-color='%236b1f24'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='1600' height='900' fill='url(%23p)'/%3E%3Cpath d='M660 260h280l-140 190z' fill='%23f2d7b1' opacity='.18'/%3E%3Cpath d='M660 640h280l-140-190z' fill='%23f2d7b1' opacity='.18'/%3E%3C/svg%3E",
    formats: [".NDS", "NARC", "LZ10"],
    cardClass: "border-[hsl(205,60%,45%)]/30 hover:border-[hsl(45,80%,55%)]/60",
    formatClass: "bg-[hsl(205,60%,45%)]/20 text-[hsl(45,90%,68%)] border-[hsl(205,60%,45%)]/30",
    subtitleClass: "text-[hsl(45,90%,68%)]",
    arrowClass: "text-[hsl(45,90%,68%)]",
  },
  {
    title: "تعريب حوارات Phantom Hourglass",
    subtitle: "ترجمة روم Phantom Hourglass (NDS)",
    desc: "يفتح ملف الروم (.nds) محلياً، يستخرج كل نصّ حوارٍ قابلٍ للترجمة من ملفات BMG (٣٢ ملفاً)، ويبني نسخةً معرَّبة منه. عرض الاتجاه الصحيح على الشاشة يعتمد على رقعة منفصلة بمعالج اللعبة لا تزال قيد التحقق.",
    link: "/ph-translate",
    image: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='1600' height='900' viewBox='0 0 1600 900'%3E%3Cdefs%3E%3ClinearGradient id='p' x1='0' x2='1' y1='0' y2='1'%3E%3Cstop stop-color='%230d1b2e'/%3E%3Cstop offset='.55' stop-color='%23163457'/%3E%3Cstop offset='1' stop-color='%236b1f24'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='1600' height='900' fill='url(%23p)'/%3E%3Cpath d='M660 260h280l-140 190z' fill='%23f2d7b1' opacity='.18'/%3E%3Cpath d='M660 640h280l-140-190z' fill='%23f2d7b1' opacity='.18'/%3E%3C/svg%3E",
    formats: [".NDS", "BMG", "DS"],
    cardClass: "border-[hsl(195,55%,42%)]/30 hover:border-[hsl(45,80%,55%)]/60",
    formatClass: "bg-[hsl(195,55%,42%)]/20 text-[hsl(45,85%,68%)] border-[hsl(195,55%,42%)]/30",
    subtitleClass: "text-[hsl(45,85%,68%)]",
    arrowClass: "text-[hsl(45,85%,68%)]",
  },
  {
    title: "شعار عنوان Majora's Mask 3D",
    subtitle: "استبدل حروف الشعار المجسّمة بلوحة عربية",
    desc: "شعار \"ZELDA\" هنا مجسّم ثلاثي الأبعاد فعلي لا نسيج مسطّح — تحذف الأداة حروفه الخمسة وتضيف لوحة مسطّحة جديدة بشعارك، داخل أرشيف .gar.lzs المستخرج من اللعبة.",
    link: "/majoras-mask-logo",
    image: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='1600' height='900' viewBox='0 0 1600 900'%3E%3Cdefs%3E%3ClinearGradient id='q' x1='0' x2='1' y1='0' y2='1'%3E%3Cstop stop-color='%23241033'/%3E%3Cstop offset='.5' stop-color='%234a1e5c'/%3E%3Cstop offset='1' stop-color='%237c2d12'/%3E%3C/linearGradient%3E%3C/defs%3E%3Crect width='1600' height='900' fill='url(%23q)'/%3E%3Ccircle cx='800' cy='430' r='180' fill='%23e8c15a' opacity='.15'/%3E%3Cpath d='M700 430l100-90 100 90-100 90z' fill='%23e8c15a' opacity='.2'/%3E%3C/svg%3E",
    formats: [".gar.lzs", "CMB", "GrezzoLZS"],
    cardClass: "border-[hsl(280,55%,45%)]/30 hover:border-[hsl(35,80%,55%)]/60",
    formatClass: "bg-[hsl(280,55%,45%)]/20 text-[hsl(35,85%,65%)] border-[hsl(280,55%,45%)]/30",
    subtitleClass: "text-[hsl(35,85%,65%)]",
    arrowClass: "text-[hsl(35,85%,65%)]",
  },
];

const Home = () => {
  const [covers, setCovers] = useState<Record<string, string>>(() => readCovers());

  useEffect(() => {
    const sync = () => setCovers(readCovers());
    window.addEventListener("game-covers-changed", sync);
    window.addEventListener("storage", sync);
    return () => {
      window.removeEventListener("game-covers-changed", sync);
      window.removeEventListener("storage", sync);
    };
  }, []);

  return (
    <div className="min-h-screen flex flex-col bg-background overflow-x-hidden max-w-[100vw]">
      {/* Header */}
      <header className="py-8 px-4 text-center">
        <div className="inline-flex items-center gap-2 mb-4 px-4 py-2 rounded-full bg-card border border-primary/30">
          <Sparkles className="w-4 h-4 text-primary" />
          <span className="text-sm text-primary font-display font-semibold">أداة تعريب الألعاب</span>
        </div>
        <h1 className="text-3xl md:text-5xl font-display font-black mb-3 leading-tight">
          عرّب{" "}
          <span className="text-transparent bg-clip-text bg-gradient-to-l from-primary to-[hsl(180,80%,60%)]">
            ألعابك المفضلة
          </span>
        </h1>
        <p className="text-muted-foreground max-w-md mx-auto">
          اختر اللعبة التي تريد تعريبها وابدأ فوراً
        </p>
      </header>

      {/* Game Cards */}
      <section className="flex-1 px-4 pb-8">
        <div className="max-w-4xl mx-auto grid gap-5">
          {games.map((game) => (
            <Link key={game.title} to={game.link} className="block group">
              <div className={`relative rounded-2xl overflow-hidden border transition-all duration-300 shadow-lg hover:shadow-2xl ${game.cardClass}`}>
                <CoverUploadButton coverKey={game.title} hasCustom={!!covers[game.title]} />
                {/* Background Image */}
                <div className="absolute inset-0">
                  <img
                    src={covers[game.title] || game.image}
                    alt={game.title}
                    className={`w-full h-full transition-transform duration-500 group-hover:scale-105 ${game.imageClass || "object-cover"}`}
                    loading="lazy"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-black/60 to-black/30" />
                </div>


                {/* Content */}
                <div className="relative z-10 p-5 md:p-8 min-h-[200px] md:min-h-[240px] flex flex-col justify-end">
                  {/* Formats */}
                  <div className="flex gap-2 mb-3 flex-wrap">
                    {game.formats.map((f) => (
                      <span
                        key={f}
                        className={`text-xs font-mono px-2 py-0.5 rounded border ${game.formatClass}`}
                      >
                        {f}
                      </span>
                    ))}
                  </div>

                  <h2 className="text-2xl md:text-3xl font-display font-black text-white mb-1 drop-shadow-lg">
                    {game.title}
                  </h2>
                  <p className={`text-lg font-display font-bold mb-2 ${game.subtitleClass}`}>
                    {game.subtitle}
                  </p>
                  <p className="text-sm text-white/70 max-w-lg leading-relaxed">
                    {game.desc}
                  </p>

                  {/* Arrow indicator */}
                  <div className={`mt-4 inline-flex items-center gap-2 text-sm font-bold ${game.arrowClass}`}>
                    <span>ابدأ التعريب</span>
                    <span className="transition-transform group-hover:-translate-x-1">←</span>
                  </div>
                </div>
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* آخر التحديثات */}
      <section className="max-w-3xl mx-auto px-4 pb-8">
        <ChangelogCard initialCount={1} />
      </section>


      {/* Footer */}
      <footer className="py-6 text-center text-sm text-muted-foreground border-t border-border">
        <div>أداة تعريب الألعاب — مشروع مفتوح المصدر 🇸🇦</div>
        <div className="mt-1 text-xs opacity-60">الإصدار {APP_VERSION}</div>
        <Link to="/pwa-status" className="inline-flex items-center gap-1.5 mt-2 text-xs text-primary hover:underline">
          <Activity className="w-3.5 h-3.5" /> حالة التطبيق والتحديثات
        </Link>
      </footer>
    </div>
  );
};

export default Home;
