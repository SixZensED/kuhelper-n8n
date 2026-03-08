"use client";

import { useState, useEffect, useRef } from "react";

export default function DashboardPage() {
    const [prompt, setPrompt] = useState<string>("กำลังโหลด...");
    const [saving, setSaving] = useState(false);
    const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

    interface DocumentItem {
        id: string;
        name: string;
    }

    // Document Modal States
    const [showDocsModal, setShowDocsModal] = useState(false);
    const [documents, setDocuments] = useState<DocumentItem[]>([]);
    const [isLoadingDocs, setIsLoadingDocs] = useState(false);

    // Delete Confirmation States
    const [deleteConfirm, setDeleteConfirm] = useState<string | null>(null);
    const [isDeleting, setIsDeleting] = useState(false);

    // Multi-file Upload States
    const [stagedFiles, setStagedFiles] = useState<{ file: File; status: "ready" | "uploading" | "success" | "error"; progress: number }[]>([]);
    const [isUploading, setIsUploading] = useState(false);

    // File input ref
    const fileInputRef = useRef<HTMLInputElement>(null);

    // Content Viewer States
    const [viewingContent, setViewingContent] = useState<string | null>(null);
    const [contentData, setContentData] = useState<string | object | null>(null);
    const [isLoadingContent, setIsLoadingContent] = useState(false);

    useEffect(() => {
        async function fetchPrompt() {
            try {
                const res = await fetch("/api/rag");
                const data = await res.json();
                if (data.prompt) {
                    setPrompt(data.prompt);
                } else if (data.error) {
                    setPrompt(`Error: ${data.error}`);
                }
            } catch {
                setPrompt("ไม่สามารถโหลด Prompt ได้");
            }
        }
        fetchPrompt();
    }, []);

    const fetchDocuments = async () => {
        setIsLoadingDocs(true);
        try {
            const res = await fetch("/api/docs");
            const data = await res.json();

            // Handle array of strings (filenames) as provided by the user
            if (Array.isArray(data)) {
                // Map strings to a consistent object format if needed
                setDocuments(data.map(item => typeof item === 'string' ? { name: item, id: item } : item));
            } else if (data.data && Array.isArray(data.data)) {
                setDocuments(data.data.map((item: any) => typeof item === 'string' ? { name: item, id: item } : item));
            } else {
                setDocuments([]);
            }
        } catch (error) {
            console.error("Failed to fetch documents:", error);
            setDocuments([]);
        } finally {
            setIsLoadingDocs(false);
        }
    };

    const confirmDelete = async () => {
        if (!deleteConfirm || isDeleting) return;

        const id = deleteConfirm;
        setIsDeleting(true);

        try {
            const res = await fetch("/api/docs", {
                method: "DELETE",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ id }), // Sending filename as ID
            });

            if (res.ok) {
                setDocuments(prev => prev.filter(doc => (doc.id || doc.name) !== id));
                setDeleteConfirm(null);
            } else {
                setMessage({ type: "error", text: "ไม่สามารถลบไฟล์ได้" });
                setTimeout(() => setMessage(null), 3000);
            }
        } catch (error) {
            console.error("Delete error:", error);
            setMessage({ type: "error", text: "เกิดข้อผิดพลาดในการลบไฟล์" });
            setTimeout(() => setMessage(null), 3000);
        } finally {
            setIsDeleting(false);
        }
    };

    const fetchContent = async (id: string) => {
        setViewingContent(id);
        setIsLoadingContent(true);
        setContentData(null);
        try {
            const res = await fetch("/api/docs", {
                method: "POST",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify({ id }),
            });
            const data = await res.json();

            // Handle different possible response structures
            if (Array.isArray(data) && data.length > 0 && data[0].merged_text) {
                setContentData(data[0].merged_text);
            } else if (data.content) {
                setContentData(data.content);
            } else if (data.data) {
                setContentData(data.data);
            } else {
                setContentData(data); // Fallback to raw data
            }
        } catch (error) {
            console.error("Failed to fetch content:", error);
            setContentData("เกิดข้อผิดพลาดในการโหลดเนื้อหาไฟล์");
        } finally {
            setIsLoadingContent(false);
        }
    };

    const handleFileSelect = (e: React.ChangeEvent<HTMLInputElement>) => {
        if (e.target.files) {
            const newFiles = Array.from(e.target.files).map(file => ({
                file,
                status: "ready" as const,
                progress: 0
            }));
            setStagedFiles(prev => [...prev, ...newFiles]);
        }
    };

    const removeStagedFile = (index: number) => {
        setStagedFiles(prev => prev.filter((_, i) => i !== index));
    };

    const startUpload = async () => {
        if (stagedFiles.length === 0 || isUploading) return;
        setIsUploading(true);

        const updatedFiles = [...stagedFiles];

        for (let i = 0; i < updatedFiles.length; i++) {
            if (updatedFiles[i].status === "success") continue;

            updatedFiles[i].status = "uploading";
            setStagedFiles([...updatedFiles]);

            try {
                const formData = new FormData();
                formData.append("Upload_File", updatedFiles[i].file);

                const res = await fetch("/api/upload", {
                    method: "POST",
                    body: formData,
                });

                if (res.ok) {
                    updatedFiles[i].status = "success";
                    updatedFiles[i].progress = 100;
                } else {
                    updatedFiles[i].status = "error";
                }
            } catch (error) {
                console.error("Upload error:", error);
                updatedFiles[i].status = "error";
            }
            setStagedFiles([...updatedFiles]);
        }

        setIsUploading(false);
        // Refresh docs modal if it was already showing files might have changed
        if (showDocsModal) fetchDocuments();
    };

    async function handleSavePrompt() {
        if (!prompt || saving) return;

        setSaving(true);
        setMessage(null);

        try {
            const res = await fetch("/api/rag", {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                },
                body: JSON.stringify({ prompt }),
            });

            const data = await res.json();

            if (res.ok) {
                setMessage({ type: "success", text: "บันทึกข้อมูลเรียบร้อยแล้ว!" });
            } else {
                setMessage({ type: "error", text: data.error || "ไม่สามารถบันทึกข้อมูลได้" });
            }
        } catch {
            setMessage({ type: "error", text: "เกิดข้อผิดพลาดในการเชื่อมต่อ" });
        } finally {
            setSaving(false);
            // Hide message after 3 seconds
            setTimeout(() => setMessage(null), 3000);
        }
    }

    return (
        <div className="min-h-screen bg-slate-50 text-slate-900 p-4 sm:p-6 md:p-8 font-sans">
            <div className="max-w-7xl mx-auto w-full">
                <div className="flex flex-col lg:grid lg:grid-cols-4 gap-6 md:gap-8">
                    {/* Main Section (Left/Top on Mobile) */}
                    <div className="lg:col-span-3 order-2 lg:order-1 space-y-6">
                        <section className="bg-white p-6 rounded-2xl border border-slate-200 shadow-sm relative transition-all group">
                            <div className="flex items-center justify-between mb-6">
                                <div className="flex items-center gap-3">
                                    <div className="p-2 bg-slate-100 rounded-lg">
                                        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-slate-600"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" /><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" /></svg>
                                    </div>
                                    <h1 className="text-lg font-bold tracking-tight text-slate-900">แก้ไข System Prompt</h1>
                                </div>
                                <div className="flex items-center gap-3">
                                    {message && (
                                        <div className={`px-4 py-1.5 rounded-full text-xs font-bold border transition-all animate-fade-in ${message.type === "success" ? "bg-green-500/10 border-green-500/50 text-green-400" : "bg-red-500/10 border-red-500/50 text-red-400"}`}>
                                            {message.text}
                                        </div>
                                    )}
                                </div>
                            </div>

                            <div className="relative">
                                <textarea
                                    value={prompt}
                                    onChange={(e) => setPrompt(e.target.value)}
                                    disabled={saving}
                                    className="w-full bg-slate-50 border border-slate-200 rounded-xl p-4 md:p-6 font-sans text-sm leading-relaxed text-slate-700 h-[400px] lg:h-[calc(100vh-280px)] min-h-[300px] focus:outline-none focus:border-green-500 transition-all resize-none shadow-inner disabled:opacity-50"
                                    placeholder="Enter your system prompt here..."
                                />
                                <div className="absolute bottom-4 right-4 bg-white/80 backdrop-blur px-2 py-1 rounded border border-slate-200 text-[10px] font-mono text-slate-400">
                                    {prompt.length} ตัวอักษร
                                </div>
                            </div>

                            <div className="mt-6 flex items-center justify-end gap-4">
                                <button
                                    onClick={() => setPrompt("")}
                                    disabled={saving}
                                    className="px-6 py-2.5 text-sm font-bold text-slate-400 hover:text-black transition-colors disabled:opacity-30"
                                >
                                    ล้างข้อมูล
                                </button>
                                <button
                                    onClick={handleSavePrompt}
                                    disabled={saving || !prompt}
                                    className={`bg-green-600 hover:bg-green-500 text-white px-8 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 shadow-sm transition-all transform active:scale-95 disabled:opacity-50 disabled:cursor-not-allowed ${saving ? 'animate-pulse' : ''}`}
                                >
                                    {saving ? (
                                        <svg className="animate-spin h-4 w-4 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                                    ) : (
                                        <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" /><polyline points="17 21 17 13 7 13 7 21" /><polyline points="7 3 7 8 15 8" /></svg>
                                    )}
                                    {saving ? 'กำลังบันทึก...' : 'บันทึกการแก้ไข'}
                                </button>
                            </div>
                        </section>
                    </div>

                    {/* Sidebar Section (Right) */}
                    <div className="lg:col-span-1 space-y-8">
                        {/* Main Tools section */}
                        <div className="space-y-4">
                            <h2 className="text-[14px] font-bold text-slate-500 uppercase px-2">เครื่องมือหลัก</h2>

                            <div className="space-y-3">
                                {/* View Files Button */}
                                <button
                                    onClick={() => {
                                        setShowDocsModal(true);
                                        fetchDocuments();
                                    }}
                                    className="w-full text-left bg-white hover:bg-slate-50 p-5 rounded-2xl border border-slate-200 shadow-sm transition-all group flex items-center gap-5"
                                >
                                    <div className="w-12 h-12 bg-slate-50 rounded-xl flex items-center justify-center border border-slate-100 group-hover:bg-white group-hover:border-slate-200 transition-all">
                                        <svg xmlns="http://www.w3.org/2000/svg" width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-slate-500 group-hover:text-blue-500 transition-colors"><path d="M14.5 2H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" /><polyline points="14.5 2 14.5 7.5 20 7.5" /></svg>
                                    </div>
                                    <div>
                                        <div className="font-bold text-[17px] text-slate-900">ดูไฟล์ในระบบ</div>
                                        <div className="text-sm text-slate-500 group-hover:text-slate-600">ตรวจสอบไฟล์ PDF ที่อัปโหลดแล้ว</div>
                                    </div>
                                </button>
                            </div>
                        </div>

                        {/* File Upload section */}
                        <div className="bg-white p-8 rounded-3xl border border-slate-200 shadow-sm space-y-6">
                            <input
                                type="file"
                                ref={fileInputRef}
                                multiple
                                accept=".pdf"
                                className="hidden"
                                onChange={handleFileSelect}
                            />
                            <div
                                onClick={() => fileInputRef.current?.click()}
                                className="w-full border-2 border-dashed border-slate-200 rounded-2xl p-6 md:p-8 flex flex-col items-center justify-center gap-4 bg-slate-50/50 hover:bg-slate-50 hover:border-blue-400/50 transition-all cursor-pointer group"
                            >
                                <div className="w-12 h-12 md:w-14 md:h-14 rounded-full bg-white flex items-center justify-center border border-slate-100 group-hover:scale-110 transition-transform shadow-sm">
                                    <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" className="text-slate-400 group-hover:text-blue-500"><line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" /></svg>
                                </div>
                                <div className="text-center">
                                    <div className="font-bold text-base md:text-lg mb-1 text-slate-900">คลิกเพื่อเพิ่มไฟล์</div>
                                    <div className="text-xs md:text-sm text-slate-400">สามารถเลือกได้หลายไฟล์พร้อมกัน</div>
                                </div>
                            </div>

                            {/* Staged Files List */}
                            {stagedFiles.length > 0 && (
                                <div className="space-y-3 max-h-[300px] overflow-y-auto pr-2 scrollbar-thin">
                                    {stagedFiles.map((item, idx) => (
                                        <div key={idx} className="bg-slate-50 border border-slate-100 rounded-xl p-3 flex items-center justify-between gap-3 group/item transition-colors hover:bg-white hover:border-slate-200">
                                            <div className="flex items-center gap-3 min-w-0">
                                                <div className={`p-2 rounded-lg ${item.status === 'success' ? 'bg-green-500/10 text-green-600' : item.status === 'error' ? 'bg-red-500/10 text-red-600' : 'bg-white border border-slate-100 text-slate-400'}`}>
                                                    <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14.5 2H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" /><polyline points="14.5 2 14.5 7.5 20 7.5" /></svg>
                                                </div>
                                                <div className="min-w-0">
                                                    <div className="text-xs font-bold text-slate-700 truncate" title={item.file.name}>{item.file.name}</div>
                                                    <div className="text-[10px] text-slate-400">{(item.file.size / 1024 / 1024).toFixed(2)} MB</div>
                                                </div>
                                            </div>
                                            <div className="flex items-center gap-2">
                                                {item.status === 'uploading' && (
                                                    <div className="w-4 h-4 border-2 border-blue-500/20 border-t-blue-500 rounded-full animate-spin"></div>
                                                )}
                                                {item.status === 'success' && (
                                                    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" className="text-green-600"><polyline points="20 6 9 17 4 12" /></svg>
                                                )}
                                                {item.status === 'ready' && (
                                                    <button
                                                        onClick={(e) => { e.stopPropagation(); removeStagedFile(idx); }}
                                                        className="p-1 hover:bg-white rounded border border-transparent hover:border-slate-200 text-slate-400 hover:text-red-500 transition-all"
                                                    >
                                                        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
                                                    </button>
                                                )}
                                            </div>
                                        </div>
                                    ))}
                                </div>
                            )}

                            <div className="flex gap-3">
                                {stagedFiles.length > 0 && (
                                    <button
                                        onClick={() => setStagedFiles([])}
                                        disabled={isUploading}
                                        className="px-4 py-4 rounded-xl border border-slate-200 text-slate-400 font-bold hover:bg-slate-50 hover:text-slate-600 transition-all disabled:opacity-50"
                                    >
                                        ล้าง
                                    </button>
                                )}
                                <button
                                    onClick={startUpload}
                                    disabled={stagedFiles.length === 0 || isUploading || stagedFiles.every(f => f.status === 'success')}
                                    className="flex-1 bg-blue-600 text-white py-4 rounded-xl font-bold flex items-center justify-center gap-2 hover:bg-blue-500 transition-all shadow-sm active:scale-[0.98] disabled:opacity-30 disabled:grayscale disabled:cursor-not-allowed"
                                >
                                    {isUploading ? (
                                        <div className="w-5 h-5 border-2 border-white/20 border-t-white rounded-full animate-spin"></div>
                                    ) : (
                                        <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round"><path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" /><polyline points="17 8 12 3 7 8" /><line x1="12" y1="3" x2="12" y2="15" /></svg>
                                    )}
                                    {isUploading ? 'กำลังอัปโหลด...' : 'เริ่มการอัปโหลด'}
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Document Modal */}
            {showDocsModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-md animate-fade-in">
                    <div className="bg-white w-full max-w-4xl max-h-[85vh] rounded-3xl border border-slate-200 shadow-2xl flex flex-col overflow-hidden transform animate-scale-up">
                        <div className="p-6 border-b border-slate-100 flex items-center justify-between bg-slate-50/50">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-blue-500/10 rounded-lg">
                                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-blue-500"><path d="M14.5 2H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" /><polyline points="14.5 2 14.5 7.5 20 7.5" /></svg>
                                </div>
                                <h2 className="text-xl font-bold text-slate-900">คลังไฟล์ PDF ในระบบ</h2>
                            </div>
                            <button
                                onClick={() => setShowDocsModal(false)}
                                className="p-2 hover:bg-slate-100 rounded-full transition-all text-slate-400 hover:text-slate-900"
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
                            </button>
                        </div>

                        <div className="flex-1 overflow-x-auto p-4 md:p-6 scrollbar-thin scrollbar-thumb-slate-200">
                            {isLoadingDocs ? (
                                <div className="flex flex-col items-center justify-center h-64 gap-4">
                                    <div className="w-12 h-12 border-4 border-blue-500/10 border-t-blue-500 rounded-full animate-spin"></div>
                                    <p className="text-slate-500 font-medium">กำลังโหลดรายการไฟล์...</p>
                                </div>
                            ) : documents.length === 0 ? (
                                <div className="flex flex-col items-center justify-center h-64 gap-4 text-slate-300">
                                    <svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1" strokeLinecap="round" strokeLinejoin="round" className="opacity-50"><path d="M14.5 2H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V7.5L14.5 2z" /><polyline points="14.5 2 14.5 7.5 20 7.5" /><line x1="9" y1="13" x2="15" y2="13" /><line x1="9" y1="17" x2="15" y2="17" /></svg>
                                    <p className="text-lg">ไม่พบไฟล์ในระบบ</p>
                                </div>
                            ) : (
                                <div className="min-w-[600px] lg:min-w-0">
                                    <table className="w-full text-left border-collapse">
                                        <thead>
                                            <tr className="text-slate-400 text-[10px] md:text-xs uppercase tracking-wider border-b border-slate-100">
                                                <th className="pb-4 font-bold px-2 md:px-4">ชื่อไฟล์</th>
                                                <th className="pb-4 font-bold px-2 md:px-4 text-right">จัดการ</th>
                                            </tr>
                                        </thead>
                                        <tbody className="divide-y divide-slate-50">
                                            {documents.map((doc: any, idx) => (
                                                <tr key={doc.id || idx} className="group hover:bg-slate-50 transition-colors">
                                                    <td className="py-3 md:py-4 px-2 md:px-4">
                                                        <div className="flex items-center gap-2 md:gap-3">
                                                            <div className="p-1.5 md:p-2 bg-red-500/5 rounded-lg text-red-500 shrink-0">
                                                                <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="md:w-4 md:h-4"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /><line x1="16" y1="13" x2="8" y2="13" /><line x1="16" y1="17" x2="8" y2="17" /><polyline points="10 9 9 9 8 9" /></svg>
                                                            </div>
                                                            <span className="font-medium text-xs md:text-sm text-slate-700 truncate max-w-[150px] sm:max-w-[300px] md:max-w-[400px] lg:max-w-[500px]" title={doc.name}>
                                                                {doc.name}
                                                            </span>
                                                        </div>
                                                    </td>
                                                    <td className="py-3 md:py-4 px-2 md:px-4 text-right">
                                                        <div className="flex items-center justify-end gap-1">
                                                            <button
                                                                onClick={() => fetchContent(doc.id)}
                                                                className="p-1.5 md:p-2 text-slate-400 hover:text-blue-500 hover:bg-blue-50 rounded-lg transition-all"
                                                                title="ดูเนื้อหา"
                                                            >
                                                                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="md:w-[18px] md:h-[18px]"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></svg>
                                                            </button>
                                                            <button
                                                                onClick={() => setDeleteConfirm(doc.id)}
                                                                className="p-1.5 md:p-2 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-lg transition-all"
                                                                title="ลบไฟล์"
                                                            >
                                                                <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="md:w-[18px] md:h-[18px]"><polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /><line x1="10" y1="11" x2="10" y2="17" /><line x1="14" y1="11" x2="14" y2="17" /></svg>
                                                            </button>
                                                        </div>
                                                    </td>
                                                </tr>
                                            ))}
                                        </tbody>
                                    </table>
                                </div>
                            )}
                        </div>

                        <div className="p-6 border-t border-slate-100 bg-slate-50/50 flex justify-between items-center text-xs text-slate-400">
                            <p>พบทั้งหมด {documents.length} รายการ</p>
                        </div>
                    </div>
                </div>
            )}

            {/* Content Viewer Modal */}
            {viewingContent && (
                <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-md animate-fade-in">
                    <div className="bg-white w-full max-w-4xl max-h-[85vh] rounded-3xl border border-slate-200 shadow-2xl flex flex-col transform animate-scale-up">
                        <div className="p-6 border-b border-slate-100 flex justify-between items-center bg-slate-50/50 rounded-t-3xl">
                            <div className="flex items-center gap-3">
                                <div className="p-2 bg-blue-500/10 rounded text-blue-500">
                                    <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" /></svg>
                                </div>
                                <h3 className="text-xl font-bold text-slate-900 truncate max-w-[500px]" title={viewingContent}>
                                    {viewingContent}
                                </h3>
                            </div>
                            <button
                                onClick={() => setViewingContent(null)}
                                className="p-2 hover:bg-slate-100 rounded-lg text-slate-400 transition-all hover:text-slate-900"
                            >
                                <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
                            </button>
                        </div>

                        <div className="p-8 overflow-y-auto flex-1 scrollbar-thin scrollbar-thumb-slate-200 scrollbar-track-transparent">
                            {isLoadingContent ? (
                                <div className="space-y-4 animate-pulse">
                                    <div className="h-4 bg-slate-100 rounded w-3/4"></div>
                                    <div className="h-4 bg-slate-100 rounded w-full"></div>
                                    <div className="h-4 bg-slate-100 rounded w-5/6"></div>
                                    <div className="h-4 bg-slate-100 rounded w-2/3"></div>
                                    <div className="h-4 bg-slate-100 rounded w-full"></div>
                                </div>
                            ) : contentData ? (
                                <div className="text-slate-600 leading-relaxed whitespace-pre-wrap font-mono text-sm bg-slate-50 p-6 rounded-2xl border border-slate-100 shadow-inner">
                                    {typeof contentData === 'string' ? contentData : JSON.stringify(contentData, null, 2)}
                                </div>
                            ) : (
                                <div className="text-center py-20 text-slate-500">
                                    ไม่พบเนื้อหาในไฟล์นี้
                                </div>
                            )}
                        </div>

                        <div className="p-6 border-t border-slate-100 bg-slate-50/50 text-xs text-slate-400 rounded-b-3xl">
                            แสดงตัวอย่างเนื้อหาที่อ่านได้จากไฟล์ PDF
                        </div>
                    </div>
                </div>
            )}

            {/* Confirmation Modal */}
            {deleteConfirm && (
                <div className="fixed inset-0 z-60 flex items-center justify-center p-4 bg-slate-900/40 backdrop-blur-md animate-fade-in">
                    <div className="bg-white w-full max-w-md rounded-3xl border border-slate-200 shadow-2xl p-8 space-y-6 transform animate-scale-up">
                        <div className="flex flex-col items-center text-center space-y-4">
                            <div className="w-16 h-16 bg-red-500/5 rounded-full flex items-center justify-center border border-red-500/10">
                                <svg xmlns="http://www.w3.org/2000/svg" width="32" height="32" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="text-red-500"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" /><line x1="12" y1="9" x2="12" y2="13" /><line x1="12" y1="17" x2="12.01" y2="17" /></svg>
                            </div>
                            <div className="space-y-2">
                                <h3 className="text-xl font-bold text-slate-900">ยืนยันการลบไฟล์?</h3>
                                <p className="text-slate-500 text-sm leading-relaxed">
                                    คุณแน่ใจหรือไม่ว่าต้องการลบไฟล์ <span className="text-slate-900 font-bold">&quot;{deleteConfirm}&quot;</span>? <br />
                                    การกระทำนี้ไม่สามารถย้อนกลับได้
                                </p>
                            </div>
                        </div>

                        <div className="flex flex-col gap-3">
                            <button
                                onClick={confirmDelete}
                                disabled={isDeleting}
                                className="w-full bg-red-600 hover:bg-red-500 text-white py-3.5 rounded-xl font-bold flex items-center justify-center gap-2 transition-all active:scale-95 disabled:opacity-50"
                            >
                                {isDeleting ? (
                                    <svg className="animate-spin h-5 w-5 text-white" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24"><circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle><path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path></svg>
                                ) : (
                                    "ยืนยันการลบ"
                                )}
                            </button>
                            <button
                                onClick={() => setDeleteConfirm(null)}
                                disabled={isDeleting}
                                className="w-full bg-slate-100 hover:bg-slate-200 text-slate-600 py-3.5 rounded-xl font-bold transition-all active:scale-95 disabled:opacity-50"
                            >
                                ยกเลิก
                            </button>
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
}
