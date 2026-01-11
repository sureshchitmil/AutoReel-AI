import { google } from 'googleapis';
import { createClient } from './supabase-server'; // Note: server-only
// We need a version that works for both API (server) and Worker (node).
// The worker uses 'createClient' from supabase-js, the App Router uses @supabase/ssr or similar.
// For now, let's keep it simple and assume standard supabase-js client is passed or created if needed.
// Actually, `jobs/utils.ts` uses `createClient` from `@supabase/supabase-js`. 
// `app/api/videos/route.ts` uses `@/utils/supabase-server` (which likely uses headers/cookies).
// To share logic, we should probably just accept the access_token or the Supabase client as an arg where possible, 
// OR duplicate slightly if deps differ significantly. 
// Let's make this file independent of Supabase client for token refreshing if possible, 
// OR accept the client as a parameter.

export async function refreshGoogleToken(userId: string, currentToken: string, supabaseClient: any): Promise<string> {
    // 1. Check if we have a refresh token
    const { data: tokens, error } = await supabaseClient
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
            await supabaseClient.from("integrations").update({
                access_token: newAccessToken,
                updated_at: new Date().toISOString()
            }).match({ user_id: userId, provider: 'google' });

            return newAccessToken;
        }
    } catch (e: any) {
        console.error("Token Refresh Failed:", e);
    }

    return currentToken;
}

export async function listVideosInFolder(folderId: string, accessToken: string) {
    const auth = new google.auth.OAuth2();
    auth.setCredentials({ access_token: accessToken });
    const drive = google.drive({ version: 'v3', auth });

    const list = await drive.files.list({
        q: `'${folderId}' in parents and mimeType contains 'video/' and trashed = false`,
        pageSize: 100, // Reasonable limit for bulk
        fields: 'files(id, name, mimeType)'
    });

    return list.data.files || [];
}

export async function getDriveFileMetadata(fileId: string, accessToken: string) {
    const auth = new google.auth.OAuth2();
    auth.setCredentials({ access_token: accessToken });
    const drive = google.drive({ version: 'v3', auth });

    const meta = await drive.files.get({
        fileId: fileId,
        fields: 'id, name, mimeType'
    });

    return meta.data;
}
