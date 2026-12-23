export const registrationPaths = {
  NEW_REGISTRATION: "/new-registration",
  UAM_MIGRATION: "/uam-migration",
  ASSISTED_UAM: "/assisted-uam",
} as const;
export type RegistrationKind = keyof typeof registrationPaths;
