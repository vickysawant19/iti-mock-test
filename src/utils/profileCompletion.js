export const MISSING_PROFILE_PROMPT_INTERVAL_MS = 30 * 60 * 1000; // 30 minutes

export const ADDITIONAL_STUDENT_PROFILE_FIELDS = [
  {
    key: "motherName",
    label: "Mother's Name",
    placeholder: "Enter mother's full name",
    helper: "Required for DVET Progress Card & ITI records.",
    maxLength: 100,
    options: [],
  },
  {
    key: "religion",
    label: "Religion",
    placeholder: "e.g. Hindu, Muslim, Buddhist...",
    helper: "Tap a common option below or type your religion.",
    maxLength: 50,
    options: ["Hindu", "Muslim", "Buddhist", "Christian", "Sikh", "Jain", "Other"],
  },
  {
    key: "category",
    label: "Category",
    placeholder: "e.g. Open / OBC / SC / ST",
    helper: "Select or type your admission category.",
    maxLength: 50,
    options: ["General / Open", "OBC", "SC", "ST", "VJNT", "NT-B", "NT-C", "NT-D", "SBC", "EWS", "SEBC"],
  },
  {
    key: "qualification",
    label: "Educational Qualification",
    placeholder: "e.g. 10th Pass (SSC) / 12th Pass",
    helper: "Select your highest completed school/college qualification.",
    maxLength: 100,
    options: ["8th Pass", "10th Pass (SSC)", "12th Pass (HSC)", "Diploma", "Graduate", "Other"],
  },
  {
    key: "aadharNo",
    label: "Aadhar No.",
    placeholder: "1234 5678 9012",
    helper: "Enter your 12-digit Aadhar number.",
    maxLength: 20,
    options: [],
  },
];

export function normalizeAadharNumber(raw) {
  if (raw === null || raw === undefined) return "";
  const digits = String(raw).replace(/\D/g, "");
  if (!digits) return "";
  if (digits.length === 12) {
    return `${digits.slice(0, 4)} ${digits.slice(4, 8)} ${digits.slice(8, 12)}`;
  }
  return String(raw).trim();
}

export function validateAadharField(raw) {
  const str = String(raw || "").trim();
  if (!str) return "Aadhar number is required.";
  const digits = str.replace(/\D/g, "");
  if (!/^\d{12}$/.test(digits)) {
    return "Aadhar number must be exactly 12 digits.";
  }
  return true;
}

export function getMissingAdditionalStudentFields(profile) {
  if (!profile) return [];
  return ADDITIONAL_STUDENT_PROFILE_FIELDS.filter(({ key }) => {
    const val = profile[key];
    return val === null || val === undefined || String(val).trim() === "";
  });
}

const PROMPT_EXCLUDED_PATH_PREFIXES = [
  "/login",
  "/signup",
  "/forget-password",
  "/reset-pass",
  "/quota-exceeded",
  "/onboarding",
  "/profile/edit",
  "/start-mock-test",
  "/attain-test",
  "/show-mock-test",
];

export function shouldPromptMissingDetails({
  profile,
  user,
  pathname = "/",
  nowMs = Date.now(),
  nextPromptAt = 0,
}) {
  if (!user?.$id || !profile?.$id) return false;

  const userLabels = Array.isArray(user.labels) ? user.labels : [];
  const profileRoles = Array.isArray(profile.role) ? profile.role : [];
  const isStaff =
    userLabels.includes("Teacher") ||
    userLabels.includes("admin") ||
    profileRoles.includes("Teacher") ||
    profileRoles.includes("admin");
  if (isStaff) return false;

  if (
    PROMPT_EXCLUDED_PATH_PREFIXES.some(
      (prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`)
    )
  ) {
    return false;
  }

  const missing = getMissingAdditionalStudentFields(profile);
  if (missing.length === 0) return false;

  const snoozeUntil = Number(nextPromptAt) || 0;
  return nowMs >= snoozeUntil;
}

/**
 * Checks if a user profile is considered complete.
 * Required core fields: userName, role, DOB, address
 *
 * @param {object|null} profile - The user profile document
 * @returns {{ isComplete: boolean, missingFields: string[] }}
 */
export function checkProfileCompletion(profile) {
  if (!profile) {
    return { isComplete: false, missingFields: ["userName", "role", "DOB", "address"] };
  }

  const requiredFields = [
    { key: "userName", label: "Full Name" },
    { key: "role", label: "Role" },
    { key: "DOB", label: "Date of Birth" },
    { key: "address", label: "Address" },
  ];

  const missingFields = requiredFields
    .filter(({ key }) => {
      const val = profile[key];
      if (Array.isArray(val)) return val.length === 0;
      return !val;
    })
    .map(({ label }) => label);

  return {
    isComplete: missingFields.length === 0,
    missingFields,
  };
}
