Product Requirements Document (PRD): AutoReel AI
Project Name: AutoReel AI (Automated Content Distributor) Version: 1.0 Status: Draft

1. Executive Summary
AutoReel AI is a fully automated "set-and-forget" SaaS tool designed to fetch short-form video content from a designated Google Drive folder, process it (metadata generation, watermarking), and publish it daily to YouTube Shorts and Instagram Reels without human intervention.

2. User Flow
Setup: User connects Google Drive (multiple folders), YouTube Channel, and Instagram Business Account via OAuth. User uploads a watermark/logo file.

Trigger (Daily): A scheduled cron job runs automatically (e.g., at 9:00 AM).

Selection: The system scans Drive for videos not yet in the database and selects 3 suitable files (e.g., .mp4, <60s).

AI Processing:

The system analyzes the video (visuals + audio) using Google Gemini 1.5 Flash (Multimodal AI).

Generates a viral Title, Description, Instagram Caption, and Hashtags.

Media Processing:

Applies a watermark/logo overlay to the video using FFmpeg.

Generates a thumbnail (optional, as Shorts/Reels often select their own, but can be forced).

Publishing:

Uploads the watermarked video to YouTube Shorts.

Uploads the watermarked video to Instagram Reels.

Logging: Updates the Supabase database with the posted links and status.

3. Technical Stack
Frontend/Dashboard: Next.js (App Router) – Deployed on Vercel.

Backend/API: Next.js API Routes (Serverless).

Database: Supabase (PostgreSQL).

Long-Running Tasks: Trigger.dev (Highly recommended for Vercel) or Inngest.

Constraint Note: Vercel functions time out after 10-60 seconds. Video processing (watermarking) takes longer. We must offload this to a background worker like Trigger.dev which integrates seamlessly with Vercel.

AI Engine: Google Gemini 1.5 Flash (via Google AI Studio API) – chosen for superior video understanding and speed.

Video Processing: fluent-ffmpeg (running in the Trigger.dev worker container).

Storage: Google Drive (Source), Supabase Storage (Temp/Watermarked files).

4. Detailed Features & Requirements
4.1. Google Drive Integration
Auth: OAuth 2.0 with drive.readonly scope.

Function: Recursively scan folders.

Filter: Select videos between 5s and 60s duration.

Logic: Select * FROM Drive WHERE id NOT IN (SELECT drive_id FROM database) LIMIT 3.

4.2. Automated Content Processing (The "Brain")
Input: Video File Stream.

AI Task: Send video to Gemini 1.5 Flash.

Prompt: "Analyze this video's audio and visual humor. Generate a clickbait title (under 50 chars), a description (SEO optimized), and an Instagram caption with 30 relevant hashtags."

Watermarking:

Use FFmpeg to overlay logo.png at coordinates (W-w-10):(H-h-10) (bottom right) or custom position.

4.3. Publishing Engine
YouTube Data API v3:

Upload endpoint: videos.insert.

Privacy: Public.

Tags: Extracted from AI response.

Instagram Graph API:

Step 1: Create Container (POST /media with media_type=REELS).

Step 2: Publish Container (POST /media_publish).

Note: Requires an Instagram Business account linked to a Facebook Page.

5. Database Schema (Supabase)
Run this in your Supabase SQL Editor:

SQL

-- Table to store connected accounts
create table accounts (
  id uuid default gen_random_uuid() primary key,
  provider text not null, -- 'google_drive', 'youtube', 'instagram'
  access_token text not null,
  refresh_token text not null,
  created_at timestamp with time zone default now()
);

-- Table to track video history
create table videos (
  id uuid default gen_random_uuid() primary key,
  drive_file_id text unique not null,
  drive_link text not null,
  file_name text,
  status text default 'pending', -- 'processing', 'published', 'failed'
  
  -- AI Generated Metadata
  title text,
  description text,
  caption text,
  
  -- Publish Links
  youtube_url text,
  instagram_url text,
  
  created_at timestamp with time zone default now(),
  published_at timestamp with time zone
);

