export const forms = {
  "/new-registration": {
    title: "New Registration",
    description: "Prepare your business details for Udyam registration.",
    destination: "UdyamRegistration.aspx",
  },
  "/uam-migration": {
    title: "UAM Migration",
    description: "Prepare your Udyog Aadhaar details for migration to Udyam.",
    destination: "UdyamRegistrationExist.aspx",
  },
  "/assisted-uam": {
    title: "Assisted UAM",
    description: "Enter the details of your assisted UAM registration.",
    // The direct assisted form returned 404. Link to the portal's current menu entry.
    destination: "#:~:text=Assisted%20UAM%20Migration",
  },
};

export type RegistrationPath = keyof typeof forms;
export function isRegistrationPath(path: string): path is RegistrationPath {
  return Object.hasOwn(forms, path);
}

export function portalUrl(path: RegistrationPath) {
  return "https://udyamregistration.gov.in/" + forms[path].destination;
}
