import fs from 'fs';
import path from 'path';

async function main() {
    const envPath = path.resolve('.env.local');
    const envContent = fs.readFileSync(envPath, 'utf-8');
    // improved regex to handle quotes and equals
    const match = envContent.match(/GEMINI_API_KEY=["']?([^"'\n]+)["']?/);

    if (!match || !match[1]) {
        console.log("Regex failed to match GEMINI_API_KEY");
        // Fallback: split by line
        const lines = envContent.split('\n');
        const line = lines.find(l => l.startsWith('GEMINI_API_KEY='));
        if (line) {
            const raw = line.split('=')[1].trim();
            const clean = raw.replace(/^["']|["']$/g, '');
            console.log("Using API Key (manual parse) ending in:", clean.slice(-4));
            await checkKey(clean);
        }
        return;
    }

    const apiKey = match[1].trim();
    console.log("Using API Key ending in:", apiKey.slice(-4));
    await checkKey(apiKey);
}

async function checkKey(apiKey: string) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models?key=${apiKey}`;
    const res = await fetch(url);
    const data = await res.json();
    console.log(JSON.stringify(data, null, 2));
}

main();
