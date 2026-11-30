import React, { useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useStore } from "../store/store";
import api from "../services/api";
import { Video, Mail, Lock, Loader2, ArrowRight, AlertTriangle } from "lucide-react";
import toast from "react-hot-toast";

export default function LoginPage() {
    const { login, authLoading } = useStore();
    const navigate = useNavigate();
    const [searchParams] = useSearchParams();
    const redirectUrl = searchParams.get("redirect") || "/dashboard";

    const [isSlow, setIsSlow] = useState(false);
    const [ephemeralWarning, setEphemeralWarning] = useState<string | null>(null);
    const [formData, setFormData] = useState({
        email: "",
        password: ""
    });

    React.useEffect(() => {
        let mounted = true;
        api.get("/db-status")
            .then((res) => {
                if (!mounted) return;
                const data = res.data;
                const isLocalClient = window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1";
                if (!isLocalClient && data?.isLocalFallback && data?.diagnostics?.atlasError) {
                    setEphemeralWarning(
                        "Cloud database is disconnected (running on temporary storage that resets after inactivity). If your account was created earlier, please register again or restore the MongoDB Atlas URI."
                    );
                }
            })
            .catch(() => {});
        return () => {
            mounted = false;
        };
    }, []);

    React.useEffect(() => {
        let timer: any;
        if (authLoading) {
            timer = setTimeout(() => setIsSlow(true), 3000);
        } else {
            setIsSlow(false);
        }
        return () => clearTimeout(timer);
    }, [authLoading]);

    const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
        setFormData({ ...formData, [e.target.name]: e.target.value });
    };

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        const trimmedEmail = formData.email.trim();
        if (!trimmedEmail || !formData.password) {
            toast.error("Please fill in all fields");
            return;
        }

        try {
            await login({ email: trimmedEmail, password: formData.password });
            toast.success("Logged in successfully!");
            navigate(redirectUrl);
        } catch (error: any) {
            if (error?.isEphemeralFallback) {
                setEphemeralWarning(error.message);
            }
            toast.error(error.message || "Failed to log in");
        }
    };

    return (
        <div className="min-h-screen bg-[#08090c] text-white flex items-center justify-center relative px-4">
            {/* Background ambient lighting */}
            <div className="absolute top-1/4 left-1/4 w-80 h-80 rounded-full bg-violet-600/10 blur-[130px] pointer-events-none"></div>
            <div className="absolute bottom-1/4 right-1/4 w-80 h-80 rounded-full bg-fuchsia-600/10 blur-[130px] pointer-events-none"></div>

            <div className="w-full max-w-md glass-panel rounded-3xl p-8 md:p-10 border border-white/10 shadow-2xl relative z-10">
                <div className="flex flex-col items-center mb-8">
                    <div className="w-12 h-12 rounded-2xl bg-gradient-to-tr from-violet-600 to-indigo-600 flex items-center justify-center shadow-lg shadow-violet-500/20 mb-4">
                        <Video className="w-6 h-6 text-white" />
                    </div>
                    <h2 className="text-2xl font-bold tracking-tight">Welcome Back</h2>
                    <p className="text-neutral-400 text-sm mt-1.5">Sign in to your enterprise workspace</p>
                </div>

                {ephemeralWarning && (
                    <div className="mb-6 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-3.5 text-xs text-amber-200 flex items-start gap-2.5">
                        <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                        <div className="space-y-1">
                            <p className="leading-relaxed">{ephemeralWarning}</p>
                            <Link to="/register" className="inline-block text-amber-300 font-semibold underline hover:text-amber-200">
                                Create an account now →
                            </Link>
                        </div>
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-5">
                    <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-400 mb-2">
                            Email Address
                        </label>
                        <div className="relative">
                            <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-neutral-500">
                                <Mail className="w-4 h-4" />
                            </span>
                            <input
                                type="email"
                                name="email"
                                value={formData.email}
                                onChange={handleChange}
                                placeholder="name@company.com"
                                className="w-full pl-10 pr-4 py-3.5 rounded-xl text-sm font-medium glass-input"
                                required
                            />
                        </div>
                    </div>

                    <div>
                        <label className="block text-xs font-semibold uppercase tracking-wider text-neutral-400 mb-2">
                            Password
                        </label>
                        <div className="relative">
                            <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center text-neutral-500">
                                <Lock className="w-4 h-4" />
                            </span>
                            <input
                                type="password"
                                name="password"
                                value={formData.password}
                                onChange={handleChange}
                                placeholder="••••••••"
                                className="w-full pl-10 pr-4 py-3.5 rounded-xl text-sm font-medium glass-input"
                                required
                            />
                        </div>
                    </div>

                    <button
                        type="submit"
                        disabled={authLoading}
                        className="w-full glow-btn bg-violet-600 hover:bg-violet-500 disabled:opacity-50 text-sm font-semibold py-3.5 rounded-xl flex items-center justify-center gap-2 transition-all mt-8"
                    >
                        {authLoading ? (
                            <Loader2 className="w-4 h-4 animate-spin" />
                        ) : (
                            <>
                                Sign In
                                <ArrowRight className="w-4 h-4" />
                            </>
                        )}
                    </button>

                    {isSlow && (
                        <p className="text-xs text-amber-400/90 text-center animate-pulse pt-2">
                            Connecting to cloud server... this may take up to 30 seconds if the free server is waking up.
                        </p>
                    )}
                </form>

                <div className="mt-8 text-center text-sm text-neutral-400">
                    Don't have an account?{" "}
                    <Link to="/register" className="text-violet-400 hover:text-violet-300 font-semibold hover:underline">
                        Register free
                    </Link>
                </div>
            </div>
        </div>
    );
}
