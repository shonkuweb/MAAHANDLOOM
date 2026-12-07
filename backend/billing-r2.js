import crypto from "crypto";
import path from "path";

const DEFAULT_R2_CONFIG = {
    accountId: "d098e896b8f7dc0403ad3a16f592dfe6",
    bucketName: "chf-media",
    accessKeyId: "f95b6dce449f4bb721ce54aa3b2f4e2b",
    secretAccessKey: "401cb76e46f0f908fcd78b5b2fbd75e92a4bbc1d26adbffbb3c37ef14fcc2ca1",
    publicUrl: "https://pub-ce8688bc6c654bcfb99716f7c9373bcd.r2.dev"
};

export function getR2Config() {
    return {
        accountId: (process.env.R2_ACCOUNT_ID || DEFAULT_R2_CONFIG.accountId).trim(),
        bucketName: (process.env.R2_BUCKET_NAME || DEFAULT_R2_CONFIG.bucketName).trim(),
        accessKeyId: (process.env.R2_ACCESS_KEY_ID || DEFAULT_R2_CONFIG.accessKeyId).trim(),
        secretAccessKey: (process.env.R2_SECRET_ACCESS_KEY || DEFAULT_R2_CONFIG.secretAccessKey).trim(),
        publicUrl: (process.env.R2_PUBLIC_URL || DEFAULT_R2_CONFIG.publicUrl).trim().replace(/\/+$/, "")
    };
}

function hmacSha256(key, str) {
    return crypto.createHmac("sha256", key).update(str, "utf8").digest();
}

function sha256(data) {
    return crypto.createHash("sha256").update(data).digest("hex");
}

function getSignatureKey(key, dateStamp, regionName, serviceName) {
    const kDate = hmacSha256("AWS4" + key, dateStamp);
    const kRegion = hmacSha256(kDate, regionName);
    const kService = hmacSha256(kRegion, serviceName);
    const kSigning = hmacSha256(kService, "aws4_request");
    return kSigning;
}

function resolveExtension(mimeType = "image/jpeg", fileName = "") {
    const cleanMime = String(mimeType || "").split(";")[0].trim().toLowerCase();
    const mimeSubtype = cleanMime.split("/")[1]?.replace("+xml", "");
    if (mimeSubtype === "jpeg") return "jpg";
    if (mimeSubtype === "quicktime") return "mov";
    if (mimeSubtype && /^[a-z0-9]+$/.test(mimeSubtype)) return mimeSubtype;

    const extFromName = path.extname(String(fileName || "")).replace(".", "").toLowerCase();
    if (extFromName && /^[a-z0-9]+$/.test(extFromName)) return extFromName;
    return "jpg";
}

function sanitizeFolder(folder = "billing") {
    const cleaned = String(folder || "billing")
        .replace(/[^a-zA-Z0-9/_-]/g, "")
        .replace(/^\/+|\/+$/g, "");
    return cleaned || "billing";
}

export function isR2PublicUrl(value) {
    if (!value || typeof value !== "string") return false;
    const { publicUrl } = getR2Config();
    return value.startsWith(`${publicUrl}/`);
}

/**
 * Upload binary or base64 file directly to Cloudflare R2 bucket using AWS S3 Signature v4.
 */
export async function uploadToR2(fileData, mimeType = "image/jpeg", fileName = "", folder = "billing") {
    const { accountId, bucketName, accessKeyId, secretAccessKey, publicUrl } = getR2Config();

    let resolvedMime = String(mimeType || "image/jpeg").split(";")[0].trim() || "image/jpeg";
    let buffer;
    if (typeof fileData === "string") {
        if (fileData.startsWith("data:")) {
            const matches = fileData.match(/^data:([^;]+);base64,(.+)$/s);
            if (matches && matches.length === 3) {
                resolvedMime = matches[1].split(";")[0].trim() || resolvedMime;
                buffer = Buffer.from(matches[2], "base64");
            } else {
                const commaIdx = fileData.indexOf(",");
                buffer = Buffer.from(commaIdx >= 0 ? fileData.slice(commaIdx + 1) : fileData, "base64");
            }
        } else {
            buffer = Buffer.from(fileData, "base64");
        }
    } else if (Buffer.isBuffer(fileData)) {
        buffer = fileData;
    } else {
        buffer = Buffer.from(fileData);
    }

    if (!buffer || buffer.length === 0) {
        throw new Error("Empty file payload for R2 upload");
    }

    const ext = resolveExtension(resolvedMime, fileName);
    const safeFolder = sanitizeFolder(folder);
    const uniqueKey = `${safeFolder}/${Date.now()}-${crypto.randomBytes(6).toString("hex")}.${ext}`;

    const host = `${accountId}.r2.cloudflarestorage.com`;
    const endpoint = `https://${host}/${bucketName}/${uniqueKey}`;

    const now = new Date();
    const amzDate = now.toISOString().replace(/[:-]|\.\d{3}/g, "");
    const dateStamp = amzDate.substring(0, 8);
    const region = "auto";
    const service = "s3";

    const payloadHash = sha256(buffer);
    const canonicalUri = `/${bucketName}/${uniqueKey}`;
    const canonicalQuerystring = "";

    const canonicalHeaders =
        `content-type:${resolvedMime}\n` +
        `host:${host}\n` +
        `x-amz-content-sha256:${payloadHash}\n` +
        `x-amz-date:${amzDate}\n`;
    const signedHeaders = "content-type;host;x-amz-content-sha256;x-amz-date";

    const canonicalRequest =
        `PUT\n` +
        `${canonicalUri}\n` +
        `${canonicalQuerystring}\n` +
        `${canonicalHeaders}\n` +
        `${signedHeaders}\n` +
        `${payloadHash}`;

    const credentialScope = `${dateStamp}/${region}/${service}/aws4_request`;
    const stringToSign =
        `AWS4-HMAC-SHA256\n` +
        `${amzDate}\n` +
        `${credentialScope}\n` +
        `${sha256(canonicalRequest)}`;

    const signingKey = getSignatureKey(secretAccessKey, dateStamp, region, service);
    const signature = crypto.createHmac("sha256", signingKey).update(stringToSign, "utf8").digest("hex");

    const authorizationHeader = `AWS4-HMAC-SHA256 Credential=${accessKeyId}/${credentialScope}, SignedHeaders=${signedHeaders}, Signature=${signature}`;

    try {
        const response = await fetch(endpoint, {
            method: "PUT",
            headers: {
                "Content-Type": resolvedMime,
                "x-amz-content-sha256": payloadHash,
                "x-amz-date": amzDate,
                "Authorization": authorizationHeader,
            },
            body: buffer,
        });

        if (!response.ok) {
            const errorText = await response.text();
            console.error("R2 Upload HTTP Error:", response.status, errorText);
            throw new Error(`R2 Upload failed: ${response.status} ${response.statusText} - ${errorText}`);
        }

        const resultUrl = `${publicUrl}/${uniqueKey}`;
        console.log("R2 Upload Success:", resultUrl);
        return resultUrl;
    } catch (err) {
        console.error("Cloudflare R2 Upload Error:", err);
        throw err;
    }
}

/**
 * Ensures a single image/video asset lives in Cloudflare R2.
 * - Base64 data URIs are always uploaded to R2.
 * - External http(s) URLs are optionally mirrored to R2 when mirrorExternal=true.
 */
export async function ensureAssetInR2(value, { folder = "products", mirrorExternal = false, cache = null } = {}) {
    if (!value || typeof value !== "string") return "";
    const trimmed = value.trim();
    if (!trimmed) return "";

    if (isR2PublicUrl(trimmed)) {
        return trimmed;
    }

    if (cache && cache.has(trimmed)) {
        return cache.get(trimmed);
    }

    let uploadedUrl = trimmed;

    if (trimmed.startsWith("data:")) {
        uploadedUrl = await uploadToR2(trimmed, undefined, "", folder);
    } else if (mirrorExternal && (trimmed.startsWith("http://") || trimmed.startsWith("https://"))) {
        const res = await fetch(trimmed);
        if (!res.ok) {
            throw new Error(`Failed to fetch external asset (${res.status}): ${trimmed}`);
        }
        const arrayBuf = await res.arrayBuffer();
        const contentType = res.headers.get("content-type")?.split(";")[0]?.trim() || "image/jpeg";
        uploadedUrl = await uploadToR2(Buffer.from(arrayBuf), contentType, trimmed, folder);
    }

    if (cache) {
        cache.set(trimmed, uploadedUrl);
    }
    return uploadedUrl;
}

/**
 * Normalizes all media fields of a product payload so every image/video lives in Cloudflare R2.
 */
export async function normalizeProductMediaToR2(payload = {}, { mirrorExternal = false } = {}) {
    const cache = new Map();

    const rawImages = Array.isArray(payload.images) ? payload.images.filter(Boolean) : [];
    const normalizedImages = [];
    for (const img of rawImages) {
        const nextUrl = await ensureAssetInR2(img, { folder: "products", mirrorExternal, cache });
        if (nextUrl) normalizedImages.push(nextUrl);
    }

    let normalizedPrimary = "";
    if (payload.image) {
        normalizedPrimary = await ensureAssetInR2(payload.image, { folder: "products", mirrorExternal, cache });
    }
    if (!normalizedPrimary && normalizedImages.length > 0) {
        normalizedPrimary = normalizedImages[0];
    }
    if (normalizedPrimary && normalizedImages.length === 0) {
        normalizedImages.push(normalizedPrimary);
    }

    const rawColors = Array.isArray(payload.colors) ? payload.colors : [];
    const normalizedColors = [];
    for (const color of rawColors) {
        if (!color || typeof color !== "object") continue;
        const cImgs = Array.isArray(color.images) ? color.images.filter(Boolean) : [];
        const nextCImgs = [];
        for (const cImg of cImgs) {
            const nextUrl = await ensureAssetInR2(cImg, { folder: "products", mirrorExternal, cache });
            if (nextUrl) nextCImgs.push(nextUrl);
        }
        normalizedColors.push({ ...color, images: nextCImgs });
    }

    const rawVideos = Array.isArray(payload.videos) ? payload.videos.filter(Boolean) : [];
    const normalizedVideos = [];
    for (const vid of rawVideos) {
        const nextUrl = await ensureAssetInR2(vid, { folder: "products/videos", mirrorExternal: false, cache });
        if (nextUrl) normalizedVideos.push(nextUrl);
    }

    return {
        image: normalizedPrimary,
        images: normalizedImages,
        colors: normalizedColors,
        videos: normalizedVideos
    };
}

export default {
    getR2Config,
    isR2PublicUrl,
    uploadToR2,
    ensureAssetInR2,
    normalizeProductMediaToR2
};
