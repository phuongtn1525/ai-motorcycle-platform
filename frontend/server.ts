import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";
import dotenv from "dotenv";

dotenv.config({ path: path.resolve(process.cwd(), '../.env') });

async function startServer() {
  const app = express();
  app.use(express.json());
  const PORT = 3000;

  // /api/* is served by the FastAPI RAG backend (backend/main.py). The Gemini key lives only
  // there — the browser never talks to Gemini directly.
  const RAG_API_URL = process.env.RAG_API_URL || "http://127.0.0.1:8000";
  app.use("/api", async (req, res) => {
    try {
      const upstream = await fetch(`${RAG_API_URL}/api${req.url}`, {
        method: req.method,
        headers: { "Content-Type": "application/json" },
        body: req.method === "GET" || req.method === "HEAD" ? undefined : JSON.stringify(req.body),
      });
      res.status(upstream.status);
      res.setHeader("Content-Type", upstream.headers.get("content-type") || "application/json");
      res.send(Buffer.from(await upstream.arrayBuffer()));
    } catch {
      res.status(503).json({ detail: "Không kết nối được máy chủ AI (FastAPI chưa chạy?)." });
    }
  });

  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`MotoVN Server running on http://localhost:${PORT}`);
  });
}

startServer();
