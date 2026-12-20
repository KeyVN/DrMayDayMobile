import { Linking } from 'react-native';

export const DEFAULT_NEAREST_FACILITY_QUERY = 'cơ sở y tế gần nhất';

const ALLOWED_MAP_SCHEMES: ReadonlySet<string> = new Set([
  'https:',
  'geo:',
  'maps:',
]);

const SCHEME_PREFIX_REGEX = /^([a-zA-Z][a-zA-Z0-9+.-]*):/;
const HTTPS_HOST_REGEX = /^https:\/\/[^\s/?#\\]+/i;

function hasControlCharacter(value: string): boolean {
  for (let index = 0; index < value.length; index += 1) {
    const code = value.charCodeAt(index);
    if (code <= 0x1f || code === 0x7f) {
      return true;
    }
  }
  return false;
}

export interface OpenSafeMapUrlResult {
  opened: boolean;
  errorMessage?: string;
}

/**
 * Tạo đường dẫn tìm kiếm Google Maps an toàn với query được mã hóa.
 * Nếu query rỗng, mặc định tìm "cơ sở y tế gần nhất".
 */
export function buildGoogleMapsSearchUrl(query: string): string {
  const normalized = query.trim() || DEFAULT_NEAREST_FACILITY_QUERY;
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(
    normalized,
  )}`;
}

/**
 * Whitelist tuyệt đối chỉ cho phép các scheme bản đồ ngoài an toàn: `https:`, `geo:`, `maps:`.
 * Từ chối mọi scheme nguy hiểm hoặc không mong muốn (`javascript:`, `http:`, `file:`, `tel:`, ...).
 */
export function isAllowedExternalMapUrl(url: string): boolean {
  if (typeof url !== 'string') {
    return false;
  }

  const trimmed = url.trim();
  if (!trimmed || hasControlCharacter(trimmed)) {
    return false;
  }

  const schemeMatch = SCHEME_PREFIX_REGEX.exec(trimmed);
  if (!schemeMatch) {
    return false;
  }

  const scheme = `${schemeMatch[1].toLowerCase()}:`;
  if (!ALLOWED_MAP_SCHEMES.has(scheme)) {
    return false;
  }

  if (scheme === 'https:') {
    if (!HTTPS_HOST_REGEX.test(trimmed)) {
      return false;
    }
    try {
      const parsed = new URL(trimmed);
      return parsed.protocol === 'https:' && parsed.hostname.length > 0;
    } catch {
      return false;
    }
  }

  // `geo:` hoặc `maps:` phải có phần nội dung phía sau dấu `:`
  const remainder = trimmed.slice(scheme.length).trim();
  return remainder.length > 0;
}

/**
 * Mở đường dẫn bản đồ bên ngoài sau khi kiểm tra whitelist.
 * Bắt mọi lỗi từ `Linking.openURL` để tránh unhandled rejection trên thiết bị không có ứng dụng bản đồ.
 */
export async function openSafeMapUrl(
  url: string,
): Promise<OpenSafeMapUrlResult> {
  if (!isAllowedExternalMapUrl(url)) {
    return {
      opened: false,
      errorMessage: 'Đường dẫn bản đồ không hợp lệ hoặc không được hỗ trợ.',
    };
  }

  try {
    await Linking.openURL(url.trim());
    return { opened: true };
  } catch {
    return {
      opened: false,
      errorMessage:
        'Không thể mở ứng dụng bản đồ trên thiết bị này. Vui lòng kiểm tra ứng dụng bản đồ và thử lại.',
    };
  }
}
