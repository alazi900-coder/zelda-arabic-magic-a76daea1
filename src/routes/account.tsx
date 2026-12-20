import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Link } from "@/lib/router-compat";
import { supabase } from "@/integrations/supabase/client";
import { useAuth } from "@/contexts/AuthContext";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";

const TITLE = "الحساب وحذفه — تعريب الألعاب";
const DESCRIPTION = "إدارة حسابك في موقع وتطبيق تعريب الألعاب، وحذفه مع كل ما حُفظ فيه.";

export const Route = createFileRoute("/account")({
  head: () => ({
    meta: [
      { title: TITLE },
      { name: "description", content: DESCRIPTION },
      { property: "og:title", content: TITLE },
      { property: "og:description", content: DESCRIPTION },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AccountPage,
});

function AccountPage() {
  const { user, session, loading, signOut } = useAuth();
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [deleted, setDeleted] = useState(false);

  const remove = async () => {
    if (!session) return;
    setBusy(true);
    setError("");
    try {
      const res = await fetch("/api/delete-account", {
        method: "POST",
        headers: { Authorization: `Bearer ${session.access_token}` },
      });
      if (!res.ok) throw new Error("delete failed");
      setDeleted(true);
      setOpen(false);
      // The account no longer exists, so only this device's session is left to clear.
      await supabase.auth.signOut({ scope: "local" });
    } catch {
      setError("تعذّر حذف الحساب الآن. حاول مرة أخرى.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <main className="min-h-screen bg-background px-4 py-10 text-foreground" dir="rtl">
      <div className="mx-auto max-w-xl space-y-6">
        <Link to="/" className="text-sm text-primary hover:underline">
          العودة إلى المكتبة
        </Link>
        <h1 className="font-display text-3xl font-bold">الحساب</h1>

        {deleted ? (
          <Card>
            <CardContent className="space-y-2 p-6">
              <h2 className="font-display text-xl font-bold">تم حذف حسابك</h2>
              <p className="font-body leading-8 text-muted-foreground">حُذف حسابك وكل ما كان محفوظاً فيه.</p>
            </CardContent>
          </Card>
        ) : loading ? null : user ? (
          <Card>
            <CardContent className="space-y-4 p-6">
              <div>
                <p className="text-sm text-muted-foreground">سجّلت الدخول باسم</p>
                <p className="break-all font-body-medium text-lg" dir="ltr">
                  {user.email}
                </p>
              </div>
              <div className="flex flex-wrap gap-3">
                <Button variant="outline" onClick={() => void signOut()}>
                  تسجيل الخروج
                </Button>
                <Button variant="destructive" onClick={() => setOpen(true)}>
                  حذف الحساب
                </Button>
              </div>
            </CardContent>
          </Card>
        ) : (
          <Card>
            <CardContent className="space-y-4 p-6">
              <p className="font-body leading-8 text-muted-foreground">
                سجّل الدخول لتدير حسابك أو تحذفه. استخدام الأدوات نفسها لا يحتاج حساباً.
              </p>
              <Button asChild>
                <Link to="/auth?next=/account">تسجيل الدخول</Link>
              </Button>
            </CardContent>
          </Card>
        )}

        <section className="space-y-3 font-body leading-8 text-muted-foreground">
          <h2 className="font-display text-xl font-bold text-foreground">حذف الحساب</h2>
          <p>
            لحذف حسابك في موقع أو تطبيق «تعريب الألعاب»: سجّل الدخول في هذه الصفحة، اضغط «حذف الحساب»، ثم أكّد. الحذف
            فوري ونهائي ولا يمكن التراجع عنه.
          </p>
          <p>يُحذف: حسابك (بريدك الإلكتروني وطريقة الدخول)، ومشاريع الترجمة المحفوظة في حسابك، وقواميسك.</p>
          <p>
            لا يُحذف: المشاريع المحفوظة محلياً على جهازك. تستطيع مسحها بحذف بيانات الموقع من إعدادات المتصفح، أو بحذف
            بيانات التطبيق من إعدادات الهاتف.
          </p>
          <p>
            <Link to="/privacy" className="text-primary underline">
              سياسة الخصوصية
            </Link>
          </p>
        </section>
      </div>

      <AlertDialog open={open} onOpenChange={(next) => !busy && setOpen(next)}>
        <AlertDialogContent dir="rtl">
          <AlertDialogHeader>
            <AlertDialogTitle>حذف الحساب نهائياً؟</AlertDialogTitle>
            <AlertDialogDescription>
              سيُحذف حسابك ومشاريع الترجمة والقواميس المحفوظة فيه. لا يمكن التراجع عن ذلك.
            </AlertDialogDescription>
          </AlertDialogHeader>
          {error ? <p className="text-sm text-destructive">{error}</p> : null}
          <AlertDialogFooter>
            <AlertDialogCancel disabled={busy}>إلغاء</AlertDialogCancel>
            <Button variant="destructive" onClick={() => void remove()} disabled={busy}>
              {busy ? "جاري الحذف..." : "نعم، احذف حسابي"}
            </Button>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </main>
  );
}
