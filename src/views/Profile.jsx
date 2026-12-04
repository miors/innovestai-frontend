import { useState } from "react";
import { Header } from "../components/Header";
import { useAuth } from "../context/AuthContext";
import { hasPasswordSymbol } from "../helper/password";

export const Profile = () => {
  const { user, updatePassword } = useAuth();
  const hasEmailPassword = user?.app_metadata?.providers?.includes("email");
  const passwordAction = hasEmailPassword
    ? "Change password"
    : "Set an InnovestAI password";

  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const handlePasswordChange = async (event) => {
    event.preventDefault();
    setError("");
    setMessage("");

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    if (!hasPasswordSymbol(password)) {
      setError("Password must contain at least one symbol: ! @ # $ % ^ & *");
      return;
    }

    setSaving(true);
    try {
      await updatePassword(password);
      setPassword("");
      setConfirmPassword("");
      setMessage("Password updated successfully.");
    } catch (err) {
      setError(err.message || "Failed to update password.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="min-h-screen p-4">
      <Header />
      <main className="mx-auto max-w-5xl">
        <h2 className="mb-4 text-2xl font-bold">Profile</h2>

        <section className="rounded-lg bg-slate-800 p-4">
          <h3 className="font-semibold">Account details</h3>
          <p className="mt-2 text-sm text-slate-400">Email: {user.email}</p>
        </section>

        <section className="mt-4 rounded-lg bg-slate-800 p-4">
          <h3 className="font-semibold">{passwordAction}</h3>

          <p className="mt-1 text-sm text-slate-400">
            This password is for InnovestAI only; it does not change your Google
            password.
          </p>

          <form
            onSubmit={handlePasswordChange}
            className="mt-3 max-w-sm space-y-3"
          >
            <div>
              <label htmlFor="new-password" className="mb-1 block text-sm">
                New password
              </label>
              <input
                id="new-password"
                type="password"
                autoComplete="new-password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
                minLength={6}
                required
                className="w-full rounded bg-slate-700 px-3 py-2"
              />
              <p className="mt-1 text-xs text-slate-400">
                At least 6 characters and one symbol: ! @ # $ % ^ & *
              </p>
            </div>

            <div>
              <label htmlFor="confirm-password" className="mb-1 block text-sm">
                Confirm new password
              </label>
              <input
                id="confirm-password"
                type="password"
                autoComplete="new-password"
                value={confirmPassword}
                onChange={(event) => setConfirmPassword(event.target.value)}
                minLength={6}
                required
                className="w-full rounded bg-slate-700 px-3 py-2"
              />
            </div>

            {error && (
              <p role="alert" className="text-sm text-red-400">
                {error}
              </p>
            )}
            {message && (
              <p role="status" className="text-sm text-green-400">
                {message}
              </p>
            )}

            <button
              type="submit"
              disabled={saving}
              className="rounded bg-blue-600 px-4 py-2 hover:bg-blue-500 disabled:opacity-50"
            >
              {saving ? "Saving..." : passwordAction}
            </button>
          </form>
        </section>
      </main>
    </div>
  );
};
