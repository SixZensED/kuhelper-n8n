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
    const getDocsEndpoint = process.env.NEXT_PUBLIC_GET_DOCS || "";
    const h256Key = process.env.H256_KEY || "";

    if (!n8nBaseUrl || !getDocsEndpoint) {
        return NextResponse.json({ error: "Service not configured" }, { status: 503 });
    }

    // Combine URLs carefully (avoiding double slashes)
    const url = `${n8nBaseUrl.replace(/\/$/, "")}/${getDocsEndpoint.replace(/^\//, "")}`;

    try {
        const response = await fetch(url, {
            method: "GET",
            headers: {
                "Authorization": `Bearer ${h256Key}`,
                "Content-Type": "application/json",
            },
        });

        if (!response.ok) {
            return NextResponse.json({ error: "Failed to fetch documents from RAG service" }, { status: response.status });
        }

        const data = await response.json();
        return NextResponse.json(data);
    } catch (error) {
        console.error("Docs Fetch Error:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}

export async function DELETE(request: Request) {
    // 1. Check for logged-in session (internal protection)
    const cookieStore = await cookies();
    const session = cookieStore.get("admin_session");

    if (!session) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    try {
        const { id } = await request.json();

        if (!id) {
            return NextResponse.json({ error: "Document ID is required" }, { status: 400 });
        }

        const n8nBaseUrl = process.env.NEXT_PUBLIC_N8N_BASE_URL || "";
        const deleteDocsEndpoint = process.env.NEXT_PUBLIC_DELETE_DOCS || "";
        const h256Key = process.env.H256_KEY || "";

        if (!n8nBaseUrl || !deleteDocsEndpoint) {
            return NextResponse.json({ error: "Service not configured" }, { status: 503 });
        }

        const url = `${n8nBaseUrl.replace(/\/$/, "")}/${deleteDocsEndpoint.replace(/^\//, "")}`;

        const response = await fetch(url, {
            method: "DELETE",
            headers: {
                "Authorization": `Bearer ${h256Key}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({
                id,
                filename: id // Often n8n workflows expect 'filename' specifically
            }),
        });

        if (!response.ok) {
            return NextResponse.json({ error: "Failed to delete document from RAG service" }, { status: response.status });
        }

        const data = await response.json();
        return NextResponse.json(data);
    } catch (error) {
        console.error("Docs Delete Error:", error);
        return NextResponse.json({ error: "Internal Server Error" }, { status: 500 });
    }
}

// New POST handler for fetching document contents
export async function POST(request: Request) {
    const cookieStore = await cookies();
    const session = cookieStore.get("admin_session");

    if (!session) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    try {
        const { id } = await request.json();

        if (!id) {
            return NextResponse.json({ error: "Document ID is required" }, { status: 400 });
        }

        const n8nBaseUrl = process.env.NEXT_PUBLIC_N8N_BASE_URL || "";
        const getContentEndpoint = process.env.NEXT_PUBLIC_GET_DOCS_CONTENTS || "";
        const h256Key = process.env.H256_KEY || "";

        if (!n8nBaseUrl || !getContentEndpoint) {
            return NextResponse.json({ error: "Content service not configured" }, { status: 503 });
        }

        const url = `${n8nBaseUrl.replace(/\/$/, "")}/${getContentEndpoint.replace(/^\//, "")}`;

        const response = await fetch(url, {
            method: "POST",
            headers: {
                "Authorization": `Bearer ${h256Key}`,
                "Content-Type": "application/json",
            },
            body: JSON.stringify({ id, filename: id }),
        });

        if (!response.ok) {
            const errorText = await response.text();
            console.error("n8n content retrieval error:", errorText);
            return NextResponse.json({
                error: "Failed to fetch document content",
                status: response.status,
                details: errorText
            }, { status: response.status });
        }

        // Check if response is JSON or plain text
        const contentType = response.headers.get("content-type");
        if (contentType && contentType.includes("application/json")) {
            const data = await response.json();
            return NextResponse.json(data);
        } else {
            const text = await response.text();
            // Wrap in object for consistent frontend handling
            return NextResponse.json({ content: text });
        }
    } catch (error: unknown) {
        console.error("Docs Content Error:", error);
        const errorMessage = error instanceof Error ? error.message : "An unexpected error occurred";
        return NextResponse.json({
            error: "Internal Server Error",
            message: errorMessage
        }, { status: 500 });
    }
}
