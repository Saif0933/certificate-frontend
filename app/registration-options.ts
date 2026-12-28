export const forms = {
  "/new-registration": {
    title: "New Registration",
    description: "Prepare your business details for Udyam registration.",
  },
  "/uam-migration": {
    title: "UAM Migration",
    description: "Prepare your Udyog Aadhaar details for migration to Udyam.",
  },
  "/assisted-uam": {
    title: "Assisted UAM",
    description: "Enter the details of your assisted UAM registration.",
  },
};

export type RegistrationPath = keyof typeof forms;
export function isRegistrationPath(path: string): path is RegistrationPath {
  return Object.hasOwn(forms, path);
}
