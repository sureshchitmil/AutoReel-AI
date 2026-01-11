import { task } from "@trigger.dev/sdk/v3";
import { createClient } from "@supabase/supabase-js";
import { google } from "googleapis";
// import camelCase from "camelcase";

// Initialize Supabase client for the job (using service role)
const supabase = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export const processVideo = task({
    id: "process-video",
    machine: {
        preset: "large-1x",
    },
    retry: {
        maxAttempts: 3,
        minTimeoutInMs: 1000,
        maxTimeoutInMs: 10000,
        factor: 2,
    },
    run: async (payload: { videoId: string; userId: string; driveId?: string }) => {
        // Helper to log to DB and Console
        const log = async (message: string, level: 'info' | 'error' | 'success' = 'info') => {
            console.log(`[${level.toUpperCase()}] ${message}`);
            // Use loose typing to avoid TS issues if types aren't perfectly synced in dev environment
            await (supabase.from('job_logs') as any).insert({
                video_id: payload.videoId,
                message,
                level
            });
        };

        await log(`Starting job for video ID: ${payload.videoId}`);

        // 1. Fetch video record and user tokens
        const { data: video, error: videoError } = await supabase
            .from("videos")
            .select("*")
            .eq("id", payload.videoId)
            .single();

        if (videoError || !video) {
            const msg = `Video not found: ${videoError?.message}`;
            await log(msg, 'error');
            throw new Error(msg);
        }

        // Use driveId from payload or fallback to DB
        const driveId = payload.driveId || video.drive_id;

        // Fetch tokens (assuming user has linked accounts)
        const { data: tokens, error: tokenError } = await supabase
            .from("integrations")
            .select("*")
            .eq("user_id", payload.userId);

        let googleToken = tokens?.find((t) => t.provider === "google")?.access_token;

        if (!googleToken) {
            await log("Google account not connected", 'error');
            throw new Error("Google account not connected");
        }

        // Initial Status Update
        await supabase.from("videos").update({ status: "processing", current_step: "starting" }).eq("id", payload.videoId);

        try {
            // 2. Download from Drive
            await log("Step 1/5: Downloading video from Google Drive...", 'info');
            await supabase.from("videos").update({ current_step: "downloading" }).eq("id", payload.videoId);

            const { downloadFromDrive, generateMetadata, watermarkVideo, uploadToYouTube, refreshGoogleToken } = await import('./utils');

            // Refresh token if needed
            googleToken = await refreshGoogleToken(payload.userId, googleToken);

            const rawVideoPath = await downloadFromDrive(driveId, googleToken);
            await log("Download complete!", 'success');

            // 3. AI Metadata
            await log("Step 2/5: Analyzing video content with Gemini AI...", 'info');
            await supabase.from("videos").update({ current_step: "analyzing" }).eq("id", payload.videoId);

            let metadata;
            try {
                metadata = await generateMetadata(rawVideoPath);
                await log(`Analysis complete. Title: "${metadata.title}"`, 'success');
            } catch (err: any) {
                await log(`AI Analysis failed: ${err.message}`, 'error');
                throw err;
            }

            // 4. Watermark & Branding
            await log("Step 3/5: Processing video (watermarking)...", 'info');

            // Fetch Channel Settings
            let wmOptions = {};
            if (video.channel_id) {
                const { data: channel } = await supabase.from('channels').select('settings').eq('id', video.channel_id).single();
                if (channel?.settings) {
                    wmOptions = {
                        text: channel.settings.watermark_text,
                        imageUrl: channel.settings.watermark_image_url,
                        opacity: channel.settings.watermark_opacity
                    };
                    await log(`Applying Channel Watermark settings...`, 'info');
                }
            }

            await supabase.from("videos").update({
                metadata_json: metadata,
                current_step: "editing"
            }).eq("id", payload.videoId);

            const finalVideoPath = await watermarkVideo(rawVideoPath, wmOptions);
            await log("Video processing complete.", 'success');

            // 5. YouTube Upload
            await log("Step 4/5: Uploading to YouTube...", 'info');
            await supabase.from("videos").update({ current_step: "uploading_youtube" }).eq("id", payload.videoId);
            const youtubeLink = await uploadToYouTube(finalVideoPath, metadata, googleToken);
            await log(`YouTube upload successful: ${youtubeLink}`, 'success');

            // 6. Instagram Upload
            await log("Step 5/5: Uploading to Instagram...", 'info');
            await supabase.from("videos").update({ current_step: "uploading_instagram" }).eq("id", payload.videoId);

            const instagramAccountId = process.env.INSTAGRAM_ACCOUNT_ID;
            if (!instagramAccountId) {
                await log("INSTAGRAM_ACCOUNT_ID not set, skipping IG upload.", 'info');
            } else {
                await log("Instagram upload module pending implementation.", 'info');
            }

            await log("All steps completed successfully!", 'success');

            // Update DB
            await supabase
                .from("videos")
                .update({
                    status: "published",
                    metadata_json: metadata,
                    publish_links: { youtube: youtubeLink },
                    current_step: "completed"
                })
                .eq("id", payload.videoId);

            return { success: true, videoId: payload.videoId, youtubeLink };

        } catch (error: any) {
            console.error("Processing failed:", error);
            await log(`Job failed: ${error.message}`, 'error');
            await supabase.from("videos").update({ status: "failed", current_step: "failed: " + error.message }).eq("id", payload.videoId);
            throw error;
        }
    },
});
