import { Stack, useRouter } from "expo-router";
import { ScrollView, useWindowDimensions, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { Button } from "@/components/ui/Button";
import { Text } from "@/components/ui/Text";
import { READABLE_WIDTH } from "@/lib/layout";
import { space } from "@/lib/theme";

const POINTS = [
  {
    title: "التطبيق والموقع",
    body: "التطبيق يعرض أدوات موقع تعريب الألعاب نفسها، وحسابك وترجماتك المحفوظة مشتركة بينهما.",
  },
  {
    title: "على هاتفك",
    body: "يحفظ التطبيق على هاتفك قائمة آخر الألعاب التي فتحتها. الملفات الناتجة تُحفظ في المكان الذي تختاره.",
  },
  {
    title: "في حسابك",
    body: "إذا أنشأت حساباً نحفظ بريدك الإلكتروني ومشاريع الترجمة والقواميس التي تحفظها فيه. استخدام الأدوات لا يحتاج حساباً.",
  },
  {
    title: "الترجمة الآلية",
    body: "النصوص التي تطلب ترجمتها آلياً تُرسل إلى خدمة الترجمة التي تختارها.",
  },
  {
    title: "حذف الحساب",
    body: "تستطيع حذف حسابك وكل ما حُفظ فيه في أي وقت. الحذف فوري ونهائي.",
  },
];

export default function PrivacyScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const column = Math.min(width, READABLE_WIDTH) - space.margin * 2;
  const openPage = (path: string, title: string) => router.push({ pathname: "/workspace", params: { path, title } });

  return (
    <ScrollView
      style={{ flex: 1, direction: "rtl" }}
      contentContainerStyle={{ alignItems: "center", paddingTop: space.stack, paddingBottom: insets.bottom + space.group }}
    >
      <Stack.Screen options={{ title: "الخصوصية" }} />
      <View style={{ width: column }} className="gap-inset">
        {POINTS.map((point) => (
          <View key={point.title} className="gap-inline">
            <Text variant="subtitle" className="leading-8">
              {point.title}
            </Text>
            <Text className="text-[17px] leading-7 text-muted-foreground">{point.body}</Text>
          </View>
        ))}
        <Button className="mt-stack min-h-[52px]" onPress={() => openPage("/privacy", "سياسة الخصوصية")}>
          سياسة الخصوصية الكاملة
        </Button>
        <Button variant="tinted" className="min-h-[52px]" onPress={() => openPage("/account", "الحساب")}>
          إدارة الحساب أو حذفه
        </Button>
      </View>
    </ScrollView>
  );
}
