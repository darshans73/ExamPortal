/**
 * Encryption Utility
 * AES-256 encryption for sensitive data fields
 */
const CryptoJS = require('crypto-js');

const ENCRYPTION_KEY = process.env.ENCRYPTION_KEY || 'ExamPortalEncKey2024SecureKey123';

/**
 * Encrypt a string value
 * @param {string} value - Plaintext to encrypt
 * @returns {string} - Encrypted base64 string
 */
const encrypt = (value) => {
  if (!value) return null;
  try {
    const encrypted = CryptoJS.AES.encrypt(value.toString(), ENCRYPTION_KEY).toString();
    return encrypted;
  } catch (error) {
    console.error('Encryption error:', error.message);
    throw new Error('Failed to encrypt data');
  }
};

/**
 * Decrypt an encrypted string
 * @param {string} encryptedValue - Encrypted base64 string
 * @returns {string} - Decrypted plaintext
 */
const decrypt = (encryptedValue) => {
  if (!encryptedValue) return null;
  try {
    const bytes = CryptoJS.AES.decrypt(encryptedValue, ENCRYPTION_KEY);
    return bytes.toString(CryptoJS.enc.Utf8);
  } catch (error) {
    console.error('Decryption error:', error.message);
    throw new Error('Failed to decrypt data');
  }
};

/**
 * Mask sensitive data for display
 * @param {string} value - Value to mask
 * @param {number} visibleChars - Characters to show at end
 * @returns {string} - Masked string like ********1234
 */
const maskSensitiveData = (value, visibleChars = 4) => {
  if (!value) return null;
  const str = value.toString();
  if (str.length <= visibleChars) return '*'.repeat(str.length);
  return '*'.repeat(str.length - visibleChars) + str.slice(-visibleChars);
};

module.exports = { encrypt, decrypt, maskSensitiveData };
