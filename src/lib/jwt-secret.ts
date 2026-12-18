const MIN_SECRET_LENGTH = 32;

let cachedSecret: Uint8Array | null = null;

export function getJwtSecret(): Uint8Array {
    const secret = process.env.JWT_SECRET;
    if (!secret || secret.length < MIN_SECRET_LENGTH) {
        throw new Error(`JWT_SECRET must be set to a string of at least ${MIN_SECRET_LENGTH} characters`);
    }
    if (!cachedSecret) {
        cachedSecret = new TextEncoder().encode(secret);
    }
    return cachedSecret;
}
