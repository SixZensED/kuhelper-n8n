import { NextResponse } from "next/server";
import { cookies } from "next/headers";

export async function GET() {
    // 1. Check for logged-in session (internal protection)
    const cookieStore = await cookies();
    const session = cookieStore.get("admin_session");

    if (!session) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const n8nBaseUrl = process.env.NEXT_PUBLIC_N8N_BASE_URL || "";
    const ragEndpoint = process.env.NEXT_PUBLIC_RAG_URL || "/prompt";
    const h256Key = process.env.H256_KEY || "";

    // Combine URLs carefully (avoiding double slashes)
    const ragUrl = n8nBaseUrl ? `${n8nBaseUrl.replace(/\/$/, "")}/${ragEndpoint.replace(/^\//, "")}` : ragEndpoint;

    if (!ragUrl || ragUrl === "/prompt") {
        return NextResponse.json({
            prompt: "ระบบพร้อมใช้งาน! กรุณาตั้งค่า NEXT_PUBLIC_N8N_BASE_URL ใน .env เพื่อเชื่อมต่อ RAG",
            timestamp: new Date().toISOString()
        });
    }

    try {
        // 2. Fetch from the actual RAG service with signed authentication
        const response = await fetch(ragUrl, {
            method: "GET",
            headers: {
                "Authorization": `Bearer ${h256Key}`,
                "Content-Type": "application/json",
            },
        });

        if (!response.ok) {
            // Falling back to a mock/success response if the URL is just a placeholder like '/prompt'
            if (ragUrl.startsWith('/')) {
                return NextResponse.json({
                    prompt: "ยินดีต้อนรับสู่ระบบ Ku Helper! กรุณาพิมพ์คำถามที่คุณต้องการทราบข้อมูลเกี่ยวกับมหาวิทยาลัยเกษตรศาสตร์",
                    timestamp: new Date().toISOString()
                });
            }
            return NextResponse.json({ error: "Failed to fetch from RAG service" }, { status: response.status });
        }

        const data = await response.json();
        return NextResponse.json(data);
    } catch (error) {
        console.error("RAG Fetch Error:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}

export async function POST(request: Request) {
    // 1. Check for logged-in session (internal protection)
    const cookieStore = await cookies();
    const session = cookieStore.get("admin_session");

    if (!session) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    try {
        const { prompt } = await request.json();

        if (!prompt) {
            return NextResponse.json({ error: "Prompt is required" }, { status: 400 });
        }

        const n8nBaseUrl = process.env.NEXT_PUBLIC_N8N_BASE_URL || "";
        const ragEndpoint = process.env.NEXT_PUBLIC_RAG_URL || "/prompt";
        const h256Key = process.env.H256_KEY || "";

        const ragUrl = n8nBaseUrl ? `${n8nBaseUrl.replace(/\/$/, "")}/${ragEndpoint.replace(/^\//, "")}` : ragEndpoint;

        // 2. Fetch from the actual RAG service with signed authentication
        const response = await fetch(ragUrl, {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${h256Key}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({ prompt }),
        });

        if (!response.ok) {
            return NextResponse.json({ error: "Failed to save to RAG service" }, { status: response.status });
        }

        const data = await response.json();
        return NextResponse.json(data);
    } catch (error) {
        console.error("RAG Save Error:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
