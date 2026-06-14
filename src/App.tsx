/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from "react";
import {
  Calendar as CalendarIcon,
  User as UserIcon,
  Plus,
  Trash,
  Download,
  Printer,
  Search,
  FileText,
  Check,
  Lock,
  Unlock,
  Settings,
  AlertCircle,
  ArrowLeft,
  ArrowRight,
  RefreshCw,
  FileSpreadsheet,
  PlusCircle,
  FileDown,
  Menu,
  X,
  ChevronLeft,
  ChevronRight,
  ShieldCheck,
  Info,
  Sparkles
} from "lucide-react";
import { Officer, OfficerRank, OfficerGender, DailyRoster, ShiftAssignment, CustomDuty } from "./types";
import { initialOfficers, staticForceCount } from "./data/initialOfficers";
import { generateAutoRoster, validateRosterOverlap, SYSTEM_DUTIES } from "./utils/rosterEngine";
import { motion, AnimatePresence } from "motion/react";
import html2canvas from "html2canvas";

export default function App() {
  const getTodayDateString = () => {
    const d = new Date();
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  const CURRENT_SYSTEM_DATE = getTodayDateString();

  // Save check states
  const [isRosterDirty, setIsRosterDirty] = useState(false);
  const [isOverlapWarningModalOpen, setIsOverlapWarningModalOpen] = useState(false);
  const [activeSavingWarnings, setActiveSavingWarnings] = useState<string[]>([]);

  // Shift Format state (3 shifts normal or 2 shifts emergency)
  const [shiftFormat, setShiftFormat] = useState<"3shift" | "2shift">(() => {
    const saved = localStorage.getItem("thana_shift_format");
    return (saved as any) || "3shift";
  });

  // State Management
  const [officers, setOfficers] = useState<Officer[]>(() => {
    const saved = localStorage.getItem("thana_officers");
    return saved ? JSON.parse(saved) : initialOfficers;
  });

  const [selectedDate, setSelectedDate] = useState<string>(CURRENT_SYSTEM_DATE);
  
  const [rosters, setRosters] = useState<Record<string, DailyRoster>>(() => {
    const saved = localStorage.getItem("thana_rosters");
    if (saved) return JSON.parse(saved);

    const initialShiftFormat = (localStorage.getItem("thana_shift_format") as "3shift" | "2shift") || "3shift";

    // Seed initial historical rosters dynamically for tomorrow, today, yesterday
    const initialRosters: Record<string, DailyRoster> = {};
    const getRelativeDateStr = (days: number) => {
      const d = new Date();
      d.setDate(d.getDate() + days);
      const year = d.getFullYear();
      const month = String(d.getMonth() + 1).padStart(2, '0');
      const day = String(d.getDate()).padStart(2, '0');
      return `${year}-${month}-${day}`;
    };

    const datesToSeed = [getRelativeDateStr(-1), getRelativeDateStr(0), getRelativeDateStr(1)];
    
    datesToSeed.forEach((seedDate, index) => {
      // Seed some leaves for realistic schedule
      const seededLeaves: string[] = [];
      if (index === 0) {
        seededLeaves.push("si_2", "si_6", "asi_9", "asi_24");
      } else if (index === 1) {
        seededLeaves.push("si_2", "si_6", "si_15", "si_19", "asi_9", "asi_16", "asi_20", "asi_24");
      }
      
      const prevRosterKey = datesToSeed[index - 1];
      const prevRoster = prevRosterKey ? initialRosters[prevRosterKey] : undefined;
      
      initialRosters[seedDate] = generateAutoRoster(seedDate, initialOfficers, prevRoster, seededLeaves, initialShiftFormat);
      
      // Inject some real-world details
      if (index === 1) {
        // Thiblu Mojumdar is Serra
        initialRosters[seedDate].assignments["si_1"] = {
          shift1: "সিরা-৪২",
          shift2: "",
          shift3: ""
        };
        // Some specific police codes
        initialRosters[seedDate].assignments["si_3"] = {
          shift1: "চেকপোস্ট-৪২",
          shift2: "",
          shift3: ""
        };
        initialRosters[seedDate].assignments["si_4"] = {
          shift1: "",
          shift2: initialShiftFormat === "2shift" ? "" : "রোমিও (Mobile-423)",
          shift3: ""
        };
        initialRosters[seedDate].assignments["si_14"] = {
          shift1: "ডিউটি অফিসার",
          shift2: "",
          shift3: ""
        };
      }
    });

    return initialRosters;
  });

  // Menu Drawer State
  const [isSidebarMenuOpen, setIsSidebarMenuOpen] = useState(false);

  // Dynamic Custom Dropdown Duties state
  const [customDutiesList, setCustomDutiesList] = useState<string[]>(() => {
    const saved = localStorage.getItem("thana_custom_duties_list");
    return saved ? JSON.parse(saved) : [];
  });
  const [newCustomDutyName, setNewCustomDutyName] = useState("");

  // Master active/inactive duties state (Defaults to all being active)
  const [activeDuties, setActiveDuties] = useState<string[]>(() => {
    const saved = localStorage.getItem("thana_active_duties");
    if (saved) return JSON.parse(saved);
    // Defaults to all standard duties + custom ones
    const savedCustoms = localStorage.getItem("thana_custom_duties_list");
    const customs = savedCustoms ? JSON.parse(savedCustoms) : [];
    return [...SYSTEM_DUTIES, ...customs];
  });

  const addCustomDutyToDropdown = () => {
    if (!newCustomDutyName.trim()) return;
    const duty = newCustomDutyName.trim();
    setCustomDutiesList(prev => {
      const updated = prev.includes(duty) ? prev : [...prev, duty];
      localStorage.setItem("thana_custom_duties_list", JSON.stringify(updated));
      return updated;
    });
    setActiveDuties(prev => {
      const updated = prev.includes(duty) ? prev : [...prev, duty];
      localStorage.setItem("thana_active_duties", JSON.stringify(updated));
      return updated;
    });
    setNewCustomDutyName("");
  };

  const removeCustomDutyFromDropdown = (dutyName: string) => {
    setCustomDutiesList(prev => {
      const updated = prev.filter(d => d !== dutyName);
      localStorage.setItem("thana_custom_duties_list", JSON.stringify(updated));
      return updated;
    });
    setActiveDuties(prev => {
      const updated = prev.filter(d => d !== dutyName);
      localStorage.setItem("thana_active_duties", JSON.stringify(updated));
      return updated;
    });
  };

  const finalSystemDutiesList = [...SYSTEM_DUTIES, ...customDutiesList];

  // Modal state for adding a custom duty right from a dropdown cell
  const [isCellCustomDutyModalOpen, setIsCellCustomDutyModalOpen] = useState(false);
  const [cellModalTarget, setCellModalTarget] = useState<{ officerId: string, shift: "shift1" | "shift2" | "shift3" } | null>(null);
  const [cellModalInput, setCellModalInput] = useState("");

  const handleTriggerCustomDutyModal = (officerId: string, shift: "shift1" | "shift2" | "shift3") => {
    setCellModalTarget({ officerId, shift });
    setCellModalInput("");
    setIsCellCustomDutyModalOpen(true);
  };

  const handleSaveCellCustomDuty = (targetOverride?: { officerId: string, shift: "shift1" | "shift2" | "shift3" }, valOverride?: string) => {
    const target = targetOverride || cellModalTarget;
    const val = valOverride !== undefined ? valOverride : cellModalInput;

    if (!target) return;
    const newDuty = val.trim();
    if (!newDuty) return;

    setIsRosterDirty(true);
    
    // 1. Add to the custom duties list if it's not already in list
    setCustomDutiesList(prev => {
      if (prev.includes(newDuty) || SYSTEM_DUTIES.includes(newDuty)) {
        return prev;
      }
      const updated = [...prev, newDuty];
      localStorage.setItem("thana_custom_duties_list", JSON.stringify(updated));
      return updated;
    });

    // Automatically make newly created custom duties active
    setActiveDuties(prev => {
      if (prev.includes(newDuty)) return prev;
      const updated = [...prev, newDuty];
      localStorage.setItem("thana_active_duties", JSON.stringify(updated));
      return updated;
    });

    // 2. Set the officer's shift cell to this new duty
    const { officerId, shift } = target;
    
    // Update on state
    setRosters(prev => {
      const yesterdayKey = getYesterdayDateString(selectedDate);
      const prevRoster = prev[yesterdayKey];
      const existing = prev[selectedDate] || generateAutoRoster(selectedDate, officers, prevRoster, undefined, shiftFormat);
      const updatedAssignments = {
        ...existing.assignments,
        [officerId]: {
          ...(existing.assignments[officerId] || { shift1: "", shift2: "", shift3: "" }),
          [shift]: newDuty
        }
      };

      return {
        ...prev,
        [selectedDate]: {
          ...existing,
          assignments: updatedAssignments
        }
      };
    });

    // 3. Reset and close modal
    setIsCellCustomDutyModalOpen(false);
    setCellModalTarget(null);
    setCellModalInput("");
  };

  const renderDutyDropdown = (officerId: string, shift: "shift1" | "shift2" | "shift3", currentValue: string) => {
    // Filter standard and custom duties by active state.
    // Ensure the curent active value remains visible even if it is temporarily toggled off.
    const dropdownDuties = finalSystemDutiesList.filter(d => activeDuties.includes(d) || d === currentValue);

    return (
      <select
        value={currentValue || ""}
        onChange={(e) => updateDutyCell(officerId, shift, e.target.value)}
        className="border border-slate-300 rounded px-1.5 py-0.5 text-xs focus:ring-1 focus:ring-blue-500 w-full bg-white font-medium"
      >
        <option value=""></option>
        {dropdownDuties.map((d, i) => (
          <option key={i} value={d}>{d}</option>
        ))}
        <option value="ADD_CUSTOM_DUTY_PROMPT" className="text-blue-600 font-bold bg-blue-50">+ কাস্টম দায়িত্ব যোগ করুন...</option>
      </select>
    );
  };

  // Leave & Witness tracking helper values
  const getLeaveStatus = (officer: Officer, targetDateStr: string) => {
    if (!officer.leaveStartDate || !officer.leaveDuration) {
      return { isOnLeave: false, isOverstaying: false, overstayDays: 0 };
    }

    const startDate = new Date(officer.leaveStartDate);
    const duration = officer.leaveDuration;
    
    const endDate = new Date(startDate);
    endDate.setDate(startDate.getDate() + duration - 1);

    const targetDate = new Date(targetDateStr);

    startDate.setHours(0, 0, 0, 0);
    endDate.setHours(0, 0, 0, 0);
    targetDate.setHours(0, 0, 0, 0);

    if (officer.reportedBackDate) {
      const reportedDate = new Date(officer.reportedBackDate);
      reportedDate.setHours(0, 0, 0, 0);
      if (targetDate >= reportedDate) {
        return { isOnLeave: false, isOverstaying: false, overstayDays: 0 };
      }
    }

    if (targetDate >= startDate && targetDate <= endDate) {
      const diffMs = targetDate.getTime() - startDate.getTime();
      const elapsedDays = Math.floor(diffMs / (1000 * 60 * 60 * 24)) + 1;
      return {
        isOnLeave: true,
        isOverstaying: false,
        overstayDays: 0,
        elapsedDays,
        type: officer.leaveType || "ছুটি",
        endDate: endDate.toISOString().split("T")[0]
      };
    }

    if (targetDate > endDate) {
      const diffMs = targetDate.getTime() - endDate.getTime();
      const overstayDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));
      return {
        isOnLeave: false,
        isOverstaying: overstayDays > 0,
        overstayDays,
        type: officer.leaveType || "ছুটি",
        endDate: endDate.toISOString().split("T")[0]
      };
    }

    return { isOnLeave: false, isOverstaying: false, overstayDays: 0 };
  };

  const toBanglaDesc = (num: number): string => {
    const banglaDigits = ["০", "১", "২", "৩", "৪", "৫", "৬", "৭", "৮", "৯"];
    return num
      .toString()
      .split("")
      .map(digit => (banglaDigits[parseInt(digit)] !== undefined ? banglaDigits[parseInt(digit)] : digit))
      .join("");
  };

  const [leaveFormOfficerId, setLeaveFormOfficerId] = useState("");
  const [leaveFormType, setLeaveFormType] = useState<"ছুটি" | "সাক্ষী">("ছুটি");
  const [leaveFormStartDate, setLeaveFormStartDate] = useState(selectedDate);
  const [leaveFormDuration, setLeaveFormDuration] = useState(5);

  const registerOfficerLeave = () => {
    if (!leaveFormOfficerId) return;
    setOfficers(prev => prev.map(o => {
      if (o.id === leaveFormOfficerId) {
        return {
          ...o,
          leaveStartDate: leaveFormStartDate,
          leaveDuration: leaveFormDuration,
          leaveType: leaveFormType,
          reportedBackDate: undefined
        };
      }
      return o;
    }));
    setLeaveFormOfficerId("");
  };

  const reportOfficerPresent = (officerId: string) => {
    setOfficers(prev => prev.map(o => {
      if (o.id === officerId) {
        return {
          ...o,
          reportedBackDate: selectedDate
        };
      }
      return o;
    }));
  };

  // Input states for managing and adding new personnel
  const [newOfficerName, setNewOfficerName] = useState("");
  const [newOfficerPhone, setNewOfficerPhone] = useState("");
  const [newOfficerRank, setNewOfficerRank] = useState<OfficerRank>(OfficerRank.SI);
  const [newOfficerGender, setNewOfficerGender] = useState<OfficerGender>(OfficerGender.MALE);
  const [newOfficerPin, setNewOfficerPin] = useState("");
  const [newOfficerIsPostgola, setNewOfficerIsPostgola] = useState(false);

  // Leave Management State (legacy modal selector)
  const [leaveSelectorOfficerId, setLeaveSelectorOfficerId] = useState("");

  // Custom Duty State
  const [customDutyTitle, setCustomDutyTitle] = useState("");
  const [customDutyDesc, setCustomDutyDesc] = useState("");
  const [customDutyOfficerIds, setCustomDutyOfficerIds] = useState<string[]>([]);

  // Search Filter state
  const [searchQuery, setSearchFilter] = useState("");

  // UI Active view state ("dashboard" | "personnel" | "rules" | "help")
  const [activeTab, setActiveTab] = useState<"dashboard" | "personnel" | "help">("dashboard");

  // Local storage synchronization
  useEffect(() => {
    localStorage.setItem("thana_officers", JSON.stringify(officers));
  }, [officers]);

  useEffect(() => {
    localStorage.setItem("thana_rosters", JSON.stringify(rosters));
  }, [rosters]);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key === "p") {
        e.preventDefault();
        window.print();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, []);

  useEffect(() => {
    setIsRosterDirty(false);
  }, [selectedDate]);

  // Helper to calculate yesterday's date string
  const getYesterdayDateString = (dateStr: string): string => {
    const d = new Date(dateStr);
    d.setDate(d.getDate() - 1);
    const year = d.getFullYear();
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return `${year}-${month}-${day}`;
  };

  // Current selected roster helpers
  const yesterdayDateStr = getYesterdayDateString(selectedDate);
  const previousRosterObj = rosters[yesterdayDateStr];
  const currentRoster = rosters[selectedDate] || generateAutoRoster(selectedDate, officers, previousRosterObj, undefined, shiftFormat);
  const isLocked = selectedDate < CURRENT_SYSTEM_DATE;

  const getShiftHeader = (shift: "shift1" | "shift2" | "shift3") => {
    if (shiftFormat === "2shift") {
      if (shift === "shift1") return "দিবাঃ ০৮:০০ ঘটিকা হতে ২০:০০ ঘটিকা";
      if (shift === "shift2") return "প্রযোজ্য নয় (N/A)";
      return "নাইটঃ ২০:০০ ঘটিকা হতে ০৮:০০ ঘটিকা";
    } else {
      if (shift === "shift1") return "০৬:০০ ঘটিকা হতে ১৪:০০ ঘটিকা";
      if (shift === "shift2") return "১৪:০০ ঘটিকা হতে ২২:০০ ঘটিকা";
      return "২২:০০ ঘটিকা হতে ০৬:০০ ঘটিকা";
    }
  };

  const getResolvedAssignments = (roster: DailyRoster): Record<string, ShiftAssignment> => {
    const resolved: Record<string, ShiftAssignment> = { ...roster.assignments };
    officers.forEach(off => {
      const status = getLeaveStatus(off, selectedDate);
      if (status.isOnLeave) {
        const leaveLabel = `${status.type} (${status.endDate?.split("-").reverse().join("/") || ""})`;
        resolved[off.id] = {
          shift1: leaveLabel,
          shift2: shiftFormat === "2shift" ? "" : leaveLabel,
          shift3: leaveLabel
        };
      }
    });
    return resolved;
  };

  const resolvedAssignments = getResolvedAssignments(currentRoster);

  // Real-time Warn conflict notifications
  const rosterWarnings = validateRosterOverlap(currentRoster, officers);

  // Return from Leave Check: Warnings for returned officers with unassigned duties
  const returnedLeaveWarnings: string[] = [];
  const yesterdayKey = new Date(new Date(selectedDate).getTime() - 24 * 60 * 60 * 1000).toISOString().split('T')[0];
  const yesterdayRoster = rosters[yesterdayKey];

  if (yesterdayRoster) {
    yesterdayRoster.activeLeaves.forEach(id => {
      // If offficer's leave ends today and is back on schedule
      if (!currentRoster.activeLeaves.includes(id)) {
        const currentAssign = currentRoster.assignments[id];
        // If duty is not clearly assigned (empty or default SB)
        if (!currentAssign || (!currentAssign.shift1 && !currentAssign.shift2 && !currentAssign.shift3)) {
          const officer = officers.find(o => o.id === id);
          if (officer) {
            returnedLeaveWarnings.push(`সতর্কতা: ${officer.name} ছুটি থেকে ফিরেছেন কিন্তু আজ কোনো ডিউটি বরাদ্দ হয়নি। নিয়ম অনুযায়ী উনাকে স্ট্যান্ডবাই (SB) রাখা হয়েছে।`);
          }
        }
      }
    });
  }

  // Day Navigation
  const navigateDay = (direction: "prev" | "next") => {
    const d = new Date(selectedDate);
    d.setDate(d.getDate() + (direction === "prev" ? -1 : 1));
    setSelectedDate(d.toISOString().split("T")[0]);
  };

  // Update Roster value
  const updateDutyCell = (officerId: string, shift: "shift1" | "shift2" | "shift3", val: string) => {
    if (isLocked) return;

    if (val === "ADD_CUSTOM_DUTY_PROMPT") {
      handleTriggerCustomDutyModal(officerId, shift);
      return;
    }

    setIsRosterDirty(true);

    setRosters(prev => {
      const yesterdayKey = getYesterdayDateString(selectedDate);
      const prevRoster = prev[yesterdayKey];
      const existing = prev[selectedDate] || generateAutoRoster(selectedDate, officers, prevRoster, undefined, shiftFormat);
      const updatedAssignments = {
        ...existing.assignments,
        [officerId]: {
          ...(existing.assignments[officerId] || { shift1: "", shift2: "", shift3: "" }),
          [shift]: val
        }
      };

      return {
        ...prev,
        [selectedDate]: {
          ...existing,
          assignments: updatedAssignments
        }
      };
    });
  };

  // Automated algorithmic roster builder
  const handleAutoGenerate = () => {
    if (isLocked) return;
    
    setIsRosterDirty(true);

    // Find previous day keys for NR rule
    const currentMs = new Date(selectedDate).getTime();
    const prevDateString = new Date(currentMs - 24 * 60 * 60 * 1000).toISOString().split("T")[0];
    const previousRosterObj = rosters[prevDateString];

    const generated = generateAutoRoster(selectedDate, officers, previousRosterObj, currentRoster.activeLeaves, shiftFormat);
    
    setRosters(prev => ({
      ...prev,
      [selectedDate]: generated
    }));
  };

  // Reset entire database safely to default mock state
  const handleResetData = () => {
    if (window.confirm("আপনি কি নিশ্চিতভাবে সমস্ত ডেটা এবং রস্টার মুছে রিসেট করতে চান? এটি পূর্বের পিন করা তথ্য ফিরিয়ে আনবে।")) {
      localStorage.removeItem("thana_officers");
      localStorage.removeItem("thana_rosters");
      setOfficers(initialOfficers);
      window.location.reload();
    }
  };

  // Add Custom Duty orders (eviction, cow markets)
  const addCustomDutyOrder = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customDutyTitle) return;

    setIsRosterDirty(true);

    const newDuty: CustomDuty = {
      id: "cd_" + Date.now(),
      title: customDutyTitle,
      description: customDutyDesc,
      officerIds: customDutyOfficerIds
    };

    setRosters(prev => {
      const yesterdayKey = getYesterdayDateString(selectedDate);
      const prevRoster = prev[yesterdayKey];
      const existing = prev[selectedDate] || generateAutoRoster(selectedDate, officers, prevRoster, undefined, shiftFormat);
      
      // Inject to officer cells as well so there's no conflict
      const updatedAssignments = { ...existing.assignments };
      customDutyOfficerIds.forEach(id => {
        updatedAssignments[id] = {
          shift1: customDutyTitle,
          shift2: "",
          shift3: ""
        };
      });

      return {
        ...prev,
        [selectedDate]: {
          ...existing,
          assignments: updatedAssignments,
          customDuties: [...existing.customDuties, newDuty]
        }
      };
    });

    setCustomDutyTitle("");
    setCustomDutyDesc("");
    setCustomDutyOfficerIds([]);
  };

  const removeCustomDutyOrder = (id: string) => {
    setIsRosterDirty(true);
    setRosters(prev => {
      const existing = prev[selectedDate];
      if (!existing) return prev;
      return {
        ...prev,
        [selectedDate]: {
          ...existing,
          customDuties: existing.customDuties.filter(cd => cd.id !== id)
        }
      };
    });
  };

  // Add Officer
  const addNewOfficer = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newOfficerName) return;

    const newOff: Officer = {
      id: "off_" + Date.now(),
      name: newOfficerName,
      phone: newOfficerPhone || "N/A",
      rank: newOfficerRank,
      gender: newOfficerGender,
      rolePin: newOfficerPin || undefined,
      isPostgolaOutpost: newOfficerIsPostgola
    };

    setOfficers(prev => [...prev, newOff]);
    setNewOfficerName("");
    setNewOfficerPhone("");
    setNewOfficerPin("");
    setNewOfficerIsPostgola(false);
  };

  // Delete Officer
  const removeOfficer = (id: string) => {
    if (window.confirm("আপনি কি নিশ্চিতভাবে এই পুলিশ কর্মকর্তাকে কর্মী তালিকা থেকে অবমুক্ত করতে চান?")) {
      setOfficers(prev => prev.filter(o => o.id !== id));
    }
  };

  // Leave Management Adjustments
  const toggleLeave = (officerId: string) => {
    if (isLocked) return;

    setIsRosterDirty(true);

    setRosters(prev => {
      const yesterdayKey = getYesterdayDateString(selectedDate);
      const prevRoster = prev[yesterdayKey];
      const existing = prev[selectedDate] || generateAutoRoster(selectedDate, officers, prevRoster, undefined, shiftFormat);
      const onLeave = existing.activeLeaves.includes(officerId);
      
      const newLeaves = onLeave
        ? existing.activeLeaves.filter(id => id !== officerId)
        : [...existing.activeLeaves, officerId];

      const newAssignments = { ...existing.assignments };
      if (!onLeave) {
        // Setup leave in shifts
        newAssignments[officerId] = {
          shift1: "ছুটি",
          shift2: shiftFormat === "2shift" ? "" : "ছুটি",
          shift3: "ছুটি"
        };
      } else {
        // Revert to normal empty
        newAssignments[officerId] = {
          shift1: "স্ট্যান্ডবাই (SB)",
          shift2: "",
          shift3: ""
        };
      }

      return {
        ...prev,
        [selectedDate]: {
          ...existing,
          activeLeaves: newLeaves,
          assignments: newAssignments
        }
      };
    });
  };

  // Excel Export Simulation
  const handleExcelExport = () => {
    const csvRows = [];
    csvRows.push([`"শ্যামপুর মডেল থানা দৈনিক ডিউটি রস্টার - তারিখ: ${selectedDate}"`]);
    csvRows.push(["ক্রমিক নং", "অফিসার নাম", "মোবাইল নম্বর", "শিফট ১ (০৬-১৪)", "শিফট ২ (১৪-২২)", "শিফট ৩ (২২-০৬)"]);

    officers.forEach((off, idx) => {
      const assignment = currentRoster.assignments[off.id] || { shift1: "", shift2: "", shift3: "" };
      csvRows.push([
        `"${idx + 1}"`,
        `"${off.name}"`,
        `"${off.phone}"`,
        `"${assignment.shift1 || ""}"`,
        `"${assignment.shift2 || ""}"`,
        `"${assignment.shift3 || ""}"`
      ]);
    });

    const csvContent = "data:text/csv;charset=utf-8,\uFEFF" + csvRows.map(e => e.join(",")).join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `duty_roster_${selectedDate}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Microsoft Word (.Docx) compatible download
  const handleWordExport = () => {
    const tableHeader = `<tr style="background-color: #e2e8f0;">
      <th style="border: 1px solid black; padding: 6px;">ক্রমিক</th>
      <th style="border: 1px solid black; padding: 6px;">অফিসার নাম</th>
      <th style="border: 1px solid black; padding: 6px;">মোবাইল নম্বর</th>
      <th style="border: 1px solid black; padding: 6px;">সকাল শিফট (০৬-১৪)</th>
      <th style="border: 1px solid black; padding: 6px;">দুপুর শিফট (১৪-২২)</th>
      <th style="border: 1px solid black; padding: 6px;">রাত্রি শিফট (২২-০৬)</th>
    </tr>`;

    const tableRows = officers.map((off, idx) => {
      const assign = currentRoster.assignments[off.id] || { shift1: "", shift2: "", shift3: "" };
      return `<tr>
        <td style="border: 1px solid black; padding: 6px; text-align: center;">${idx + 1}</td>
        <td style="border: 1px solid black; padding: 6px;"><b>${off.name}</b></td>
        <td style="border: 1px solid black; padding: 6px;">${off.phone}</td>
        <td style="border: 1px solid black; padding: 6px; background-color: ${assign.shift1 === "ছুটি" ? "#fee2e2" : "#ffffff"}">${assign.shift1 || ""}</td>
        <td style="border: 1px solid black; padding: 6px;">${assign.shift2 || ""}</td>
        <td style="border: 1px solid black; padding: 6px;">${assign.shift3 || ""}</td>
      </tr>`;
    }).join("");

    const htmlContent = `
      <html xmlns:o='urn:schemas-microsoft-com:office:office' xmlns:w='urn:schemas-microsoft-com:office:word' xmlns='http://www.w3.org/TR/REC-html40'>
      <head>
        <title>শ্যামপুর মডেল থানা ডিউটি বণ্টন তালিকা</title>
        <meta charset="utf-8">
        <style>
          body { font-family: 'Hind Siliguri', 'Arial', sans-serif; line-height: 1.4; }
          h1 { text-align: center; color: #1e3a8a; }
          h3 { text-align: center; margin-top: -10px; }
          table { width: 100%; border-collapse: collapse; margin-top: 15px; }
        </style>
      </head>
      <body>
        <h1>শ্যামপুর মডেল থানা, ডিএমপি, ঢাকা</h1>
        <h3>কর্মকর্তাদের দৈনিক ডিউটি বণ্টন তালিকা - তারিখ: ${selectedDate}</h3>
        <table>
          ${tableHeader}
          ${tableRows}
        </table>
        <br><br>
        <p style="text-align: right;">অফিসার ইনচার্জ<br>শ্যামপুর মডেল থানা, ডিএমপি</p>
      </body>
      </html>
    `;

    const blob = new Blob(['\ufeff' + htmlContent], { type: 'application/msword' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `duty_roster_${selectedDate}.doc`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Image Export using html2canvas
  const handleImageExport = async () => {
    const printContainer = document.querySelector(".print-container");
    if (!printContainer) {
      alert("রস্টার প্রিন্ট কন্টেইনার খুঁজে পাওয়া যায়নি!");
      return;
    }

    // Temporarily clone and prepare for canvas rasterization
    const clone = printContainer.cloneNode(true) as HTMLElement;
    clone.classList.remove("hidden", "print:block");
    clone.style.position = "absolute";
    clone.style.top = "-9999px";
    clone.style.left = "-9999px";
    clone.style.width = "1050px"; // standard crisp resolution width
    clone.style.backgroundColor = "#ffffff";
    clone.style.padding = "40px";
    clone.style.color = "#000000";
    clone.style.display = "block";

    document.body.appendChild(clone);

    try {
      const canvas = await html2canvas(clone, {
        scale: 2.2, // Retina resolution quality
        useCORS: true,
        backgroundColor: "#ffffff",
        logging: false
      });

      const imgUri = canvas.toDataURL("image/png");
      const downloadLink = document.createElement("a");
      downloadLink.href = imgUri;
      downloadLink.download = `duty_roster_${selectedDate}.png`;
      document.body.appendChild(downloadLink);
      downloadLink.click();
      document.body.removeChild(downloadLink);
    } catch (err) {
      console.error("Image generation error:", err);
      alert("দুঃখিত, ছবি জেনারেশন ব্যর্থ হয়েছে।")
    } finally {
      document.body.removeChild(clone);
    }
  };

  // Filtered lists for current views
  const filteredSIs = officers.filter(o => o.rank === OfficerRank.SI && (o.isActive === undefined || o.isActive === true) && o.name.includes(searchQuery));
  const filteredASIs = officers.filter(o => o.rank === OfficerRank.ASI && !o.isPostgolaOutpost && (o.isActive === undefined || o.isActive === true) && o.name.includes(searchQuery));
  const filteredPostgolas = officers.filter(o => o.isPostgolaOutpost && (o.isActive === undefined || o.isActive === true) && o.name.includes(searchQuery));
  const filteredSpecialized = officers.filter(o => o.rank === OfficerRank.SPECIALIZED && (o.isActive === undefined || o.isActive === true) && o.name.includes(searchQuery));

  return (
    <div className="flex flex-col min-h-screen bg-slate-50 text-slate-800">
      
      {/* Dynamic Slide-out Sidebar Option Drawer (Three dot / menu tracker) */}
      {isSidebarMenuOpen && (
        <div className="fixed inset-0 z-50 flex no-print">
          {/* Backdrop Click handle */}
          <div 
            className="fixed inset-0 bg-slate-950/40 backdrop-blur-sm transition-opacity" 
            onClick={() => setIsSidebarMenuOpen(false)}
          />
          
          {/* Main Containment Menu panel */}
          <div className="relative flex w-full max-w-sm flex-col bg-white p-5 shadow-2xl transition-all transform duration-300 ring-1 ring-black/5 overflow-y-auto">
            <div className="flex items-center justify-between border-b pb-4 mb-5">
              <div className="flex items-center gap-2">
                <Settings className="w-5 h-5 text-blue-700" />
                <h3 className="font-bold text-slate-955 text-base">শ্যামপুর থানা রস্টার মেনু</h3>
              </div>
              <button 
                onClick={() => setIsSidebarMenuOpen(false)}
                className="p-1 rounded-lg hover:bg-slate-100 text-slate-400 hover:text-slate-600 transition-colors cursor-pointer"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

             <div className="flex-1 space-y-6">
              
              {/* 0. ডিউটি শিফট ফরম্যাট পরিবর্তন (Shift Format Switcher) */}
              <div className="border border-slate-200 rounded-xl p-4 bg-blue-50/25 space-y-3">
                <div className="flex items-center gap-1.5">
                  <CalendarIcon className="w-4 h-4 text-blue-700" />
                  <h4 className="font-bold text-xs text-slate-800">রস্টার ডিউটি শিফট ফরম্যাট</h4>
                </div>
                <p className="text-[10px] text-slate-500 leading-normal font-medium">
                  সাধারণ সময়ে ৩-শিফটে অথবা বিশেষ কোনো জরুরি পরিস্থিতিতে ২-শিফটে ডিউটি রস্টার বন্টনের জন্য শিফট কনফিগারেশন পরিবর্তন করুন।
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setShiftFormat("3shift");
                      localStorage.setItem("thana_shift_format", "3shift");
                      setIsRosterDirty(true);
                    }}
                    className={`flex-1 py-1 px-2.5 rounded-lg text-[11px] font-bold transition-all border cursor-pointer ${
                      shiftFormat === "3shift"
                        ? "bg-blue-600 text-white border-blue-600 shadow-sm"
                        : "bg-slate-100 text-slate-600 border-slate-200 hover:bg-slate-200"
                    }`}
                  >
                    ৩-শিফট (স্বাভাবিক)
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShiftFormat("2shift");
                      localStorage.setItem("thana_shift_format", "2shift");
                      setIsRosterDirty(true);
                    }}
                    className={`flex-1 py-1 px-2.5 rounded-lg text-[11px] font-bold transition-all border cursor-pointer ${
                      shiftFormat === "2shift"
                        ? "bg-red-600 text-white border-red-600 shadow-sm"
                        : "bg-slate-100 text-slate-700 border-slate-200 hover:bg-slate-200"
                    }`}
                  >
                    ২-শিফট (জরুরি)
                  </button>
                </div>
              </div>

              {/* 1. থানার সদস্য তালিকা (সক্রিয়/নিষ্ক্রিয় ও রস্টার অন্তর্ভুক্তি) */}
              <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/40 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="font-bold text-sm text-slate-800 flex items-center gap-1.5">
                    <UserIcon className="w-4 h-4 text-blue-600" />
                    থানার সক্রিয় সদস্য তালিকা
                  </h4>
                  <span className="text-[10px] font-bold bg-blue-100 text-blue-700 px-2 py-0.5 rounded-full">
                    মোট: {officers.filter(o => o.isActive !== false).length}
                  </span>
                </div>
                <p className="text-[10px] text-slate-500 leading-normal">
                  যেসব কর্মকর্তার পাশে টিকচিহ্ন দেওয়া থাকবে, শুধুমাত্র তারাই ফ্রন্ট পেজ এবং প্রিন্ট কপিতে প্রদর্শিত হবেন। কর্মকর্তা বাদ দিতে ডিলিট বাটন চাপুন।
                </p>

                {/* List inside members */}
                <div className="space-y-2 max-h-56 overflow-y-auto border border-slate-200 rounded-lg p-2 bg-white">
                  {officers.map(off => {
                     const isOffActive = off.isActive !== false;
                     return (
                      <div key={off.id} className="flex items-center justify-between gap-1 border-b last:border-0 border-slate-100 py-1.5 last:pb-0 font-medium">
                        <label className="flex items-center gap-2 cursor-pointer flex-1 min-w-0">
                          <input 
                            type="checkbox"
                            checked={isOffActive}
                            onChange={() => {
                              setOfficers(prev => prev.map(o => o.id === off.id ? { ...o, isActive: !isOffActive } : o));
                            }}
                            className="rounded text-blue-600 focus:ring-blue-500 scale-95 cursor-pointer"
                          />
                          <div className="truncate text-xs leading-none">
                            <div className="font-bold text-slate-900 truncate">
                              {off.name}
                            </div>
                            <div className="text-[9px] text-slate-500 flex items-center gap-1 mt-0.5 font-bold">
                              <span className={`px-1 py-0.2 rounded ${
                                off.rank === OfficerRank.SI ? "bg-cyan-50 text-cyan-700" :
                                off.rank === OfficerRank.ASI ? "bg-purple-50 text-purple-700" : "bg-slate-50 text-slate-700"
                              }`}>
                                {off.rank}
                              </span>
                              {off.isPostgolaOutpost && (
                                <span className="text-amber-700 bg-amber-50 px-1 rounded text-[8px]">পোস্তগোলা</span>
                              )}
                            </div>
                          </div>
                        </label>
                        <button
                          onClick={() => removeOfficer(off.id)}
                          className="p-1 hover:bg-red-50 text-slate-400 hover:text-red-600 rounded transition-colors cursor-pointer"
                          title="সরিয়ে ফেলুন"
                        >
                          <Trash className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>

                {/* Add New Officer Form right inside */}
                <div className="border-t border-slate-200/60 pt-3 space-y-2">
                  <div className="text-xs font-bold text-slate-700">নতুন কর্মকর্তা যুক্তকরণ:</div>
                  <form onSubmit={addNewOfficer} className="space-y-2">
                    <input
                      type="text"
                      placeholder="কর্মকর্তার নাম (উদা: এসআই মো: রফিক)"
                      value={newOfficerName}
                      onChange={(e) => setNewOfficerName(e.target.value)}
                      className="w-full border border-slate-300 rounded-lg px-2 py-1 text-xs outline-none focus:ring-1 focus:ring-blue-500 font-semibold bg-white"
                      required
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <select
                        value={newOfficerRank}
                        onChange={(e) => setNewOfficerRank(e.target.value as OfficerRank)}
                        className="border border-slate-300 rounded-lg px-2 py-1 text-xs bg-white font-semibold outline-none text-slate-700"
                      >
                        <option value={OfficerRank.SI}>Sub-Inspector (SI)</option>
                        <option value={OfficerRank.ASI}>Asst Sub-Inspector (ASI)</option>
                        <option value={OfficerRank.SPECIALIZED}>বেতার/কম্পিউটার (Specialized)</option>
                      </select>
                      <input
                        type="text"
                        placeholder="মোবাইল নম্বর"
                        value={newOfficerPhone}
                        onChange={(e) => setNewOfficerPhone(e.target.value)}
                        className="border border-slate-300 rounded-lg px-2 py-1 text-xs outline-none font-semibold bg-white"
                      />
                    </div>
                    <div className="flex items-center gap-2">
                      <label className="flex items-center gap-1 cursor-pointer text-[10px] font-bold text-slate-600 bg-white border border-slate-200 rounded-lg px-2 py-1 flex-1">
                        <input
                          type="checkbox"
                          checked={newOfficerIsPostgola}
                          onChange={(e) => setNewOfficerIsPostgola(e.target.checked)}
                          className="rounded scale-90 cursor-pointer"
                        />
                        <span>পোস্তগোলা ফাঁড়ি</span>
                      </label>
                      <button
                        type="submit"
                        className="bg-blue-600 hover:bg-blue-700 text-white text-[10px] font-extrabold px-3 py-1.5 rounded-lg transition-all cursor-pointer flex items-center gap-1 shrink-0"
                      >
                        <Plus className="w-3.5 h-3.5" /> যুক্ত করুন
                      </button>
                    </div>
                  </form>
                </div>
              </div>

              {/* 2. থানার ডিউটি সক্রিয়তা তালিকা */}
              <div className="border border-slate-200 rounded-xl p-4 bg-slate-50/40 space-y-3">
                <h4 className="font-bold text-sm text-slate-800 flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-emerald-600" />
                  ডিউটি সক্রিয়তা ও চলমান তালিকা
                </h4>
                <p className="text-[10px] text-slate-500 leading-normal">
                  কোন কোন ডিউটি চলবে বা বন্ধ থাকবে তা বাটনের মাধ্যমে চেঞ্জ করতে পারবেন। শুধুমাত্র সচল ডিউটিগুলোই ড্রপডাউন অপশনে লোড হবে।
                </p>

                {/* Duty toggle list */}
                <div className="space-y-1.5 max-h-56 overflow-y-auto border border-slate-200 p-2 rounded-lg bg-white">
                  {finalSystemDutiesList.map((duty, idx) => {
                     const isDutyActive = activeDuties.includes(duty);
                     return (
                      <div key={idx} className="flex items-center justify-between gap-2 border-b last:border-0 border-slate-100 py-1 last:pb-0 font-medium">
                        <span className="text-xs text-slate-800 font-extrabold truncate">{duty}</span>
                        <button
                          onClick={() => {
                            setActiveDuties(prev => {
                              const updated = prev.includes(duty) 
                                ? prev.filter(d => d !== duty) 
                                : [...prev, duty];
                              localStorage.setItem("thana_active_duties", JSON.stringify(updated));
                              return updated;
                            });
                          }}
                          className={`px-2 py-0.5 rounded text-[9px] font-extrabold transition-all border cursor-pointer ${
                            isDutyActive 
                              ? "bg-emerald-55 text-emerald-700 border-emerald-200 hover:bg-emerald-100" 
                              : "bg-slate-100 text-slate-500 border-slate-200 hover:bg-slate-200"
                          }`}
                        >
                          {isDutyActive ? "✓ চলমান" : "✗ বন্ধ"}
                        </button>
                      </div>
                    );
                  })}
                </div>

                {/* Add new Custom Duty inline form */}
                <div className="flex gap-1.5 pt-1">
                  <input
                    type="text"
                    value={newCustomDutyName}
                    onChange={(e) => setNewCustomDutyName(e.target.value)}
                    placeholder="নতুন দায়িত্ব, যেমন: ভিআইপি প্রটোকল..."
                    className="w-full border border-slate-300 rounded-lg px-2 py-1 text-xs outline-none focus:ring-1 focus:ring-blue-500 bg-white font-semibold"
                  />
                  <button
                    onClick={addCustomDutyToDropdown}
                    className="bg-emerald-600 hover:bg-emerald-700 text-white text-[10px] font-extrabold px-3 py-1 rounded-md transition-all cursor-pointer shrink-0"
                  >
                    যোগ
                  </button>
                </div>
              </div>

              {/* Feature 3: Officers Pinned Duties manager (rolePin) */}
              <div className="border border-slate-200 p-4 rounded-xl bg-slate-50/50 space-y-3">
                <div className="flex items-center gap-2 text-indigo-950">
                  <span className="font-bold text-sm flex items-center gap-1">
                    <ShieldCheck className="w-4 h-4 text-emerald-600" />
                    কর্মকর্তাদের পিন্ড দায়িত্ব (Fixed Pin)
                  </span>
                </div>
                <p className="text-[10px] text-slate-500">
                  অফিসারদের স্থায়ী দায়িত্ব (যেমন: সেরেস্তা, কম্পিউটার ইত্যাদি) পিন করুন বা পরিবর্তন করুন।
                </p>
                <div className="space-y-2 max-h-48 overflow-y-auto border border-slate-200/60 p-2 rounded-lg bg-white">
                  {officers.map(off => (
                    <div key={off.id} className="flex flex-col gap-1 border-b last:border-0 border-slate-100 pb-1.5 last:pb-0 font-medium">
                      <div className="flex justify-between items-center text-[10px]">
                        <span className="font-extrabold text-slate-700">{off.name} ({off.rank})</span>
                        {off.rolePin && (
                          <span className="bg-amber-100 border border-amber-200 text-amber-800 font-extrabold px-1.5 py-0.5 rounded text-[8px]">
                            {off.rolePin}
                          </span>
                        )}
                      </div>
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          placeholder="পিন দায়িত্ব, যেমন: সেরেস্তা..."
                          defaultValue={off.rolePin || ""}
                          onBlur={(e) => {
                            const newPin = e.target.value.trim();
                            setOfficers(prev => prev.map(o => o.id === off.id ? { ...o, rolePin: newPin || undefined } : o));
                          }}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              const newPin = (e.target as HTMLInputElement).value.trim();
                              setOfficers(prev => prev.map(o => o.id === off.id ? { ...o, rolePin: newPin || undefined } : o));
                              (e.target as HTMLInputElement).blur();
                            }
                          }}
                          className="w-full border border-slate-200 hover:border-slate-300 rounded px-2 py-0.5 text-[9px] focus:outline-none focus:ring-1 focus:ring-indigo-500 font-semibold bg-slate-50/20"
                        />
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Feature 4: Custom official duty orders */}
              {!isLocked && (
                <div className="border border-slate-200 p-4 rounded-xl bg-slate-50/50 space-y-3">
                  <div className="flex items-center gap-2 text-indigo-950">
                    <span className="font-bold text-sm flex items-center gap-1">
                      <PlusCircle className="w-4 h-4 text-indigo-600" />
                      সরকারি বিশেষ আদেশ যুক্তকরণ
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-500">
                    গরুর হাটের ডিউটি, উচ্ছেদ অভিযান, ঈদ ভিভিআইপি প্রোটোকল ইত্যাদি এই রস্টারে বিশেষ আদেশে যুক্ত করুন।
                  </p>
                  <div className="space-y-2">
                    <input
                      type="text"
                      placeholder="আদেশের নাম, উদা: উচ্ছেদ অভিযান"
                      value={customDutyTitle}
                      onChange={(e) => {
                        setCustomDutyTitle(e.target.value);
                        setIsRosterDirty(true);
                      }}
                      className="w-full border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs bg-white font-medium focus:ring-1 focus:ring-indigo-500 outline-none"
                    />
                    <textarea
                      placeholder="আদেশের বিবরণ / স্থান..."
                      value={customDutyDesc}
                      onChange={(e) => {
                        setCustomDutyDesc(e.target.value);
                        setIsRosterDirty(true);
                      }}
                      className="w-full border border-slate-200 rounded-lg px-2.5 py-1.5 text-xs h-14 bg-white font-medium focus:ring-1 focus:ring-indigo-500 outline-none resize-none"
                    />
                    
                    <div className="space-y-1 text-xs">
                      <span className="font-bold text-[10px] block text-slate-500">ডিউটিতে দায়িত্বপ্রাপ্তগণ:</span>
                      <div className="max-h-28 overflow-y-auto border border-slate-200 rounded p-1.5 space-y-1 bg-white font-medium">
                        {officers.map(o => (
                          <label key={o.id} className="flex items-center gap-1.5 cursor-pointer text-[10px] hover:bg-slate-50 rounded px-1.5 py-0.5">
                            <input
                              type="checkbox"
                              checked={customDutyOfficerIds.includes(o.id)}
                              onChange={(e) => {
                                setIsRosterDirty(true);
                                if (e.target.checked) setCustomDutyOfficerIds(prev => [...prev, o.id]);
                                else setCustomDutyOfficerIds(prev => prev.filter(x => x !== o.id));
                              }}
                              className="rounded scale-90"
                            />
                            <span>{o.name}</span>
                          </label>
                        ))}
                      </div>
                    </div>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.preventDefault();
                        if (!customDutyTitle.trim()) return;
                        addCustomDutyOrder(e as any);
                        setIsSidebarMenuOpen(false); // Close sidebar so they can see it added
                      }}
                      className="w-full bg-slate-900 hover:bg-slate-800 text-white py-1.5 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      আদেশ কার্যকর করুন
                    </button>
                  </div>
                </div>
              )}

              {/* Help Tips */}
              <div className="p-3 bg-amber-50 rounded-xl border border-amber-250 text-[11px] text-amber-800 space-y-1">
                <div className="font-bold flex items-center gap-1.5"><Info className="w-3.5 h-3.5 shrink-0" /> থানা রস্টার টিপস:</div>
                <p className="leading-relaxed">১. কোনো অফিসার ছুটি/সাক্ষী থাকলে তার নাম ছুটি বা সাক্ষী ট্র্যাকার বোর্ডে যুক্ত করুন।</p>
                <p className="leading-relaxed">২. পিএসআই এ.বি.এম, টিপু সুলতানের স্ট্যান্ডার্ড ডিউটি "সেরেস্তা" পিন করা আছে, যা পরিবর্তন করতে পারবেন।</p>
              </div>

            </div>

            <div className="border-t pt-4 space-y-3">
              {/* Danger reset option moved here safely */}
              <button
                type="button"
                onClick={handleResetData}
                className="w-full bg-red-50 hover:bg-red-100 border border-red-200 text-red-700 py-2 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-1 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" />
                সকল রস্টার ও তথ্য রিসেট করুন
              </button>
              <div className="text-center text-[9px] text-slate-400">শ্যামপুর মডেল থানা © ২০২৬</div>
            </div>
          </div>
        </div>
      )}

      {/* Dynamic Alert Overlaps & Leave Warnings (Floating top bar) */}
      <div className="no-print">
        {(rosterWarnings.length > 0 || returnedLeaveWarnings.length > 0) && (
          <div className="bg-red-50 border-b border-red-200 px-4 py-3 sm:px-6">
            <div className="max-w-7xl mx-auto flex flex-col gap-2">
              {rosterWarnings.map((w, idx) => (
                <div key={idx} className="flex items-center text-red-700 text-sm font-medium gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{w}</span>
                </div>
              ))}
              {returnedLeaveWarnings.map((w, idx) => (
                <div key={idx} className="flex items-center text-amber-700 text-sm font-medium gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span>{w}</span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Main Control Header (No Print) */}
      <header className="no-print bg-gradient-to-r from-blue-900 to-indigo-950 text-white shadow-md">
        <div className="max-w-7xl mx-auto px-4 py-4 flex flex-col md:flex-row justify-between items-center gap-4">
          <div className="flex items-center gap-3">
            <div className="bg-white/10 p-2 rounded-xl">
              <ShieldCheck className="w-7 h-7 text-blue-300" />
            </div>
            <div>
              <h1 className="font-semibold text-lg leading-tight tracking-tight">শ্যামপুর মডেল থানা ডিউটি বণ্টন</h1>
              <p className="text-[10px] text-blue-200/80 font-bold">ঢাকা মেট্রোপলিটন পুলিশ (DMP)</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            {/* Tab Navigation buttons */}
            <div className="bg-white/10 p-1 rounded-xl flex gap-1">
              <button
                type="button"
                onClick={() => setActiveTab("dashboard")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  activeTab === "dashboard" ? "bg-white text-blue-950 shadow-xs" : "text-white/80 hover:bg-white/5"
                }`}
              >
                <CalendarIcon className="w-3.5 h-3.5" /> ডিউটি বণ্টন
              </button>
              <button
                type="button"
                onClick={() => setActiveTab("personnel")}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition-all flex items-center gap-1.5 cursor-pointer ${
                  activeTab === "personnel" ? "bg-white text-blue-950 shadow-xs" : "text-white/80 hover:bg-white/5"
                }`}
              >
                <UserIcon className="w-3.5 h-3.5" /> কর্মকর্তা তালিকা
              </button>
            </div>

            {/* Date navigation option with larger buttons for easy day switching */}
            <div className="flex items-center gap-1.5 no-print">
              <button
                type="button"
                onClick={() => navigateDay("prev")}
                title="পূর্ববর্তী দিন"
                className="bg-white/10 hover:bg-white/20 active:scale-95 text-white p-2 rounded-xl border border-white/10 font-bold transition-all flex items-center justify-center shrink-0 cursor-pointer w-9 h-9"
              >
                <ChevronLeft className="w-5 h-5" />
              </button>

              {/* Date Picker Input */}
              <div className="flex items-center gap-2 bg-white/10 px-3 py-1.5 rounded-xl border border-white/10 h-9">
                <CalendarIcon className="w-4 h-4 text-blue-300 shrink-0" />
                <input
                  type="date"
                  value={selectedDate}
                  onChange={(e) => setSelectedDate(e.target.value)}
                  className="bg-transparent border-0 text-white text-xs font-bold focus:outline-none focus:ring-0 cursor-pointer h-full leading-none"
                />
              </div>

              <button
                type="button"
                onClick={() => navigateDay("next")}
                title="পরবর্তী দিন"
                className="bg-white/10 hover:bg-white/20 active:scale-95 text-white p-2 rounded-xl border border-white/10 font-bold transition-all flex items-center justify-center shrink-0 cursor-pointer w-9 h-9"
              >
                <ChevronRight className="w-5 h-5" />
              </button>
            </div>

            {/* Menu settings side-drawer toggle */}
            <button
              type="button"
              onClick={() => setIsSidebarMenuOpen(true)}
              className="bg-white/10 hover:bg-white/25 border border-white/15 p-2 rounded-xl text-white transition-all cursor-pointer"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>

        {isLocked && (
          <div className="bg-amber-500/20 border-t border-amber-500/30 px-4 py-2 flex items-center justify-center gap-2 text-xs text-amber-200">
            <Lock className="w-4 h-4 shrink-0 animate-pulse" />
            <span>অতীতের রস্টার শুধুমাত্র প্রদর্শনীয় (Read-Only) মোডে সংরক্ষিত আছে।</span>
          </div>
        )}
      </header>

      <main className="max-w-7xl mx-auto w-full px-4 py-6 flex-1">
        {activeTab === "dashboard" && (
          <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
            
            {/* Lighter left/top pane (col-span-1) for Controls, Autopilot, Leaves & Phonetic */}
            <div className="lg:col-span-1 space-y-6 no-print">
              
              {/* Autopilot Engine */}
              <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200 space-y-4">
                <div className="flex items-center gap-2">
                  <ShieldCheck className="w-5 h-5 text-indigo-900 animate-pulse" />
                  <h3 className="font-bold text-slate-800 text-sm">অটোপাইলট ইঞ্জিন</h3>
                </div>
                <p className="text-[11px] text-slate-500 leading-relaxed font-semibold">
                  থানা রস্টার অ্যালগরিদম ব্যবহার করে কর্মকর্তাদের শূন্য স্থলাভিষিক্ত বা স্বয়ংক্রিয় ডিউটি বণ্টন করুন।
                </p>
                <button
                  type="button"
                  onClick={handleAutoGenerate}
                  disabled={isLocked}
                  className={`w-full py-2.5 px-4 font-extrabold text-xs text-white rounded-xl transition-all flex items-center justify-center gap-2 shadow-md cursor-pointer ${
                    isLocked 
                      ? "bg-slate-300 cursor-not-allowed shadow-none" 
                      : "bg-indigo-600 hover:bg-indigo-700 hover:shadow-lg focus:shadow-sm"
                  }`}
                >
                  <Sparkles className="w-4 h-4" />
                  স্বয়ংক্রিয় রস্টার তৈরি (Auto)
                </button>
              </div>

              {/* Leave Form */}
              <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200 space-y-4">
                <div className="flex items-center gap-2">
                  <CalendarIcon className="w-5 h-5 text-indigo-900" />
                  <h3 className="font-bold text-slate-800 text-sm">ছুটি ও ট্র্যাকার বোর্ড</h3>
                </div>
                
                {/* Form to Register Leave */}
                <div className="space-y-3 pt-1">
                  <div>
                    <label className="text-[10px] font-extrabold text-slate-500 mb-1 block">কর্মকর্তা নির্বাচন</label>
                    <select
                      value={leaveFormOfficerId}
                      onChange={(e) => setLeaveFormOfficerId(e.target.value)}
                      className="w-full border border-slate-200 rounded-lg p-2 text-xs font-semibold bg-white text-slate-700 focus:ring-1 focus:ring-indigo-500 focus:outline-none"
                    >
                      <option value="">নির্বাচন করুন...</option>
                      {officers.map(o => (
                        <option key={o.id} value={o.id}>{o.name} ({o.rank})</option>
                      ))}
                    </select>
                  </div>

                  <div className="grid grid-cols-2 gap-2">
                    <div>
                      <label className="text-[10px] font-extrabold text-slate-500 mb-1 block">ধরন</label>
                      <select
                        value={leaveFormType}
                        onChange={(e) => setLeaveFormType(e.target.value as "ছুটি" | "সাক্ষী")}
                        className="w-full border border-slate-200 rounded-lg p-2 text-xs font-bold bg-white text-slate-700"
                      >
                        <option value="ছুটি">ছুটি</option>
                        <option value="সাক্ষী">সাক্ষী</option>
                      </select>
                    </div>
                    <div>
                      <label className="text-[10px] font-extrabold text-slate-500 mb-1 block">দিন সংখ্যা</label>
                      <input
                        type="number"
                        min="1"
                        max="90"
                        value={leaveFormDuration}
                        onChange={(e) => setLeaveFormDuration(parseInt(e.target.value) || 1)}
                        className="w-full border border-slate-200 rounded-lg p-2 text-xs font-bold bg-white text-slate-700"
                      />
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={registerOfficerLeave}
                    disabled={!leaveFormOfficerId || isLocked}
                    className="w-full bg-emerald-600 hover:bg-emerald-700 text-white py-2 px-3 text-xs font-extrabold rounded-lg transition-all shadow-sm cursor-pointer disabled:bg-slate-300 disabled:cursor-not-allowed"
                  >
                    ছুটি/সাক্ষী নথিভুক্ত করুন
                  </button>
                </div>

                {/* List Active Leaves on selected date */}
                <div className="border-t border-slate-100 pt-3 space-y-2">
                  <div className="text-[10px] font-extrabold text-slate-500">চলমান তথ্য (ছুটি/সাক্ষী):</div>
                  <div className="space-y-1.5 max-h-48 overflow-y-auto">
                    {officers.filter(o => getLeaveStatus(o, selectedDate).isOnLeave).length === 0 ? (
                      <p className="text-[10px] text-slate-400 font-bold italic text-center py-2 bg-slate-50/50 rounded-lg border border-dashed border-slate-200">কোনো কর্মকর্তা আজ ছুটিতে নেই।</p>
                    ) : (
                      officers.filter(o => getLeaveStatus(o, selectedDate).isOnLeave).map(o => {
                        const leave = getLeaveStatus(o, selectedDate);
                        return (
                          <div key={o.id} className="flex justify-between items-center gap-1.5 bg-blue-50/40 border border-blue-100 p-2 rounded-lg text-xs">
                            <div className="min-w-0">
                              <div className="font-extrabold text-slate-800 truncate">{o.name}</div>
                              <div className="text-[9px] text-blue-600 font-bold">{leave.type} ({toBanglaDesc(o.leaveDuration || 0)} দিন)</div>
                            </div>
                            <button
                              type="button"
                              onClick={() => {
                                setOfficers(prev => prev.map(off => off.id === o.id ? { ...off, reportedBackDate: selectedDate } : off));
                              }}
                              className="px-2 py-1 text-[9px] font-extrabold bg-blue-600 hover:bg-blue-700 text-white rounded transition-colors shrink-0 cursor-pointer"
                            >
                              যোগদান
                            </button>
                          </div>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            </div>

            {/* Main Panel col-span-3 */}
            <div className="lg:col-span-3 space-y-6">
              
              {/* Toolbar controls */}
              <div className="bg-white p-4 rounded-2xl shadow-sm border border-slate-200 flex flex-col md:flex-row md:items-center justify-between gap-4 no-print">
                <div className="relative w-full md:w-72">
                  <Search className="w-4 h-4 text-slate-400 absolute left-3 top-2.5" />
                  <input
                    type="text"
                    value={searchQuery}
                    onChange={(e) => setSearchFilter(e.target.value)}
                    placeholder="অফিসার নাম খুঁজুন..."
                    className="w-full border border-slate-300 rounded-lg pl-9 pr-3 py-1.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {isRosterDirty ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[10px] sm:text-xs font-bold text-amber-700 bg-amber-50 border border-amber-200 px-3 py-1.5 rounded-xl flex items-center gap-1 shadow-sm leading-none animate-pulse">
                        <Lock className="w-3 h-3 text-amber-600" />
                        ডাউনলোড করতে আগে নিচে ডানে 'সংরক্ষণ (সেভ)' করুন
                      </span>
                      <button
                        type="button"
                        onClick={() => alert("রস্টারে সংশোধন করা হয়েছে। ডাউনলোড করতে প্রথমে স্ক্রিনের নিচে পপ-আপ বারে থাকা 'সংরক্ষণ করুন (সেভ)' বাটনে ক্লিক করুন।")}
                        className="bg-slate-100 text-slate-400 border border-slate-200 px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 cursor-not-allowed opacity-60"
                      >
                        <Printer className="w-3.5 h-3.5" /> প্রিন্ট
                      </button>
                      <button
                        type="button"
                        onClick={() => alert("রস্টারে সংশোধন করা হয়েছে। ডাউনলোড করতে প্রথমে স্ক্রিনের নিচে পপ-আপ বারে থাকা 'সংরক্ষণ করুন (সেভ)' বাটনে ক্লিক করুন।")}
                        className="bg-slate-100 text-slate-400 border border-slate-250 px-2.5 py-1.5 rounded-lg text-xs font-bold flex items-center gap-1 cursor-not-allowed opacity-60"
                      >
                        <Download className="w-3.5 h-3.5" /> Excel
                      </button>
                    </div>
                  ) : (
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => window.print()}
                        className="bg-red-600 hover:bg-red-700 text-white px-3 py-1.5 rounded-lg text-xs font-bold transition-all shadow-sm flex items-center gap-1 cursor-pointer"
                        title="রুপান্তর করুন এবং PDF সংরক্ষণ করুন (Ctrl + P)"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        প্রিন্ট
                      </button>
                      <button
                        type="button"
                        onClick={handleExcelExport}
                        className="bg-emerald-600 hover:bg-emerald-700 text-white px-3 py-1.5 rounded-lg text-xs font-bold transition-all shadow-sm flex items-center gap-1 cursor-pointer"
                      >
                        <Download className="w-3.5 h-3.5" />
                        Excel ডাউনলোড
                      </button>
                      <button
                        type="button"
                        onClick={handleWordExport}
                        className="bg-blue-600 hover:bg-blue-700 text-white px-3 py-1.5 rounded-lg text-xs font-bold transition-all shadow-sm flex items-center gap-1 cursor-pointer"
                      >
                        <FileDown className="w-3.5 h-3.5" />
                        Word ডাউনলোড
                      </button>
                      <button
                        type="button"
                        onClick={handleImageExport}
                        className="bg-indigo-600 hover:bg-indigo-700 text-white px-3 py-1.5 rounded-lg text-xs font-bold transition-all shadow-sm flex items-center gap-1 cursor-pointer"
                      >
                        <PlusCircle className="w-3.5 h-3.5" />
                        ছবি ডাউনলোড
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Roster Table Layout */}
              <div className="bg-white rounded-2xl shadow-sm border border-slate-200 overflow-hidden">
                <div className="bg-slate-50 border-b border-slate-100 p-4">
                  <h2 className="font-bold text-lg text-slate-800 text-center">ডিউটি বণ্টন ছক (ডিউটির ছক)</h2>
                </div>

                <div className="p-4 space-y-6">
                  
                  {/* Category SIs */}
                  <div>
                    <h3 className="font-bold text-slate-700 bg-blue-50/50 px-3 py-1.5 rounded-lg text-sm border-l-4 border-blue-600 mb-3">
                      সাব-ইনস্পেক্টর (এসআই) কর্মকর্তাদের ডিউটি বণ্টন তালিকা
                    </h3>
                    
                    <div className="overflow-x-auto">
                      <table className="min-w-full divide-y divide-slate-200 text-sm">
                        <thead className="bg-slate-100">
                          <tr>
                            <th className="px-3 py-2 text-center text-xs font-bold text-slate-700 uppercase tracking-wider w-16">ক্রমিক নং</th>
                            <th className="px-3 py-2 text-left text-xs font-bold text-slate-700 uppercase tracking-wider">অফিসার নাম ও পদবী</th>
                            <th className="px-3 py-2 text-left text-xs font-bold text-slate-700 uppercase tracking-wider">মোবাইল নম্বর</th>
                            <th className="px-3 py-2 text-left text-xs font-bold text-slate-700 uppercase tracking-wider">০৬:০০ ঘটিকা হতে ১৪:০০ ঘটিকা</th>
                            <th className="px-3 py-2 text-left text-xs font-bold text-slate-700 uppercase tracking-wider">১৪:০০ ঘটিকা হতে ২২:০০ ঘটিকা</th>
                            <th className="px-3 py-2 text-left text-xs font-bold text-slate-700 uppercase tracking-wider">২২:০০ ঘটিকা হতে ০৬:০০ ঘটিকা</th>
                          </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-slate-100">
                          {filteredSIs.map((off, index) => {
                            const assign = resolvedAssignments[off.id] || { shift1: "", shift2: "", shift3: "" };
                            const leaveStatus = getLeaveStatus(off, selectedDate);
                            return (
                              <tr key={off.id} className="hover:bg-slate-50/50">
                                <td className="px-3 py-2 text-center font-semibold text-slate-500 text-xs">{index + 1}</td>
                                <td className="px-3 py-2 font-bold text-slate-900">
                                  <span>{off.name}</span>
                                  {leaveStatus.isOverstaying && (
                                    <span className="text-red-600 font-extrabold text-[10px] bg-red-50 border border-red-200 rounded px-1.5 py-0.5 ml-2">
                                      অতিবাস: {toBanglaDesc(leaveStatus.overstayDays)} দিন
                                    </span>
                                  )}
                                  {leaveStatus.isOnLeave && (
                                    <span className="text-blue-700 font-extrabold text-[10px] bg-blue-50 border border-blue-200 rounded px-1.5 py-0.5 ml-2">
                                      {leaveStatus.type}: {toBanglaDesc(leaveStatus.elapsedDays)}ম দিন
                                    </span>
                                  )}
                                </td>
                                <td className="px-3 py-2 text-slate-500 font-mono text-xs">{off.phone}</td>
                                
                                {/* Shift 1 Cell */}
                                <td className="px-3 py-1">
                                  {isLocked || leaveStatus.isOnLeave ? (
                                    <span className={`text-xs font-semibold ${leaveStatus.isOnLeave ? "text-blue-700 font-extrabold bg-blue-50 px-2 py-0.5 rounded" : ""}`}>{assign.shift1}</span>
                                  ) : (
                                    renderDutyDropdown(off.id, "shift1", assign.shift1)
                                  )}
                                </td>

                                {/* Shift 2 Cell */}
                                <td className="px-3 py-1">
                                  {isLocked || leaveStatus.isOnLeave ? (
                                    <span className={`text-xs font-semibold ${leaveStatus.isOnLeave ? "text-blue-700 font-extrabold bg-blue-50 px-2 py-0.5 rounded" : ""}`}>{assign.shift2}</span>
                                  ) : (
                                    renderDutyDropdown(off.id, "shift2", assign.shift2)
                                  )}
                                </td>

                                {/* Shift 3 Cell */}
                                <td className="px-3 py-1">
                                  {isLocked || leaveStatus.isOnLeave ? (
                                    <span className={`text-xs font-semibold ${leaveStatus.isOnLeave ? "text-blue-700 font-extrabold bg-blue-50 px-2 py-0.5 rounded" : ""}`}>{assign.shift3}</span>
                                  ) : (
                                    renderDutyDropdown(off.id, "shift3", assign.shift3)
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Category ASIs */}
                  <div>
                    <h3 className="font-bold text-slate-700 bg-blue-50/50 px-3 py-1.5 rounded-lg text-sm border-l-4 border-slate-600 mb-3">
                      সহকারী সাব-ইনস্পেক্টর (এএসআই) কর্মকর্তাদের ডিউটি বণ্টন তালিকা
                    </h3>
                    
                    <div className="overflow-x-auto">
                      <table className="min-w-full divide-y divide-slate-200 text-sm">
                        <thead className="bg-slate-100">
                          <tr>
                            <th className="px-3 py-2 text-center text-xs font-bold text-slate-700 uppercase tracking-wider w-16">ক্রমিক নং</th>
                            <th className="px-3 py-2 text-left text-xs font-bold text-slate-700 uppercase tracking-wider">অফিসার নাম ও পদবী</th>
                            <th className="px-3 py-2 text-left text-xs font-bold text-slate-700 uppercase tracking-wider">মোবাইল নম্বর</th>
                            <th className="px-3 py-2 text-left text-xs font-bold text-slate-700 uppercase tracking-wider">০৬:০০ ঘটিকা হতে ১৪:০০ ঘটিকা</th>
                            <th className="px-3 py-2 text-left text-xs font-bold text-slate-700 uppercase tracking-wider">১৪:০০ ঘটিকা হতে ২২:০০ ঘটিকা</th>
                            <th className="px-3 py-2 text-left text-xs font-bold text-slate-700 uppercase tracking-wider">২২:০০ ঘটিকা হতে ০৬:০০ ঘটিকা</th>
                          </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-slate-100">
                          {filteredASIs.map((off, index) => {
                            const assign = resolvedAssignments[off.id] || { shift1: "", shift2: "", shift3: "" };
                            const leaveStatus = getLeaveStatus(off, selectedDate);
                            return (
                              <tr key={off.id} className="hover:bg-slate-50/50">
                                <td className="px-3 py-2 text-center font-semibold text-slate-500 text-xs">{index + 1}</td>
                                <td className="px-3 py-2 font-bold text-slate-900">
                                  <span>{off.name}</span>
                                  {leaveStatus.isOverstaying && (
                                    <span className="text-red-600 font-extrabold text-[10px] bg-red-50 border border-red-200 rounded px-1.5 py-0.5 ml-2">
                                      অতিবাস: {toBanglaDesc(leaveStatus.overstayDays)} দিন
                                    </span>
                                  )}
                                  {leaveStatus.isOnLeave && (
                                    <span className="text-blue-700 font-extrabold text-[10px] bg-blue-50 border border-blue-200 rounded px-1.5 py-0.5 ml-2">
                                      {leaveStatus.type}: {toBanglaDesc(leaveStatus.elapsedDays)}ম দিন
                                    </span>
                                  )}
                                </td>
                                <td className="px-3 py-2 text-slate-500 font-mono text-xs">{off.phone}</td>
                                
                                {/* Shift 1 Cell */}
                                <td className="px-3 py-1">
                                  {isLocked || leaveStatus.isOnLeave ? (
                                    <span className={`text-xs font-semibold ${leaveStatus.isOnLeave ? "text-blue-700 font-extrabold bg-blue-50 px-2 py-0.5 rounded" : ""}`}>{assign.shift1}</span>
                                  ) : (
                                    renderDutyDropdown(off.id, "shift1", assign.shift1)
                                  )}
                                </td>

                                {/* Shift 2 Cell */}
                                <td className="px-3 py-1">
                                  {isLocked || leaveStatus.isOnLeave ? (
                                    <span className={`text-xs font-semibold ${leaveStatus.isOnLeave ? "text-blue-700 font-extrabold bg-blue-50 px-2 py-0.5 rounded" : ""}`}>{assign.shift2}</span>
                                  ) : (
                                    renderDutyDropdown(off.id, "shift2", assign.shift2)
                                  )}
                                </td>

                                {/* Shift 3 Cell */}
                                <td className="px-3 py-1">
                                  {isLocked || leaveStatus.isOnLeave ? (
                                    <span className={`text-xs font-semibold ${leaveStatus.isOnLeave ? "text-blue-700 font-extrabold bg-blue-50 px-2 py-0.5 rounded" : ""}`}>{assign.shift3}</span>
                                  ) : (
                                    renderDutyDropdown(off.id, "shift3", assign.shift3)
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Postgola Outpost Special Staff */}
                  <div>
                    <h3 className="font-bold text-slate-700 bg-blue-50/50 px-3 py-1.5 rounded-lg text-sm border-l-4 border-slate-600 mb-3">
                      পোস্তগোলা পুলিশ ফাঁড়ি ডিউটি বণ্টন তালিকা
                    </h3>
                    
                    <div className="overflow-x-auto">
                      <table className="min-w-full divide-y divide-slate-200 text-sm">
                        <thead className="bg-slate-100">
                          <tr>
                            <th className="px-3 py-2 text-center text-xs font-bold text-slate-700 uppercase tracking-wider w-16">ক্রমিক নং</th>
                            <th className="px-3 py-2 text-left text-xs font-bold text-slate-700 uppercase tracking-wider">অফিসার নাম ও পদবী</th>
                            <th className="px-3 py-2 text-left text-xs font-bold text-slate-700 uppercase tracking-wider">মোবাইল নম্বর</th>
                            <th className="px-3 py-2 text-left text-xs font-bold text-slate-700 uppercase tracking-wider">০৬:০০ ঘটিকা হতে ১৪:০০ ঘটিকা</th>
                            <th className="px-3 py-2 text-left text-xs font-bold text-slate-700 uppercase tracking-wider">১৪:০০ ঘটিকা হতে ২২:০০ ঘটিকা</th>
                            <th className="px-3 py-2 text-left text-xs font-bold text-slate-700 uppercase tracking-wider">২২:০০ ঘটিকা হতে ০৬:০০ ঘটিকা</th>
                          </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-slate-100">
                          {filteredPostgolas.map((off, index) => {
                            const assign = resolvedAssignments[off.id] || { shift1: "", shift2: "", shift3: "" };
                            const leaveStatus = getLeaveStatus(off, selectedDate);
                            return (
                              <tr key={off.id} className="hover:bg-slate-50/50">
                                <td className="px-3 py-2 text-center font-semibold text-slate-500 text-xs">{index + 1}</td>
                                <td className="px-3 py-2 font-bold text-slate-900">
                                  <span>{off.name}</span>
                                  {leaveStatus.isOverstaying && (
                                    <span className="text-red-600 font-extrabold text-[10px] bg-red-50 border border-red-200 rounded px-1.5 py-0.5 ml-2">
                                      অতিবাস: {toBanglaDesc(leaveStatus.overstayDays)} দিন
                                    </span>
                                  )}
                                  {leaveStatus.isOnLeave && (
                                    <span className="text-blue-700 font-extrabold text-[10px] bg-blue-50 border border-blue-200 rounded px-1.5 py-0.5 ml-2">
                                      {leaveStatus.type}: {toBanglaDesc(leaveStatus.elapsedDays)}ম দিন
                                    </span>
                                  )}
                                </td>
                                <td className="px-3 py-2 text-slate-500 font-mono text-xs">{off.phone}</td>
                                
                                {/* Shift 1 Cell */}
                                <td className="px-3 py-1">
                                  {isLocked || leaveStatus.isOnLeave ? (
                                    <span className={`text-xs font-semibold ${leaveStatus.isOnLeave ? "text-blue-700 font-extrabold bg-blue-50 px-2 py-0.5 rounded" : ""}`}>{assign.shift1}</span>
                                  ) : (
                                    renderDutyDropdown(off.id, "shift1", assign.shift1)
                                  )}
                                </td>

                                {/* Shift 2 Cell */}
                                <td className="px-3 py-1">
                                  {isLocked || leaveStatus.isOnLeave ? (
                                    <span className={`text-xs font-semibold ${leaveStatus.isOnLeave ? "text-blue-700 font-extrabold bg-blue-50 px-2 py-0.5 rounded" : ""}`}>{assign.shift2}</span>
                                  ) : (
                                    renderDutyDropdown(off.id, "shift2", assign.shift2)
                                  )}
                                </td>

                                {/* Shift 3 Cell */}
                                <td className="px-3 py-1">
                                  {isLocked || leaveStatus.isOnLeave ? (
                                    <span className={`text-xs font-semibold ${leaveStatus.isOnLeave ? "text-blue-700 font-extrabold bg-blue-50 px-2 py-0.5 rounded" : ""}`}>{assign.shift3}</span>
                                  ) : (
                                    renderDutyDropdown(off.id, "shift3", assign.shift3)
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>

                  {/* Specialized Computer / Wireless */}
                  <div>
                    <h3 className="font-bold text-slate-700 bg-blue-50/50 px-3 py-1.5 rounded-lg text-sm border-l-4 border-slate-600 mb-3">
                      কম্পিউটার অপারেটর ও বেতার চালক ডিউটি বণ্টন তালিকা
                    </h3>
                    
                    <div className="overflow-x-auto">
                      <table className="min-w-full divide-y divide-slate-200 text-sm">
                        <thead className="bg-slate-100">
                          <tr>
                            <th className="px-3 py-2 text-center text-xs font-bold text-slate-700 uppercase tracking-wider w-16">ক্রমিক নং</th>
                            <th className="px-3 py-2 text-left text-xs font-bold text-slate-700 uppercase tracking-wider">অফিসার নাম ও পদবী</th>
                            <th className="px-3 py-2 text-left text-xs font-bold text-slate-700 uppercase tracking-wider">মোবাইল নম্বর</th>
                            <th className="px-3 py-2 text-left text-xs font-bold text-slate-700 uppercase tracking-wider">০৬:০০ ঘটিকা হতে ১৪:০০ ঘটিকা</th>
                            <th className="px-3 py-2 text-left text-xs font-bold text-slate-700 uppercase tracking-wider">১৪:০০ ঘটিকা হতে ২২:০০ ঘটিকা</th>
                            <th className="px-3 py-2 text-left text-xs font-bold text-slate-700 uppercase tracking-wider">২২:০০ ঘটিকা হতে ০৬:০০ ঘটিকা</th>
                          </tr>
                        </thead>
                        <tbody className="bg-white divide-y divide-slate-100">
                          {filteredSpecialized.map((off, index) => {
                            const assign = resolvedAssignments[off.id] || { shift1: "", shift2: "", shift3: "" };
                            const leaveStatus = getLeaveStatus(off, selectedDate);
                            return (
                              <tr key={off.id} className="hover:bg-slate-50/50">
                                <td className="px-3 py-2 text-center font-semibold text-slate-500 text-xs">{index + 1}</td>
                                <td className="px-3 py-2 font-bold text-slate-900">
                                  <span>{off.name}</span>
                                  {leaveStatus.isOverstaying && (
                                    <span className="text-red-600 font-extrabold text-[10px] bg-red-50 border border-red-200 rounded px-1.5 py-0.5 ml-2">
                                      অতিবাস: {toBanglaDesc(leaveStatus.overstayDays)} দিন
                                    </span>
                                  )}
                                  {leaveStatus.isOnLeave && (
                                    <span className="text-blue-700 font-extrabold text-[10px] bg-blue-50 border border-blue-200 rounded px-1.5 py-0.5 ml-2">
                                      {leaveStatus.type}: {toBanglaDesc(leaveStatus.elapsedDays)}ম দিন
                                    </span>
                                  )}
                                </td>
                                <td className="px-3 py-2 text-slate-500 font-mono text-xs">{off.phone}</td>
                                
                                {/* Shift 1 Cell */}
                                <td className="px-3 py-1">
                                  {isLocked || leaveStatus.isOnLeave ? (
                                    <span className={`text-xs font-semibold ${leaveStatus.isOnLeave ? "text-blue-700 font-extrabold bg-blue-50 px-2 py-0.5 rounded" : ""}`}>{assign.shift1}</span>
                                  ) : (
                                    renderDutyDropdown(off.id, "shift1", assign.shift1)
                                  )}
                                </td>

                                {/* Shift 2 Cell */}
                                <td className="px-3 py-1">
                                  {isLocked || leaveStatus.isOnLeave ? (
                                    <span className={`text-xs font-semibold ${leaveStatus.isOnLeave ? "text-blue-700 font-extrabold bg-blue-50 px-2 py-0.5 rounded" : ""}`}>{assign.shift2}</span>
                                  ) : (
                                    renderDutyDropdown(off.id, "shift2", assign.shift2)
                                  )}
                                </td>

                                {/* Shift 3 Cell */}
                                <td className="px-3 py-1">
                                  {isLocked || leaveStatus.isOnLeave ? (
                                    <span className={`text-xs font-semibold ${leaveStatus.isOnLeave ? "text-blue-700 font-extrabold bg-blue-50 px-2 py-0.5 rounded" : ""}`}>{assign.shift3}</span>
                                  ) : (
                                    renderDutyDropdown(off.id, "shift3", assign.shift3)
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  </div>

                </div>
              </div>

              {/* Active Special Official Orders list */}
              {currentRoster.customDuties.length > 0 && (
                <div className="bg-white p-5 rounded-2xl shadow-sm border border-slate-200">
                  <h3 className="font-bold text-slate-800 text-base mb-3 border-b pb-2">চলতি তারিখের বিশেষ সরকারি আদেশসমূহ</h3>
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    {currentRoster.customDuties.map((cd) => (
                      <div key={cd.id} className="border border-blue-100 bg-blue-50/20 p-4 rounded-xl relative">
                        {!isLocked && (
                          <button
                            onClick={() => removeCustomDutyOrder(cd.id)}
                            className="absolute top-2 right-2 text-slate-400 hover:text-red-500 transition-colors"
                          >
                            <Trash className="w-4 h-4" />
                          </button>
                        )}
                        <h4 className="font-bold text-blue-900">{cd.title}</h4>
                        <p className="text-xs text-slate-600 mt-1">{cd.description}</p>
                        <div className="text-[10px] text-slate-400 font-bold mt-2">
                          নিযুক্তকৃত অফিসার: {cd.officerIds.map(id => officers.find(o => o.id === id)?.name).join(", ") || "কেউ নিযুক্ত নেই"}
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              )}

            </div>
          </div>
        )}

        {/* Personnel Manager View */}
        {activeTab === "personnel" && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            
            {/* Form to submit new personnel */}
            <div className="lg:col-span-1 bg-white p-6 rounded-2xl shadow-sm border border-slate-200 space-y-4 h-fit">
              <h3 className="font-bold text-slate-800 text-lg flex items-center gap-2 border-b pb-2">
                <UserIcon className="w-5 h-5 text-blue-600" />
                নতুন কর্মকর্তা যুক্তকরণ
              </h3>

              <form onSubmit={addNewOfficer} className="space-y-3">
                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 block">কর্মকর্তার নাম (বাংলা ইউনিকোড)</label>
                  <input
                    type="text"
                    required
                    placeholder="উদা: এসআই মোঃ সাইদুর রহমান"
                    value={newOfficerName}
                    onChange={(e) => setNewOfficerName(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 block">মোবাইল নম্বর</label>
                  <input
                    type="text"
                    required
                    placeholder="উদা: ০১৭০০-০০০০০০"
                    value={newOfficerPhone}
                    onChange={(e) => setNewOfficerPhone(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-500 block">পদবী / Rank</label>
                    <select
                      value={newOfficerRank}
                      onChange={(e) => setNewOfficerRank(e.target.value as OfficerRank)}
                      className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white"
                    >
                      <option value={OfficerRank.SI}>SI (সাব-ইনস্পেক্টর)</option>
                      <option value={OfficerRank.ASI}>ASI (সহকারী এসআই)</option>
                      <option value={OfficerRank.SPECIALIZED}>বিশেষ অপারেটর</option>
                    </select>
                  </div>

                  <div className="space-y-1">
                    <label className="text-xs font-bold text-slate-500 block">লিঙ্গ</label>
                    <select
                      value={newOfficerGender}
                      onChange={(e) => setNewOfficerGender(e.target.value as OfficerGender)}
                      className="w-full border border-slate-300 rounded-lg px-2.5 py-1.5 text-xs bg-white"
                    >
                      <option value={OfficerGender.MALE}>পুরুষ (Male)</option>
                      <option value={OfficerGender.FEMALE}>নারী (Female)</option>
                    </select>
                  </div>
                </div>

                <div className="space-y-1">
                  <label className="text-xs font-bold text-slate-500 block">স্থায়ী ডিউটি পিন / Fixed Pin (ঐচ্ছিক)</label>
                  <input
                    type="text"
                    placeholder="উদা: কম্পিউার ডিউটি, সেরা-৪২"
                    value={newOfficerPin}
                    onChange={(e) => setNewOfficerPin(e.target.value)}
                    className="w-full border border-slate-300 rounded-lg px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                  />
                </div>

                <div className="flex items-center gap-2 pt-2">
                  <input
                    type="checkbox"
                    id="postgola"
                    checked={newOfficerIsPostgola}
                    onChange={(e) => setNewOfficerIsPostgola(e.target.checked)}
                    className="rounded"
                  />
                  <label htmlFor="postgola" className="text-xs font-bold text-slate-600 cursor-pointer select-none">
                    উনি পোস্তগোলা ফাঁড়িতে নিয়োজিত আছেন
                  </label>
                </div>

                <button
                  type="submit"
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white py-2 px-4 rounded-xl text-sm font-semibold transition-colors mt-2"
                >
                  কর্মকর্তা যুক্ত করুন
                </button>
              </form>
            </div>

            {/* Officer list details table */}
            <div className="lg:col-span-2 bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
              <h3 className="font-bold text-slate-800 text-lg border-b pb-2 mb-4">থানার কর্মকর্তা তালিকা ({officers.length})</h3>
              
              <div className="max-h-[500px] overflow-y-auto space-y-2.5 pr-2">
                {officers.map((off) => (
                  <div key={off.id} className="flex items-center justify-between border border-slate-100 p-3 rounded-xl bg-slate-50/50 hover:bg-slate-50 transition-all">
                    <div>
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-slate-900">{off.name}</span>
                        <span className="bg-blue-100 text-blue-800 text-[10px] font-bold px-2 py-0.5 rounded">
                          {off.rank}
                        </span>
                        {off.isPostgolaOutpost && (
                          <span className="bg-amber-100 text-amber-800 text-[10px] font-bold px-2 py-0.5 rounded">
                            পোস্তগোলা ফাঁড়ি
                          </span>
                        )}
                        {off.rolePin && (
                          <span className="bg-slate-200 text-slate-700 text-[10px] font-bold px-2 py-0.5 rounded">
                            পিন্ড: {off.rolePin}
                          </span>
                        )}
                      </div>
                      <div className="text-xs text-slate-400 font-mono mt-1">মোবাইল: {off.phone} | লিঙ্গ: {off.gender === OfficerGender.MALE ? "পুরুষ" : "নারী"}</div>
                    </div>

                    <button
                      onClick={() => removeOfficer(off.id)}
                      className="text-slate-400 hover:text-red-500 p-1 rounded transition-colors"
                      title="মুছে ফেলুন"
                    >
                      <Trash className="w-4.5 h-4.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

          </div>
        )}
      </main>

      {/* high-precision print layout structure: WILL BE EXCLUSIVELY SEEN IN PRINT MODALITY GIVEN BY TAILWIND */}
      <div className="hidden print:block print-container font-sans text-black">
        
        {/* PAGE 1: STATION DETAILS, SUMMARY, SI ROSTER */}
        <div className="print-page-1 border-b border-black">
          <div className="text-center font-bold tracking-tight text-lg mb-1 leading-tight flex items-center justify-center gap-2">
            <span className="text-xl">শ্যামপুর মডেল থানা, ডিএমপি, ঢাকার অফিসারদের দৈনিক ডিউটি বণ্টন তালিকাঃ</span>
          </div>
          <div className="text-center font-semibold text-sm mb-4">
            তারিখ: {selectedDate.split("-").reverse().join("/")} খ্রিস্টাব্দ।
          </div>

          {/* Core Command Hierarchy Columns */}
          <div className="grid grid-cols-4 border border-black mb-4 text-center divide-x divide-black text-[10px]">
            <div className="p-1">
              <div className="font-bold text-xs">জনাব মোঃ মাহমুদুর রহমান</div>
              <div>অফিসার ইনচার্জ</div>
              <div>শ্যামপুর মডেল থানা</div>
              <div>মোবাইল নং: ০১৩২০-০৪০৪৮১</div>
            </div>
            <div className="p-1">
              <div className="font-bold text-xs">জনাব কাঞ্চন রায়হান</div>
              <div>পুলিশ পরিদর্শক (তদন্ত)</div>
              <div>শ্যামপুর মডেল থানা</div>
              <div>মোবাইল নং: ০১৩২০-০৪০৪৮২</div>
            </div>
            <div className="p-1">
              <div className="font-bold text-xs">জনাব মোঃ আকতার হোসেন</div>
              <div>পুলিশ পরিদর্শক (অপারেশন)</div>
              <div>শ্যামপুর মডেল থানা</div>
              <div>মোবাইল নং: ০১৩২০-০৪০৪৮৩</div>
            </div>
            <div className="p-1 flex flex-col justify-center">
              <div className="font-bold text-xs">ডিউটি অফিসার</div>
              <div>মোবাইল নং: {currentRoster.header.dutyOfficerPhone}</div>
            </div>
          </div>

          {/* Station Force Strengths Stats */}
          <div className="grid grid-cols-4 border border-black mb-4 text-center divide-x divide-black py-1.5 text-[9px]">
            <div>ডিএমপি কন্ট্রোল রুম: ২২৩৩৫৫৫০০<br/>তিতাস গ্যাস: ০১৯৫৫-৫০০৫০০</div>
            <div>এসআই (পুরুষ) = {staticForceCount.siMale} জন<br/>এসআই (নারী) = {staticForceCount.siFemale} জন<br/>মোট = {staticForceCount.siTotal} জন</div>
            <div>এএসআই (পুরুষ) = {staticForceCount.asiMale} জন<br/>এএসআই (নারী) = {staticForceCount.asiFemale} জন<br/>মোট = {staticForceCount.asiTotal} জন</div>
            <div>কনস্টেবল (পুরুষ) = {staticForceCount.constableMale} জন<br/>কনস্টেবল (নারী) = {staticForceCount.constableFemale} জন<br/>মোট = {staticForceCount.constableTotal} জন</div>
          </div>

          {/* Sub-Inspectors (SIs) Table */}
          <div className="text-center font-bold text-base mb-1.5">&quot;ডিউটি ছক&quot; - সাব-ইন্সপেক্টর (এসআই)</div>
          <table className="roster-table text-left border-collapse text-[10px] w-full mb-4">
            <thead>
              <tr className="bg-zinc-100 text-center font-bold">
                <th className="p-1.5 text-center border border-black w-12">ক্রঃ নং</th>
                <th className="p-1.5 border border-black">অফিসার নাম ও পদবী</th>
                <th className="p-1.5 border border-black">মোবাইল নম্বর</th>
                <th className="p-1.5 border border-black text-center">০৬:০০ ঘটিকা হতে ১৪:০০ ঘটিকা</th>
                <th className="p-1.5 border border-black text-center">১৪:০০ ঘটিকা হতে ২২:০০ ঘটিকা</th>
                <th className="p-1.5 border border-black text-center">২২:০০ ঘটিকা হতে ০৬:০০ ঘটিকা</th>
              </tr>
            </thead>
            <tbody>
              {officers.filter(o => o.rank === OfficerRank.SI && (o.isActive === undefined || o.isActive === true)).map((off, index) => {
                const assign = currentRoster.assignments[off.id] || { shift1: "", shift2: "", shift3: "" };
                return (
                  <tr key={off.id}>
                    <td className="p-1 border border-black text-center font-bold">{index + 1}</td>
                    <td className="p-1 border border-black font-semibold">{off.name}</td>
                    <td className="p-1 border border-black">{off.phone}</td>
                    <td className="p-1 border border-black text-center">{assign.shift1 || ""}</td>
                    <td className="p-1 border border-black text-center">{assign.shift2 || ""}</td>
                    <td className="p-1 border border-black text-center">{assign.shift3 || ""}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        {/* PAGE 2: ASIS, OUTPOST, OPERATIONS, NIGHT ROUND SIGNATURES */}
        <div className="print-page-2">
          {/* Assistant Sub-Inspectors (ASIs) Table */}
          <div className="text-center font-bold text-base mb-1.5">&quot;ডিউটি ছক&quot; - অ্যাসিস্ট্যান্ট সাব-ইন্সপেক্টর (এএসআই)</div>
          <table className="roster-table text-left border-collapse text-[10px] w-full mb-4">
            <thead>
              <tr className="bg-zinc-100 text-center font-bold">
                <th className="p-1.5 text-center border border-black w-12">ক্রঃ নং</th>
                <th className="p-1.5 border border-black">অফিসার নাম ও পদবী</th>
                <th className="p-1.5 border border-black">মোবাইল নম্বর</th>
                <th className="p-1.5 border border-black text-center">০৬:০০ ঘটিকা হতে ১৪:০০ ঘটিকা</th>
                <th className="p-1.5 border border-black text-center">১৪:০০ ঘটিকা হতে ২২:০০ ঘটিকা</th>
                <th className="p-1.5 border border-black text-center">২২:০০ ঘটিকা হতে ০৬:০০ ঘটিকা</th>
              </tr>
            </thead>
            <tbody>
              {officers.filter(o => o.rank === OfficerRank.ASI && !o.isPostgolaOutpost && (o.isActive === undefined || o.isActive === true)).map((off, index) => {
                const assign = currentRoster.assignments[off.id] || { shift1: "", shift2: "", shift3: "" };
                return (
                  <tr key={off.id}>
                    <td className="p-1 border border-black text-center font-bold">{index + 1}</td>
                    <td className="p-1 border border-black font-semibold">{off.name}</td>
                    <td className="p-1 border border-black">{off.phone}</td>
                    <td className="p-1 border border-black text-center">{assign.shift1 || ""}</td>
                    <td className="p-1 border border-black text-center">{assign.shift2 || ""}</td>
                    <td className="p-1 border border-black text-center">{assign.shift3 || ""}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {/* Postgola Police Outpost Special Table */}
          <div className="text-center font-bold text-base mb-1.5">পোস্তগোলা পুলিশ ফাঁড়ি (ডিউটির ছক)</div>
          <table className="roster-table text-left border-collapse text-[10px] w-full mb-4">
            <thead>
              <tr className="bg-zinc-100 text-center font-bold">
                <th className="p-1.5 text-center border border-black w-12">ক্রঃ নং</th>
                <th className="p-1.5 border border-black">অফিসার নাম ও পদবী</th>
                <th className="p-1.5 border border-black">মোবাইল নম্বর</th>
                <th className="p-1.5 border border-black text-center">০৬:০০ ঘটিকা হতে ১৪:০০ ঘটিকা</th>
                <th className="p-1.5 border border-black text-center">১৪:০০ ঘটিকা হতে ২২:০০ ঘটিকা</th>
                <th className="p-1.5 border border-black text-center">২২:০০ ঘটিকা হতে ০৬:০০ ঘটিকা</th>
              </tr>
            </thead>
            <tbody>
              {officers.filter(o => o.isPostgolaOutpost && (o.isActive === undefined || o.isActive === true)).map((off, index) => {
                const assign = currentRoster.assignments[off.id] || { shift1: "", shift2: "", shift3: "" };
                return (
                  <tr key={off.id}>
                    <td className="p-1 border border-black text-center font-bold">{index + 1}</td>
                    <td className="p-1 border border-black font-semibold">{off.name}</td>
                    <td className="p-1 border border-black">{off.phone}</td>
                    <td className="p-1 border border-black text-center">{assign.shift1 || ""}</td>
                    <td className="p-1 border border-black text-center">{assign.shift2 || ""}</td>
                    <td className="p-1 border border-black text-center">{assign.shift3 || ""}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {/* specialized Section */}
          <div className="text-center font-bold text-base mb-1.5">বেতার চালক ও কম্পিউটার অপারেটর তালিকা</div>
          <table className="roster-table text-left border-collapse text-[10px] w-full mb-6">
            <thead>
              <tr className="bg-zinc-100 text-center font-bold">
                <th className="p-1.5 text-center border border-black w-12">ক্রঃ নং</th>
                <th className="p-1.5 border border-black">অফিসার নাম ও পদবী</th>
                <th className="p-1.5 border border-black">মোবাইল নম্বর</th>
                <th className="p-1.5 border border-black text-center">নির্ধারিত ডিউটি ও শিফট বণ্টন</th>
              </tr>
            </thead>
            <tbody>
              {officers.filter(o => o.rank === OfficerRank.SPECIALIZED && (o.isActive === undefined || o.isActive === true)).map((off, index) => {
                const assign = currentRoster.assignments[off.id] || { shift1: "", shift2: "", shift3: "" };
                return (
                  <tr key={off.id}>
                    <td className="p-1 border border-black text-center font-bold">{index + 1}</td>
                    <td className="p-1 border border-black font-semibold">{off.name}</td>
                    <td className="p-1 border border-black">{off.phone}</td>
                    <td className="p-1 border border-black text-center">
                      {[assign.shift1, assign.shift2, assign.shift3].filter(Boolean).join(" / ") || "ডিউটি"}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>

          {/* Custom official duty orders */}
          {currentRoster.customDuties.length > 0 && (
            <div className="mb-4">
              <div className="text-center font-bold text-xs underline mb-1.5 uppercase tracking-wide">সরকারি বিশেষ আদেশসমূহ</div>
              <div className="border border-black p-3 rounded space-y-2 text-[9px] bg-white leading-relaxed">
                {currentRoster.customDuties.map((cd) => (
                  <div key={cd.id} className="border-b border-zinc-200 last:border-0 pb-1 last:pb-0">
                    <span className="font-extrabold text-black">• {cd.title}:</span> {cd.description}{" "}
                    <span className="font-bold text-zinc-600">(নিযুক্তকৃত অফিসার: {cd.officerIds.map(id => officers.find(o => o.id === id)?.name).join(", ") || "কেউ নিযুক্ত নেই"})</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Signatures & Official Footers for DMP Shyampur Model Thana */}
          <div className="grid grid-cols-3 text-center text-[10px] pt-12 font-bold tracking-tight leading-normal">
            <div>
              <div className="h-10"></div>
              <div className="border-t border-black pt-1.5 mx-2">
                (পুলিশ পরিদর্শক, তদন্ত)
                <div className="font-normal text-[9px]">শ্যামপুর মডেল থানা, ডিএমপি, ঢাকা।</div>
              </div>
            </div>
            <div>
              <div className="h-10"></div>
              <div className="border-t border-black pt-1.5 mx-2">
                (পুলিশ পরিদর্শক, অপারেশন)
                <div className="font-normal text-[9px]">শ্যামপুর মডেল থানা, ডিএমপি, ঢাকা।</div>
              </div>
            </div>
            <div>
              <div className="h-10"></div>
              <div className="border-t border-black pt-1.5 mx-2">
                (অফিসার ইনচার্জ, ওসি)
                <div className="font-normal text-[9px]">শ্যামপুর মডেল থানা, ডিএমপি, ঢাকা।</div>
              </div>
            </div>
          </div>

        </div>

      </div>

      {/* Sleek and professional custom duty popup modal */}
      <AnimatePresence>
        {isCellCustomDutyModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
            {/* Backdrop */}
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsCellCustomDutyModalOpen(false)}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-xs"
            />
            
            {/* Modal Box */}
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              transition={{ duration: 0.15, ease: "easeOut" }}
              className="bg-white rounded-2xl shadow-xl border border-slate-200 overflow-hidden w-full max-w-md relative z-10 p-6 space-y-4"
            >
              <div className="flex items-center justify-between border-b pb-3">
                <h3 className="text-sm font-bold text-slate-800 flex items-center gap-1.5">
                  <PlusCircle className="w-4 h-4 text-blue-600" />
                  নতুন কাস্টম দায়িত্ব যোগ করুন
                </h3>
                <button
                  onClick={() => setIsCellCustomDutyModalOpen(false)}
                  className="text-slate-400 hover:text-slate-600 transition-colors p-1 hover:bg-slate-50 rounded-lg"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-500 mb-1.5">
                  দায়িত্বের নাম (বাংলায় লিখুন)
                </label>
                <input
                  type="text"
                  autoFocus
                  placeholder="যেমন: ভিআইপি প্রটোকল ডিউটি"
                  value={cellModalInput}
                  onChange={(e) => setCellModalInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      handleSaveCellCustomDuty();
                    }
                  }}
                  className="w-full border border-slate-300 rounded-xl px-3.5 py-2 text-xs focus:ring-2 focus:ring-blue-500 bg-slate-50 font-medium"
                />
              </div>

              <div className="flex items-center justify-end gap-2 border-t pt-3">
                <button
                  type="button"
                  onClick={() => setIsCellCustomDutyModalOpen(false)}
                  className="px-3.5 py-2 text-xs font-bold text-slate-500 hover:bg-slate-50 rounded-xl border border-slate-200 transition-all cursor-pointer"
                >
                  বাতিল করুন
                </button>
                <button
                  type="button"
                  onClick={() => handleSaveCellCustomDuty()}
                  className="px-3.5 py-2 text-xs font-bold bg-blue-600 hover:bg-blue-700 text-white rounded-xl transition-all shadow-sm flex items-center gap-1 cursor-pointer"
                >
                  <Check className="w-3.5 h-3.5" />
                  যোগ করুন
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

      {/* Dynamic Pop-up Sticky Bottom Save Bar */}
      <AnimatePresence>
        {isRosterDirty && (
          <motion.div
            initial={{ y: 100, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            exit={{ y: 100, opacity: 0 }}
            className="fixed bottom-6 left-1/2 transform -translate-x-1/2 z-40 w-full max-w-2xl px-4 no-print"
          >
            <div className="bg-slate-950 border border-slate-800 text-white rounded-2xl shadow-2xl p-4 flex flex-col sm:flex-row items-center justify-between gap-4 backdrop-blur-md bg-opacity-95">
              <div className="flex items-center gap-3">
                <div className="bg-amber-500 text-slate-950 p-2 rounded-xl animate-pulse">
                  <AlertCircle className="w-5 h-5" />
                </div>
                <div>
                  <h4 className="font-bold text-sm text-yellow-400">রস্টারে নতুন পরিবর্তন করা হয়েছে!</h4>
                  <p className="text-slate-350 text-[11px] leading-relaxed">ডাউনলোড ও প্রিন্ট অপশন সক্রিয় করতে পরিবর্তনগুলো প্রথমে সংরক্ষণ করতে হবে।</p>
                </div>
              </div>

              <div className="flex gap-2 w-full sm:w-auto shrink-0 font-bold text-xs">
                <button
                  onClick={() => {
                    setSelectedDate(selectedDate);
                    setIsRosterDirty(false);
                    const saved = localStorage.getItem("thana_rosters");
                    if (saved) setRosters(JSON.parse(saved));
                  }}
                  className="w-1/2 sm:w-auto px-4 py-2 border border-slate-700 hover:bg-slate-800 text-slate-300 text-[11px] font-bold rounded-xl transition-all cursor-pointer"
                >
                  রিসেট করুন
                </button>
                <button
                  onClick={() => {
                    const currentWarnings = [...rosterWarnings, ...returnedLeaveWarnings];
                    if (currentWarnings.length > 0) {
                      setActiveSavingWarnings(currentWarnings);
                      setIsOverlapWarningModalOpen(true);
                    } else {
                      setIsRosterDirty(false);
                      alert("রস্টার সফলভাবে সংরক্ষিত হয়েছে! ডাউনলোডের অপশনগুলো এখন উন্মুক্ত।");
                    }
                  }}
                  className="w-1/2 sm:w-auto px-5 py-2 bg-gradient-to-r from-emerald-500 to-green-600 hover:from-emerald-600 hover:to-green-700 text-white text-[11px] font-extrabold rounded-xl shadow-lg transition-all flex items-center justify-center gap-1.5 cursor-pointer"
                >
                  <Check className="w-4 h-4" />
                  সংরক্ষণ (সেভ)
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Overlap & Rule Breach Confirmation Modal */}
      <AnimatePresence>
        {isOverlapWarningModalOpen && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-4 no-print">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setIsOverlapWarningModalOpen(false)}
              className="absolute inset-0 bg-slate-900/40 backdrop-blur-sm"
            />
            
            <motion.div
              initial={{ opacity: 0, scale: 0.95, y: 10 }}
              animate={{ opacity: 1, scale: 1, y: 0 }}
              exit={{ opacity: 0, scale: 0.95, y: 10 }}
              className="bg-white rounded-2xl shadow-2xl border border-slate-200 overflow-hidden w-full max-w-lg relative z-10 p-6 space-y-4 font-medium"
            >
              <div className="flex items-center gap-3 border-b pb-3 text-red-600 font-bold">
                <AlertCircle className="w-6 h-6 shrink-0" />
                <h3 className="text-base">ডিউটি বণ্টন সতর্কতা (অভারল্যাপ/ভুল সনাক্ত)</h3>
              </div>

              <div className="text-xs text-slate-600 space-y-2 leading-relaxed">
                <p className="font-semibold text-slate-800">রস্টারে নিম্নোক্ত নিয়মের ব্যত্যয় বা ওভারল্যাপ পাওয়া গেছে:</p>
                <div className="max-h-52 overflow-y-auto border border-red-100 bg-red-50/40 p-3 rounded-xl space-y-2 text-[11px] text-red-800 font-medium">
                  {activeSavingWarnings.map((warning, i) => (
                    <div key={i} className="flex gap-2">
                      <span className="shrink-0">•</span>
                      <span>{warning}</span>
                    </div>
                  ))}
                </div>
                <p className="pt-2 text-slate-500 font-semibold">আপনি কি এই সতর্কতা সত্ত্বে রস্টার সংরক্ষণ করতে চান? এটি করতে চাইলে নিচের &quot;হ্যাঁ, সংরক্ষণ করুন&quot; বাটনে চাপুন।</p>
              </div>

              <div className="flex items-center justify-end gap-2 border-t pt-3">
                <button
                  type="button"
                  onClick={() => setIsOverlapWarningModalOpen(false)}
                  className="px-4 py-2 text-xs font-bold text-slate-600 hover:bg-slate-50 rounded-xl border border-slate-200 transition-all cursor-pointer"
                >
                  না, সংশোধন করব
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setIsRosterDirty(false);
                    setIsOverlapWarningModalOpen(false);
                    alert("সতর্কতা সত্ত্বেও রস্টার সফলভাবে সংরক্ষিত হয়েছে! ডাউনলোড অপশনগুলো সচল হয়েছে।");
                  }}
                  className="px-4 py-2 text-xs font-bold bg-amber-600 hover:bg-amber-700 text-white rounded-xl transition-all shadow-sm cursor-pointer"
                >
                  হ্যাঁ, সংরক্ষণ করুন
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>

    </div>
  );
}
