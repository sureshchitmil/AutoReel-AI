'use client'

import { useState, useEffect } from 'react'
import { createClient } from '@/utils/supabase'
import { useChannel } from '@/components/ChannelLayout'
import { Loader, Save, HardDrive, Type, Image as ImageIcon } from 'lucide-react'

// Settings Interface
interface ChannelSettings {
    watermark_text?: string;
    watermark_image_url?: string;
    watermark_opacity?: number;
    drive_folder_id?: string;
}

export default function SettingsPage() {
    const { selectedChannel, loading: channelLoading } = useChannel()
    const [settings, setSettings] = useState<ChannelSettings>({
        watermark_text: '',
        watermark_image_url: '',
        watermark_opacity: 0.5,
        drive_folder_id: ''
    })
    const [loading, setLoading] = useState(false)
    const [saving, setSaving] = useState(false)
    const [uploading, setUploading] = useState(false)
    const supabase = createClient()

    const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (!e.target.files || e.target.files.length === 0) return;
        if (!selectedChannel) return alert("No channel selected");

        const file = e.target.files[0];
        setUploading(true);

        try {
            const fileExt = file.name.split('.').pop();
            const fileName = `${selectedChannel.id}/watermark_${Date.now()}.${fileExt}`;

            const { error: uploadError } = await supabase.storage
                .from('watermarks')
                .upload(fileName, file, { upsert: true });

            if (uploadError) throw uploadError;

            const { data: publicUrlData } = supabase.storage
                .from('watermarks')
                .getPublicUrl(fileName);

            handleChange('watermark_image_url', publicUrlData.publicUrl);
        } catch (error: any) {
            alert('Upload failed: ' + error.message);
        } finally {
            setUploading(false);
        }
    }

    useEffect(() => {
        if (selectedChannel) {
            fetchSettings()
        }
    }, [selectedChannel])

    const fetchSettings = async () => {
        setLoading(true)
        const { data, error } = await supabase
            .from('channels')
            .select('settings')
            .eq('id', selectedChannel?.id)
            .single()

        if (data && data.settings) {
            setSettings({
                watermark_text: data.settings.watermark_text || '',
                watermark_image_url: data.settings.watermark_image_url || '',
                watermark_opacity: data.settings.watermark_opacity || 0.5, // Default to 0.5
                drive_folder_id: data.settings.drive_folder_id || ''
            })
        }
        setLoading(false)
    }

    const handleSave = async () => {
        if (!selectedChannel) return
        setSaving(true)

        const { error } = await supabase
            .from('channels')
            .update({ settings: settings })
            .eq('id', selectedChannel.id)

        if (error) {
            alert('Failed to save settings: ' + error.message)
        } else {
            // alert('Settings Saved!')
        }
        setSaving(false)
    }

    // Auto-save on blur or explicitly
    const handleChange = (key: keyof ChannelSettings, value: any) => {
        setSettings(prev => ({ ...prev, [key]: value }))
    }

    if (channelLoading || !selectedChannel) {
        return <div className="p-8 text-center text-gray-500">Loading settings...</div>
    }

    return (
        <div className="p-8 max-w-3xl mx-auto space-y-8">
            <div className="flex justify-between items-center mb-6">
                <div>
                    <h1 className="text-3xl font-bold text-gray-900">Channel Settings</h1>
                    <p className="text-sm text-gray-500">Configure default behaviors for <strong>{selectedChannel.name}</strong></p>
                </div>
                <button
                    onClick={handleSave}
                    disabled={saving}
                    className="bg-black text-white px-4 py-2 rounded-md hover:bg-gray-800 flex items-center gap-2"
                >
                    {saving ? <Loader size={16} className="animate-spin" /> : <Save size={16} />}
                    Save Changes
                </button>
            </div>

            {/* Watermark Section */}
            <div className="bg-white p-6 rounded-lg shadow space-y-6">
                <h2 className="text-xl font-semibold flex items-center gap-2">
                    <ImageIcon size={20} className="text-blue-600" /> Branding & Watermark
                </h2>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Watermark Text</label>
                        <div className="relative">
                            <span className="absolute inset-y-0 left-0 pl-3 flex items-center text-gray-400">
                                <Type size={14} />
                            </span>
                            <input
                                type="text"
                                className="w-full pl-8 p-2 border rounded-md"
                                placeholder="e.g. @MyChannelName"
                                value={settings.watermark_text}
                                onChange={(e) => handleChange('watermark_text', e.target.value)}
                            />
                        </div>
                        <p className="text-xs text-gray-400 mt-1">Text overlay enabled if image is missing.</p>
                    </div>

                    <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Watermark Image URL</label>
                        <div className="flex gap-2">
                            <input
                                type="url"
                                className="flex-1 p-2 border rounded-md bg-gray-50 text-gray-500"
                                placeholder="https://..."
                                value={settings.watermark_image_url}
                                onChange={(e) => handleChange('watermark_image_url', e.target.value)}
                                readOnly // Make it read-only as it's set by upload or direct input
                            />
                            {settings.watermark_image_url && (
                                <img src={settings.watermark_image_url} alt="Preview" className="h-10 w-10 object-contain border rounded bg-white" />
                            )}
                        </div>

                        <div className="mt-2">
                            <label className="block text-xs font-medium text-gray-700 mb-1">Upload Image</label>
                            <input
                                type="file"
                                accept="image/*"
                                onChange={handleUpload}
                                disabled={uploading} // Disable during upload
                                className="block w-full text-sm text-gray-500
                                  file:mr-4 file:py-2 file:px-4
                                  file:rounded-full file:border-0
                                  file:text-sm file:font-semibold
                                  file:bg-blue-50 file:text-blue-700
                                  hover:file:bg-blue-100"
                            />
                            {uploading && <p className="text-xs text-gray-500 mt-1 flex items-center gap-1"><Loader size={12} className="animate-spin" /> Uploading...</p>}
                        </div>
                        <p className="text-xs text-gray-400 mt-1">Replaces text if provided.</p>
                    </div>
                </div>

                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Opacity: {Math.round(settings.watermark_opacity! * 100)}%</label>
                    <input
                        type="range"
                        min="0.1"
                        max="1"
                        step="0.1"
                        className="w-full"
                        value={settings.watermark_opacity}
                        onChange={(e) => handleChange('watermark_opacity', parseFloat(e.target.value))}
                    />
                </div>
            </div>

            {/* Google Drive Section */}
            <div className="bg-white p-6 rounded-lg shadow space-y-6">
                <h2 className="text-xl font-semibold flex items-center gap-2">
                    <HardDrive size={20} className="text-green-600" /> Content Source
                </h2>

                <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Default Google Drive Folder ID</label>
                    <input
                        type="text"
                        className="w-full p-2 border rounded-md font-mono text-sm"
                        placeholder="e.g. 1A2b3C4d5E6f..."
                        value={settings.drive_folder_id}
                        onChange={(e) => handleChange('drive_folder_id', e.target.value)}
                    />
                    <p className="text-xs text-gray-500 mt-2">
                        If set, the "Add Video" button will simplify the input or default to this folder.
                    </p>
                </div>
            </div>
        </div>
    )
}
