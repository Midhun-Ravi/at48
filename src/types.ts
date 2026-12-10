/** @48 domain contract — all time inputs/outputs are local Asia/Kolkata wall-clock strings. */
export type PacePreference = 'relaxed' | 'balanced' | 'packed';
export type FeasibilityRating = 'Comfortable' | 'Tight' | 'Not Recommended';
export type EvidenceLevel = 'official' | 'assumption';

export interface Evidence {
  level: EvidenceLevel;
  sourceUrl?: string;
  checkedOn?: string; // YYYY-MM-DD; only use when a source was actually checked
  note?: string;
}

export interface UserConstraints {
  departureDateTime: string; // YYYY-MM-DDTHH:mm interpreted as IST
  returnDeadlineDateTime: string; // YYYY-MM-DDTHH:mm interpreted as IST
  pace: PacePreference;
  perPersonBudgetINR: number; // ₹1,000 to ₹30,000 (or custom ₹500 to ₹1,00,000)
  partySize: number; // 1 to 10 (solo is 1, group is 2 to 10)
  drivingAdjustmentMinutes: number; // -60 through +120, multiples of 15
  simulateDelayMinutes: 0 | 60; // outbound only
  disabledActivityIds: string[]; // only optional activities may be disabled
  selectedPitstopIds?: string[]; // IDs of curated highway stops to include
  organizerName?: string; // display name e.g. "Sujil" (max 40 chars)
  planningMode?: 'solo' | 'group'; // default 'group'
  destinationAdjustments?: Record<string, number>; // independent one-way adjustment minutes per destination ID
  customActivities?: CustomPlannedActivity[]; // user-planned activities inside unallocated free-time slots
  activityDayAssignments?: Record<string, number>; // explicit assigned day per activity (1..N)
  activityOrder?: string[]; // user-specified ordering of activity IDs
  additionalActivities?: Activity[]; // extra Activity objects evaluated deterministically by the engine
  transferAdjustments?: Record<string, number>; // user-specified planning allowance minutes per activity ID
  activityCustomizations?: Record<string, ActivityVisitCustomization>; // explicit user-selected timing/duration per activity ID
}

export interface ActivityVisitCustomization {
  day?: number;
  startTime?: string; // ISO string e.g. '2026-10-24T19:30' or '19:30'
  durationMinutes?: number; // custom visit duration in minutes
  transferMinutes?: number; // custom transfer planning allowance in minutes
}

export interface CustomPlannedActivity {
  id: string;
  day: number;
  name: string;
  durationMinutes: number;
  transferMinutes?: number; // user-specified planning allowance to reach this location
  costPerPersonINR?: number;
  slotStart?: string; // optional ISO anchor or HH:mm for explicit visit start time
  openTime?: string; // optional HH:mm opening hours
  closeTime?: string; // optional HH:mm closing hours
  lastEntryTime?: string; // optional HH:mm last entry
  isRestBuffer?: boolean; // true if this represents a personal rest or downtime buffer
}

export interface Activity {
  id: string;
  name: string;
  durationMinutes: number;
  openTime: string; // HH:mm, IST
  closeTime: string; // HH:mm, IST
  lastEntryTime?: string; // HH:mm; only if sourced
  costPerPersonINR: number;
  isOptional: boolean;
  priority: number;
  localTransferMinutes: number; // time to reach attraction from previous activity
  openingHoursEvidence: Evidence;
  costEvidence: Evidence;
}

export interface RouteRestriction {
  name: string;
  startTime: string; // local time when passage is closed
  endTime: string; // local time when passage reopens
  outboundCheckpointOffsetMinutes: number;
  inboundCheckpointOffsetMinutes: number;
  checkpointTraversalMinutes: number;
  offsetEvidence: Evidence;
  restrictionEvidence: Evidence;
}

export interface Destination {
  id: string;
  name: string;
  oneWayDistanceKm: number;
  baselineOneWayDriveMinutes: number;
  routeName: string;
  drivingEvidence: Evidence;
  honestDriveRangeLabel?: string;
  beforeYouGoNote?: string;
  approximateRoundTripFuelINR: number;
  approximateRoundTripTollsINR: number;
  approximateOneNightStayINR: number; // shared room
  pricingEvidence: Evidence;
  activities: Activity[];
  routeRestriction?: RouteRestriction;
}

export type TimelineCategory =
  | 'DRIVE' | 'CHECK_IN' | 'MEAL' | 'ACTIVITY' | 'TRANSFER'
  | 'REST' | 'WAIT' | 'FREE' | 'PITSTOP';

export interface PitstopLocation {
  address: string;
  latitude: number;
  longitude: number;
  osmNodeId?: number;
  osmUrl: string;
  verified: boolean;
}

export type PitstopCategory = 'food' | 'cafe' | 'fuel' | 'rest';
export type PitstopLeg = 'outbound' | 'return' | 'both';

export interface Pitstop {
  id: string;
  name: string;
  shortName: string;
  category: PitstopCategory;
  categoryLabel: string;
  description: string;
  location: PitstopLocation;
  compatibleDestinationIds: string[];
  applicableLeg: PitstopLeg;
  positionRatio: number; // 0.0 to 1.0 along the driving leg
  dwellMinutes: number; // estimated stop dwell time
  detourMinutes: number; // estimated detour / slip-road access time
  replacesArrivalMeal?: boolean; // if true on outbound, reduces redundant check-in meal
  dietary?: 'veg' | 'non-veg' | 'multi'; // dietary classification
  rating?: number; // sourced public rating
  reviewCount?: number; // sourced public review count
  openingHours?: string; // published operating hours
  directionsUrl?: string; // external directions URL
  timingEvidence: Evidence;
  locationEvidence: Evidence;
}

export interface TimetableEntry {
  id: string;
  category: TimelineCategory;
  label: string;
  startTime: string; // YYYY-MM-DDTHH:mm IST
  endTime: string;
  day: number; // 1, 2, 3, or 4
  activityId?: string;
  isOptional?: boolean;
  isCustom?: boolean; // true if added by user during free-time planning
  originLabel?: string; // origin stop/milestone label (for transfers)
  destinationLabel?: string; // target stop/milestone label (for transfers)
  isRestBuffer?: boolean; // true if this entry represents a reserved personal rest buffer
}

export type ViolationType =
  | 'INVALID_INPUT' | 'REQUIRED_ACTIVITY_UNAVAILABLE'
  | 'MISSED_DEADLINE' | 'REST_CONFLICT' | 'COLLISION_CONFLICT'
  | 'POTENTIAL_NIGHT_CURFEW' | 'BUDGET_OVERRUN'
  | 'UNVERIFIED_OPENING_HOURS' | 'OPERATING_HOURS_CONFLICT';
export interface ConstraintViolation {
  type: ViolationType;
  severity: 'BLOCKER' | 'ADVISORY' | 'WARNING';
  message: string;
  activityId?: string;
}

export interface ActivityOutcome {
  activityId: string;
  status: 'day1' | 'day2' | 'day3' | 'day4' | 'omitted' | 'unavailable';
  reason?: string;
}

export interface FeasibilityResult {
  destinationId: string;
  rating: FeasibilityRating;
  ratingExplanation: string;
  destinationSlackMinutes: number;
  returnDeadlineMarginMinutes: number;
  homeArrivalTime: string;
  outboundDriveMinutes: number; // includes contingency and optional delay
  inboundDriveMinutes: number; // includes contingency
  estimatedTripTotalINR: number;
  estimatedCostPerPersonINR: number;
  isBudgetExceeded: boolean;
  violations: ConstraintViolation[];
  activityOutcomes: ActivityOutcome[];
  timeline: TimetableEntry[];
}

export type ActivityScheduleStatus = 'scheduled' | 'unavailable' | 'unscheduled';

export interface MoveActivityCandidate {
  activityId: string;
  name: string;
  scheduleStatus: ActivityScheduleStatus;
  currentDay?: number;
  assignedDay?: number;
  durationMinutes: number;
  localTransferMinutes: number;
  operatingWindow: string; // e.g. "10:00–17:30 (last entry 17:00)"
  isOptional: boolean;
  costINR: number;
  conflictReason?: string;
}

export type MoveResolutionStatus =
  | 'MOVE_FITS'
  | 'CONFLICT_RESOLVED'
  | 'MORE_CHANGES_NEEDED'
  | 'CANNOT_FIT'
  | 'VALID_AND_RESOLVED'
  | 'VALID_UNRESOLVED'
  | 'INVALID';

export type MoveResolutionLabel =
  | 'Move Fits'
  | 'Conflict Resolved'
  | 'More Changes Needed'
  | 'Cannot Fit';

export interface MoveActivityPreview {
  activityId: string;
  activityName: string;
  fromDay?: number;
  toDay: number;
  toPosition?: number;
  isValid: boolean;
  validationError?: string;
  resolutionStatus: MoveResolutionStatus;
  resolutionLabel: MoveResolutionLabel;
  resolutionMessage: string;
  proposedConstraints: UserConstraints;
  before: {
    homeArrival: string;
    returnMarginMinutes: number;
    activityStartTime?: string;
    activityEndTime?: string;
    isFeasible: boolean;
    violationsCount: number;
    violations: ConstraintViolation[];
  };
  after: {
    homeArrival: string;
    returnMarginMinutes: number;
    activityStartTime?: string;
    activityEndTime?: string;
    isFeasible: boolean;
    violationsCount: number;
    violations: ConstraintViolation[];
  };
  deltas: {
    marginDeltaMinutes: number;
    homeArrivalDeltaMinutes: number;
    originalViolationResolved: boolean;
    newConflicts: string[];
    displacedActivities: string[];
    additionalTravelAllowanceMinutes: number;
  };
}

export type OotyMoodTag = 'Calm' | 'Together' | 'Curious' | 'Romantic' | 'Excited';
export type OotyAreaId = 'garden-side' | 'lake-side' | 'corridor' | 'far-extra';
export type OotyCuratedKind = 'cafe' | 'restaurant' | 'bakery' | 'fuel';

export interface OotyPinEvidence {
  lat: number;
  lng: number;
  source: 'google-maps';
  seenOn: string;
  label?: string;
}

export interface OotyHoursWindow {
  openTime: string;
  closeTime: string;
}

export interface OotyAttractionHours {
  source: 'google-maps';
  seenOn: string;
  days: 'all' | 'split';
  allDays?: OotyHoursWindow;
  monSat?: OotyHoursWindow;
  sunday?: OotyHoursWindow;
  displayText: string;
  checkLocally?: boolean;
  hoursContext?: string;
  note?: string;
}

export interface OotyAttractionFee {
  kind: 'official-listed' | 'check-at-gate' | 'free-or-gate';
  amountINR?: number;
  source: 'google-maps' | 'official-site';
  seenOn: string;
  displayText: string;
  note?: string;
}

export interface OotyAttraction {
  id: string;
  name: string;
  pin: OotyPinEvidence;
  hours: OotyAttractionHours;
  fee: OotyAttractionFee;
  areaId: OotyAreaId;
  alsoNearAreaId?: OotyAreaId;
  onWayCorridor: boolean;
  roleLabel?: string;
  mustArriveBefore?: string;
  accessRuleStatus?: 'unconfirmed';
  accessNote?: string;
  moodTags: OotyMoodTag[];
  carryFoodAndFuelNote?: string;
}

export interface OotyCuratedPlace {
  id: string;
  name: string;
  kind: OotyCuratedKind;
  areaTag: 'ooty' | 'gudalur' | 'gundlupet';
  placement: 'ooty-nearby' | 'on-the-way-lunch-stop' | 'gudalur-fuel' | 'route-stop-outside-ooty';
  pin: OotyPinEvidence;
  positionConfirmed: boolean;
  positionNote?: string;
  kindToConfirm?: boolean;
  hoursStatus: 'known' | 'unknown' | 'unconfirmed';
  closesAt?: string;
  reopensAt?: string;
  is24Hours?: boolean;
  openEveryDay?: boolean;
  hoursBannerNote?: string;
  address?: string;
  backupOnly?: boolean;
  note?: string;
}

export interface OotyMeasuredLeg {
  fromId: string;
  toId: string;
  driveMinutes: number;
  distanceKm: number;
  source: 'google-maps';
  seenOn: string;
  measuredOnly: boolean;
  routeNote?: string;
}

export interface OotyAreaGroup {
  id: OotyAreaId | 'gudalur';
  label: string;
  roleDescription: string;
  placeIds: string[];
}
