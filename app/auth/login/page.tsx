"use client";

import { useState } from "react";
import { loginAction } from "./actions";

export default function LoginPage() {
    const [error, setError] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);

    async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setLoading(true);
        setError(null);

        const formData = new FormData(event.currentTarget);
        const result = await loginAction(formData);

        if (result?.error) {
            setError(result.error);
            setLoading(false);
        }
    }

    return (
        <div className="min-h-screen bg-[#fcfcf9] flex items-center justify-center p-4 text-[#2d2d2a]">
            <div className="w-full max-w-[420px] bg-white rounded-2xl p-8 shadow-sm border border-[#e5e5e0]">
                <div className="text-center mb-10">
                    <h1 className="text-3xl font-bold mb-3 tracking-tight">
                        ระบบจัดการ Workflow
                    </h1>
                    <p className="text-[#6b7280] font-medium">
                        กรุณาใส่ชื่อผู้ใช้และรหัสผ่าน
                    </p>
                </div>

                <form onSubmit={handleSubmit} className="space-y-6">
                    <div className="space-y-4">
                        <div>
                            <input
                                type="text"
                                name="username"
                                placeholder="ไอดี"
                                required
                                className="w-full bg-[#f9f9f6] border border-[#d1d1ca] rounded-xl px-4 py-3.5 focus:outline-none focus:ring-2 focus:ring-green-500/10 focus:border-green-600 transition-all font-medium"
                            />
                        </div>
                        <div>
                            <input
                                type="password"
                                name="password"
                                placeholder="รหัสผ่าน"
                                required
                                className="w-full bg-[#f9f9f6] border border-[#d1d1ca] rounded-xl px-4 py-3.5 focus:outline-none focus:ring-2 focus:ring-green-500/10 focus:border-green-600 transition-all font-medium"
                            />
                        </div>
                    </div>

                    {error && (
                        <p className="text-red-500 text-sm text-center font-semibold">
                            {error}
                        </p>
                    )}

                    <button
                        type="submit"
                        disabled={loading}
                        className="w-full bg-[#16a34a] hover:bg-[#15803d] active:scale-[0.98] text-white font-bold py-4 rounded-xl transition-all shadow-md shadow-green-100 disabled:opacity-50 disabled:cursor-not-allowed text-lg"
                    >
                        {loading ? "กำลังเข้าสู่ระบบ..." : "เข้าสู่ระบบ"}
                    </button>
                </form>
            </div>
        </div>
    );
}
