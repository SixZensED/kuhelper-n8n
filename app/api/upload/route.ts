import { NextResponse } from "next/server";
import { cookies } from "next/headers";

export async function POST(request: Request) {
    // 1. Check for logged-in session (internal protection)
    const cookieStore = await cookies();
    const session = cookieStore.get("admin_session");

    if (!session) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    try {
        const formData = await request.formData();
        const file = formData.get("Upload_File") as File;

        if (!file) {
            return NextResponse.json({ error: "No Upload_File provided" }, { status: 400 });
        }

        const n8nBaseUrl = process.env.NEXT_PUBLIC_N8N_BASE_URL || "";
        const uploadWebhook = process.env.NEXT_PUBLIC_N8N_WEBHOOK_URL || "";
        const h256Key = process.env.H256_KEY || "";

        if (!n8nBaseUrl || !uploadWebhook) {
            return NextResponse.json({ error: "Upload service not configured" }, { status: 503 });
        }

        const url = `${n8nBaseUrl.replace(/\/$/, "")}/${uploadWebhook.replace(/^\//, "")}`;

        // Prepare form data for n8n
        const n8nFormData = new FormData();
        n8nFormData.append("Upload_File", file);

        const response = await fetch(url, {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${h256Key}`,
            },
            body: n8nFormData,
        });

        if (!response.ok) {
            const errorText = await response.text();
            console.error("n8n Upload Error:", errorText);
            return NextResponse.json({ error: "Failed to upload to RAG service" }, { status: response.status });
        }

        const data = await response.json();
        return NextResponse.json(data);
    } catch (error) {
        console.error("Upload API Error:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}
