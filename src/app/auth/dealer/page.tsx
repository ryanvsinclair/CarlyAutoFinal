"use client";

import { useState } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ArrowLeft } from "lucide-react";
import Link from "next/link";

export default function DealerAuthPage() {
  const { login } = useAuth();
  const router = useRouter();
  const [mode, setMode] = useState<'select' | 'signin' | 'apply'>('select');
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const handleSignIn = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      // Login function now handles role-aware redirect
      await login(email, password, "dealer");
    } catch (err) {
      setError("Invalid credentials. If you don't have an account, please submit a dealership application.");
      setLoading(false);
    }
  };

  const handleBack = () => {
    if (mode === 'select') {
      router.push('/explore');
    } else {
      setMode('select');
      setEmail("");
      setPassword("");
      setError("");
    }
  };

  return (
    <div className="min-h-screen flex items-center justify-center px-4">
      <div className="w-full max-w-md">
        {/* Back Button */}
        <button
          onClick={handleBack}
          className="mb-8 flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          <span className="text-sm">{mode === 'select' ? 'Back to browsing' : 'Back'}</span>
        </button>

        <div className="bg-card rounded-2xl border border-border p-8 space-y-6">
          {/* Mode Selection */}
          {mode === 'select' && (
            <>
              <div className="text-center space-y-2">
                <h1 className="text-3xl font-light tracking-tight">Dealer Access</h1>
                <p className="text-muted-foreground">
                  Choose how you'd like to continue
                </p>
              </div>

              <div className="space-y-3">
                <Button
                  onClick={() => setMode('signin')}
                  className="w-full h-16 rounded-xl text-left justify-start"
                  style={{
                    background: 'linear-gradient(135deg, hsl(var(--accent-primary)), hsl(var(--accent-secondary)))',
                    color: 'hsl(var(--foreground))'
                  }}
                >
                  <div>
                    <div className="font-semibold">Dealer Sign In</div>
                    <div className="text-xs opacity-90">I have an approved dealer account</div>
                  </div>
                </Button>

                <Button
                  onClick={() => setMode('apply')}
                  variant="outline"
                  className="w-full h-16 rounded-xl text-left justify-start"
                >
                  <div>
                    <div className="font-semibold">Dealership Sign-Up Request</div>
                    <div className="text-xs text-muted-foreground">Apply for dealer access</div>
                  </div>
                </Button>
              </div>

              <div className="text-center text-xs text-muted-foreground">
                <Link href="/auth/buyer" className="text-accent hover:underline">
                  Looking for a vehicle? Sign in as a buyer
                </Link>
              </div>
            </>
          )}

          {/* Dealer Sign In */}
          {mode === 'signin' && (
            <>
              <div className="text-center space-y-2">
                <h1 className="text-3xl font-light tracking-tight">Dealer Sign In</h1>
                <p className="text-muted-foreground">
                  Sign in with your approved dealer account
                </p>
              </div>

              <form onSubmit={handleSignIn} className="space-y-4">
                <div className="space-y-2">
                  <label htmlFor="email" className="text-sm font-medium">
                    Email
                  </label>
                  <input
                    id="email"
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="dealer@example.com"
                    className="w-full px-4 py-3 rounded-lg border border-border bg-background focus:outline-none focus:ring-2 focus:ring-accent"
                    required
                  />
                </div>

                <div className="space-y-2">
                  <label htmlFor="password" className="text-sm font-medium">
                    Password
                  </label>
                  <input
                    id="password"
                    type="password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="••••••••"
                    className="w-full px-4 py-3 rounded-lg border border-border bg-background focus:outline-none focus:ring-2 focus:ring-accent"
                    required
                  />
                </div>

                {error && (
                  <div className="text-sm text-red-500 bg-red-50 dark:bg-red-950 p-3 rounded-lg">
                    {error}
                  </div>
                )}

                <Button
                  type="submit"
                  className="w-full rounded-lg h-12"
                  disabled={loading}
                >
                  {loading ? "Signing in..." : "Sign In"}
                </Button>
              </form>

              <div className="text-center text-sm text-muted-foreground">
                Don't have an account?{' '}
                <button
                  onClick={() => setMode('apply')}
                  className="text-accent hover:underline"
                >
                  Submit dealership application
                </button>
              </div>
            </>
          )}

          {/* Dealership Application - Redirect to Application Page */}
          {mode === 'apply' && (
            <>
              <div className="text-center space-y-2">
                <h1 className="text-3xl font-light tracking-tight">Dealership Sign-Up Request</h1>
                <p className="text-muted-foreground">
                  Apply to become an approved dealer on our platform
                </p>
              </div>

              <div className="bg-muted/50 p-6 rounded-lg space-y-4">
                <div className="space-y-2">
                  <h3 className="font-semibold">What to expect:</h3>
                  <ul className="text-sm text-muted-foreground space-y-2">
                    <li>• Complete a detailed dealership application</li>
                    <li>• Provide business and contact information</li>
                    <li>• Our team will review your application</li>
                    <li>• You'll be notified once approved</li>
                  </ul>
                </div>
              </div>

              <Link href="/auth/dealer/apply">
                <Button className="w-full rounded-lg h-12">
                  Continue to Application
                </Button>
              </Link>

              <div className="text-center text-xs text-muted-foreground">
                Already applied?{' '}
                <button
                  onClick={() => setMode('signin')}
                  className="text-accent hover:underline"
                >
                  Check your email for updates
                </button>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
