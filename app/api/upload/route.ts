import { randomUUID } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { getAuth } from "firebase-admin/auth";
import { getApp, getApps, initializeApp } from "firebase-admin/app";
import { NextResponse } from "next/server";

export const runtime = "nodejs";

const maxFileSize = 50 * 1024 * 1024;
const projectId = process.env.NEXT_PUBLIC_FIREBASE_PROJECT_ID;

export async function POST(request: Request) {
  if (!projectId) {
    return NextResponse.json({ error: "Firebase is not configured on the server." }, { status: 500 });
  }

  const authorization = request.headers.get("authorization");
  const idToken = authorization?.startsWith("Bearer ") ? authorization.slice(7) : "";
  if (!idToken) {
    return NextResponse.json({ error: "Sign in before uploading a video." }, { status: 401 });
  }

  try {
    const firebaseApp = getApps().length ? getApp() : initializeApp({ projectId });
    await getAuth(firebaseApp).verifyIdToken(idToken);
  } catch (error) {
    console.error("Video upload authentication failed.", error);
    return NextResponse.json({ error: "Your session is invalid. Sign in again and retry." }, { status: 401 });
  }

  const contentLength = Number(request.headers.get("content-length") ?? 0);
  if (contentLength >= maxFileSize + 1024 * 1024) {
    return NextResponse.json({ error: "Choose an MP4 video smaller than 50 MB." }, { status: 413 });
  }

  let formData: FormData;
  try {
    formData = await request.formData();
  } catch {
    return NextResponse.json({ error: "The upload request is not valid multipart form data." }, { status: 400 });
  }

  const file = formData.get("file");
  if (!(file instanceof File)) {
    return NextResponse.json({ error: "Choose a video file to upload." }, { status: 400 });
  }
  if (!file.name.toLowerCase().endsWith(".mp4") || file.size >= maxFileSize) {
    return NextResponse.json({ error: "Choose an MP4 video smaller than 50 MB." }, { status: 400 });
  }

  const bytes = Buffer.from(await file.arrayBuffer());
  if (bytes.length < 12 || bytes.toString("ascii", 4, 8) !== "ftyp") {
    return NextResponse.json({ error: "The selected file is not a valid MP4 video." }, { status: 400 });
  }

  const uploadsDirectory = path.join(process.cwd(), "public", "uploads");
  const fileName = `${randomUUID()}.mp4`;
  try {
    await mkdir(uploadsDirectory, { recursive: true });
    await writeFile(path.join(uploadsDirectory, fileName), bytes, { flag: "wx" });
  } catch (error) {
    console.error("Could not save uploaded video.", error);
    return NextResponse.json({ error: "The server could not save the video. Please try again." }, { status: 500 });
  }

  return NextResponse.json({ url: `/uploads/${fileName}` });
}
