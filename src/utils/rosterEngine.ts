/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { DailyRoster, Officer, OfficerRank, OfficerGender, ShiftAssignment } from "../types";

/**
 * Generate a deterministic seed from a date string
 */
export function getDeterministicSeed(str: string): number {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  return Math.abs(hash);
}

/**
 * Shuffle an array deterministically using a seed string (e.g. date)
 */
export function deterministicShuffle<T>(array: T[], seedStr: string): T[] {
  const seed = getDeterministicSeed(seedStr);
  const shuffled = [...array];
  for (let i = shuffled.length - 1; i > 0; i--) {
    const j = (seed + i) % (i + 1);
    const temp = shuffled[i];
    shuffled[i] = shuffled[j];
    shuffled[j] = temp;
  }
  return shuffled;
}

// Standard Duties
export const DUTY_CODES = {
  KILLO: "কিলো (Mobile-421)",
  LIMA: "লিমা (Mobile-422)",
  ROMEO: "রোমিও (Mobile-423)",
  CP: "চেকপোস্ট-৪২",
  DO: "ডিউটি অফিসার",
  SDO: "সহকারী ডিউটি অফিসার",
  NR: "রাত্রিকালীন বিশ্রাম",
  SB: "স্ট্যান্ডবাই",
  CTRL: "কন্ট্রোল",
  MC: "মোবাইল কোর্ট",
  HM: "হোন্ডা মোবাইল",
  SFP: "স্পেশাল ফুট পেট্রোল",
  NARC: "মাদক উদ্ধার",
  LEAVE: "ছুটি"
};

// Available Duty Assignment Choices for dropdowns in UI
export const SYSTEM_DUTIES = [
  "কিলো (Mobile-421)",
  "লিমা (Mobile-422)",
  "রোমিও (Mobile-423)",
  "চেকপোস্ট-৪২",
  "ডিউটি অফিসার",
  "সহকারী ডিউটি অফিসার",
  "রাত্রিকালীন বিশ্রাম (NR)",
  "স্ট্যান্ডবাই (SB)",
  "কন্ট্রোল",
  "মোবাইল কোর্ট",
  "হোন্ডা মোবাইল",
  "স্পেশাল ফুট পেট্রোল",
  "মাদক উদ্ধার",
  "সেরেস্তা",
  "সিরা-৪২",
  "ছুটি",
  "সাক্ষী",
  "অসুস্থ্য"
];

/**
 * Format a YYYY-MM-DD date into Bangla DD-MM-YYYY format
 */
export function formatDateToBangla(dateStr: string | undefined): string {
  if (!dateStr) return "";
  const parts = dateStr.split("-");
  if (parts.length !== 3) return dateStr;
  const formattedDate = `${parts[2]}-${parts[1]}-${parts[0]}`; // DD-MM-YYYY
  
  // Convert to Bangla numerals
  const banglaDigits = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];
  return formattedDate
    .split("")
    .map(char => {
      const digit = parseInt(char);
      return !isNaN(digit) ? banglaDigits[digit] : char;
    })
    .join("");
}

/**
 * Return leave status and details for an officer on a given date
 */
export function getLeaveStatus(officer: Officer, targetDateStr: string) {
  if (!officer.leaveStartDate) {
    return { isOnLeave: false, isOverstaying: false, overstayDays: 0 };
  }

  const start = new Date(officer.leaveStartDate);
  let end: Date;

  if (officer.leaveEndDate) {
    end = new Date(officer.leaveEndDate);
  } else if (officer.leaveDuration) {
    end = new Date(start);
    end.setDate(start.getDate() + officer.leaveDuration - 1);
  } else {
    return { isOnLeave: false, isOverstaying: false, overstayDays: 0 };
  }

  const target = new Date(targetDateStr);

  start.setHours(0, 0, 0, 0);
  end.setHours(0, 0, 0, 0);
  target.setHours(0, 0, 0, 0);

  // If they have reported back
  if (officer.reportedBackDate) {
    const reported = new Date(officer.reportedBackDate);
    reported.setHours(0, 0, 0, 0);
    if (target >= reported) {
      return { isOnLeave: false, isOverstaying: false, overstayDays: 0 };
    }
  }

  if (target >= start && target <= end) {
    const diffMs = target.getTime() - start.getTime();
    const elapsedDays = Math.floor(diffMs / (1000 * 60 * 60 * 24)) + 1;
    return {
      isOnLeave: true,
      isOverstaying: false,
      overstayDays: 0,
      elapsedDays,
      endDate: end.toISOString().split("T")[0],
      type: officer.leaveType || "ছুটি"
    };
  }

  if (target > end) {
    const diffMs = target.getTime() - end.getTime();
    const overstayDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
    return {
      isOnLeave: false,
      isOverstaying: true,
      overstayDays,
      endDate: end.toISOString().split("T")[0],
      type: officer.leaveType || "ছুটি"
    };
  }

  return { isOnLeave: false, isOverstaying: false, overstayDays: 0 };
}

/**
 * Automate Roster generation based on officers and constraints
 */
export function generateAutoRoster(
  date: string,
  officers: Officer[],
  previousRoster?: DailyRoster,
  adminLeaves: string[] = [], // Passed as fallback / secondary check
  shiftFormat: "3shift" | "2shift" = "3shift"
): DailyRoster {
  const assignments: Record<string, ShiftAssignment> = {};
  const activeLeaves: string[] = [];

  // Helper lists representing the candidates (deterministically shuffled per date to ensure dynamic rotation and prevent repetitive duties)
  const subInvestigators = deterministicShuffle(officers.filter(o => o.rank === OfficerRank.SI), date);
  const assistants = deterministicShuffle(officers.filter(o => o.rank === OfficerRank.ASI), date);
  const specialized = deterministicShuffle(officers.filter(o => o.rank === OfficerRank.SPECIALIZED), date);

  const isTwoShift = shiftFormat === "2shift";

  // 1. Process Leaves and Fixed Pins first
  officers.forEach(officer => {
    const leaveStatus = getLeaveStatus(officer, date);
    
    if (leaveStatus.isOnLeave) {
      activeLeaves.push(officer.id);
      const leaveLabel = `${leaveStatus.type} (${formatDateToBangla(leaveStatus.endDate)})`;
      assignments[officer.id] = {
        shift1: leaveLabel,
        shift2: isTwoShift ? "" : leaveLabel,
        shift3: leaveLabel
      };
      return;
    }

    // Default empty assignment
    assignments[officer.id] = {
      shift1: "",
      shift2: "",
      shift3: ""
    };

    // PSI Default Seresta & Pin roles (Rule 6: PSI name contains "পিএসআই" or "PSI" gets সেরেস্তা on all shifts)
    if (officer.name.includes("পিএসআই") || officer.name.includes("PSI") || officer.rolePin === "সেরেস্তা") {
      assignments[officer.id] = {
        shift1: "সেরেস্তা",
        shift2: isTwoShift ? "" : "সেরেস্তা",
        shift3: "সেরেস্তা"
      };
    } else if (officer.rolePin) {
      if (officer.rolePin === "সিরা-৪২") {
        assignments[officer.id] = {
          shift1: "সিরা-৪২",
          shift2: "",
          shift3: ""
        };
      } else if (officer.rolePin === "ডিউটি-২৪ ঘণ্টা") {
        assignments[officer.id] = {
          shift1: "ডিউটি-২৪ ঘণ্টা",
          shift2: isTwoShift ? "" : "ডিউটি-২৪ ঘণ্টা",
          shift3: "ডিউটি-২৪ ঘণ্টা"
        };
      } else {
        assignments[officer.id] = {
          shift1: officer.rolePin,
          shift2: "",
          shift3: ""
        };
      }
    }
  });

  // 2. Rule 1 & Rule 3: Night Rest (NR) + SB Boundary
  // Identify officers who did night shift (Shift 3) yesterday
  const nightShiftOfficersYesterday: string[] = [];
  if (previousRoster) {
    Object.keys(previousRoster.assignments).forEach(officerId => {
      const prev = previousRoster.assignments[officerId];
      if (
        prev &&
        prev.shift3 &&
        prev.shift3 !== "" &&
        !prev.shift3.includes("ছুটি") &&
        !prev.shift3.includes("সাক্ষী") &&
        !prev.shift3.includes("বিশ্রাম") &&
        !prev.shift3.includes("এন আর") &&
        !prev.shift3.includes("NR") &&
        !prev.shift3.includes("স্ট্যান্ডবাই") &&
        !prev.shift3.includes("Standby") &&
        !prev.shift3.includes("SB") &&
        !prev.shift3.includes("সেরেস্তা") &&
        !prev.shift3.includes("Seresta")
      ) {
        nightShiftOfficersYesterday.push(officerId);
      }
    });
  }

  // Pre-assign completely blank days to Night Rest (NR) officers, with only "রাত্রিকালীন বিশ্রাম (NR)" on Shift 3
  const hasNightRestToday: Record<string, boolean> = {};
  nightShiftOfficersYesterday.forEach(officerId => {
    const o = officers.find(x => x.id === officerId);
    if (o && !activeLeaves.includes(officerId)) {
      assignments[officerId] = {
        shift1: "",
        shift2: "",
        shift3: "রাত্রিকালীন বিশ্রাম (NR)"
      };
      hasNightRestToday[officerId] = true;
    }
  });

  // Track yesterday's duties for rotation checks
  const getYesterdayDuty = (officerId: string): string => {
    if (!previousRoster) return "";
    const prev = previousRoster.assignments[officerId];
    if (!prev) return "";
    return [prev.shift1, prev.shift2, prev.shift3].filter(Boolean).join(" ");
  };

  // Helper to check if an officer is free to be assigned a duty right now
  const isFreeForAssignment = (officerId: string): boolean => {
    if (activeLeaves.includes(officerId)) return false;
    if (hasNightRestToday[officerId]) return false;
    const currentAssign = assignments[officerId];
    if (!currentAssign) return false;
    
    // If they already have a significant assignment or predefined role
    const nonEmpties = [currentAssign.shift1, currentAssign.shift2, currentAssign.shift3].filter(Boolean);
    if (nonEmpties.length > 0 && !nonEmpties.every(v => v === "সেরেস্তা" || v === "সিরা-৪২")) {
      return false;
    }
    return true;
  };

  // 3. Rule 2: Female Officer Rotation (SI / ASI)
  // Females are strictly in shift 1 or shift 2 (Day/Diwa) as DO / SDO. Never on Shift 3.
  const activeFemaleSIs = subInvestigators.filter(o => o.gender === OfficerGender.FEMALE && isFreeForAssignment(o.id));
  const activeFemaleASIs = assistants.filter(o => o.gender === OfficerGender.FEMALE && isFreeForAssignment(o.id));

  const activeMaleSIs = subInvestigators.filter(o => o.gender === OfficerGender.MALE && isFreeForAssignment(o.id));
  const activeMaleASIs = assistants.filter(o => o.gender === OfficerGender.MALE && isFreeForAssignment(o.id));

  // We need to assign DO (ডিউটি অফিসার) to SIs on Shift 1 and Shift 2 (and Shift 3 for males)
  const assignDO = (shift: "shift1" | "shift2" | "shift3", preferredFemales: Officer[], fallbackMales: Officer[]) => {
    if (isTwoShift && shift === "shift2") return null;

    // Check consecutive day repeats
    let selected: Officer | null = null;

    if (shift !== "shift3") {
      // Prioritize females
      const eligibleFemales = preferredFemales.filter(o => !getYesterdayDuty(o.id).includes("ডিউটি অফিসার"));
      if (eligibleFemales.length > 0) {
        selected = eligibleFemales[0];
      } else if (preferredFemales.length > 0) {
        selected = preferredFemales[0]; // fallback if all did it yesterday
      }
    }

    if (!selected) {
      // Fallback/regular males
      const eligibleMales = fallbackMales.filter(o => !getYesterdayDuty(o.id).includes("ডিউটি অফিসার"));
      if (eligibleMales.length > 0) {
        selected = eligibleMales[Math.floor(Math.random() * eligibleMales.length) % eligibleMales.length];
      } else if (fallbackMales.length > 0) {
        selected = fallbackMales[0];
      }
    }

    if (selected) {
      assignments[selected.id][shift] = "ডিউটি অফিসার";
      return selected;
    }
    return null;
  };

  // We need to assign SDO (সহকারী ডিউটি অফিসার) to ASIs on Shift 1 and Shift 2 (and Shift 3 for males)
  const assignSDO = (shift: "shift1" | "shift2" | "shift3", forceFemaleASI: boolean, preferredFemales: Officer[], fallbackMales: Officer[]) => {
    if (isTwoShift && shift === "shift2") return null;

    let selected: Officer | null = null;

    if (shift !== "shift3") {
      // If we prefer or force female SDO (for example, pairing with a female SI on day shift DO)
      const eligibleFemales = preferredFemales.filter(o => !getYesterdayDuty(o.id).includes("সহকারী ডিউটি অফিসার"));
      
      if (eligibleFemales.length > 0) {
        selected = eligibleFemales[0];
      } else if (preferredFemales.length > 0) {
        selected = preferredFemales[0];
      }
    }

    if (!selected && !forceFemaleASI) {
      const eligibleMales = fallbackMales.filter(o => !getYesterdayDuty(o.id).includes("সহকারী ডিউটি অফিসার"));
      if (eligibleMales.length > 0) {
        selected = eligibleMales[Math.floor(Math.random() * eligibleMales.length) % eligibleMales.length];
      } else if (fallbackMales.length > 0) {
        selected = fallbackMales[0];
      }
    }

    if (selected) {
      assignments[selected.id][shift] = "সহকারী ডিউটি অফিসার";
      return selected;
    }
    return null;
  };

  // Assign Day Duty Officers
  const shift1DO_Officer = assignDO("shift1", activeFemaleSIs, activeMaleSIs);
  const shift2DO_Officer = assignDO("shift2", activeFemaleSIs, activeMaleSIs);
  
  // Assign Night DO (Strictly Males)
  assignDO("shift3", [], activeMaleSIs);

  // Assign Asst Duty Officers SDO
  // Rule: "নারী দের ভিতরে এসআই দের দিবা ডিও হলে নারী এএস আই দের এসডিও দিবে"
  // If Shift 1 DO was a female SI, choose a female SDO for Shift 1
  const isShift1DOFemale = shift1DO_Officer?.gender === OfficerGender.FEMALE;
  const isShift2DOFemale = shift2DO_Officer?.gender === OfficerGender.FEMALE;

  assignSDO("shift1", isShift1DOFemale, activeFemaleASIs, activeMaleASIs);
  assignSDO("shift2", isShift2DOFemale, activeFemaleASIs, activeMaleASIs);
  
  // Shift 3 Asst DO (Strictly Males)
  assignSDO("shift3", false, [], activeMaleASIs);


  // 4. Distribution of other dynamic patrols for remaining ready staff
  const siDynamicDuties = ["কিলো (Mobile-421)", "লিমা (Mobile-422)", "রোমিও (Mobile-423)", "চেকপোস্ট-৪২"];
  const asiDynamicDuties = ["হোন্ডা মোবাইল", "কিলো (Mobile-421)", "লিমা (Mobile-422)", "স্পেশাল ফুট পেট্রোল", "কন্ট্রোল"];

  // Distribute remaining active SIs
  let siDutyIdx = 0;
  subInvestigators.forEach(officer => {
    if (!isFreeForAssignment(officer.id)) return;
    if (officer.rolePin || officer.name.includes("পিএসআই") || officer.name.includes("PSI")) return;

    // Check which shifts are freely writeable
    const possibleShifts: ("shift1" | "shift2" | "shift3")[] = [];
    if (!assignments[officer.id].shift1) possibleShifts.push("shift1");
    if (!isTwoShift && !assignments[officer.id].shift2) possibleShifts.push("shift2");
    
    // Female cannot be on Shift 3
    if (officer.gender !== OfficerGender.FEMALE) {
      if (!assignments[officer.id].shift3) possibleShifts.push("shift3");
    }

    if (possibleShifts.length > 0) {
      const selectedShift = possibleShifts[siDutyIdx % possibleShifts.length];
      
      // Female officers strictly receive indoor duties
      if (officer.gender === OfficerGender.FEMALE) {
        const femaleSiIndoorDuties = ["কন্ট্রোল", "স্ট্যান্ডবাই (SB)"];
        const duty = femaleSiIndoorDuties[siDutyIdx % femaleSiIndoorDuties.length];
        assignments[officer.id][selectedShift] = duty;
        siDutyIdx++;
        return;
      }

      const duty = siDynamicDuties[siDutyIdx % siDynamicDuties.length];
      // Consecutive check: don't give exact same patrol yesterday
      const yesterday = getYesterdayDuty(officer.id);
      if (!yesterday.includes(duty)) {
        assignments[officer.id][selectedShift] = duty;
      } else {
        // give alternative
        const altDuty = siDynamicDuties[(siDutyIdx + 1) % siDynamicDuties.length];
        assignments[officer.id][selectedShift] = altDuty;
      }
      siDutyIdx++;
    }
  });

  // Distribute remaining active ASIs
  let asiDutyIdx = 0;
  assistants.forEach(officer => {
    if (!isFreeForAssignment(officer.id)) return;
    if (officer.rolePin) return;

    const possibleShifts: ("shift1" | "shift2" | "shift3")[] = [];
    if (!assignments[officer.id].shift1) possibleShifts.push("shift1");
    if (!isTwoShift && !assignments[officer.id].shift2) possibleShifts.push("shift2");
    
    // Female cannot be on Shift 3
    if (officer.gender !== OfficerGender.FEMALE) {
      if (!assignments[officer.id].shift3) possibleShifts.push("shift3");
    }

    if (possibleShifts.length > 0) {
      const selectedShift = possibleShifts[asiDutyIdx % possibleShifts.length];

      // Female officers strictly receive indoor duties
      if (officer.gender === OfficerGender.FEMALE) {
        const femaleAsiIndoorDuties = ["কন্ট্রোল", "স্ট্যান্ডবাই (SB)"];
        const duty = femaleAsiIndoorDuties[asiDutyIdx % femaleAsiIndoorDuties.length];
        assignments[officer.id][selectedShift] = duty;
        asiDutyIdx++;
        return;
      }

      const duty = asiDynamicDuties[asiDutyIdx % asiDynamicDuties.length];
      // Consecutive check
      const yesterday = getYesterdayDuty(officer.id);
      if (!yesterday.includes(duty)) {
        assignments[officer.id][selectedShift] = duty;
      } else {
        const altDuty = asiDynamicDuties[(asiDutyIdx + 1) % asiDynamicDuties.length];
        assignments[officer.id][selectedShift] = altDuty;
      }
      asiDutyIdx++;
    }
  });

  // specialized Operators
  specialized.forEach(officer => {
    if (activeLeaves.includes(officer.id)) return;
    if (hasNightRestToday[officer.id]) return;

    if (officer.specialCategory === "computer" && !assignments[officer.id].shift1) {
      assignments[officer.id] = {
        shift1: officer.rolePin || "ডিউটি",
        shift2: "",
        shift3: ""
      };
    }
  });

  // 5. Rule 4: Fallback to Standby (SB) for completely unassigned officers
  // If an officer has literally zero assigned duties, they get Standby (SB) on Shift 1
  officers.forEach(officer => {
    const assign = assignments[officer.id];
    if (assign) {
      const hasAnyDuty = [assign.shift1, assign.shift2, assign.shift3].some(Boolean);
      if (!hasAnyDuty && !activeLeaves.includes(officer.id) && !hasNightRestToday[officer.id]) {
        assign.shift1 = "স্ট্যান্ডবাই (SB)";
      }
    }
  });

  return {
    date,
    isLocked: false,
    assignments,
    customDuties: [],
    header: {
      stationName: "শ্যামপুর মডেল থানা, ডিএমপি, ঢাকা",
      ocName: "জনাব মোঃ মাহমুদুর রহমান",
      ocPhone: "০১৩২০-০৪০৪৮১",
      ciName: "জনাব কাঞ্চন রায়হান",
      ciPhone: "০১৩২০-০৪০৪৮২",
      coName: "জনাব মোঃ আকতার হোসেন",
      coPhone: "০১৩২০-০৪০৪৮৩",
      dutyOfficerPhone: "০১৩২০-০৪০৪৮৮"
    },
    activeLeaves
  };
}

/**
 * Validate conflict-free checks and rules
 */
export function validateRosterOverlap(roster: DailyRoster, officers: Officer[]): string[] {
  const warnings: string[] = [];
  
  Object.keys(roster.assignments).forEach(officerId => {
    const shift = roster.assignments[officerId];
    if (!shift) return;

    const officer = officers.find(o => o.id === officerId);
    if (!officer) return;

    // Rule check: female officer in Shift 3
    if (officer.gender === OfficerGender.FEMALE && shift.shift3 && shift.shift3 !== "" && !shift.shift3.includes("ছুটি") && !shift.shift3.includes("সাক্ষী")) {
      warnings.push(`সতর্কতা: ${officer.name} (নারী কর্মকর্তা) রাতের শিফটে (Shift 3) ডিউটি পেয়েছেন, যা আইনানুগতভাবে নিষিদ্ধ।`);
    }

    // Rule check: female officers on outdoor/patrol duties
    const outdoorKeywords = ["কিলো", "Mobile", "লিমা", "রোমিও", "চেকপোস্ট", "হোন্ডা", "ফুট", "মাদক", "পেট্রোল"];
    const hasOutdoorDuty = [shift.shift1, shift.shift2, shift.shift3].some(v => 
      v && outdoorKeywords.some(keyword => v.includes(keyword))
    );
    if (officer.gender === OfficerGender.FEMALE && hasOutdoorDuty) {
      warnings.push(`সতর্কতা: ${officer.name} (নারী কর্মকর্তা) আউটডোর/টহল বা পেট্রোল ডিউটি পেয়েছেন, যা নিয়মবহির্ভূত। উনারা শুধুমাত্র ইনডোর ডিউটি পাবেন।`);
    }

    // Rule check: SB vs NR on same day (Rule 3)
    const hasNR = [shift.shift1, shift.shift2, shift.shift3].some(v => v && (v.includes("বিশ্রাম") || v.includes("NR") || v.includes("এন আর")));
    const hasSB = [shift.shift1, shift.shift2, shift.shift3].some(v => v && (v.includes("স্ট্যান্ডবাই") || v.includes("SB")));
    if (hasNR && hasSB) {
      warnings.push(`সতর্কতা: ${officer.name} একই দিনে নাইট রেস্ট (NR) এবং স্ট্যান্ডবাই (SB) উভয় দায়িত্ব পেয়েছেন, যা অসামঞ্জস্যপূর্ণ।`);
    }

    // Checking duplicate assignments for the same officer on the same date
    const nonEmpties = [shift.shift1, shift.shift2, shift.shift3]
      .map(v => (v || "").trim())
      .filter(v => v !== "" && v !== "ছুটি" && !v.includes("ছুটি") && !v.includes("সাক্ষী") && !v.includes("বিশ্রাম") && !v.includes("Standby") && !v.includes("স্ট্যান্ডবাই"));
    
    const uniques = new Set(nonEmpties);
    if (uniques.size < nonEmpties.length) {
      warnings.push(`সতর্কতা: ${officer.name} একই দিনে একাধিক শিফটে ডুপ্লিকেট ডিউটি পেয়েছেন।`);
    }
  });

  return warnings;
}
