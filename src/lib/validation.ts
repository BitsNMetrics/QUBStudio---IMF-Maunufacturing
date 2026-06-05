export function validateGSTIN(gstin: string): string | null {
  const pattern = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z]{1}[1-9A-Z]{1}Z[0-9A-Z]{1}$/;
  if (!gstin.trim()) return "GSTIN is required";
  if (!pattern.test(gstin.toUpperCase())) return "Invalid GSTIN format (15 characters)";
  return null;
}

export function validatePhone(phone: string): string | null {
  const cleaned = phone.replace(/\D/g, "");
  if (!cleaned) return "Phone is required";
  if (cleaned.length !== 10) return "Phone must be 10 digits";
  return null;
}

export function validateEmail(email: string): string | null {
  if (!email.trim()) return "Email is required";
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "Invalid email format";
  return null;
}

export function validatePincode(pincode: string): string | null {
  if (!pincode.trim()) return "PIN code is required";
  if (!/^\d{6}$/.test(pincode)) return "PIN must be 6 digits";
  return null;
}

export function validateRequired(value: string, field: string): string | null {
  if (!value?.trim()) return `${field} is required`;
  return null;
}

export function validatePositiveNumber(value: number, field: string): string | null {
  if (value <= 0) return `${field} must be greater than 0`;
  return null;
}
