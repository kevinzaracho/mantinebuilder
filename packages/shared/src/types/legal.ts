/**
 * Individual package license information
 */
export interface PackageLicense {
  name: string;
  version: string;
  license: string;
  repository: string | null;
  publisher: string | null;
  url: string | null;
}

/**
 * License summary by license type
 */
export interface LicenseSummary {
  [licenseType: string]: number;
}

/**
 * Full licenses response from the API
 */
export interface LicensesResponse {
  generatedAt: string;
  totalPackages: number;
  summary: LicenseSummary;
  packages: PackageLicense[];
}
