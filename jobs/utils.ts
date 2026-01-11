import fs from 'fs';
import path from 'path';
import os from 'os';
import { google } from 'googleapis';
import { GoogleGenerativeAI } from '@google/generative-ai';
import ffmpeg from 'fluent-ffmpeg';
import ffmpegPath from 'ffmpeg-static';

import { createClient } from '@supabase/supabase-js';

// Configure FFmpeg
let binaryPath = ffmpegPath;

// Fix for Trigger.dev local dev environment where build is in a temp dir
if (process.env.TRIGGER_CTX && !fs.existsSync(binaryPath || '')) {
    // Try to find it in the project root node_modules
    const localPath = path.resolve(process.cwd(), 'node_modules/ffmpeg-static/ffmpeg');
    if (fs.existsSync(localPath)) {
        console.log("Using local ffmpeg binary:", localPath);
        binaryPath = localPath;
    }
}

if (binaryPath) {
    ffmpeg.setFfmpegPath(binaryPath);
}

const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function downloadFromDrive(driveId: string, accessToken: string): Promise<string> {
    const auth = new google.auth.OAuth2();
    auth.setCredentials({ access_token: accessToken });
    const drive = google.drive({ version: 'v3', auth });

    // 1. Check Metadata first (is it a file or folder?)
    const meta = await drive.files.get({
        fileId: driveId,
        fields: 'id, name, mimeType'
    });

    let targetFileId = driveId;

    if (meta.data.mimeType === 'application/vnd.google-apps.folder') {
        console.log(`Input ${driveId} is a folder. Searching for video files inside...`);
        const list = await drive.files.list({
            q: `'${driveId}' in parents and mimeType contains 'video/' and trashed = false`,
            pageSize: 1,
            fields: 'files(id, name, mimeType)'
        });

        if (!list.data.files || list.data.files.length === 0) {
            throw new Error('No video files found in the provided folder.');
        }

        targetFileId = list.data.files[0].id!;
        console.log(`Found video in folder: ${list.data.files[0].name} (${targetFileId})`);
    } else if (meta.data.mimeType?.startsWith('application/vnd.google-apps')) {
        throw new Error(`Cannot download Google Doc/Sheet (${meta.data.mimeType}). Please provide a video file or folder.`);
    }

    const destPath = path.join(os.tmpdir(), `${targetFileId}.mp4`);
    const dest = fs.createWriteStream(destPath);

    console.log(`Downloading ${targetFileId} to ${destPath}`);

    const res = await drive.files.get(
        { fileId: targetFileId, alt: 'media' },
        { responseType: 'stream' }
    );

    return new Promise((resolve, reject) => {
        dest.on('finish', () => resolve(destPath));
        dest.on('error', reject);
        res.data
            .on('error', reject)
            .pipe(dest);
    });
}

export async function generateMetadata(videoPath: string): Promise<{ title: string; description: string; tags: string[] }> {
    // Using Gemini 1.5 Flash
    const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY!);
    // Fallback to stable 'gemini-pro' if 1.5-flash is unavailable
    const model = genAI.getGenerativeModel({ model: "gemini-pro" });

    // Generate metadata using Gemini via text prompt
    const prompt = `Generate a viral title, description, and 5 hashtags for a short video file named "${path.basename(videoPath)}". 
    The video is likely about interesting facts or entertainment. 
    Format the response as JSON with keys: title, description, tags.`;

    try {
        const result = await model.generateContent(prompt);
        const response = result.response;
        const text = response.text();

        // Simple JSON parsing
        const cleanedText = text.replace(/```json/g, '').replace(/```/g, '').trim();
        return JSON.parse(cleanedText);
    } catch (e: any) {
        console.error("Gemini AI failed:", e);
        if (e.message?.includes('404')) {
            console.warn(`Gemini Model not found via API. Continuing with fallback.`);
        }

        // Fallback for demo if AI fails completely (avoid blocking pipeline)
        console.warn("Using fallback metadata due to AI error.");
        return {
            title: "Amazing Short Video #shorts",
            description: "Check out this cool video! #viral #trending",
            tags: ["shorts", "viral", "trending"]
        };
    }
}

// Helper to download image temp
async function downloadTempImage(url: string): Promise<string> {
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Failed to fetch image: ${res.statusText}`);
    const buffer = await res.arrayBuffer();
    const tempPath = path.join(os.tmpdir(), `wm_${Date.now()}.png`);
    fs.writeFileSync(tempPath, Buffer.from(buffer));
    return tempPath;
}

interface WatermarkOptions {
    text?: string;
    imageUrl?: string;
    opacity?: number;
}

export async function watermarkVideo(inputPath: string, options: WatermarkOptions = {}): Promise<string> {
    const outputPath = inputPath.replace('.mp4', '_watermarked.mp4');
    let watermarkInput = '';
    let isImage = false;
    const opacity = options.opacity || 0.5;

    // 1. Determine Watermark Source
    if (options.imageUrl && options.imageUrl.startsWith('http')) {
        try {
            watermarkInput = await downloadTempImage(options.imageUrl);
            isImage = true;
        } catch (e) {
            console.warn("Failed to download watermark image, falling back to text.", e);
        }
    } else if (options.imageUrl && fs.existsSync(options.imageUrl)) {
        watermarkInput = options.imageUrl;
        isImage = true;
    }

    // Default fallback to local logo if no settings
    if (!watermarkInput && !options.text) {
        const localLogo = path.resolve('public/logo.png');
        if (fs.existsSync(localLogo)) {
            watermarkInput = localLogo;
            isImage = true;
        }
    }

    console.log(`Applying Watermark: ${isImage ? 'Image' : 'Text'} (${watermarkInput || options.text || 'None'})`);

    return new Promise((resolve, reject) => {
        let command = ffmpeg(inputPath);

        if (isImage) {
            // Image Overlay
            command = command.input(watermarkInput).complexFilter([
                `[1:v]scale=150:-1,format=rgba,colorchannelmixer=aa=${opacity}[wm];` +
                `[0:v][wm]overlay=W-w-20:H-h-20` // Bottom right padding
            ]);
        } else if (options.text) {
            // Text Overlay (drawtext)
            // Note: fontfile is required for drawtext in many builds. attempting generic sans.
            // If this fails, we might need a robust font locator. 
            // Using a safe fallback or attempting without fontfile if ffmpeg supports default.
            // Safest: use a very standard font path or skip fontfile if build allows.
            // On Mac/Linux usually /usr/share/fonts... but let's try basic syntax.
            const escapedText = options.text.replace(/:/g, '\\:').replace(/'/g, '');
            command = command.complexFilter([
                `drawtext=text='${escapedText}':fontsize=24:fontcolor=white@${opacity}:x=w-tw-20:y=h-th-20`
            ]);
        } else {
            console.log("No watermark settings found, returning original.");
            return resolve(inputPath);
        }

        command
            .save(outputPath)
            .on('end', () => resolve(outputPath))
            .on('error', (err) => {
                console.error("FFmpeg Error details:", err);
                reject(err);
            });
    });
}

export async function uploadToYouTube(filePath: string, metadata: any, accessToken: string) {
    const auth = new google.auth.OAuth2();
    auth.setCredentials({ access_token: accessToken });
    const youtube = google.youtube({ version: 'v3', auth });

    const res = await youtube.videos.insert({
        part: ['snippet', 'status'],
        requestBody: {
            snippet: {
                title: metadata.title,
                description: metadata.description,
                tags: metadata.tags,
            },
            status: {
                privacyStatus: 'public', // or private for testing
                selfDeclaredMadeForKids: false,
            },
        },
        media: {
            body: fs.createReadStream(filePath),
        },
    });

    return `https://youtu.be/${res.data.id}`;
}

async function uploadToSupabaseStorage(filePath: string, fileName: string): Promise<string> {
    const fileContent = fs.readFileSync(filePath);
    const { data, error } = await supabase.storage
        .from('temp-videos') // bucket must exist
        .upload(fileName, fileContent, {
            contentType: 'video/mp4',
            upsert: true
        });

    if (error) throw error;

    const { data: { publicUrl } } = supabase.storage.from('temp-videos').getPublicUrl(fileName);
    return publicUrl;
}

export async function uploadToInstagram(filePath: string, metadata: any, accessToken: string, instagramAccountId: string) { // simplified ID
    // 1. Upload to public storage
    const fileName = `${Date.now()}_ig.mp4`;
    const videoUrl = await uploadToSupabaseStorage(filePath, fileName);
    console.log("Staged for IG at:", videoUrl);

    // 2. Create Media Container
    // Facebook Graph API
    const version = 'v19.0'; // or latest
    const baseUrl = `https://graph.facebook.com/${version}`;

    // Create Container
    const containerRes = await fetch(`${baseUrl}/${instagramAccountId}/media?video_url=${encodeURIComponent(videoUrl)}&caption=${encodeURIComponent(metadata.description)}&media_type=REELS&access_token=${accessToken}`, { method: 'POST' });
    const containerData = await containerRes.json();

    if (containerData.error) throw new Error(`IG Container Error: ${JSON.stringify(containerData.error)}`);
    const containerId = containerData.id;

    // 3. Publish (might need to wait for status=FINISHED)
    // For robustness, should poll status. For MVP, we presume it's ready or wait a bit.
    // Video processing by IG takes time.
    // Implementation of polling:
    let status = 'IN_PROGRESS';
    let attempts = 0;
    while (status !== 'FINISHED' && attempts < 10) {
        await new Promise(r => setTimeout(r, 5000));
        const statusRes = await fetch(`${baseUrl}/${containerId}?fields=status_code&access_token=${accessToken}`);
        const statusData = await statusRes.json();
        status = statusData.status_code;
        if (status === 'ERROR') throw new Error('IG Processing Failed');
        attempts++;
    }

    const publishRes = await fetch(`${baseUrl}/${instagramAccountId}/media_publish?creation_id=${containerId}&access_token=${accessToken}`, { method: 'POST' });
    const publishData = await publishRes.json();

    if (publishData.error) throw new Error(`IG Publish Error: ${JSON.stringify(publishData.error)}`);

    // Cleanup storage?
    // await supabase.storage.from('temp-videos').remove([fileName]);

    return `https://www.instagram.com/reel/${publishData.id}/`; // ID might not be shortcode. Graph API returns media ID. constructing URL might need permalink field.
}

export async function refreshGoogleToken(userId: string, currentToken: string): Promise<string> {
    // 1. Check if we have a refresh token
    const { data: tokens, error } = await supabase
        .from("integrations")
        .select("refresh_token, updated_at")
        .eq("user_id", userId)
        .eq("provider", "google")
        .single();

    if (error || !tokens || !tokens.refresh_token) {
        console.warn("No refresh token available, using current token.");
        return currentToken;
    }

    // 2. Simple expiry check (1 hour)
    const lastUpdate = new Date(tokens.updated_at).getTime();
    const now = Date.now();
    const oneHour = 3600 * 1000;

    if (now - lastUpdate < (oneHour - 5 * 60 * 1000)) {
        // Less than 55 minutes old, reuse
        return currentToken;
    }

    console.log("Refreshing Google Token...");

    // 3. Refresh using Google Drive/YouTube Client
    // We need CLIENT_ID and SECRET. 
    // Assuming they are in process.env or we fail.
    if (!process.env.GOOGLE_CLIENT_ID || !process.env.GOOGLE_CLIENT_SECRET) {
        throw new Error("Missing GOOGLE_CLIENT_ID or GOOGLE_CLIENT_SECRET env vars for token refresh.");
    }

    const auth = new google.auth.OAuth2(
        process.env.GOOGLE_CLIENT_ID,
        process.env.GOOGLE_CLIENT_SECRET
    );

    auth.setCredentials({ refresh_token: tokens.refresh_token });

    try {
        const { credentials } = await auth.refreshAccessToken();
        const newAccessToken = credentials.access_token;

        if (newAccessToken) {
            // Update DB
            await supabase.from("integrations").update({
                access_token: newAccessToken,
                updated_at: new Date().toISOString()
                // refresh_token might change too? typically reusable, but if new one comes, save it.
                // credentials.refresh_token ? refresh_token: credentials.refresh_token : undefined
            }).match({ user_id: userId, provider: 'google' });

            return newAccessToken;
        }
    } catch (e: any) {
        console.error("Token Refresh Failed:", e);
        // Fallback to existing logic or throw
    }

    return currentToken;
}
