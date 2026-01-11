export type Json =
    | string
    | number
    | boolean
    | null
    | { [key: string]: Json | undefined }
    | Json[]

export interface Database {
    public: {
        Tables: {
            videos: {
                Row: {
                    id: string
                    user_id: string
                    drive_id: string
                    status: 'pending' | 'processing' | 'published' | 'failed'
                    metadata_json: Json | null
                    publish_links: Json | null
                    current_step: string | null
                    created_at: string
                }
                Insert: {
                    id?: string
                    user_id: string
                    drive_id: string
                    status?: 'pending' | 'processing' | 'published' | 'failed'
                    metadata_json?: Json | null
                    publish_links?: Json | null
                    current_step?: string | null
                    created_at?: string
                }
                Update: {
                    id?: string
                    user_id?: string
                    drive_id?: string
                    status?: 'pending' | 'processing' | 'published' | 'failed'
                    metadata_json?: Json | null
                    publish_links?: Json | null
                    current_step?: string | null
                    updated_at?: string
                }
            }
            integrations: {
                Row: {
                    id: string
                    user_id: string
                    provider: string
                    access_token: string | null
                    refresh_token: string | null
                    expires_at: string | null
                    created_at: string
                    updated_at: string
                }
                Insert: {
                    id?: string
                    user_id: string
                    provider: string
                    access_token?: string | null
                    refresh_token?: string | null
                    expires_at?: string | null
                    created_at?: string
                    updated_at?: string
                }
                Update: {
                    id?: string
                    user_id?: string
                    provider?: string
                    access_token?: string | null
                    refresh_token?: string | null
                    expires_at?: string | null
                    created_at?: string
                    updated_at?: string
                }
            }
            job_logs: {
                Row: {
                    id: string
                    video_id: string
                    message: string
                    level: string
                    created_at: string
                }
                Insert: {
                    id?: string
                    video_id: string
                    message: string
                    level?: string
                    created_at?: string
                }
                Update: {
                    id?: string
                    video_id?: string
                    message?: string
                    level?: string
                    created_at?: string
                }
            }
        }
    }
}
