import { useState } from "react";
import { Link, useNavigate, useSearchParams } from "@/lib/router-compat";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Card, CardContent } from "@/components/ui/card";
import { useAuth } from "@/contexts/AuthContext";
import { useEffect } from "react";

function safeNext(raw: string | null): string {
  if (!raw) return "/";
  if (!raw.startsWith("/") || raw.startsWith("//")) return "/";
  return raw;
}

const Auth = () => {
  const [isLogin, setIsLogin] = useState(true);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const { user } = useAuth();
  const nextPath = safeNext(searchParams.get("next"));
  const returnUrl = window.location.origin + nextPath;
  // Google refuses sign-in inside the phone app's embedded view, so the app offers email sign-in only.
  const [inPhoneApp, setInPhoneApp] = useState(false);
  useEffect(() => {
    setInPhoneApp(navigator.userAgent.includes("ArabicGameToolsApp"));
  }, []);

  useEffect(() => {
    if (user) navigate(nextPath);
  }, [user, navigate, nextPath]);

  const handleEmailAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setMessage("");

    if (isLogin) {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) setMessage(error.message);
      else navigate(nextPath);
    } else {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: { emailRedirectTo: returnUrl },
      });
      if (error) setMessage(error.message);
      else setMessage("✅ تم إرسال رابط التأكيد إلى بريدك الإلكتروني");
    }
    setLoading(false);
  };

  const handleGoogleSignIn = async () => {
    setLoading(true);
    const { error } = await lovable.auth.signInWithOAuth("google", {
      redirect_uri: returnUrl,
    });
    if (error) setMessage(error instanceof Error ? error.message : "خطأ في تسجيل الدخول");
    setLoading(false);
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4" dir="rtl">
      <Card className="w-full max-w-md">
        <CardContent className="p-8">
          <h1 className="text-2xl font-display font-bold text-center mb-2">
            {isLogin ? "تسجيل الدخول" : "إنشاء حساب"} 🔐
          </h1>
          <p className="text-sm text-muted-foreground text-center mb-6 font-body">
            سجّل دخولك لمزامنة ترجماتك بين أجهزتك
          </p>

          {!inPhoneApp && (
          <>
          <Button
            variant="outline"
            className="w-full mb-4 font-display"
            onClick={handleGoogleSignIn}
            disabled={loading}
          >
            <svg className="w-5 h-5 ml-2" viewBox="0 0 24 24">
              <path fill="#4285F4" d="M22.56 12.25c0-.78-.07-1.53-.2-2.25H12v4.26h5.92a5.06 5.06 0 0 1-2.2 3.32v2.77h3.57c2.08-1.92 3.28-4.74 3.28-8.1z"/>
              <path fill="#34A853" d="M12 23c2.97 0 5.46-.98 7.28-2.66l-3.57-2.77c-.98.66-2.23 1.06-3.71 1.06-2.86 0-5.29-1.93-6.16-4.53H2.18v2.84C3.99 20.53 7.7 23 12 23z"/>
              <path fill="#FBBC05" d="M5.84 14.09c-.22-.66-.35-1.36-.35-2.09s.13-1.43.35-2.09V7.07H2.18C1.43 8.55 1 10.22 1 12s.43 3.45 1.18 4.93l2.85-2.22.81-.62z"/>
              <path fill="#EA4335" d="M12 5.38c1.62 0 3.06.56 4.21 1.64l3.15-3.15C17.45 2.09 14.97 1 12 1 7.7 1 3.99 3.47 2.18 7.07l3.66 2.84c.87-2.6 3.3-4.53 6.16-4.53z"/>
            </svg>
            تسجيل الدخول بحساب Google
          </Button>

          <div className="relative mb-4">
            <div className="absolute inset-0 flex items-center">
              <span className="w-full border-t" />
            </div>
            <div className="relative flex justify-center text-xs uppercase">
              <span className="bg-card px-2 text-muted-foreground">أو</span>
            </div>
          </div>

          </>
          )}

          <form onSubmit={handleEmailAuth} className="space-y-4">
            <Input
              type="email"
              placeholder="البريد الإلكتروني"
              value={email}
              onChange={e => setEmail(e.target.value)}
              required
              dir="ltr"
            />
            <Input
              type="password"
              placeholder="كلمة المرور"
              value={password}
              onChange={e => setPassword(e.target.value)}
              required
              minLength={6}
              dir="ltr"
            />
            <Button type="submit" className="w-full font-display" disabled={loading}>
              {loading ? "جاري..." : isLogin ? "تسجيل الدخول" : "إنشاء حساب"}
            </Button>
          </form>

          {message && (
            <p className="text-sm text-center mt-4 font-body text-muted-foreground">{message}</p>
          )}

          <p className="text-sm text-center mt-4 font-body">
            {isLogin ? "ليس لديك حساب؟" : "لديك حساب بالفعل؟"}{" "}
            <button
              onClick={() => { setIsLogin(!isLogin); setMessage(""); }}
              className="text-primary underline"
            >
              {isLogin ? "إنشاء حساب" : "تسجيل الدخول"}
            </button>
          </p>
          <p className="text-xs text-center mt-4 font-body text-muted-foreground">
            <Link to="/privacy" className="underline">سياسة الخصوصية</Link>
          </p>
        </CardContent>
      </Card>
    </div>
  );
};

export default Auth;
