import { useEffect, useState, type FormEvent } from "react";
import { Link } from "react-router-dom";
import { AlertCircle, CheckCircle2, Loader2, Lock } from "lucide-react";
import { Button } from "../components/ui/button";
import { Card } from "../components/ui/card";
import logo from "../../assets/xokly-logo.jpg";

// Liga de un solo uso que manda el Main Dash. La atiende XOKLY-SUPER-ADMIN-API (rewrite en vercel.json).
const URL_ACTIVATE = "/api/accounts/activate";

type Info = { storeName: string; email: string };

async function post<T>(body: object): Promise<T> {
  let res: Response;
  try {
    res = await fetch(URL_ACTIVATE, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
  } catch {
    throw new Error("No hay conexión. Revisa tu internet e intenta de nuevo.");
  }
  const data = await res.json().catch(() => null);
  if (!res.ok || !data) throw new Error(data?.message ?? "No pudimos abrir tu liga. Intenta de nuevo en un momento.");
  return data as T;
}

export default function ActivateAccount() {
  // El token viene después del "#": así no llega a los logs del servidor
  const [token] = useState(() => new URLSearchParams(window.location.hash.slice(1)).get("token") ?? "");
  const [info, setInfo] = useState<Info | null>(null);
  const [linkError, setLinkError] = useState<string | null>(null);
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState(false);

  useEffect(() => {
    if (!token) {
      setLinkError("La liga está incompleta. Ábrela otra vez desde tu correo.");
      return;
    }
    let alive = true;
    post<Info>({ token })
      .then((i) => alive && setInfo(i))
      .catch((e: Error) => alive && setLinkError(e.message));
    return () => {
      alive = false;
    };
  }, [token]);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (password.length < 8) return setError("La contraseña debe tener al menos 8 caracteres.");
    if (password !== confirm) return setError("Las contraseñas no coinciden.");
    setError(null);
    setSaving(true);
    try {
      await post({ token, password });
      window.history.replaceState(null, "", window.location.pathname);
      setDone(true);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setSaving(false);
    }
  };

  const input =
    "w-full pl-10 pr-4 py-2.5 border border-gray-300 rounded-lg focus:ring-2 focus:ring-blue-500 focus:border-blue-500 disabled:bg-gray-100";

  return (
    <div className="min-h-screen flex items-center justify-center bg-gradient-to-br from-gray-50 to-gray-100 p-4">
      <Card className="w-full max-w-md p-8 shadow-xl">
        <img src={logo} alt="Xokly" className="w-24 h-24 object-contain mx-auto" />

        {linkError ? (
          <div className="text-center space-y-3" role="alert">
            <AlertCircle className="w-10 h-10 text-red-600 mx-auto" />
            <h1 className="text-xl font-bold text-gray-900">No pudimos abrir tu liga</h1>
            <p className="text-sm text-gray-600">{linkError}</p>
          </div>
        ) : done ? (
          <div className="text-center space-y-4">
            <CheckCircle2 className="w-10 h-10 text-green-600 mx-auto" />
            <h1 className="text-xl font-bold text-gray-900">Tu contraseña está lista</h1>
            <p className="text-sm text-gray-600">Entra con {info?.email} y la contraseña que acabas de crear.</p>
            <Button asChild className="w-full" size="lg">
              <Link to="/login">Ir a iniciar sesión</Link>
            </Button>
          </div>
        ) : !info ? (
          <div className="flex justify-center py-8">
            <Loader2 className="w-6 h-6 animate-spin text-gray-500" aria-label="Cargando" />
          </div>
        ) : (
          <form onSubmit={submit} className="space-y-5">
            <div className="text-center">
              <h1 className="text-2xl font-bold text-gray-900">Crea tu contraseña</h1>
              <p className="text-sm text-gray-600 mt-2">
                Para entrar a <b>{info.storeName}</b> con {info.email}
              </p>
            </div>
            {/* Para que el navegador guarde la contraseña con el correo correcto */}
            <input type="email" value={info.email} readOnly hidden autoComplete="username" />
            {[
              { id: "password", label: "Contraseña (mínimo 8 caracteres)", value: password, set: setPassword },
              { id: "confirm", label: "Repite tu contraseña", value: confirm, set: setConfirm },
            ].map((f) => (
              <div key={f.id} className="space-y-2">
                <label htmlFor={f.id} className="block text-sm font-medium text-gray-700">{f.label}</label>
                <div className="relative">
                  <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-gray-400" />
                  <input
                    id={f.id}
                    type="password"
                    value={f.value}
                    onChange={(e) => f.set(e.target.value)}
                    disabled={saving}
                    autoComplete="new-password"
                    className={input}
                  />
                </div>
              </div>
            ))}
            {error && (
              <p role="alert" className="p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">{error}</p>
            )}
            <Button type="submit" disabled={saving} className="w-full" size="lg">
              {saving && <Loader2 className="w-5 h-5 mr-2 animate-spin" />}
              Crear contraseña
            </Button>
          </form>
        )}
      </Card>
    </div>
  );
}
