/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

export enum OfficerRank {
  SI = "SI",
  ASI = "ASI",
  CONSTEBLE = "CONSTEBLE",
  SPECIALIZED = "SPECIALIZED"
}

export enum OfficerGender {
  MALE = "MALE",
  FEMALE = "FEMALE"
}

export interface Officer {
  id: string;
  name: string;      // in Bangla, e.g. "টিবলু মজুমদার"
  phone: string;     // e.g. "01828766772"
  rank: OfficerRank;
  gender: OfficerGender;
  rolePin?: string;  // Pinned standard duty, e.g. "সিরা-৪২", "সেরেস্তা", "CIMS এন্ট্রি"
  isPostgolaOutpost?: boolean; // Postgola police outpost staff
  specialCategory?: "wireless" | "computer" | "normal";
  leaveStartDate?: string;  // YYYY-MM-DD
  leaveDuration?: number;   // In Days
  leaveEndDate?: string;     // YYYY-MM-DD (returning/last date of leave)
  leaveType?: "ছুটি" | "সাক্ষী";
  reportedBackDate?: string; // YYYY-MM-DD (When they report/attend)
}

export interface ShiftAssignment {
  shift1: string; // 06:00 - 14:00 / 08:00 - 20:00
  shift2: string; // 14:00 - 22:00
  shift3: string; // 22:00 - 06:00 / 20:00 - 08:00
}

export interface CustomDuty {
  id: string;
  title: string;       // e.g., "মানি এস্কর্ট (Money Escort)"
  description: string; // Details of the assignment
  officerIds: string[]; // List of assigned officer ids
}

export interface RosterHeader {
  stationName: string;
  ocName: string;      // Officer in Charge
  ocPhone: string;
  ciName: string;      // Inspector (Investigation)
  ciPhone: string;
  coName: string;      // Inspector (Operations)
  coPhone: string;
  dutyOfficerPhone: string;
}

export interface DailyRoster {
  date: string; // YYYY-MM-DD
  isLocked: boolean; // Read-only once passed
  // Officer ID -> ShiftAssignment
  assignments: Record<string, ShiftAssignment>;
  customDuties: CustomDuty[];
  header: RosterHeader;
  activeLeaves: string[]; // Officer IDs on LEAVE for this day
}
