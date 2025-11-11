import * as crypto from 'crypto';

// Base58 alphabet (excluding 0, O, I, l to avoid confusion)
const BASE58_ALPHABET =
  '123456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz';

/**
 * Custom Base58 encoder
 * @param buffer - Buffer to encode
 * @returns Base58 encoded string
 */
function base58Encode(buffer: Buffer): string {
  let encoded = '';
  let num = 0n;

  for (const byte of buffer) {
    num = num * 256n + BigInt(byte);
  }

  if (num === 0n) return BASE58_ALPHABET[0];

  while (num > 0n) {
    encoded = BASE58_ALPHABET[Number(num % 58n)] + encoded;
    num = num / 58n;
  }

  for (const byte of buffer) {
    if (byte !== 0) break;
    encoded = BASE58_ALPHABET[0] + encoded;
  }

  return encoded;
}

/**
 * Custom Base58 decoder
 * @param str - Base58 encoded string
 * @returns Decoded buffer
 */
function base58Decode(str: string): Buffer {
  let num = 0n;

  for (const char of str) {
    num = num * 58n + BigInt(BASE58_ALPHABET.indexOf(char));
  }

  const bytes: number[] = [];
  while (num > 0n) {
    bytes.unshift(Number(num % 256n));
    num = num / 256n;
  }

  for (const char of str) {
    if (BASE58_ALPHABET.indexOf(char) !== 0) break;
    bytes.unshift(0);
  }

  return Buffer.from(bytes);
}

/**
 * Convert Hex Address (41-prefixed) to TRON Base58 Address (T-prefixed)
 * @param hexAddress - Hex address starting with 41 (e.g., "418840E6C55B9ADA326D211D818C34A994AECED808")
 * @returns TRON Base58 address (e.g., "TNPeeaaFB7K9cmo4uQpcU32zGK8G1NYqeL")
 */
export function hexToTronAddress(hexAddress: string): string {
  // Remove 0x prefix if present
  hexAddress = hexAddress.replace(/^0x/, '').toUpperCase();

  // Validate hex format
  if (!/^[0-9A-F]+$/.test(hexAddress)) {
    throw new Error('Invalid hex address format');
  }

  // Convert hex string to bytes
  const addressBytes = Buffer.from(hexAddress, 'hex');

  // Calculate SHA256 hash twice
  const hash1 = crypto.createHash('sha256').update(addressBytes).digest();
  const hash2 = crypto.createHash('sha256').update(hash1).digest();

  // Take first 4 bytes as checksum
  const checksum = hash2.slice(0, 4);

  // Concatenate address with checksum
  const addressWithChecksum = Buffer.concat([addressBytes, checksum]);

  // Encode to Base58
  return base58Encode(addressWithChecksum);
}

/**
 * Convert TRON Base58 Address (T-prefixed) to Hex Address (41-prefixed)
 * @param base58Address - TRON Base58 address (e.g., "TNPeeaaFB7K9cmo4uQpcU32zGK8G1NYqeL")
 * @returns Hex address starting with 41 (e.g., "418840E6C55B9ADA326D211D818C34A994AECED808")
 */
export function tronAddressToHex(base58Address: string): string {
  try {
    // Decode Base58
    const decoded = base58Decode(base58Address);

    // Split address and checksum (last 4 bytes are checksum)
    const addressBytes = decoded.slice(0, -4);
    const checksum = decoded.slice(-4);

    // Verify checksum
    const hash1 = crypto.createHash('sha256').update(addressBytes).digest();
    const hash2 = crypto.createHash('sha256').update(hash1).digest();
    const calculatedChecksum = hash2.slice(0, 4);

    if (!checksum.equals(calculatedChecksum)) {
      throw new Error('Invalid TRON address: checksum mismatch');
    }

    // Convert to hex (without 0x prefix, uppercase)
    return addressBytes.toString('hex').toUpperCase();
  } catch (error) {
    throw new Error(`Failed to convert TRON address to hex: ${error}`);
  }
}

/**
 * Normalize address to hex format for comparison
 * @param address - Address in either hex or base58 format
 * @returns Normalized hex address (uppercase, no prefix)
 */
export function normalizeAddressToHex(address: string): string {
  // If it looks like a Tron Base58 address (starts with T)
  if (address.startsWith('T')) {
    return tronAddressToHex(address);
  }

  // Otherwise treat as hex and normalize
  return address.replace(/^0x/, '').toUpperCase();
}
