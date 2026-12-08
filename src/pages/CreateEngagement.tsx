import { useState, useRef, useEffect } from "react";
import { savedYearSources } from "@/lib/yearSourceSave";
import { useNavigate, useLocation, useParams } from "react-router-dom";
import { useEngagements } from "@/store/EngagementsContext";
import { type EngagementMeta, EngagementRecord, setEngagementMeta, getEngagementMeta, loadEngagements, SEED_ENGAGEMENTS } from "@/store/engagementsStore";
import { toast } from "sonner";
import intuitQuickbooksLogo from "@/assets/intuit-quickbooks-logo.svg";
import xeroLogo from "@/assets/xero-logo-full.svg";
import { clientsData as appClientsData } from "@/data/clientsData";
import { getClientSourceIntegration, sourceLabel, getClientConnectionState, getClientConnectionId, isConnectionChanged, rowProvider, CLIENT_CONNECTION_EVENT, type AccountingProvider } from "@/lib/clientSource";
import { accountingProviders } from "@/lib/accountingProviders";
import { isFutureYearEnd, readUploadedYears, tbYearHasData } from "@/lib/tbYearData";
import { impactRows, SwitchSentence, type YearSwitch } from "@/lib/sourceChangeImpact";
import { SourceConnectionModal } from "@/components/SourceConnectionModal";
import { ArrowLeft, Briefcase, Calendar, Users, ChevronDown, Plus, Pencil, Trash2, Search, ExternalLink, X, Building2, Settings2, Check, UserPlus, Link2, AlertTriangle, Info, XCircle } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Layout } from "@/components/Layout";
import { Checkbox } from "@/components/ui/checkbox";
import { Badge } from "@/components/ui/badge";
import { SourceYearSelection, type YearsChoice } from "@/components/SourceYearSelection";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Calendar as DatePickerCalendar } from "@/components/ui/calendar";
import { format as formatDateFns } from "date-fns";

import { Switch } from "@/components/ui/switch";
import { Label } from "@/components/ui/label";
import { TemplatePickerPanel } from "@/components/TemplatePickerPanel";
import { TEMPLATE_CONFIG } from "@/lib/engagementTemplatesData";

export const unchangedEditYearSources = (isEditMode: boolean, yearSources: string[], originalYearSources: string[]) =>
  isEditMode && yearSources.every((source, i) => source === originalYearSources[i]);

export const connectionBlocksSave = (
  isEditMode: boolean,
  yearSources: string[],
  originalYearSources: string[],
  showNoConnectionError: boolean,
  showMismatchWarning: boolean,
) => !unchangedEditYearSources(isEditMode, yearSources, originalYearSources)
  && (showNoConnectionError || showMismatchWarning);

const INDUSTRIES = [
 "Construction & Real Estate", "Financial Services", "Healthcare & Life Sciences",
 "Hospitality & Tourism", "Manufacturing", "Mining & Resources", "Not-for-Profit",
 "Oil & Gas", "Professional Services", "Retail & Consumer", "Technology", "Transportation & Logistics",
];
const SPECIAL_ENGAGEMENT_TYPES = [
 "CAS 800 — Special Purpose Framework Audit",
 "CAS 805 — Single Financial Statement or Specific Element Audit",
 "CAS 810 — Summary Financial Statements Engagement",
 "Compliance / Regulatory Engagement",
 "Contractual Basis Engagement",
 "Other Special Purpose Framework",
];
const SPF_VALUES = [
 "Income Tax Basis",
 "Compliance / Regulatory Basis",
 "Contractual Basis",
 "Other Comprehensive Basis of Accounting (OCBOA)",
];
const ACCOUNTING_FRAMEWORKS = [
 "ASPE — Canadian Accounting Standards for Private Enterprises",
 "IFRS — International Financial Reporting Standards",
 "US GAAP — Generally Accepted Accounting Principles (United States)",
 "Tax Basis",
 "Cash Basis",
 "Modified Cash Basis",
];
const ENTITY_CLASSIFICATIONS = ["Private", "Public", "Manufacturing"];
const AUDIT_ROLES = [
 "Engagement Partner", "Manager", "Senior Auditor", "Staff Auditor / Assistant",
 "EQCR (Quality Reviewer)", "Tax Reviewer", "Subject Matter Expert", "Preparer",
];
type RecommendedRole = { role: string; hourlyRate: string; timeAllocation: string };
const RECOMMENDED_TEAM: Record<string, RecommendedRole[]> = {
 audit: [
 { role: "Engagement Partner", hourlyRate: "400.00", timeAllocation: "15" },
 { role: "Manager", hourlyRate: "275.00", timeAllocation: "25" },
 { role: "Senior Auditor", hourlyRate: "200.00", timeAllocation: "35" },
 { role: "Staff Auditor / Assistant",hourlyRate: "150.00", timeAllocation: "25" },
 ],
 review: [
 { role: "Partner", hourlyRate: "400.00", timeAllocation: "20" },
 { role: "Manager", hourlyRate: "275.00", timeAllocation: "30" },
 { role: "Senior", hourlyRate: "200.00", timeAllocation: "35" },
 { role: "Staff / Assistant", hourlyRate: "150.00", timeAllocation: "15" },
 ],
 compilation: [
 { role: "Partner", hourlyRate: "400.00", timeAllocation: "15" },
 { role: "Senior", hourlyRate: "200.00", timeAllocation: "45" },
 { role: "Preparer", hourlyRate: "125.00", timeAllocation: "40" },
 ],
 tax: [
 { role: "Partner", hourlyRate: "400.00", timeAllocation: "20" },
 { role: "Manager", hourlyRate: "275.00", timeAllocation: "30" },
 { role: "Tax Reviewer", hourlyRate: "300.00", timeAllocation: "35" },
 { role: "Preparer", hourlyRate: "125.00", timeAllocation: "15" },
 ],
};
const AUDIT_DISCLOSURE_OPTIONS = [
 { key: "fullFinancials", label: "Full financial statements" },
 { key: "cashFlow", label: "Cash Flow Statement" },
 { key: "shareholdersEquity", label: "Shareholders' Equity" },
 { key: "notesToFinancials", label: "Notes to financial statements" },
 { key: "schedulesOfExpenses", label: "Schedules of Expenses" },
 { key: "supplementarySchedules", label: "Supplementary schedules" },
 { key: "segmentReporting", label: "Segment Reporting" },
 { key: "interimFinancials", label: "Interim Financials" },
];

let _uid = 0;
const uid = () => String(++_uid);

// Standard input component with label above - matching design system
const LabeledInput = ({ 
 label, 
 value, 
 onChange, 
 required = false,
 type = "text",
 icon,
 readOnly = false,
 disabled = false,
 error = false
}: { 
 label: string; 
 value: string; 
 onChange: (value: string) => void;
 required?: boolean;
 type?: string;
 icon?: React.ReactNode;
 readOnly?: boolean;
 disabled?: boolean;
 error?: boolean;
}) => {
 return (
 <div className="flex flex-col gap-1">
 {label && (
 <label className="text-xs font-medium text-foreground">
 {label}
 {required && <span className="text-destructive ml-0.5">*</span>}
 </label>
 )}
 <div className="relative">
 <input
 type={type}
 value={value}
 onChange={(e) => onChange(e.target.value)}
 readOnly={readOnly}
 disabled={disabled}
 className={`
 input-double-border w-full h-9 px-3 py-2 text-sm text-foreground rounded-[10px] outline-none transition-all duration-200
 ${disabled 
 ? 'bg-muted border border-transparent text-muted-foreground opacity-60 cursor-not-allowed' 
 : error
 ? 'bg-white dark:bg-card border border-destructive'
 : 'bg-white border border-[#C3CBD6] dark:border-[hsl(220_15%_30%)] dark:bg-card hover:border-[hsl(210_25%_75%)] dark:hover:border-[hsl(220_15%_40%)]'
 }
 ${readOnly ? 'cursor-default' : ''}
 ${icon ? 'pr-10' : ''}
 `}
 />
 {icon && (
 <div className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">
 {icon}
 </div>
 )}
 </div>
 </div>
 );
};

// Calendar date field styled to match the global form inputs (h-9, 10px radius, double-border focus)
const DateField = ({
 label,
 value,
 onChange,
 required = false,
 disabled = false,
}: {
 label?: string;
 value: string; // MM/dd/yyyy
 onChange: (value: string) => void;
 required?: boolean;
 disabled?: boolean;
}) => {
 const m = value ? value.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})$/) : null;
 const parsed = m ? new Date(Number(m[3]), Number(m[1]) - 1, Number(m[2])) : undefined;
 const selected = parsed && !isNaN(parsed.getTime()) ? parsed : undefined;
 return (
 <div className="flex flex-col gap-1">
 {label && (
 <label className="text-xs font-medium text-foreground">
 {label}
 {required && <span className="text-destructive ml-0.5">*</span>}
 </label>
 )}
 <Popover>
 <PopoverTrigger asChild disabled={disabled}>
 <button
 type="button"
 disabled={disabled}
 className={`
 input-double-border w-full h-9 px-3 py-2 text-sm rounded-[10px] outline-none transition-all duration-200 flex items-center text-left
 ${disabled
 ? 'bg-muted border border-transparent text-muted-foreground opacity-60 cursor-not-allowed'
 : 'bg-white border border-[#C3CBD6] dark:border-[hsl(220_15%_30%)] dark:bg-card hover:border-[hsl(210_25%_75%)] dark:hover:border-[hsl(220_15%_40%)]'
 }
 ${selected ? 'text-foreground' : 'text-muted-foreground'}
 `}
 >
 <span className="flex-1 truncate">{selected ? formatDateFns(selected, "MM/dd/yyyy") : "MM/DD/YYYY"}</span>
 <Calendar className="h-4 w-4 ml-auto shrink-0 text-muted-foreground" />
 </button>
 </PopoverTrigger>
 <PopoverContent className="w-auto p-0" align="start">
 <DatePickerCalendar
 mode="single"
 selected={selected}
 onSelect={(d) => onChange(d ? formatDateFns(d, "MM/dd/yyyy") : "")}
 initialFocus
 className="p-3 pointer-events-auto"
 />
 </PopoverContent>
 </Popover>
 </div>
 );
};

// Month/Day-only date picker (no year) — same form styling as DateField
const MMDDDateField = ({
 label,
 value,
 onChange,
 required = false,
}: {
 label?: string;
 value: string; // MM/dd
 onChange: (value: string) => void;
 required?: boolean;
}) => {
 const m = value ? value.match(/^(\d{1,2})\/(\d{1,2})$/) : null;
 const selected = m ? new Date(2024, Number(m[1]) - 1, Number(m[2])) : undefined;
 return (
 <div className="flex flex-col gap-1">
 {label && (
 <label className="text-xs font-medium text-foreground">
 {label}
 {required && <span className="text-destructive ml-0.5">*</span>}
 </label>
 )}
 <Popover>
 <PopoverTrigger asChild>
 <button
 type="button"
 className={`
 input-double-border w-full h-9 px-3 py-2 text-sm rounded-[10px] outline-none transition-all duration-200 flex items-center text-left
 bg-white border border-[#C3CBD6] dark:border-[hsl(220_15%_30%)] dark:bg-card hover:border-[hsl(210_25%_75%)] dark:hover:border-[hsl(220_15%_40%)]
 ${selected ? 'text-foreground' : 'text-muted-foreground'}
 `}
 >
 <span className="flex-1 truncate">{selected ? formatDateFns(selected, "MM/dd") : "MM/DD"}</span>
 <Calendar className="h-4 w-4 ml-auto shrink-0 text-muted-foreground" />
 </button>
 </PopoverTrigger>
 <PopoverContent className="w-auto p-0" align="start">
 <DatePickerCalendar
 mode="single"
 defaultMonth={selected ?? new Date(2024, 0, 1)}
 selected={selected}
 onSelect={(d) => onChange(d ? formatDateFns(d, "MM/dd") : "")}
 formatters={{ formatCaption: (month) => formatDateFns(month, "MMMM") }}
 initialFocus
 className="p-3 pointer-events-auto"
 />
 </PopoverContent>
 </Popover>
 </div>
 );
};

// Standard select component with label above - matching design system
const LabeledSelect = ({ 
 label, 
 value, 
 onChange, 
 options,
 required = false,
 disabled = false,
 error = false
}: { 
 label: string; 
 value: string; 
 onChange: (value: string) => void;
 options: { value: string; label: string }[];
 required?: boolean;
 disabled?: boolean;
 error?: boolean;
}) => {
 return (
 <div className="flex flex-col gap-1">
 {label && (
 <label className="text-xs font-medium text-foreground">
 {label}
 {required && <span className="text-destructive ml-0.5">*</span>}
 </label>
 )}
 <Select value={value} onValueChange={onChange} disabled={disabled}>
 <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Select..." /></SelectTrigger>
 <SelectContent>
 {options.map((opt) => (
 <SelectItem key={opt.value} value={opt.value}>{opt.label}</SelectItem>
 ))}
 </SelectContent>
 </Select>
 </div>
 );
};

// Section card component
const SourceGroupDivider = () => <div className="mt-6 border-t border-border opacity-50" />;

const SectionCard = ({
 icon,
 title,
 children,
 badge,
 headerRight,
}: {
 icon: React.ReactNode;
 title: string;
 children: React.ReactNode;
 badge?: string;
 headerRight?: React.ReactNode;
}) => (
 <div className="bg-card rounded-lg shadow-sm p-6 border border-border">
 <div className="flex items-center gap-2 mb-5">
 <span className="text-primary">{icon}</span>
 <h2 className="text-base font-semibold text-foreground">{title}</h2>
 {badge && (
 <span className="text-xs px-2 py-0.5 bg-muted text-muted-foreground rounded-full">{badge}</span>
 )}
 {headerRight && <div className="ml-auto">{headerRight}</div>}
 </div>
 {children}
 </div>
);

const EngagementConfigSidePanel = ({
 showFirstYearOnPlatform,
 firstYearOnPlatform,
 onFirstYearOnPlatformChange,
 showRollForward,
 isRollForward,
 onRollForwardChange,
 showAnnualize,
 annualizeInterim,
 onAnnualizeChange,
 firstTimeAdoption,
}: {
 showFirstYearOnPlatform: boolean;
 firstYearOnPlatform: string;
 onFirstYearOnPlatformChange: (v: string) => void;
 showRollForward: boolean;
 isRollForward: string;
 onRollForwardChange: (v: string) => void;
 showAnnualize: boolean;
 annualizeInterim: boolean;
 onAnnualizeChange: (v: boolean) => void;
 firstTimeAdoption: boolean;
}) => {
 const hasActiveFields = showFirstYearOnPlatform || showRollForward || showAnnualize;

 return (
 <div className="bg-card rounded-lg border border-border shadow-sm p-5">
 <div className="flex items-center gap-2 mb-1">
 <Settings2 className="h-4 w-4 text-primary" />
 <h3 className="text-sm font-semibold text-foreground">Engagement Configuration</h3>
 </div>
 <p className="text-xs text-muted-foreground mb-4">Contextual settings that adapt based on your selections.</p>

 {hasActiveFields ? (
 <div className="flex flex-col gap-4">
 {showFirstYearOnPlatform && (
 <LabeledSelect
 label="First audit on this platform?"
 value={firstYearOnPlatform}
 onChange={onFirstYearOnPlatformChange}
 options={[
 { value: "yes", label: "Yes — no prior files" },
 { value: "no", label: "No — prior files exist" },
 ]}
 />
 )}
 {showRollForward && (
 <LabeledSelect
 label="Is this a roll-forward?"
 value={isRollForward}
 onChange={onRollForwardChange}
 options={[
 { value: "yes", label: "Yes — roll forward" },
 { value: "no", label: "No — new engagement" },
 ]}
 />
 )}
 {showAnnualize && (
 <div className="flex flex-col gap-1">
 <label className="text-xs font-medium text-foreground">Annualize income statement data?</label>
 <div className="flex items-center gap-4 h-9">
 <label className="flex items-center gap-1.5 cursor-pointer text-sm text-foreground">
 <input type="radio" name="annualizeInterim" value="yes" checked={annualizeInterim} onChange={() => onAnnualizeChange(true)} className="accent-primary" />
 Yes
 </label>
 <label className="flex items-center gap-1.5 cursor-pointer text-sm text-foreground">
 <input type="radio" name="annualizeInterim" value="no" checked={!annualizeInterim} onChange={() => onAnnualizeChange(false)} className="accent-primary" />
 No
 </label>
 </div>
 </div>
 )}
 </div>
 ) : (
 <p className="text-xs text-muted-foreground italic">Additional configuration options will appear here based on your selections above.</p>
 )}

 {firstTimeAdoption && (
 <div className="mt-4 flex items-start gap-2 px-3 py-2.5 rounded-md bg-amber-50 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-800/30">
 <span className="text-amber-500 text-xs mt-0.5">⚠</span>
 <p className="text-xs text-amber-700 dark:text-amber-400">Opening balance testing procedures will be added to this engagement.</p>
 </div>
 )}
 </div>
 );
};

const ic = "input-double-border w-full h-9 px-3 py-2 text-sm text-foreground rounded-[10px] outline-none transition-all duration-200 bg-white border border-[#C3CBD6] dark:border-[hsl(220_15%_30%)] dark:bg-card hover:border-[hsl(210_25%_75%)] dark:hover:border-[hsl(220_15%_40%)]";
const sc = ic + " appearance-none cursor-pointer";

const InlineRow = ({ label, required, children }: { label: string; required?: boolean; children: React.ReactNode }) => (
 <div className="flex items-center gap-4 py-2.5">
 <span className="text-sm text-foreground w-44 shrink-0">
 {label}{required && <span className="text-destructive ml-0.5">*</span>}
 </span>
 <div className="flex-1 min-w-0 max-w-sm">{children}</div>
 </div>
);

const BoolToggle = ({ value, onChange }: { value: boolean; onChange: (v: boolean) => void }) => (
 <div className="inline-flex rounded-[8px] border border-border overflow-hidden text-xs font-medium shrink-0 select-none">
 <button type="button" onClick={() => onChange(true)}
 className={`px-3.5 py-1.5 transition-colors ${value ? 'bg-[#1C63A6] text-white' : 'text-muted-foreground hover:bg-muted'}`}>
 Yes
 </button>
 <button type="button" onClick={() => onChange(false)}
 className={`px-3.5 py-1.5 transition-colors border-l border-border ${!value ? 'bg-muted text-foreground font-semibold' : 'text-muted-foreground hover:bg-muted'}`}>
 No
 </button>
 </div>
);

const StrToggle = ({ value, onChange }: { value: string; onChange: (v: string) => void }) => (
 <div className="inline-flex rounded-[8px] border border-border overflow-hidden text-xs font-medium shrink-0 select-none">
 <button type="button" onClick={() => onChange('yes')}
 className={`px-3.5 py-1.5 transition-colors ${value === 'yes' ? 'bg-[#1C63A6] text-white' : 'text-muted-foreground hover:bg-muted'}`}>
 Yes
 </button>
 <button type="button" onClick={() => onChange('no')}
 className={`px-3.5 py-1.5 transition-colors border-l border-border ${value === 'no' ? 'bg-muted text-foreground font-semibold' : 'text-muted-foreground hover:bg-muted'}`}>
 No
 </button>
 </div>
);

const MultiSelectDropdown = ({
 label,
 options,
 selected,
 onToggle,
 required = false,
}: {
 label: string;
 options: { key: string; label: string }[];
 selected: Set<string>;
 onToggle: (key: string) => void;
 required?: boolean;
}) => {
 const [open, setOpen] = useState(false);
 const ref = useRef<HTMLDivElement>(null);

 useEffect(() => {
 const handler = (e: MouseEvent) => {
 if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false);
 };
 document.addEventListener("mousedown", handler);
 return () => document.removeEventListener("mousedown", handler);
 }, []);

 return (
 <div className="flex flex-col gap-1" ref={ref}>
 <label className="text-xs font-medium text-foreground">
 {label}
 {required && <span className="text-destructive ml-0.5">*</span>}
 </label>
 <div className="relative">
 <button
 type="button"
 onClick={() => setOpen(!open)}
 className="input-double-border w-full h-9 px-3 text-sm text-left rounded-[10px] outline-none transition-all bg-white border border-[#C3CBD6] dark:border-[hsl(220_15%_30%)] dark:bg-card hover:border-[hsl(210_25%_75%)] dark:hover:border-[hsl(220_15%_40%)] flex items-center justify-between gap-2"
 >
 <span className="text-muted-foreground truncate">
 {selected.size === 0 ? "Select..." : `${selected.size} selected`}
 </span>
 <ChevronDown className="h-4 w-4 text-muted-foreground shrink-0" />
 </button>
 {open && (
 <div className="absolute z-50 top-full mt-1 left-0 right-0 bg-white dark:bg-card border border-border rounded-lg shadow-lg py-1 max-h-52 overflow-y-auto">
 {options.map(({ key, label: optLabel }) => (
 <button
 key={key}
 type="button"
 onClick={() => onToggle(key)}
 className="w-full px-3 py-2 text-sm text-left flex items-center gap-2.5 hover:bg-muted transition-colors"
 >
 <div className={`h-4 w-4 rounded border flex items-center justify-center shrink-0 transition-colors ${selected.has(key) ? "bg-primary border-primary" : "border-border"}`}>
 {selected.has(key) && <Check className="h-2.5 w-2.5 text-white" />}
 </div>
 <span className={selected.has(key) ? "text-foreground" : "text-muted-foreground"}>{optLabel}</span>
 </button>
 ))}
 </div>
 )}
 </div>
 {selected.size > 0 && (
 <div className="flex flex-wrap gap-1 mt-1">
 {options.filter(o => selected.has(o.key)).map(({ key, label: chipLabel }) => (
 <span key={key} className="inline-flex items-center gap-1 px-2 py-0.5 bg-primary/10 text-primary text-xs rounded-full">
 {chipLabel}
 <button type="button" onClick={() => onToggle(key)} className="hover:text-destructive transition-colors ml-0.5">
 <X className="h-2.5 w-2.5" />
 </button>
 </span>
 ))}
 </div>
 )}
 </div>
 );
};

interface TeamMember {
 id: string;
 role: string;
 name: string;
 email: string;
 title: string;
 hourlyRate: string;
 timeAllocation: string;
}

type PendingRow =
 | { mode: 'add'; draft: TeamMember }
 | { mode: 'edit'; originalId: string; draft: TeamMember };

function calcBudgetedCost(hourlyRate: string, timeAllocation: string) {
 const rate = parseFloat(hourlyRate) || 0;
 const alloc = parseFloat(timeAllocation) || 0;
 return (rate * (alloc / 100)).toFixed(2);
}

function calcBudgetedHours(timeAllocation: string) {
 return ((parseFloat(timeAllocation) || 0) / 100).toFixed(2);
}

const MOCK_TEAM_MEMBERS = [
 { name: "Kaushal Bhagat", email: "kaushalb@countable.co", title: "Manager", hourlyRate: "100.00" },
 { name: "Atin Gupta", email: "atin@countable.co", title: "Partner", hourlyRate: "200.00" },
 { name: "Michael Torres", email: "michaelt@countable.co", title: "Senior Auditor",hourlyRate: "85.00" },
 { name: "Sarah Chen", email: "sarahc@countable.co", title: "Staff Auditor", hourlyRate: "65.00" },
 { name: "Jane DEF", email: "John_DEF@email.com", title: "Associate", hourlyRate: "25.00" },
];

const TeamMemberViewRow = ({
 member,
 checked,
 onCheck,
 onEdit,
 onDelete,
}: {
 member: TeamMember;
 checked: boolean;
 onCheck: () => void;
 onEdit: () => void;
 onDelete: () => void;
}) => (
 <tr className="hover:bg-muted/40 transition-colors border-b border-border/40">
 <td className="px-4 py-3 w-10">
 <Checkbox checked={checked} onCheckedChange={onCheck} />
 </td>
 <td className="px-4 py-3 text-sm text-foreground whitespace-nowrap">{member.role}</td>
 <td className="px-4 py-3 text-sm font-medium text-foreground whitespace-nowrap">{member.name}</td>
 <td className="px-4 py-3 text-sm text-muted-foreground">{member.email}</td>
 <td className="px-4 py-3 text-sm text-muted-foreground whitespace-nowrap">{member.title}</td>
 <td className="px-4 py-3 text-sm text-right text-foreground">{parseFloat(member.hourlyRate || "0").toFixed(2)}</td>
 <td className="px-4 py-3 text-sm text-right text-foreground">{member.timeAllocation}</td>
 <td className="px-4 py-3 text-sm text-right text-foreground">{calcBudgetedCost(member.hourlyRate, member.timeAllocation)}</td>
 <td className="px-4 py-3 text-sm text-right text-foreground">{calcBudgetedHours(member.timeAllocation)}</td>
 <td className="px-4 py-3">
 <div className="flex items-center gap-0.5">
 <button type="button" onClick={onEdit} className="p-1.5 hover:bg-muted rounded-lg transition-colors">
 <Pencil className="h-4 w-4 text-link" />
 </button>
 <button type="button" onClick={onDelete} className="p-1.5 hover:bg-muted rounded-lg transition-colors">
 <Trash2 className="h-4 w-4 text-destructive" />
 </button>
 </div>
 </td>
 </tr>
);

const TeamMemberEditRow = ({
 draft,
 onChangeDraft,
 onConfirm,
 onCancel,
 roleOptions,
 onAddRole,
}: {
 draft: TeamMember;
 onChangeDraft: (d: TeamMember) => void;
 onConfirm: () => void;
 onCancel: () => void;
 roleOptions: string[];
 onAddRole?: () => void;
}) => {
 const handleMemberSelect = (name: string) => {
 const found = MOCK_TEAM_MEMBERS.find(m => m.name === name);
 onChangeDraft({...draft, name, email: found?.email ?? "", title: found?.title ?? "", hourlyRate: found?.hourlyRate ?? draft.hourlyRate });
 };
 const selectCls = "input-double-border w-full h-9 pl-3 pr-8 text-sm text-foreground rounded-[10px] outline-none transition-all duration-200 appearance-none cursor-pointer bg-white border border-[#C3CBD6] dark:border-[hsl(220_15%_30%)] dark:bg-card hover:border-[hsl(210_25%_75%)] dark:hover:border-[hsl(220_15%_40%)]";
 const numCls = "input-double-border w-full h-9 px-3 text-sm text-right text-foreground rounded-[10px] outline-none transition-all duration-200 bg-white border border-[#C3CBD6] dark:border-[hsl(220_15%_30%)] dark:bg-card hover:border-[hsl(210_25%_75%)] dark:hover:border-[hsl(220_15%_40%)]";
 return (
 <tr className="bg-primary/[0.03] dark:bg-primary/[0.05] border-b border-border/40">
 <td className="px-6 py-2 w-10"><Checkbox /></td>
 <td className="px-6 py-2 min-w-[160px]">
 <Select
 value={draft.role}
 onValueChange={role => {
 if (role === "__add_new_role__") { onAddRole?.(); return; }
 onChangeDraft({...draft, role });
 }}
 >
 <SelectTrigger className="h-8 text-sm"><SelectValue /></SelectTrigger>
 <SelectContent>
 {roleOptions.map(r => <SelectItem key={r} value={r}>{r}</SelectItem>)}
 <SelectItem value="__add_new_role__" className="text-primary font-medium">
 <span className="flex items-center gap-1.5"><UserPlus className="h-3.5 w-3.5" />Add new role</span>
 </SelectItem>
 </SelectContent>
 </Select>
 </td>
 <td className="px-6 py-2 min-w-[200px]">
 <Select value={draft.name} onValueChange={handleMemberSelect}>
 <SelectTrigger className="h-8 text-sm"><SelectValue placeholder="Select an option" /></SelectTrigger>
 <SelectContent>
 {MOCK_TEAM_MEMBERS.map(m => (
 <SelectItem key={m.name} value={m.name}>{m.name}</SelectItem>
 ))}
 </SelectContent>
 </Select>
 </td>
 <td className="px-6 py-2 text-sm text-muted-foreground max-w-[160px] truncate">{draft.email}</td>
 <td className="px-6 py-2 text-sm text-muted-foreground whitespace-nowrap">{draft.title}</td>
 <td className="px-6 py-2 min-w-[110px]">
 <input type="number" value={draft.hourlyRate} min="0" step="0.01"
 onChange={e => onChangeDraft({...draft, hourlyRate: e.target.value })}
 className={numCls} />
 </td>
 <td className="px-6 py-2 min-w-[110px]">
 <input type="number" value={draft.timeAllocation} min="0" max="100"
 onChange={e => onChangeDraft({...draft, timeAllocation: e.target.value })}
 className={numCls} />
 </td>
 <td className="px-6 py-2 text-sm text-right text-muted-foreground min-w-[110px]">
 {calcBudgetedCost(draft.hourlyRate, draft.timeAllocation)}
 </td>
 <td className="px-6 py-2 text-sm text-right text-muted-foreground min-w-[100px]">
 {calcBudgetedHours(draft.timeAllocation)}
 </td>
 <td className="px-6 py-2">
 <div className="flex items-center gap-0.5">
 <button type="button" onClick={onConfirm} disabled={!draft.name}
 className="p-1.5 hover:bg-muted rounded-lg transition-colors text-green-600 dark:text-green-400 disabled:opacity-30 disabled:cursor-not-allowed disabled:hover:bg-transparent">
 <Check className="h-4 w-4" />
 </button>
 <button type="button" onClick={onCancel}
 className="p-1.5 hover:bg-muted rounded-lg transition-colors text-destructive">
 <X className="h-4 w-4" />
 </button>
 </div>
 </td>
 </tr>
 );
};

const CLIENT_DATA: Record<string, {
 entityLegalName: string;
 entityType: string;
 contactPerson: string;
 engagementPartner: string;
 integrations: string[];
 businessPhone: string;
 cellPhone: string;
}> = {
 "Harbor Freight Logistics LLC": {
 entityLegalName: "Harbor Freight Logistics LLC",
 entityType: "Corporation",
 contactPerson: "Michael Torres",
 engagementPartner: "Atin Gupta",
 integrations: ["quickbooks"],
 businessPhone: "+1 (604) 555-0192",
 cellPhone: "-",
 },
 "Shipping Line Inc.": {
 entityLegalName: "Shipping Line Inc.",
 entityType: "Corporation",
 contactPerson: "Sarah Chen",
 engagementPartner: "Atin Gupta",
 integrations: ["quickbooks"],
 businessPhone: "+1 (604) 555-0134",
 cellPhone: "+1 (778) 555-0221",
 },
 "John Doe Inc.": {
 entityLegalName: "John Doe Inc.",
 entityType: "Corporation",
 contactPerson: "John Doe",
 engagementPartner: "Atin Gupta",
 integrations: ["quickbooks"],
 businessPhone: "-",
 cellPhone: "-",
 },
  "Maple Hill Farms": {
    entityLegalName: "Maple Hill Farms",
    entityType: "Corporation",
    contactPerson: "Margaret Hill",
    engagementPartner: "Ayesha Naaz",
    integrations: [],
    businessPhone: "(519) 555-0488",
    cellPhone: "(519) 555-0489",
  },
  "Cedar Point Logistics": {
    entityLegalName: "Cedar Point Logistics",
    entityType: "Corporation",
    contactPerson: "Daniel Reyes",
    engagementPartner: "Atin Gupta",
    integrations: [],
    businessPhone: "+1 (416) 555-0288",
    cellPhone: "+1 (416) 555-0289",
  },
  "Riverstone Capital": {
    entityLegalName: "Riverstone Capital Group Inc.",
    entityType: "Corporation",
    contactPerson: "Elena Rivas",
    engagementPartner: "Atin Gupta",
    integrations: [],
    businessPhone: "+1 (647) 555-0173",
    cellPhone: "+1 (647) 555-0174",
  },
  "Northline Precision": {
    entityLegalName: "Northline Precision Manufacturing Inc.",
    entityType: "Corporation",
    contactPerson: "Sarah Mitchell",
    engagementPartner: "Atin Gupta",
    integrations: [],
    businessPhone: "+1 (778) 555-0341",
    cellPhone: "",
  },
};

function shiftYearStr(mmddyyyy: string, delta: number): string {
  const p = mmddyyyy.split("/");
  if (p.length !== 3) return mmddyyyy;
  return `${p[0]}/${p[1]}/${String(parseInt(p[2]) + delta)}`;
}

function addDaysStr(mmddyyyy: string, days: number): string {
  const p = mmddyyyy.split("/");
  if (p.length !== 3) return mmddyyyy;
  const d = new Date(parseInt(p[2]), parseInt(p[0]) - 1, parseInt(p[1]));
  d.setDate(d.getDate() + days);
  return `${String(d.getMonth() + 1).padStart(2, "0")}/${String(d.getDate()).padStart(2, "0")}/${d.getFullYear()}`;
}

/** Normalize saved dates ("01/01/2024" or "Jan 1, 2025") to MM/DD/YYYY. */
function toMmDdYyyy(v?: string): string | null {
 if (!v) return null;
 if (/^\d{2}\/\d{2}\/\d{4}$/.test(v)) return v;
 const d = new Date(v);
 if (isNaN(d.getTime())) return null;
 return `${String(d.getMonth() + 1).padStart(2, "0")}/${String(d.getDate()).padStart(2, "0")}/${d.getFullYear()}`;
}

function formatYearEnd(dateStr: string): string {
 const parts = dateStr.split("/");
 if (parts.length !== 3) return dateStr;
 const d = new Date(parseInt(parts[2]), parseInt(parts[0]) - 1, parseInt(parts[1]));
 if (isNaN(d.getTime())) return dateStr;
 return d.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}

function formatDateCreated(): string {
 const now = new Date();
 return now.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" }) +
  " " + now.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true });
}

type TypeDefaults = { prefix: string; template: string; templateId: string; standards: string };

/** Defaults applied on Create Engagement for each engagement type. */
const TYPE_DEFAULTS: Record<string, TypeDefaults> = {
 "Audit (AUD)": { prefix: "AUD", template: "CAS Audit", templateId: "audit5100", standards: "ASPE — Canadian Accounting Standards for Private Enterprises" },
 "Review (REV)": { prefix: "REV", template: "Review Section 2400", templateId: "rev2400", standards: "Section 2400 Review standards" },
 "Compilation (COM)": { prefix: "COM", template: "Compilation CSRS 4200", templateId: "comp4200", standards: "CSRS 4200 — Compilation Engagements" },
 "T2 (Corporations)": { prefix: "T2", template: "T2 (Corporations)", templateId: "tax-t2", standards: "ASPE" },
 "1120 (US C-Corporation)": { prefix: "1120", template: "1120 (US C-Corporation)", templateId: "", standards: "" },
 "1120S (US S-Corporation)": { prefix: "1120S", template: "1120S (US S-Corporation)", templateId: "", standards: "" },
};

const typeDefaults = (type: string | undefined): TypeDefaults =>
 (type && TYPE_DEFAULTS[type]) || TYPE_DEFAULTS["Review (REV)"];

/** Template label shown in edit mode for a saved template id. */
const TEMPLATE_LABELS: Record<string, string> = {
 audit5100: "CAS Audit",
 rev2400: "Review Section 2400",
 comp4200: "Compilation CSRS 4200",
 "tax-t2": "T2 (Corporations)",
};

const IGNORED_NAME_WORDS = new Set(["inc", "llc", "ltd", "corp", "co", "group"]);

/** Client initials: first letter of each word (max 3), ignoring company suffixes; one word → first 3 letters. */
export function clientInitials(name: string): string {
 const words = (name || "")
  .split(/[^A-Za-z0-9]+/)
  .filter(w => w && !IGNORED_NAME_WORDS.has(w.toLowerCase()));
 if (words.length === 0) return "";
 if (words.length === 1) return words[0].slice(0, 3).toUpperCase();
 return words.map(w => w[0]).join("").slice(0, 3).toUpperCase();
}

const MONTHS_SHORT = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

/** Build PREFIX-INITIALS-MonDDYYYY, adding -2, -3… when the ID is already taken. */
/** Edit keeps the stored engagement client name; Create uses the selected client. */
export function resolveSavedClientName(isEditMode: boolean, storedClient: string | undefined, selectedClient: string): string {
  return isEditMode && storedClient ? storedClient : selectedClient;
}

export function generateEngagementId(type: string, clientName: string, cyEnd: string, existingIds: string[]): string {
 const m = /^(\d{1,2})\/(\d{1,2})\/(\d{4})$/.exec((cyEnd || "").trim());
 const datePart = m && MONTHS_SHORT[Number(m[1]) - 1]
  ? `${MONTHS_SHORT[Number(m[1]) - 1]}${m[2].padStart(2, "0")}${m[3]}`
  : "";
 const base = [typeDefaults(type).prefix, clientInitials(clientName), datePart].filter(Boolean).join("-");
 const taken = new Set(existingIds);
 if (!taken.has(base)) return base;
 let n = 2;
 while (taken.has(`${base}-${n}`)) n++;
 return `${base}-${n}`;
}

/** Connected / Disconnected pill used by the Source Data row and the Data Source dropdowns. */
const SourceStatusPill = ({ connected }: { connected: boolean }) => (
 <span className={`inline-flex shrink-0 items-center rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${
  connected
   ? "border-connection-success/30 bg-connection-success-surface text-connection-success"
   : "border-red-200 bg-red-50 text-red-700 dark:border-red-900 dark:bg-red-950/40 dark:text-red-300"
 }`}>{connected ? "Connected" : "Disconnected"}</span>
);

/** One source row's identity: provider name, connection status, then the client entity name. */
const SourceIdentityRow = ({ provider, connected, entityName }: { provider: AccountingProvider; connected: boolean; entityName: string }) => (
 <span className="flex w-full min-w-0 items-center gap-2">
  <span className="shrink-0">{accountingProviders[provider].buttonName}</span>
  <SourceStatusPill connected={connected} />
  <span className="min-w-0 flex-1 truncate text-muted-foreground" title={entityName}>{entityName}</span>
 </span>
);

export default function CreateEngagement() {
 const navigate = useNavigate();
 const location = useLocation();
 const { addEngagement, updateEngagement } = useEngagements();
  const { engagementId: routeEngagementId } = useParams();
  const isEditMode = !!routeEngagementId;
  const editingRecord = isEditMode ? loadEngagements().find(e => e.id === routeEngagementId) : undefined;
   const editingMeta = routeEngagementId ? getEngagementMeta(routeEngagementId) : undefined;
  const prefill = isEditMode
    ? { clientName: editingRecord?.client, engagementType: editingRecord?.type }
    : ((location.state as { clientName?: string; engagementType?: string } | null) ?? {});

  const findClientKey = (name: string): string => {
    if (CLIENT_DATA[name]) return name;
    const match = Object.entries(CLIENT_DATA).find(([key, c]) =>
      key === name || c.entityLegalName === name || key.includes(name) || name.includes(key)
    );
    return match?.[0] || name;
  };

  // Engagement Details state
  const [clientName, setClientName] = useState(findClientKey(prefill.clientName || ""));
  const appClient = clientName
    ? appClientsData.find(c => {
        const n = clientName.trim().toLowerCase();
        return c.legalEntityName.toLowerCase() === n || c.entityName.toLowerCase() === n
          || c.legalEntityName.toLowerCase().includes(n) || n.includes(c.entityName.toLowerCase());
      })
    : undefined;
  const localClientInfo = CLIENT_DATA[clientName]
     ?? Object.entries(CLIENT_DATA).find(([key, c]) =>
          key === clientName || c.entityLegalName === clientName || key.includes(clientName) || clientName.includes(key)
        )?.[1]
     ?? null;
  const clientInfo = localClientInfo
     ?? (appClient ? {
          entityLegalName: appClient.legalEntityName,
          entityType: appClient.entityType,
          contactPerson: appClient.contactPerson,
          engagementPartner: appClient.engagementPartner,
          integrations: appClient.integration === "xero" || appClient.integration === "quickbooks" ? [appClient.integration] : [],
          businessPhone: appClient.businessPhone || "",
          cellPhone: appClient.cellPhone || "",
        } : null);
 // Entity name shown beside the source connection and inside the Data Source dropdowns
 const sourceEntityName = clientInfo?.entityLegalName || clientName;
 const [engagementType, setEngagementType] = useState(prefill.engagementType || "Review (REV)");
 const prefillIsAudit = (prefill.engagementType || "Review (REV)") === "Audit (AUD)";
 const initialTypeDefaults = typeDefaults(prefill.engagementType || "Review (REV)");
 // Create: the ID is generated from type, client and CY end date (see effect below)
 const [engagementId, setEngagementId] = useState(editingRecord?.id ?? "");
 // Set once the user types in the Engagement ID field so it stops auto-generating
 const idTouched = useRef(false);
 const [engagementTemplate, setEngagementTemplate] = useState(() => {
  if (!isEditMode) return initialTypeDefaults.template;
  const savedId = editingMeta?.templateId;
  return (savedId && TEMPLATE_LABELS[savedId]) || initialTypeDefaults.template;
 });
 const [templateId, setTemplateId] = useState(
  editingMeta?.templateId ?? (isEditMode ? (prefillIsAudit ? "audit5100" : "") : initialTypeDefaults.templateId)
 );
 const [showTemplatePicker, setShowTemplatePicker] = useState(false);
 const [budget, setBudget] = useState(editingMeta?.budget ?? "10000.00");
 // For engagements saved before the Data Source field existed, fall back to the
 // client's live connection so Source-based engagements keep showing as Source.
 const inferredEditDataSource: "csv" | "source" =
   isEditMode && getClientSourceIntegration(clientName) !== null ? "source" : "csv";
  const [dataSource, setDataSource] = useState<"csv" | "source">(() => {
    // Restore an in-progress switch after the user went to the Clients page to connect a source
    if (isEditMode) {
      try {
        const draftKey = `edit-draft-${routeEngagementId}`;
        const draft = sessionStorage.getItem(draftKey);
        if (draft) {
          sessionStorage.removeItem(draftKey);
          const parsed = JSON.parse(draft);
          if (parsed?.dataSource === "csv" || parsed?.dataSource === "source") return parsed.dataSource;
        }
      } catch {}
    }
    return editingMeta?.dataSource ?? "csv";
  });
  // Bumped whenever a client connection may have changed (e.g. user connected on the Clients page)
  const [connVersion, setConnVersion] = useState(0);
   const [showSourceConnection, setShowSourceConnection] = useState(false);
  useEffect(() => {
    const bump = () => setConnVersion(v => v + 1);
    const onVisible = () => { if (document.visibilityState === "visible") bump(); };
    window.addEventListener("focus", bump);
    window.addEventListener("storage", bump);
    window.addEventListener(CLIENT_CONNECTION_EVENT, bump);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      window.removeEventListener("focus", bump);
      window.removeEventListener("storage", bump);
      window.removeEventListener(CLIENT_CONNECTION_EVENT, bump);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, []);
  const [sourceConnected, setSourceConnected] = useState(() => {
    if (isEditMode && editingMeta?.dataSource === "source") return true;
    return false;
  });
  const originalDataSource = editingMeta?.dataSource ?? inferredEditDataSource;
  // Follow-up questions shown in edit mode when the Engagement Data Type is changed
  const [fuAdjustingEntries, setFuAdjustingEntries] = useState(false);
  const [fuNewAccounts, setFuNewAccounts] = useState(false);
  const [fuDocuments, setFuDocuments] = useState(false);
  // Source-to-source (external provider change): set when the user picks the active connection in the dropdown
  const [hasSelectedActiveConnection, setHasSelectedActiveConnection] = useState(false);
  const initialClientRef = useRef(clientName);

    /** Client-level connection: saved connect/disconnect first, then demo client data, then app client data. */
    const resolveClientConnection = (): AccountingProvider | null => {
      const state = getClientConnectionState(clientName, localClientInfo?.entityLegalName, clientInfo?.entityLegalName);
      if (state !== undefined) return state;
      if (localClientInfo?.integrations.includes("xero")) return "xero";
      if (localClientInfo?.integrations.includes("quickbooks")) return "quickbooks";
      return getClientSourceIntegration(clientName);
    };
    // Sync data source default when client selection changes based on source connection status
    useEffect(() => {
      {
        const integ = resolveClientConnection();
        setSourceConnected(integ !== null);
        // Keep the initial data source until the user picks a different client
        // Never change the data type on a live connection change while editing
        if (isEditMode || clientName === initialClientRef.current) return;
        // Default: connected client → Source, not connected → CSV
        setDataSource(integ ? "source" : "csv");
      }
    }, [clientName, clientInfo, localClientInfo, connVersion]);

    // Clear the picked connection when the user switches the data type back
    useEffect(() => {
      if (isEditMode && originalDataSource === "csv" && dataSource === "csv") setHasSelectedActiveConnection(false);
    }, [dataSource]);

    // Reset follow-up togglesto their "No" defaults whenever the data type returns to the original value
    useEffect(() => {
      if (isEditMode && dataSource === originalDataSource) {
        setFuAdjustingEntries(false);
        setFuNewAccounts(false);
        setFuDocuments(false);
      }
    }, [dataSource, originalDataSource, isEditMode]);

 const [accountingStandards, setAccountingStandards] = useState(editingMeta?.accountingStandards ?? initialTypeDefaults.standards);
 const [additionalDisclosures, setAdditionalDisclosures] = useState(prefillIsAudit ? "Full financial statements" : "Statement of cash flows");

 // Engagement Period state
 const [periodType, setPeriodType] = useState(
  // Legacy: Partial year saved with the old First Year of Operations checkbox opens as the new period type
  editingMeta?.firstYearOfOperations && /^partial year$/i.test(editingMeta?.auditPeriodType ?? "")
   ? "First Year of Operations"
   : editingMeta?.auditPeriodType ?? (prefillIsAudit ? "Full Year" : "Full year"));
 // Edit: when no period dates were saved, derive a 12-month period from the engagement's Year End
 const recordYearEnd = (() => {
  const d = editingRecord?.yearEnd ? new Date(editingRecord.yearEnd) : null;
  return d && !isNaN(d.getTime())
   ? `${String(d.getMonth() + 1).padStart(2, "0")}/${String(d.getDate()).padStart(2, "0")}/${d.getFullYear()}`
   : null;
 })();
 const initialCyEnd = toMmDdYyyy(editingMeta?.periodEnd) ?? recordYearEnd ?? "11/30/2023";
 const initialCyStart = toMmDdYyyy(editingMeta?.periodStart) ?? (recordYearEnd ? addDaysStr(shiftYearStr(recordYearEnd, -1), 1) : "12/01/2022");
 const [currentYearStart, setCurrentYearStart] = useState(initialCyStart);
 const [currentYearEnd, setCurrentYearEnd] = useState(initialCyEnd);
 const [priorYear1Start, setPriorYear1Start] = useState(shiftYearStr(initialCyStart, -1));
 const [priorYear1End, setPriorYear1End] = useState(shiftYearStr(initialCyEnd, -1));
 const [priorYear2Start, setPriorYear2Start] = useState(shiftYearStr(initialCyStart, -2));
 const [priorYear2End, setPriorYear2End] = useState(shiftYearStr(initialCyEnd, -2));
 const [priorYear1NoData, setPriorYear1NoData] = useState(false);
 const [priorYear2NoData, setPriorYear2NoData] = useState(false);

 // Audit-specific state
 const isAudit = engagementType === "Audit (AUD)";

 // Sync engagement details when type changes (skip initial render)
 const isFirstMount = useRef(true);
 useEffect(() => {
  if (isFirstMount.current) { isFirstMount.current = false; return; }
  if (isEditMode) return; // never overwrite saved values when editing
  const defaults = typeDefaults(engagementType);
  let nextTemplateId = templateId;
  if (TEMPLATE_CONFIG[templateId]?.engagementTypeLabel !== engagementType) {
   nextTemplateId = defaults.templateId;
   setTemplateId(defaults.templateId);
   setEngagementTemplate(defaults.template);
  }
  setAccountingStandards(
   isAudit ? (TEMPLATE_CONFIG[nextTemplateId]?.defaultFramework ?? defaults.standards) : defaults.standards
  );
 if (isAudit) {
 setPeriodType("Full Year");
 setAdditionalDisclosures("");
 setAdditionalDisclosuresSet(new Set());
 } else {
 setPeriodType("Full year");
 setAdditionalDisclosures("Statement of cash flows");
 setAdditionalDisclosuresSet(new Set());
 setSpecialPurposeFramework("");
 }
 }, [engagementType]); // eslint-disable-line react-hooks/exhaustive-deps

 // Create: generate PREFIX-INITIALS-MonDDYYYY until the user edits the ID; never in edit mode
 useEffect(() => {
  if (isEditMode || idTouched.current) return;
  setEngagementId(generateEngagementId(engagementType, clientName, currentYearEnd, loadEngagements().map(e => e.id)));
 }, [engagementType, clientName, currentYearEnd, isEditMode]);
 const [specialPurposeFramework, setSpecialPurposeFramework] = useState("");

 useEffect(() => {
 if (!SPF_VALUES.includes(accountingStandards)) {
 setSpecialPurposeFramework("");
 }
 }, [accountingStandards]);

 const [condensedForms, setCondensedForms] = useState(false);
 const [firstYearAudit, setFirstYearAudit] = useState(false);
 const [firstYearOnPlatform, setFirstYearOnPlatform] = useState("");
 const [isRollForward, setIsRollForward] = useState("");
 
 const [firstYearTemplates, setFirstYearTemplates] = useState<Set<string>>(new Set());
 const [annualizeInterim, setAnnualizeInterim] = useState(true);
 const [firstTimeAdoption, setFirstTimeAdoption] = useState(false);
 const toggleFirstYearTemplate = (key: string) =>
 setFirstYearTemplates(prev => { const n = new Set(prev); n.has(key) ? n.delete(key) : n.add(key); return n; });
 const [additionalDisclosuresSet, setAdditionalDisclosuresSet] = useState<Set<string>>(new Set());
 const toggleAdditionalDisclosure = (key: string) =>
 setAdditionalDisclosuresSet(prev => {
 const next = new Set(prev);
 next.has(key) ? next.delete(key) : next.add(key);
 return next;
 });

 // Team members
 const [teamMembers, setTeamMembers] = useState<TeamMember[]>(editingMeta?.teamMembers ?? []);
 const [recommendedPending, setRecommendedPending] = useState<TeamMember[]>([]);
 const [pendingRow, setPendingRow] = useState<PendingRow | null>(null);
 const [selectedIds, setSelectedIds] = useState<Set<string>>(new Set());
 const [teamSearch, setTeamSearch] = useState("");
 const [customRoles, setCustomRoles] = useState<string[]>([]);
 const [showAddRoleModal, setShowAddRoleModal] = useState(false);
 const [newRoleName, setNewRoleName] = useState("");

 const baseRoles = isAudit ? AUDIT_ROLES : ["Partner", "Manager", "Senior", "Staff / Assistant", "Preparer"];
 const roleOptions = [...baseRoles,...customRoles];

 const getRecommendedCategory = () => {
 if (isAudit) return "audit";
 if (accountingStandards.toLowerCase().includes("tax")) return "tax";
 if (engagementType.includes("COM") || engagementType.toLowerCase().includes("compilation")) return "compilation";
 return "review";
 };

 const addRecommendedTeam = () => {
 const recs = RECOMMENDED_TEAM[getRecommendedCategory()] ?? RECOMMENDED_TEAM.review;
 setRecommendedPending(prev => [
...prev,
...recs.map(r => ({ id: uid(), role: r.role, name: "", email: "", title: "", hourlyRate: r.hourlyRate, timeAllocation: r.timeAllocation })),
 ]);
 };

 const confirmRecommendedRow = (id: string) => {
 const row = recommendedPending.find(r => r.id === id);
 if (!row) return;
 setTeamMembers(prev => [...prev, row]);
 setRecommendedPending(prev => prev.filter(r => r.id !== id));
 };

 const cancelRecommendedRow = (id: string) => {
 setRecommendedPending(prev => prev.filter(r => r.id !== id));
 };

 const startAddMember = () => {
 if (pendingRow) return;
 setPendingRow({ mode: 'add', draft: { id: uid(), role: roleOptions[0] ?? "", name: "", email: "", title: "", hourlyRate: "0.00", timeAllocation: "" } });
 };
 const startEditMember = (member: TeamMember) => {
 if (pendingRow) return;
 setPendingRow({ mode: 'edit', originalId: member.id, draft: {...member } });
 };
 const confirmPendingRow = () => {
 if (!pendingRow) return;
 if (pendingRow.mode === 'add') {
 setTeamMembers(prev => [...prev, pendingRow.draft]);
 } else {
 setTeamMembers(prev => prev.map(m => m.id === pendingRow.originalId ? pendingRow.draft : m));
 }
 setPendingRow(null);
 };
 const cancelPendingRow = () => setPendingRow(null);
 const deleteMember = (id: string) => {
 setTeamMembers(prev => prev.filter(m => m.id !== id));
 setSelectedIds(prev => { const n = new Set(prev); n.delete(id); return n; });
 };
 const toggleSelect = (id: string) =>
 setSelectedIds(prev => { const n = new Set(prev); n.has(id) ? n.delete(id) : n.add(id); return n; });
 const deleteSelected = () => {
 setTeamMembers(prev => prev.filter(m => !selectedIds.has(m.id)));
 setSelectedIds(new Set());
 };

 const filteredMembers = teamMembers.filter(m =>
 !teamSearch || m.name.toLowerCase().includes(teamSearch.toLowerCase()) || m.role.toLowerCase().includes(teamSearch.toLowerCase())
 );
 const totalAlloc = teamMembers.reduce((s, m) => s + (parseFloat(m.timeAllocation) || 0), 0);
 const avgRate = teamMembers.length && totalAlloc > 0
 ? (teamMembers.reduce((s, m) => s + (parseFloat(m.hourlyRate) || 0) * (parseFloat(m.timeAllocation) || 0), 0) / totalAlloc).toFixed(2)
 : "0.00";
 const avgAlloc = totalAlloc.toFixed(0);
 const avgCost = teamMembers.reduce((s, m) => s + parseFloat(calcBudgetedCost(m.hourlyRate, m.timeAllocation)), 0).toFixed(2);
 const avgHours = teamMembers.reduce((s, m) => s + parseFloat(calcBudgetedHours(m.timeAllocation)), 0).toFixed(2);

 const engagementTypeOptions = [
 { value: "Audit (AUD)", label: "Audit (AUD)" },
 { value: "Compilation (COM)", label: "Compilation (COM)" },
 { value: "Review (REV)", label: "Review (REV)" },
 { value: "T2 (Corporations)", label: "T2 (Corporations)" },
 { value: "1120 (US C-Corporation)", label: "1120 (US C-Corporation)" },
 { value: "1120S (US S-Corporation)", label: "1120S (US S-Corporation)" },
 ];

 const accountingStandardsOptions = isAudit
 ? ACCOUNTING_FRAMEWORKS.map(fw => ({ value: fw, label: fw }))
 : [
 { value: "Section 2400 Review standards", label: "Section 2400 Review standards" },
 { value: "CSRE 2400 — Review of Historical Financial Statements", label: "CSRE 2400 — Review of Historical Financial Statements" },
 { value: "ASPE", label: "ASPE" },
 { value: "IFRS", label: "IFRS" },
 { value: "ASNPO — Accounting Standards for Not-for-Profit Organizations", label: "ASNPO — Accounting Standards for Not-for-Profit Organizations" },
 { value: "PSAB — Public Sector Accounting Standards", label: "PSAB — Public Sector Accounting Standards" },
 { value: "Pension Plans Accounting Standards", label: "Pension Plans Accounting Standards" },
 { value: "CSRS 4200 — Compilation Engagements", label: "CSRS 4200 — Compilation Engagements" },
 ];

 const disclosureOptions = [
 { value: "Statement of cash flows", label: "Statement of cash flows" },
 { value: "Notes to financial statements", label: "Notes to financial statements" },
 ];

 const periodTypeOptions = isAudit
 ? [
  { value: "Full Year", label: "Full Year" },
  { value: "Partial Year", label: "Partial Year" },
  { value: "First Year of Operations", label: "Partial Year – First Year of Operations" },
  { value: "Other", label: "Other" },
  ]
  : [
  { value: "Full year", label: "Full year" },
  { value: "Partial year", label: "Partial year" },
  { value: "First Year of Operations", label: "Partial Year – First Year of Operations" },
  ];

  const isFullYearPeriod = periodType === "Full Year" || periodType === "Full year";
  const isStubPeriod = periodType === "Partial Year" || periodType === "Partial year";
  const isFooPeriod = periodType === "First Year of Operations";
  // Partial year periods are locked to CSV; First Year of Operations allows source
  const isSourceLockedStub = isStubPeriod;
  // FOO roll-forward chain: 1 = FOO year (CY only), 2 = CY + PY1, 3 = all years; locked until all three are full years
  const fyoChain = isFooPeriod ? (editingMeta?.fyoChainYear ?? 1) : 0;
  const isFyoRolled = fyoChain >= 2;
 const clientSourceIntegration = resolveClientConnection();
 const clientHasSourceConnection = clientSourceIntegration !== null;
 // Engagement was disconnected from its source by a CSV import; switching back to Source reconnects it
 const savedDisconnectedFrom = editingMeta?.sourceDisconnectedFrom;
 const isReconnectFlow = isEditMode && clientHasSourceConnection && originalDataSource === "csv" && dataSource === "source" && !!savedDisconnectedFrom;
 // Roll forward: Current Year pulls from source, prior years stay CSV
 const isRollForwardSource = isEditMode && !!editingMeta?.sourceRollForward;
 // Roll forward: where a locked prior year came from (priorYearSources, else its saved per-year source)
 const lockedYearSource = (k: "py1" | "py2"): "csv" | "nodata" | AccountingProvider => {
   const pys = editingMeta?.priorYearSources?.[k];
   if (pys) return pys;
   return editingMeta?.yearDataSources?.[k] === "source"
     ? (editingMeta?.yearSourceProviders?.[k] ?? editingMeta?.sourceProvider ?? "csv")
     : "csv";
 };
 // Roll forward of a First Year of Operations file: PY2 is a "No data" year (business didn't exist)
 const rfPy2NoData = isRollForwardSource && editingMeta?.priorYearSources?.py2 === "nodata";
 // First locked prior year that pulled from a software (used when Partial year turns it to CSV)
 const lockedPriorProvider: AccountingProvider | null = isRollForwardSource
   ? ((["py1", "py2"] as const).map(k => lockedYearSource(k)).find(v => v !== "csv" && v !== "nodata") as AccountingProvider | undefined) ?? null
   : null;
 // Years of data available in the connected source (demo) — drives the dynamic info alert
 const yearsAvailable = editingMeta?.sourceYearsAvailable ?? 3;
  const cyYear = parseInt(currentYearEnd.split("/")[2]) || 0;
   const [sourceYears, setSourceYears] = useState<number>(editingMeta?.sourceYears ?? 1);
   const maxSourceYears = Math.max(1, Math.min(3, yearsAvailable));
   const [yearsChoice, setYearsChoice] = useState<YearsChoice>(() => {
     const saved = editingMeta?.sourceYears;
     if (!saved || saved >= maxSourceYears) return "all";
     return String(saved) as YearsChoice;
   });
      const [unconnectedYearsAction, setUnconnectedYearsAction] = useState<"keep" | "reset">("keep");
const [ackText, setAckText] = useState("");
    const ackChecked = ackText.trim() === "DELETE";
   // Connecting to source defaults to all available years (user can only reduce)
    useEffect(() => {
     if (isEditMode && originalDataSource === "csv" && dataSource === "source") {
       setYearsChoice("all");
       setSourceYears(maxSourceYears);
     }
   }, [dataSource]);
   // Per-year data source (V2): "csv" | "source:<provider>" | "locked"
   // Single source connection per client
   const activeProvider: AccountingProvider | null = clientSourceIntegration;
   const [cyDataSource, setCyDataSource] = useState<"csv" | "source">(() =>
     editingMeta?.yearDataSources?.cy ?? (editingMeta?.dataSource === "source" ? "source" : "csv")
   );
   const [py1DataSource, setPy1DataSource] = useState<"csv" | "source">(() => editingMeta?.yearDataSources?.py1 ?? "csv");
   const [py2DataSource, setPy2DataSource] = useState<"csv" | "source">(() => editingMeta?.yearDataSources?.py2 ?? "csv");
   // Client's active connection id; differs from the engagement's saved one after a disconnect + reconnect
   const activeConnectionId = activeProvider ? getClientConnectionId(clientName, localClientInfo?.entityLegalName, clientInfo?.entityLegalName) : null;
   /** Edit only: saved provider equals the active one, but the connection was re-made (new connection id). */
   const sameProviderReconnected = (yp: AccountingProvider | null | undefined) =>
     isEditMode && !!yp && yp === activeProvider
     && isConnectionChanged(yp, editingMeta?.sourceConnectionId, activeProvider, activeConnectionId);
   const initYearSources = (): string[] => {
     const p = clientSourceIntegration;
     if (isRollForwardSource) {
       const cyProv = editingMeta?.yearSourceProviders?.cy ?? editingMeta?.sourceProvider ?? p;
       const cy = editingMeta?.yearDataSources?.cy === "csv" ? "csv" : cyProv ? `source:${cyProv}` : "csv";
       return [cy, "locked", rfPy2NoData ? "nodata" : "locked"];
     }
     if (isEditMode) {
       const savedProvider = editingMeta?.sourceProvider ?? p;
       const yds = editingMeta?.yearDataSources;
       if (yds) {
         const ysp = editingMeta?.yearSourceProviders;
         return [yds.cy, yds.py1, yds.py2].map((v, i) => {
           const yp = ysp?.[(["cy", "py1", "py2"] as const)[i]] ?? savedProvider;
           // Same provider on a new connection: mark the saved row as the previous connection
           return v === "source" ? (yp ? `source:${yp}${sameProviderReconnected(yp) ? "|prev" : ""}` : "source:none") : "csv";
         });
       }
       const n = editingMeta?.dataSource === "source" && savedProvider ? (editingMeta?.sourceYears ?? 1) : 0;
       return [0, 1, 2].map(i => (i < n ? `source:${savedProvider}` : "csv"));
     }
     return p ? [`source:${p}`, `source:${p}`, `source:${p}`] : ["csv", "csv", "csv"];
   };
   const [yearSources, setYearSources] = useState<string[]>(initYearSources);
   // Future year-end (CY end date after today): display message only, never blocks saving
   const cyIsFutureYearEnd = isFutureYearEnd(currentYearEnd);
   const cyRowIsSource = !!yearSources[0]?.startsWith("source:");
   const [originalCySource] = useState<string>(() => initYearSources()[0]);
   const originalCyProvider = (originalCySource.startsWith("source:") ? rowProvider(originalCySource) : null) as AccountingProvider | null;
   const [yearErrors, setYearErrors] = useState<boolean[]>([false, false, false]);
   useEffect(() => { if (!isEditMode) setYearSources(initYearSources()); }, [clientSourceIntegration, clientName]); // eslint-disable-line react-hooks/exhaustive-deps
   useEffect(() => {
     setDataSource(yearSources.some(s => s?.startsWith("source:")) ? "source" : "csv");
     let n = 0; for (const s of yearSources) { if (s.startsWith("source:")) n++; else break; }
     if (n) setSourceYears(n);
   }, [yearSources]);
   // Keep the per-year persistence states in sync with the year rows (locked/nodata rows map to csv)
   useEffect(() => {
     const toKind = (v?: string) => (v && v.startsWith("source:") ? "source" : "csv") as "csv" | "source";
     setCyDataSource(toKind(yearSources[0]));
     setPy1DataSource(toKind(yearSources[1]));
     setPy2DataSource(toKind(yearSources[2]));
   }, [yearSources]);
  // Once the client connects, rows picked as "Not connected" become that connection
  useEffect(() => {
    if (!clientSourceIntegration) return;
    setYearSources(s => s.map(v => (v === "source:none" ? `source:${clientSourceIntegration}` : v)));
    setYearErrors([false, false, false]);
  }, [clientSourceIntegration]);
  const setYearSource = (i: number, v: string) => {
    const err = v === "source:none";
    setYearErrors(e => e.map((x, j) => (j === i ? err : x)));
    setYearSources(s => s.map((x, j) => {
      // Keep the picked "not connected" software visible in the dropdown (save stays blocked)
      if (j === i) return v;
       // Full year: source years run in order from CY; roll-forward locked rows never change
       if (!isFullYearPeriod || err || x === "locked" || x === "nodata") return x;
       if (v.startsWith("source:") && j < i) return v;
       if (v === "csv" && j > i) return "csv";
       return x;
     }));
   };
   const YEAR_LABELS = ["Current Year", "Prior Year 1", "Prior Year 2"];
   const [originalYearSources] = useState<string[]>(initYearSources);
   // Roll forward: Current Year switched Source → CSV turns every locked prior year to CSV too (data kept)
   const rfCyToCsv = isRollForwardSource && !!originalYearSources[0]?.startsWith("source:") && yearSources[0] === "csv";
   const priorYearsToCsv = isSourceLockedStub || rfCyToCsv;
   const yearChangeKind = (i: number): "toCsv" | "toSource" | "toOtherSource" | null => {
     if (!isEditMode) return null;
     const o = originalYearSources[i];
     // Partial year locks every non-locked row to CSV, so a Source row becomes a switch to CSV
     const c = isSourceLockedStub && yearSources[i] !== "locked" ? "csv" : yearSources[i];
     // Partial year on a roll forward also turns locked prior years to CSV
     if (o === "locked" && c === "locked" && priorYearsToCsv && i > 0) {
       const k = lockedYearSource(i === 1 ? "py1" : "py2");
       return k !== "csv" && k !== "nodata" ? "toCsv" : null;
     }
     if (!o || !c || o === c || o === "locked" || c === "locked") return null;
     if (o.startsWith("source:") && c === "csv") return "toCsv";
     if (o === "csv" && c.startsWith("source:") && c !== "source:none") return "toSource";
     // Switching off a provider that was disconnected externally (per-row switch prompt)
     if (o.startsWith("source:") && c.startsWith("source:") && c !== "source:none" && (rowProvider(o) !== activeProvider || o.endsWith("|prev"))) return "toOtherSource";
     return null;
   };
   /** Edit only: the year's saved provider (regardless of current selection) is no longer an active connection. */
   const origDisconnectedProvider = (i: number): AccountingProvider | null => {
     if (!isEditMode) return null;
     const o = originalYearSources[i];
     if (!o?.startsWith("source:") || o === "source:none") return null;
     const p = rowProvider(o);
     return p === activeProvider && !o.endsWith("|prev") ? null : p;
   };
   /** Edit only: the year's saved provider is no longer among the client's active connections (and the row is unchanged). */
   const yearDisconnectedProvider = (i: number): AccountingProvider | null => {
     if (!isEditMode) return null;
     const o = originalYearSources[i];
     if (!o?.startsWith("source:") || o === "source:none" || yearSources[i] !== o) return null;
     const p = rowProvider(o);
     return p === activeProvider && !o.endsWith("|prev") ? null : p;
   };
   const visibleYearIdx = [0, 1, 2].filter(i => (!isFooPeriod || i < fyoChain) && !(rfPy2NoData && i === 2) && yearSources[i] !== "nodata");
   // Edit: date-only changes offer keep/reset choices before saving.
   const yearEndChanged = isEditMode && (toMmDdYyyy(currentYearEnd) ?? currentYearEnd) !== initialCyEnd;
   const isCyToCsv = [0, 1, 2].some(i => yearChangeKind(i) !== null) || (isEditMode && hasSelectedActiveConnection && !!editingMeta?.sourceProvider && editingMeta.sourceProvider !== clientSourceIntegration);
   // Per-year switches (old → new source) and whether that year had data loaded before the change
   const YEAR_KEYS = ["cy", "py1", "py2"] as const;
   const uploadedYearsMap = readUploadedYears(routeEngagementId);
   const isSeededEngagement = !!routeEngagementId && SEED_ENGAGEMENTS.some(s => s.id === routeEngagementId);
   const origSourceLabel = (i: number): string => {
     const o = originalYearSources[i];
     if (o === "locked") { const k = lockedYearSource(i === 1 ? "py1" : "py2"); return k === "csv" || k === "nodata" ? "CSV" : sourceLabel(k); }
     return o?.startsWith("source:") && o !== "source:none" ? sourceLabel(rowProvider(o) as AccountingProvider) : "CSV";
   };
   const currSourceLabel = (i: number): string => {
     const c = yearSources[i];
     if (c === "locked") return priorYearsToCsv ? "CSV" : origSourceLabel(i);
     if (isSourceLockedStub) return "CSV";
     return c?.startsWith("source:") && c !== "source:none" ? sourceLabel(rowProvider(c) as AccountingProvider) : "CSV";
   };
   const yearHadData = (i: number): boolean => {
     const o = originalYearSources[i];
     const wasSource = (o?.startsWith("source:") && o !== "source:none") || (o === "locked" && origSourceLabel(i) !== "CSV");
     return tbYearHasData({ isSeeded: isSeededEngagement, isSource: !!wasSource, uploaded: uploadedYearsMap[YEAR_KEYS[i]] });
   };
   let changedYearIdx = [0, 1, 2].filter(i => yearChangeKind(i) !== null);
   if (isCyToCsv && changedYearIdx.length === 0) changedYearIdx = visibleYearIdx.filter(i => originalYearSources[i]?.startsWith("source:"));
   const yearSwitches: YearSwitch[] = changedYearIdx.map(i => ({ year: YEAR_LABELS[i], from: origSourceLabel(i), to: isCyToCsv && yearChangeKind(i) === null && activeProvider ? sourceLabel(activeProvider) : currSourceLabel(i) }));
   const impactedYearIdx = changedYearIdx.filter(yearHadData);
   const showDeleteBlock = isCyToCsv && impactedYearIdx.length > 0;
   const showNoImpactNote = isCyToCsv && !showDeleteBlock && yearSwitches.length > 0;
   const deleteRows = impactRows(impactedYearIdx.map(i => YEAR_LABELS[i]));
   const [showUpdateWarning, setShowUpdateWarning] = useState(false);
   const savedVisibleSources = visibleYearIdx.map(i => {
     const key = (["cy", "py1", "py2"] as const)[i];
     return editingMeta?.yearDataSources?.[key]
       ?? (originalYearSources[i] === "locked" && key !== "cy"
         ? (lockedYearSource(key) === "csv" ? "csv" : "source")
         : originalYearSources[i]?.startsWith("source:") ? "source" : "csv");
   });
   const updateWarningVariant = savedVisibleSources.every(source => source === "source") ? "source"
     : savedVisibleSources.every(source => source === "csv") ? "csv" : "mixed";
   // Keep the typed DELETE while the red block stays visible; clear it once the block goes away
   useEffect(() => { if (!showDeleteBlock) setAckText(""); }, [showDeleteBlock]);

 const applyFullYearPriors = (cyStart: string, cyEnd: string) => {
 setPriorYear1Start(shiftYearStr(cyStart, -1));
 setPriorYear1End(shiftYearStr(cyEnd, -1));
 setPriorYear2Start(shiftYearStr(cyStart, -2));
 setPriorYear2End(shiftYearStr(cyEnd, -2));
 };

  const handlePeriodTypeChange = (val: string) => {
  setPeriodType(val);
  if (isEditMode && val !== periodType) {
  toast.info("Period type updated. Please review your engagement dates.", {
  duration: 3000,
  classNames: { toast: "toast-progress-3s" },
  });
  }
  const isNowFull = val === "Full Year" || val === "Full year";
  const isNowStub = val === "Partial Year" || val === "Partial year";
  if (isNowFull) {
  const autoEnd = addDaysStr(shiftYearStr(currentYearStart, 1), -1);
  setCurrentYearEnd(autoEnd);
  applyFullYearPriors(currentYearStart, autoEnd);
  }
  if (isNowStub && dataSource === "source") {
  setDataSource("csv");
  }
  if (isNowFull && isEditMode && originalDataSource === "source") {
  setDataSource("source");
  }
  };

  const [fooYearEnd, setFooYearEnd] = useState<string>(""); // MM/dd
  const fooDerived = isFooPeriod && fyoChain === 1;
  // First Year of Operations: Current Year dates derive from the Year-End Date only (12 months ending on it)
  useEffect(() => {
    return; // FOO: dates entered manually
    const mm = fooYearEnd.match(/^(\d{1,2})\/(\d{1,2})$/);
    if (!mm) return;
    const m = Number(mm[1]) - 1, d = Number(mm[2]);
    const prevEnd = new Date(currentYearEnd);
    const year = isNaN(prevEnd.getTime()) ? new Date().getFullYear() : prevEnd.getFullYear();
    const end = new Date(year, m, d);
    const start = new Date(year - 1, m, d + 1);
    const fmt = (x: Date) => formatDateFns(x, "MM/dd/yyyy");
    setCurrentYearStart(fmt(start));
    setCurrentYearEnd(fmt(end));
  }, [fooDerived, fooYearEnd]); // eslint-disable-line react-hooks/exhaustive-deps

 const handleCurrentYearStartChange = (val: string) => {
 setCurrentYearStart(val);
 if (isFullYearPeriod) {
 const autoEnd = addDaysStr(shiftYearStr(val, 1), -1);
 setCurrentYearEnd(autoEnd);
 applyFullYearPriors(val, autoEnd);
 }
 };

 const handleCurrentYearEndChange = (val: string) => {
 setCurrentYearEnd(val);
 if (isFullYearPeriod) {
 const autoStart = addDaysStr(shiftYearStr(val, -1), 1);
 setCurrentYearStart(autoStart);
 applyFullYearPriors(autoStart, val);
 }
 };

 const engagementDetailsValid =
 engagementId.trim() !== "" &&
 engagementTemplate.trim() !== "" &&
 engagementType !== "" &&
 accountingStandards !== "";

 const isFormValid =
 clientName.trim() !== "" &&
 engagementId.trim() !== "" &&
 engagementTemplate.trim() !== "" &&
 engagementType !== "" &&
 budget.trim() !== "" &&
 (isSourceLockedStub || dataSource !== "source" || clientHasSourceConnection || sourceConnected || unchangedEditYearSources(isEditMode, yearSources, originalYearSources)) &&
 accountingStandards !== "" &&
 additionalDisclosures !== "" &&
 currentYearStart.trim() !== "" &&
 currentYearEnd.trim() !== "" &&
 (isEditMode || teamMembers.length > 0);

  // Edit-mode scenario: engagement was CSV, client has a source connection, user switched to Source
  const isCsvToSourceSwitch = isEditMode && clientHasSourceConnection && originalDataSource === "csv" && dataSource === "source" && sourceConnected && !savedDisconnectedFrom && !(isFooPeriod);
   // Edit-mode scenario 2: engagement was Source, user switched to CSV
   const isSourceToCsvSwitch = isEditMode && clientHasSourceConnection && originalDataSource === "source" && dataSource === "csv";
   // Per-year mix of CSV vs Source (locked prior years count as Source; "No data" rows are skipped)
   const yearSourceMix = (() => {
     let csv = 0, src = 0;
     for (let i = 0; i < 3; i++) {
       if (rfPy2NoData && i === 2) continue;
       if (isRollForwardSource && i > 0) { src++; continue; }
       if (fooDerived && i > 0) continue;
       const v = yearSources[i] ?? "csv";
       if (v === "locked" || (v.startsWith("source:") && v !== "source:none")) src++;
       else csv++;
     }
     return { csv, src };
   })();
   // Edit-mode scenario 5: the client's source connection changed since the engagement was set up
   const savedSourceProvider = editingMeta?.sourceProvider;
   // Edit only: the provider this engagement was saved on, when it is no longer the client's active connection
   const prevSourceProvider: AccountingProvider | null = (() => {
     if (!isEditMode || originalDataSource !== "source") return null;
     const fromYears = originalYearSources.find(o => o?.startsWith("source:") && o !== "source:none")as string | undefined;
     const fromYearsP = fromYears ? rowProvider(fromYears) : undefined;
     const saved = (savedSourceProvider ?? fromYearsP) ?? null;
     return saved && (saved !== activeProvider || sameProviderReconnected(saved)) ? saved : null;
   })();
   const isSourceProviderMismatch = isEditMode && !isRollForwardSource && clientHasSourceConnection
     && originalDataSource === "source" && dataSource === "source"
     && !!savedSourceProvider && (savedSourceProvider !== clientSourceIntegration || sameProviderReconnected(savedSourceProvider));
   // The client's connection can't be used by this engagement right now:
   // either the connection isn't active or the engagement is linked to a different source.
   const showConnectionDropdown = isSourceProviderMismatch || isReconnectFlow;
   const dropdownSavedProvider = isReconnectFlow ? savedDisconnectedFrom : savedSourceProvider;
    const isExternallyDisconnected = isEditMode && !clientHasSourceConnection && originalDataSource === "source" && dataSource === "source" && !isSourceLockedStub;
    // Red "No source connection found" error — blocks Create/Update while visible
    // Blocks Create/Update whenever any year is set to Source without an active client connection;
    // Only reachable in Edit when a saved Source year has lost its connection.
    const showNoConnectionError = !clientHasSourceConnection && !isSourceLockedStub
      && (dataSource === "source" || yearErrors.some(Boolean));
    // Mismatch warning only while at least one year row still points to the old provider
    const showMismatchWarning = isSourceProviderMismatch && [0, 1, 2].some(i => yearDisconnectedProvider(i) !== null);
    const anyRowDisconnected = !isExternallyDisconnected && !isSourceLockedStub && visibleYearIdx.some(i =>
      yearSources[i] !== "locked" && yearSources[i] !== "nodata" && yearDisconnectedProvider(i) !== null);
    // "Switching…" messages — while either is visible, the generic per-year source note is hidden
    // Software the year(s) switching to CSV pulled from: CY's, else (Partial year on a roll forward) a locked prior year's
    const switchFromProvider: AccountingProvider | null = originalCyProvider ?? (isSourceLockedStub ? lockedPriorProvider : null);
    const showSwitchToCsvMessage = !showMismatchWarning && !!switchFromProvider && (
      (isSourceToCsvSwitch && !isSourceLockedStub)
      // Edit: saved Source engagement (or a roll forward with a Source prior year) switched to Partial Year (shown with the stub note)
      || (isEditMode && isSourceLockedStub && (originalDataSource === "source" || !!lockedPriorProvider))
      // Edit/Roll Forward: saved Source, client disconnected, Current Year set to CSV
      || (isEditMode && !clientHasSourceConnection && !isSourceLockedStub && originalDataSource === "source" && yearChangeKind(0) === "toCsv")
    );
    const switchToCsvMessage = showSwitchToCsvMessage && switchFromProvider ? (
     <div className="mt-3 flex items-start gap-2 rounded-[10px] border border-amber-300 bg-amber-50 dark:bg-amber-950/30 px-3 py-2">
      <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
      <span className="text-sm text-amber-800 dark:text-amber-200">
       {`Years switched to CSV will no longer pull data from ${sourceLabel(switchFromProvider)}.`}
      </span>
     </div>
    ) : null;
    const showSwitchToSourceMessage = !showMismatchWarning && !isSourceLockedStub && (
      (isReconnectFlow && hasSelectedActiveConnection)
      || (isEditMode && clientHasSourceConnection && [0, 1, 2].some(i => yearChangeKind(i) === "toSource"))
    );
     const isConnectionDisconnected = clientHasSourceConnection&& (!sourceConnected || isSourceProviderMismatch);
    // Roll forward with no client connection → auto CSV, locked
    const isRollForwardNoSource = isRollForwardSource && !clientHasSourceConnection;
    const rollForwardPriorProvider: AccountingProvider = savedDisconnectedFrom ?? savedSourceProvider
      ?? (clientSourceIntegration === "quickbooks" ? "xero" : "quickbooks");
    const lockedYearLabel = (k: "py1" | "py2") => {
      const v = lockedYearSource(k);
      // Partial year turns every year to CSV, including locked prior years
      return v === "csv" || v === "nodata" || priorYearsToCsv ? "CSV / Excel / PDF · Prior year" : `${accountingProviders[v].buttonName} · Prior year`;
    };
    // Year selection (CY locked; PY1/PY2 optional, in order)
    const originalSourceYears = originalDataSource === "source" ? (editingMeta?.sourceYears ?? 1) : 0;
    const isAddingSourceYearsFlow = isEditMode && originalDataSource === "source" && dataSource === "source" && !isSourceProviderMismatch;
    const yearLockedCount = isAddingSourceYearsFlow ? originalSourceYears : 1;
    const isAddingSourceYears = isAddingSourceYearsFlow && sourceYears > originalSourceYears;
     const showYearSelection = !isSourceLockedStub && dataSource === "source" && clientHasSourceConnection && sourceConnected
       && (!isEditMode || isCsvToSourceSwitch || isAddingSourceYearsFlow || (isSourceProviderMismatch && hasSelectedActiveConnection) || (isReconnectFlow && hasSelectedActiveConnection));
     const isDisconnecting = isEditMode && originalDataSource === "source" && dataSource === "csv";
     const showAck = isEditMode && !isSourceLockedStub && !isRollForwardNoSource && clientHasSourceConnection
       && (((dataSource !== originalDataSource && (!isReconnectFlow || hasSelectedActiveConnection)) || (isSourceProviderMismatch && hasSelectedActiveConnection)) || isAddingSourceYears);

       const showSourceSectionSeparator = isSourceLockedStub
      || (isFooPeriod)
      || (!isSourceLockedStub && !isRollForwardNoSource && (
        (dataSource === "source" && !clientHasSourceConnection)
        || (clientHasSourceConnection && dataSource === "csv" && !isSourceToCsvSwitch)
        || isSourceToCsvSwitch
        || (clientHasSourceConnection && dataSource === "source" && !sourceConnected)
        || (isRollForwardSource && dataSource === "source" && clientHasSourceConnection && rollForwardPriorProvider !== clientSourceIntegration)
        || (isReconnectFlow && hasSelectedActiveConnection)
        || showMismatchWarning
        || showYearSelection
        || showAck
      ))
      || isRollForwardNoSource;
const performSave = (action?: "keep" | "reset") => {
   const savedDataSource: "csv" | "source" = isSourceLockedStub || isRollForwardNoSource ? "csv" : dataSource;
   // Save what each row actually uses: Partial year forces every non-locked row to CSV
   const effectiveYearSources = isSourceLockedStub ? yearSources.map(v => (v === "locked" ? v : "csv")) : yearSources;
   const isSourceRow = (v?: string) => !!v && v.startsWith("source:") && v !== "source:none";
   // Locked roll-forward rows keep the source they inherited from last year;
   // Partial year / roll forward CY Source → CSV save every year as CSV, including locked prior years
   const yearFields = savedYearSources({
     rows: effectiveYearSources, lockedSource: lockedYearSource, priorToCsv: priorYearsToCsv,
     priorYearSources: editingMeta?.priorYearSources, sourceRollForward: editingMeta?.sourceRollForward,
   });
   const firstSourceRow = effectiveYearSources.find(isSourceRow);
   const firstSourceProvider = firstSourceRow ? rowProvider(firstSourceRow) : undefined;
 const record: EngagementRecord = {
 id: engagementId,
 client: resolveSavedClientName(isEditMode, editingRecord?.client, clientName),
 type: engagementType,
 yearEnd: formatYearEnd(currentYearEnd),
 team: "View Assignees",
 status: editingRecord?.status ?? "New",
 statusVariant: editingRecord?.statusVariant ?? "new",
 hasRF: editingRecord?.hasRF ?? false,
 dateCreated: editingRecord?.dateCreated ?? formatDateCreated(),
 firstYearAudit,
 };
 if (isEditMode && editingRecord) {
 updateEngagement(editingRecord.id, record);
 } else {
 addEngagement(record);
 }
 setEngagementMeta(engagementId, {
 firstYearAudit,
 firstYearOnPlatform: firstYearAudit ? firstYearOnPlatform : undefined,
 isRollForward: firstYearAudit ? isRollForward : undefined,
 firstYearTemplates: firstYearAudit ? [...firstYearTemplates] : undefined,
 templateId: templateId || undefined,
 accountingFramework: isAudit ? accountingStandards : undefined,
 accountingStandards,
 budget,
 periodStart: currentYearStart,
 periodEnd: currentYearEnd,
dataSource: savedDataSource,
yearDataSources: yearFields.yearDataSources,
yearSourceProviders: yearFields.yearSourceProviders,
 sourceYears: savedDataSource === "source" ? Math.max(1, effectiveYearSources.filter(isSourceRow).length) : undefined,
 teamMembers,
 sourceProvider: savedDataSource === "source" ? (firstSourceProvider ?? clientSourceIntegration ?? undefined) : (editingMeta?.sourceDisconnectedFrom ? editingMeta.sourceProvider : undefined),
 priorYearSources: yearFields.priorYearSources,
 sourceDisconnectedFrom: savedDataSource === "csv" ? editingMeta?.sourceDisconnectedFrom : undefined,
 sourceRollForward: yearFields.sourceRollForward,
 // Rows still on the previous connection keep its id; any row on the active connection moves the engagement to it
 sourceConnectionId: savedDataSource !== "source" ? undefined
  : effectiveYearSources.some(v => isSourceRow(v) && !v.endsWith("|prev")) && activeConnectionId ? activeConnectionId
  : editingMeta?.sourceConnectionId,
 sourceYearsAvailable: editingMeta?.sourceYearsAvailable,
 // Only an explicit reset removes CSV data; Source years re-pull on any year-end change.
 yearRemoveData: yearEndChanged && action === "reset"
  ? Object.fromEntries(visibleYearIdx.map(i => (["cy", "py1", "py2"] as const)[i]).filter(k => yearFields.yearDataSources?.[k] === "csv").map(k => [k, true]))
  : undefined,
 dataPulledAsOf: yearEndChanged ? undefined : editingMeta?.dataPulledAsOf,
  auditPeriodType: periodType,
  firstYearOfOperations: isFooPeriod ? true : undefined,
  fyoChainYear: isFooPeriod ? editingMeta?.fyoChainYear : undefined,
 annualizeInterim: isAudit && periodType === "Interim (6-month)" ? annualizeInterim : undefined,
 firstTimeAdoption: isAudit ? firstTimeAdoption : undefined,
 });
 if (isAudit && teamMembers.length > 0) {
 const roleMap: Record<string, string> = {
 "Engagement Partner": "partner",
 "Manager": "manager",
 "Senior Auditor": "senior",
 "Staff Auditor / Assistant": "assistant",
 "EQCR (Quality Reviewer)": "eqcr",
 "Subject Matter Expert": "specialist",
 "Tax Reviewer": "admin",
 "Preparer": "admin",
 "Other": "other",
 };
 const rateMap: Record<string, string> = {};
 teamMembers.forEach(m => {
 const key = roleMap[m.role];
 if (key && m.hourlyRate && parseFloat(m.hourlyRate) > 0 && !rateMap[key]) {
 rateMap[key] = m.hourlyRate;
 }
 });
 if (Object.keys(rateMap).length > 0) {
 localStorage.setItem(`audit-team-rates-${engagementId}`, JSON.stringify(rateMap));
 }
 }
 if (isEditMode) {
 toast.success("Engagement updated successfully.");
 } else if (isAudit && firstYearAudit) {
 toast.success("Engagement created — IE checklist and predecessor letter added.");
 } else {
 toast.success("Engagement created successfully.");
 }
 navigate("/engagements");
 };

  const handleCreate = () => {
    if (isEditMode && yearEndChanged && !isCyToCsv) {
      setShowUpdateWarning(true);
      return;
    }
    performSave();
  };

 return (
 <Layout title={isEditMode ? "Edit Engagement" : "Create Engagement"}>
 <div className="flex-1 overflow-y-auto bg-background">
 <div className="p-6">
 {/* Header with back button */}
 <div className="flex items-center gap-3 mb-6">
 <button 
 onClick={() => navigate("/engagements")}
 className="flex items-center gap-1 text-link hover:underline text-sm font-medium"
 >
 <ArrowLeft className="h-4 w-4 icon-arrow" />
 Back
 </button>
 </div>

 <div className="flex flex-col gap-5">
{/* Client Info Banner — full page width */}
 <div className="bg-card rounded-lg shadow-sm px-6 py-5 border border-border">
 <h2 className="text-sm font-semibold text-foreground mb-4">Client Info</h2>
 {!clientInfo ? (
 <p className="text-sm text-muted-foreground">Select a client in Engagement Details to view client information.</p>
 ) : (
 <div className="grid grid-cols-7 gap-4">
 {[
 { label: "Entity legal name", value: clientInfo.entityLegalName },
 { label: "Entity type", value: clientInfo.entityType },
 { label: "Contact person", value: clientInfo.contactPerson },
 { label: "Engagement partner", value: clientInfo.engagementPartner, isLink: true },
 { label: "Integrations", value: clientInfo.integrations },
 { label: "Business phone", value: clientInfo.businessPhone },
 { label: "Cell phone", value: clientInfo.cellPhone },
 ].map((col) => (
 <div key={col.label} className="flex flex-col gap-1">
 <span className="text-xs font-semibold text-primary">{col.label}</span>
              {Array.isArray(col.value) ? (
                <div className="flex items-center gap-1.5">
                  {clientSourceIntegration ? (
                    <img src={accountingProviders[clientSourceIntegration].badgeLogo} alt={sourceLabel(clientSourceIntegration)} className="h-5 object-contain" />
                  ) : (
                    <span className="text-sm text-foreground">—</span>
                  )}
                </div>
              ) : (col as any).isLink ? (
                <span className="text-sm text-link font-medium cursor-pointer hover:underline">{col.value as string}</span>
              ) : (
                <span className="text-sm text-foreground">{(col.value as string) || "—"}</span>
              )}
 </div>
 ))}
 </div>
 )}
 </div>

 {/* Two-column grid: forms (left) + audit config panel (right) */}
 <div className="flex flex-col gap-5 w-full">
 {/* Engagement Details — inline labels */}
 <SectionCard icon={<Briefcase className="h-5 w-5" />} title="Engagement Details">
 <InlineRow label="Client" required>
 <Select value={clientName} onValueChange={setClientName} disabled={isEditMode}>
 <SelectTrigger className="h-9 text-sm opacity-70 cursor-not-allowed"><SelectValue placeholder="Select client..." /></SelectTrigger>
 <SelectContent>
 {Array.from(new Set([...appClientsData.filter(c => c.status !== "Archived").map(c => c.entityName), ...(clientName ? [clientName] : [])])).map(name => <SelectItem key={name} value={name}>{isEditMode && name === clientName && editingRecord?.client ? editingRecord.client : name}</SelectItem>)}
 </SelectContent>
 </Select>
 </InlineRow>
 <InlineRow label="Engagement ID" required>
 <div className="relative">
 <input type="text" value={engagementId} onChange={e => { idTouched.current = true; setEngagementId(e.target.value); }} className={ic + " pr-10"} />
 <Pencil className="absolute right-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
 </div>
 </InlineRow>
 <InlineRow label="Template" required>
 <div className="relative">
 <input type="text" value={engagementTemplate} onChange={e => setEngagementTemplate(e.target.value)} className={ic + " pr-10"} />
 <button type="button" onClick={() => setShowTemplatePicker(true)} className="absolute right-3 top-1/2 -translate-y-1/2 p-0.5 rounded hover:text-primary">
 <ExternalLink className="h-4 w-4 text-muted-foreground" />
 </button>
 </div>
 </InlineRow>
 <InlineRow label="Engagement Type" required>
 <Select value={engagementType} onValueChange={setEngagementType} disabled={isEditMode}>
 <SelectTrigger className="h-9 text-sm"><SelectValue /></SelectTrigger>
 <SelectContent>
 {engagementTypeOptions.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
 </SelectContent>
 </Select>
 </InlineRow>
 <InlineRow label="Budget ($)" required>
 <input type="text" value={budget} onChange={e => setBudget(e.target.value)} className={ic} />
 </InlineRow>
 <InlineRow label="Accounting Framework" required>
 <Select value={accountingStandards} onValueChange={setAccountingStandards}>
 <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Select..." /></SelectTrigger>
 <SelectContent>
 {accountingStandardsOptions.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
 </SelectContent>
 </Select>
 </InlineRow>
 {isAudit && SPF_VALUES.includes(accountingStandards) && (
 <InlineRow label="Engagement Standard">
 <Select value={specialPurposeFramework} onValueChange={setSpecialPurposeFramework}>
 <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Select if applicable..." /></SelectTrigger>
 <SelectContent>
 {SPECIAL_ENGAGEMENT_TYPES.map(fw => <SelectItem key={fw} value={fw}>{fw}</SelectItem>)}
 </SelectContent>
 </Select>
 </InlineRow>
 )}
 {!isAudit && (
 <InlineRow label="Additional Disclosures" required>
 <Select value={additionalDisclosures} onValueChange={setAdditionalDisclosures}>
 <SelectTrigger className="h-9 text-sm"><SelectValue placeholder="Select..." /></SelectTrigger>
 <SelectContent>
 {disclosureOptions.map(o =>
 <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>
 )}
 </SelectContent>
 </Select>
 </InlineRow>
 )}
 </SectionCard>

 {/* Audit Configuration (audit only) */}
 {isAudit && (
 <div className="bg-card rounded-lg border border-border shadow-sm overflow-hidden">
 {/* Panel header */}
 <div className="px-5 py-4 border-b border-border bg-muted/30">
 <div className="flex items-center gap-2">
 <Settings2 className="h-4 w-4 text-primary" />
 <h3 className="text-sm font-semibold text-foreground">Audit Configuration</h3>
 </div>
 <p className="text-xs text-muted-foreground mt-0.5">Answer each question to configure your engagement.</p>
 </div>

 {/* Questions — unlocked after engagement details filled */}
 {engagementDetailsValid ? (
 <div>
 {/* FORM PREFERENCES */}
 <div className="px-5 pt-4 pb-3 border-b border-border/30 space-y-3">
 <p className="text-[10px] font-semibold uppercase tracking-widest text-muted-foreground/60">Form Preferences</p>
 <div className="flex items-start justify-between gap-3 max-w-sm">
 <div>
 <p className="text-sm text-foreground leading-snug">Condensed audit forms?</p>
 <p className="text-xs text-muted-foreground mt-0.5">Shortened checklists for simpler engagements.</p>
 </div>
 <BoolToggle value={condensedForms} onChange={setCondensedForms} />
 </div>
 <div className="flex items-start justify-between gap-3 max-w-sm">
 <div>
 <p className="text-sm text-foreground leading-snug">First-time adoption of standard?</p>
 <p className="text-xs text-muted-foreground mt-0.5">Adds opening balance testing procedures.</p>
 </div>
 <BoolToggle value={firstTimeAdoption} onChange={setFirstTimeAdoption} />
 </div>
 {firstTimeAdoption && (
 <div className="flex items-start gap-2 px-3 py-2.5 rounded-md bg-amber-50 dark:bg-amber-950/20 border border-amber-200/60 dark:border-amber-800/30">
 <span className="text-amber-500 text-xs mt-0.5">⚠</span>
 <p className="text-xs text-amber-700 dark:text-amber-400">Opening balance testing will be added to this engagement.</p>
 </div>
 )}
 </div>

 </div>
 ) : (
 <div className="px-5 py-8 text-center">
 <p className="text-xs text-muted-foreground italic">Complete the engagement details to unlock configuration options.</p>
 </div>
 )}
 </div>
 )}

<SectionCard icon={<Calendar className="h-5 w-5" />} title="Engagement Period">
 {/* Source Data status */}
 <div className="mt-3 pb-4 mb-2 border-b border-border/50 flex items-center gap-4">
  <span className="text-sm text-foreground w-[160px] shrink-0">Source Data</span>
    <div className="flex flex-wrap items-center gap-x-[200px] gap-y-2">
   <span className="inline-flex flex-nowrap items-center gap-3">
    {!activeProvider ? (
     <span className="inline-flex items-center rounded-full border border-border bg-muted px-2.5 py-0.5 text-[11px] font-medium text-foreground">Not Connected</span>
    ) : (<>
     <span className="inline-flex items-center rounded-[10px] border border-border px-2 py-1"><img src={accountingProviders[activeProvider].badgeLogo} alt={sourceLabel(activeProvider)} className="h-4 object-contain" /></span>
      <SourceStatusPill connected />
      <span className="whitespace-nowrap text-sm text-foreground" title={sourceEntityName}>{sourceEntityName}</span>
    </>)}
   </span>
   {prevSourceProvider && (
    <span className="inline-flex flex-nowrap items-center gap-2">
     <span className="text-sm text-muted-foreground">Previous</span>
     <span className="inline-flex items-center rounded-[10px] border border-border px-2 py-1"><img src={accountingProviders[prevSourceProvider].badgeLogo} alt={sourceLabel(prevSourceProvider)} className="h-4 object-contain" /></span>
       <SourceStatusPill connected={false} />
      <span className="whitespace-nowrap text-sm text-foreground" title={sourceEntityName}>{sourceEntityName}</span>
    </span>
   )}
  </div>
 </div>
{/* Period Type */}
 <div className="flex items-center gap-4 py-2.5">
 <span className="text-sm text-foreground w-44 shrink-0 whitespace-nowrap">Period Type<span className="text-destructive ml-0.5">*</span></span>
 <div className="flex-1 min-w-0 max-w-sm">
 <Select value={periodType} onValueChange={handlePeriodTypeChange} disabled={isFyoRolled}>
 <SelectTrigger className={`h-9 text-sm ${isFyoRolled ? "opacity-60" : ""}`}><SelectValue placeholder="Select..." /></SelectTrigger>
 <SelectContent>
 {periodTypeOptions.map(o => <SelectItem key={o.value} value={o.value}>{o.label}</SelectItem>)}
 </SelectContent>
 </Select>
 </div>
 </div>
 {/* Year rows */}
 {[
 { label: "Current Year", required: true, start: currentYearStart, setStart: handleCurrentYearStartChange, end: currentYearEnd, setEnd: handleCurrentYearEndChange, disabled: isFyoRolled, note: "" },
 { label: "Prior Year 1", required: false, start: fooDerived ? "" : priorYear1Start, setStart: setPriorYear1Start, end: fooDerived ? "" : priorYear1End, setEnd: setPriorYear1End, disabled: isFullYearPeriod || fooDerived || isFyoRolled, note: fooDerived ? "No data for this period" : "" },
 { label: "Prior Year 2", required: false, start: fooDerived || rfPy2NoData ? "" : priorYear2Start, setStart: setPriorYear2Start, end: fooDerived || rfPy2NoData ? "" : priorYear2End, setEnd: setPriorYear2End, disabled: isFullYearPeriod || fooDerived || rfPy2NoData || isFyoRolled, note: fooDerived || rfPy2NoData ? "No data for this period" : "" },
 ].filter((_, i) => !(fooDerived && i > 0) && !(rfPy2NoData && i === 2) && !(isFyoRolled && i >= fyoChain)).map((row, i) => {
  const noData = (fooDerived && i > 0) || (rfPy2NoData && i === 2);
  const locked = isRollForwardSource && i > 0 && !noData;
  const stubLocked = isSourceLockedStub;
  const val = yearSources[i] ?? "csv";
  const disconnectedP = yearDisconnectedProvider(i);
  return (
  <div key={row.label} className="py-2">
   <div className={`grid grid-cols-[176px_minmax(0,176px)_minmax(0,176px)_minmax(200px,320px)] gap-4 items-start ${i === 0 ? "mt-4" : ""}`}>
    <div className="flex flex-col gap-1">
     <span className="text-xs font-medium text-foreground opacity-0" aria-hidden="true">Period</span>
     <span className={`flex h-9 items-center text-sm text-foreground whitespace-nowrap ${noData ? "opacity-60" : ""}`}>{row.label}{row.required && <span className="text-destructive ml-0.5">*</span>}</span>
    </div>
    <div className={row.disabled ? "opacity-60" : ""}>
     <DateField label="Start Date" value={row.start} onChange={row.setStart} disabled={row.disabled} />
    </div>
    <div className={row.disabled ? "opacity-60" : ""}>
     <DateField label="End Date" value={row.end} onChange={row.setEnd} disabled={row.disabled} />
    </div>
    <div className="flex flex-col gap-1">
     <span className="text-xs font-medium text-foreground">Data Source</span>
     {locked ? (
      <Select value="locked" disabled><SelectTrigger className="h-9 text-sm" title={lockedYearLabel(i === 1 ? "py1" : "py2")}><SelectValue /></SelectTrigger>
       <SelectContent><SelectItem value="locked">{lockedYearLabel(i === 1 ? "py1" : "py2")}</SelectItem></SelectContent></Select>
     ) : noData ? (
      <Select value="nodata" disabled><SelectTrigger className="h-9 text-sm" title="No data"><SelectValue /></SelectTrigger>
       <SelectContent><SelectItem value="nodata">No data</SelectItem></SelectContent></Select>
     ) : (!stubLocked && disconnectedP) ? (
      <Select value="disconnected" onValueChange={v => setYearSource(i, v)}>
       <SelectTrigger className="h-9 text-sm text-muted-foreground" title={`${accountingProviders[disconnectedP].buttonName} · Disconnected`}>
        <SelectValue><SourceIdentityRow provider={disconnectedP} connected={false} entityName={sourceEntityName} /></SelectValue>
       </SelectTrigger>
       <SelectContent>
        {activeProvider && (activeProvider !== disconnectedP || val.endsWith("|prev")) && (
         <SelectItem value={`source:${activeProvider}`}><SourceIdentityRow provider={activeProvider} connected entityName={sourceEntityName} /></SelectItem>
        )}
        <SelectItem value="csv">CSV / Excel / PDF</SelectItem>
       </SelectContent>
      </Select>
     ) : (
      <Select value={stubLocked ? "csv" : (val.startsWith("source:") ? val : "csv")} disabled={stubLocked} onValueChange={v => setYearSource(i, v)}>
       <SelectTrigger className="h-9 text-sm" title={stubLocked || !val.startsWith("source:") ? "CSV / Excel / PDF" : val === "source:none" ? "Not connected" : `${accountingProviders[rowProvider(val)].buttonName}`}>
        <SelectValue>
         {stubLocked || !val.startsWith("source:") ? "CSV / Excel / PDF"
          : val === "source:none" ? "Not connected"
          : <SourceIdentityRow provider={rowProvider(val)} connected={rowProvider(val) === activeProvider && !val.endsWith("|prev")} entityName={sourceEntityName} />}
        </SelectValue>
       </SelectTrigger>
       <SelectContent>
        {(() => {
         // Exactly one source option: the year's saved provider, else the client's single active connection
         const cur = val.startsWith("source:") && val !== "source:none" ? rowProvider(val) : null;
         const p = cur ?? activeProvider;
         return p
          ? <SelectItem value={`source:${p}`}><SourceIdentityRow provider={p} connected={p === activeProvider && !val.endsWith("|prev")} entityName={sourceEntityName} /></SelectItem>
          : val === "source:none" ? <SelectItem value="source:none">Not connected</SelectItem> : null; // legacy saved value only; never offered as a choice
        })()}
        <SelectItem value="csv">CSV / Excel / PDF</SelectItem>
       </SelectContent>
      </Select>
     )}
    </div>
   </div>
   {row.note && (
    <div className="grid grid-cols-[176px_minmax(0,176px)_minmax(0,176px)_minmax(200px,320px)] gap-4 mt-1">
     <span />
     <span className="col-span-2 text-xs text-muted-foreground">{row.note}</span>
    </div>
   )}
  </div>
  );
 })}
{/* Contextual messages below year rows */}
{isSourceLockedStub ? (
 <>
 {!showDeleteBlock && !showNoImpactNote && switchToCsvMessage}
 </>
) : (
 <>
  {!showMismatchWarning && clientHasSourceConnection && !isSourceToCsvSwitch && yearSourceMix.csv > 0 && yearSourceMix.src > 0 && !anyRowDisconnected && !isExternallyDisconnected && !showDeleteBlock && !showNoImpactNote && !isSourceLockedStub && !isFooPeriod && !showSwitchToCsvMessage && !showSwitchToSourceMessage && (
   <div className="mt-3 flex items-start gap-2 rounded-[10px] border border-amber-300 bg-amber-50 dark:bg-amber-950/30 px-3 py-2">
    <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
    <span className="text-sm text-amber-800 dark:text-amber-200">
     Data for each year will come from the data source selected.
    </span>
   </div>
  )}
  {!showDeleteBlock && !showNoImpactNote && switchToCsvMessage}
  {((showMismatchWarning && originalCyProvider) || (!showMismatchWarning && anyRowDisconnected)) && (
   <div className="mt-3 flex items-start gap-2 rounded-[10px] border border-red-300 bg-red-50 dark:bg-red-950/30 px-3 py-2">
    <XCircle className="h-4 w-4 text-red-600 shrink-0 mt-0.5" />
    <span className="text-sm text-red-800 dark:text-red-200">Your client's source connection has changed.</span>
   </div>
  )}
  {showSwitchToSourceMessage && !showDeleteBlock && !showNoImpactNote && (
   <div className="mt-3 flex items-start gap-2 rounded-[10px] border border-amber-300 bg-amber-50 dark:bg-amber-950/30 px-3 py-2">
    <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
    <span className="text-sm text-amber-800 dark:text-amber-200">{`Years switched to ${sourceLabel(activeProvider as AccountingProvider)} will have their CSV trial balance data replaced with data pulled from ${sourceLabel(activeProvider as AccountingProvider)}.`}</span>
   </div>
  )}
 </>
)}
 {showNoImpactNote && (
  <div className="mt-3 flex items-start gap-2 rounded-[10px] border border-amber-300 bg-amber-50 dark:bg-amber-950/30 px-3 py-2">
   <AlertTriangle className="h-4 w-4 text-amber-600 shrink-0 mt-0.5" />
   <span className="text-sm text-amber-800 dark:text-amber-200"><SwitchSentence switches={yearSwitches} suffix=". No existing data is affected." /></span>
  </div>
 )}
 {cyIsFutureYearEnd && (
  <div className="mt-3 flex items-start gap-2 rounded-[10px] border border-blue-200 bg-blue-50 dark:bg-blue-950/30 px-3 py-2">
   <Info className="h-4 w-4 text-blue-600 shrink-0 mt-0.5" />
   <span className="text-sm text-blue-800 dark:text-blue-200">
    {`${isEditMode ? "This is" : "You're creating"} a future year-end engagement. ${cyRowIsSource ? "Data will be pulled as of each refresh until the year ends." : "Data will show what you import."}`}
   </span>
  </div>
 )}
 </SectionCard>
 </div>


 {showDeleteBlock && (
 <div className="overflow-hidden rounded-[12px] border border-border bg-card">
  <div className="flex items-start gap-3 border-b border-red-200 bg-red-50 px-5 py-3.5 dark:border-red-900 dark:bg-red-950/40">
   <AlertTriangle className="h-5 w-5 shrink-0 text-red-600 dark:text-red-400" />
   <div className="min-w-0 flex-1">
    <p className="text-base font-bold leading-snug text-red-700 dark:text-red-300">This action cannot be undone</p>
    <p className="mt-1 text-sm text-red-900 dark:text-red-200"><SwitchSentence switches={yearSwitches.filter(sw => impactedYearIdx.some(k => YEAR_LABELS[k] === sw.year))} suffix=". The following impacts could be possible:" /></p>
   </div>
  </div>
  <div className="px-5 py-2">
   {deleteRows.map((row, index, rows) => (
    <div key={row.text} className={`flex items-start gap-4 py-3 ${index < rows.length - 1 ? "border-b border-gray-100 dark:border-gray-800" : ""}`}>
     <span className="flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-gray-100 text-xs font-semibold text-gray-700 dark:bg-gray-800 dark:text-gray-200">{index + 1}</span>
     <div className="min-w-0 flex-1">
      <div className="flex flex-wrap items-center gap-x-6 gap-y-1">
       <span className="text-sm text-foreground">{row.text}</span>
       <Badge variant={row.variant}>{row.tag}</Badge>
      </div>
      {row.note && <p className="mt-0.5 text-xs text-muted-foreground">{row.note}</p>}
     </div>
    </div>
   ))}
  </div>
  <div className="border-t border-border px-5 pb-[18px] pt-3.5">
   <label className="flex items-center gap-1 text-sm font-semibold text-foreground">Type DELETE to confirm you understand<span className="text-destructive">*</span></label>
   <input type="text" value={ackText} onChange={e => setAckText(e.target.value)} placeholder="DELETE" required aria-required="true"
    className="input-double-border mt-1 h-10 w-64 rounded-[10px] border border-red-300 bg-card px-3 text-sm text-foreground outline-none" />
   {ackChecked && <p className="mt-1 text-xs font-medium text-[#2E7D52]">Confirmed</p>}
  </div>
 </div>
 )}
 {/* Assigned Team — full page width, gated */}
 {engagementDetailsValid && (
 <SectionCard
 icon={<Users className="h-5 w-5" />}
 title="Assigned team"
 badge={`${teamMembers.length + recommendedPending.length} User`}
 headerRight={
 <div className="flex items-center gap-2">
 <Button variant="outline" onClick={addRecommendedTeam} className="h-9 px-3 gap-1.5 text-sm">
 Add Recommended
 </Button>
 <div className="relative">
 <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
 <input type="text" placeholder="Search" value={teamSearch} onChange={e => setTeamSearch(e.target.value)}
 className="input-double-border pl-9 pr-3 h-9 text-sm bg-card border border-border rounded-[10px] outline-none w-40 text-foreground placeholder:text-muted-foreground" />
 </div>
 <Button variant="outline" onClick={deleteSelected} disabled={selectedIds.size === 0} className="h-9 px-3 gap-1.5 text-sm">
 <Trash2 className="h-4 w-4" />Delete
 </Button>
 </div>
 }
 >
 <div className="overflow-x-auto rounded-lg border border-border">
 <table className="w-full text-sm">
 <thead>
 <tr className="bg-muted/60 border-b border-border">
 <th className="text-left px-4 py-3 w-10">
 <Checkbox checked={teamMembers.length > 0 && selectedIds.size === teamMembers.length} onCheckedChange={v => setSelectedIds(v ? new Set(teamMembers.map(m => m.id)) : new Set())} />
 </th>
 <th className="text-left px-4 py-3 text-sm font-semibold text-foreground whitespace-nowrap">Role<span className="text-destructive ml-0.5">*</span></th>
 <th className="text-left px-4 py-3 text-sm font-semibold text-foreground whitespace-nowrap">Team Member<span className="text-destructive ml-0.5">*</span></th>
 <th className="text-left px-4 py-3 text-sm font-semibold text-foreground">Email</th>
 <th className="text-left px-4 py-3 text-sm font-semibold text-foreground">Title</th>
 <th className="text-right px-4 py-3 text-sm font-semibold text-foreground whitespace-nowrap">Hourly Rate ($)<span className="text-destructive ml-0.5">*</span></th>
 <th className="text-right px-4 py-3 text-sm font-semibold text-foreground whitespace-nowrap">Time Allocation (%)<span className="text-destructive ml-0.5">*</span></th>
 <th className="text-right px-4 py-3 text-sm font-semibold text-foreground whitespace-nowrap">Budgeted Cost ($)</th>
 <th className="text-right px-4 py-3 text-sm font-semibold text-foreground whitespace-nowrap">Budgeted Hours (H)</th>
 <th className="text-left px-4 py-3 text-sm font-semibold text-foreground">Actions</th>
 </tr>
 </thead>
 <tbody>
 {filteredMembers.map(member =>
 pendingRow?.mode === 'edit' && pendingRow.originalId === member.id ? (
 <TeamMemberEditRow key={member.id} draft={pendingRow.draft} onChangeDraft={d => setPendingRow({ mode: 'edit', originalId: member.id, draft: d })} onConfirm={confirmPendingRow} onCancel={cancelPendingRow} roleOptions={roleOptions} onAddRole={() => { setNewRoleName(""); setShowAddRoleModal(true); }} />
 ) : (
 <TeamMemberViewRow key={member.id} member={member} checked={selectedIds.has(member.id)} onCheck={() => toggleSelect(member.id)} onEdit={() => startEditMember(member)} onDelete={() => deleteMember(member.id)} />
 )
 )}
 {recommendedPending.map(rec => (
 <TeamMemberEditRow
 key={rec.id}
 draft={rec}
 onChangeDraft={d => setRecommendedPending(prev => prev.map(r => r.id === d.id ? d : r))}
 onConfirm={() => confirmRecommendedRow(rec.id)}
 onCancel={() => cancelRecommendedRow(rec.id)}
 roleOptions={roleOptions}
 onAddRole={() => { setNewRoleName(""); setShowAddRoleModal(true); }}
 />
 ))}
 {pendingRow?.mode === 'add' && (
 <TeamMemberEditRow draft={pendingRow.draft} onChangeDraft={d => setPendingRow({ mode: 'add', draft: d })} onConfirm={confirmPendingRow} onCancel={cancelPendingRow} roleOptions={roleOptions} onAddRole={() => { setNewRoleName(""); setShowAddRoleModal(true); }} />
 )}
 </tbody>
 <tfoot>
 <tr className="bg-muted/30 border-t border-border/40">
 <td className="px-4 py-3" /><td className="px-4 py-3" /><td className="px-4 py-3" /><td className="px-4 py-3" />
 <td className="px-4 py-3 text-sm font-semibold text-foreground whitespace-nowrap">Avg Engagement Rate</td>
 <td className="px-4 py-3 text-sm font-semibold text-foreground text-right">{avgRate}</td>
 <td className="px-4 py-3 text-sm font-semibold text-foreground text-right">{avgAlloc}</td>
 <td className="px-4 py-3 text-sm font-semibold text-foreground text-right">{avgCost}</td>
 <td className="px-4 py-3 text-sm font-semibold text-foreground text-right">{avgHours}</td>
 <td />
 </tr>
 </tfoot>
 </table>
 </div>
 <div className="mt-4">
 <button type="button" onClick={startAddMember} disabled={!!pendingRow}
 className="inline-flex items-center gap-1.5 h-9 px-4 text-sm font-semibold rounded-[10px] bg-[#1C63A6] text-white hover:bg-[#1a5a9e] disabled:opacity-40 disabled:cursor-not-allowed transition-colors">
 <Plus className="h-4 w-4" />Add Member
 </button>
 </div>
 </SectionCard>
 )}
 </div>

 <TemplatePickerPanel
 open={showTemplatePicker}
 onClose={() => setShowTemplatePicker(false)}
 suggestedTemplateId={
 isAudit && accountingStandards.includes("ASNPO") ? "audit5101" :
 isAudit && accountingStandards.includes("US GAAP") ? "audit6100" :
 isAudit ? "audit5100" :
 engagementType.includes("Compilation") ? "comp4200" :
 engagementType.includes("Review") ? "rev2400" :
 undefined
 }
 onSelect={(id, name) => {
 setTemplateId(id);
 setEngagementTemplate(name);
 if (id && TEMPLATE_CONFIG[id]) {
 const cfg = TEMPLATE_CONFIG[id];
 setEngagementType(cfg.engagementTypeLabel);
 setAccountingStandards(cfg.engagementTypeLabel === "Audit (AUD)" ? cfg.defaultFramework : typeDefaults(cfg.engagementTypeLabel).standards);
 }
 }}
 />

 {/* Footer Actions */}
 <div className="flex items-center justify-end gap-3 mt-6 pb-6">
 <Button 
 variant="outline" 
 onClick={() => navigate("/engagements")}
 >
 <X className="h-4 w-4" />
 Cancel
 </Button>
 <Button disabled={!isFormValid || connectionBlocksSave(isEditMode, yearSources, originalYearSources, showNoConnectionError, showMismatchWarning) || (showDeleteBlock && !ackChecked)} onClick={handleCreate}>
 {isEditMode ? <Check className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
 {isEditMode ? "Update Engagement" : "Create Engagement"}
 </Button>
 </div>
 </div>
 </div>
  <SourceConnectionModal open={showSourceConnection} onOpenChange={setShowSourceConnection} clientName={clientName} connectionName={clientInfo?.entityLegalName || clientName} engagementId={routeEngagementId} onComplete={() => setConnVersion(v => v + 1)} initialStep={clientHasSourceConnection ? "connected" : "select"} initialProvider={clientSourceIntegration} />
  <Dialog open={showUpdateWarning} onOpenChange={setShowUpdateWarning}>
   <DialogContent className="max-w-[460px] gap-5 p-6">
    <DialogHeader className="items-center gap-3 text-center sm:text-center">
     <div className="flex h-12 w-12 items-center justify-center rounded-full bg-destructive/10 text-destructive">
      <AlertTriangle className="h-6 w-6" />
     </div>
     <DialogTitle>Engagement Update Warning</DialogTitle>
     <DialogDescription className="text-foreground">Changing the year-end date may impact your existing data.</DialogDescription>
    </DialogHeader>
    {updateWarningVariant === "source" && <p className="text-sm">Proceeding will permanently delete all existing data, including:</p>}
    <div className="rounded-lg border border-border p-4 text-sm">
     <ul className="list-disc space-y-2 pl-4">
      {updateWarningVariant === "source" ? <>
       <li>Trial balance</li>
       <li>Adjusting entries</li>
       <li>Mapping and related work</li>
      </> : updateWarningVariant === "csv" ? <>
       <li><strong>Keep Existing Data:</strong> Retains your current data and update it to the new year-end dates.</li>
       <li><strong>Reset Data:</strong> Deletes all existing data (including trial balance, adjusting entries and mappings) and reloads fresh data.</li>
      </> : <>
       <li><strong>Source-connected years:</strong> Data will be pulled again for the new year-end dates.</li>
       <li><strong>CSV years – Keep Existing Data:</strong> Retains your current data and updates it to the new year-end dates.</li>
       <li><strong>CSV years – Reset Data:</strong> Deletes existing data (trial balance, adjusting entries and mappings) for CSV years. Import new data afterwards.</li>
      </>}
     </ul>
    </div>
    <p className="text-center text-sm text-destructive"><strong>Note:</strong> This action cannot be undone.</p>
    <DialogFooter className="grid grid-cols-2 gap-3 sm:space-x-0">
     <Button variant="outline" className="h-auto min-h-9 whitespace-normal" onClick={() => updateWarningVariant === "source" ? setShowUpdateWarning(false) : performSave("keep")}>
      {updateWarningVariant === "source" ? "Cancel" : updateWarningVariant === "csv" ? "Keep Existing data" : "Keep Existing Data"}
     </Button>
     <Button variant="destructive" className="h-auto min-h-9 whitespace-normal" onClick={() => performSave("reset")}>
      {updateWarningVariant === "source" ? "Proceed" : "Reset Data"}
     </Button>
    </DialogFooter>
   </DialogContent>
  </Dialog>
  <Dialog open={showAddRoleModal} onOpenChange={setShowAddRoleModal}>
 <DialogContent className="max-w-sm">
 <DialogHeader>
 <DialogTitle>Add new role</DialogTitle>
 </DialogHeader>
 <div className="py-2">
 <input
 autoFocus
 value={newRoleName}
 onChange={e => setNewRoleName(e.target.value)}
 onKeyDown={e => {
 if (e.key === "Enter" && newRoleName.trim()) {
 const role = newRoleName.trim();
 setCustomRoles(prev => prev.includes(role) ? prev : [...prev, role]);
 setPendingRow(prev => prev ? {...prev, draft: {...prev.draft, role } } : prev);
 setShowAddRoleModal(false);
 }
 }}
 placeholder="e.g. IT Specialist"
 className="w-full h-9 px-3 text-sm rounded-md border border-input bg-background outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2"
 />
 </div>
 <DialogFooter>
 <Button variant="outline" size="sm" onClick={() => setShowAddRoleModal(false)}>Cancel</Button>
 <Button
 size="sm"
 disabled={!newRoleName.trim()}
 onClick={() => {
 const role = newRoleName.trim();
 setCustomRoles(prev => prev.includes(role) ? prev : [...prev, role]);
 setPendingRow(prev => prev ? {...prev, draft: {...prev.draft, role } } : prev);
 setShowAddRoleModal(false);
 }}
 >
 Add role
 </Button>
 </DialogFooter>
 </DialogContent>
 </Dialog>
 </Layout>
 );
}
