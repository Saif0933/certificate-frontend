import type { Prisma } from "@prisma/client";
const contact = {
  applicantName: true,
  email: true,
  mobile: true,
  state: true,
  termsAcceptedAt: true,
} as const;
export const registrationDetails = {
  newRegistration: {
    select: {
      ...contact,
      officeAddress: true,
      pincode: true,
      district: true,
      socialCategory: true,
      organisationType: true,
      businessName: true,
      commencementDate: true,
      mainActivity: true,
      additionalDetails: true,
      maleEmployees: true,
      femaleEmployees: true,
      otherEmployees: true,
      uploadName: true,
      uploadMimeType: true,
    },
  },
  assistedUam: {
    select: { ...contact, udyamRegistrationNumber: true },
  },
  uamMigration: {
    select: {
      ...contact,
      uamNumber: true,
      changesRequested: true,
      requestedUpdates: true,
    },
  },
} satisfies Prisma.CertificateApplicationInclude;
