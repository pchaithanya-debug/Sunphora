export type Role = "SUPER_ADMIN" | "OWNER" | "FARMER" | "TECHNICIAN" | "FINANCE";

export type InstallationType = "COLD_STORAGE" | "WATER_PUMP";

export type OperationalStatus = "OPERATIONAL" | "WARNING" | "CRITICAL" | "OFFLINE" | "INACTIVE";

export type SensorType =
  | "TEMPERATURE"
  | "HUMIDITY"
  | "SOLAR_POWER"
  | "BATTERY"
  | "DOOR"
  | "COOLING"
  | "FLOW"
  | "MOTOR_TEMP"
  | "PUMP_STATUS"
  | "ENERGY";

export type SensorStatus = "ONLINE" | "OFFLINE";

export type SimulationScenario =
  | "NORMAL"
  | "HIGH_TEMPERATURE"
  | "LOW_BATTERY"
  | "DOOR_OPEN"
  | "COOLING_FAILURE"
  | "PUMP_FAILURE"
  | "LOW_FLOW"
  | "MOTOR_OVERHEAT"
  | "LOW_SOLAR"
  | "SENSOR_FAILURE";

export type AlertSeverity = "WARNING" | "CRITICAL";
export type AlertStatus = "OPEN" | "ACKNOWLEDGED" | "RESOLVED";

export type MaintenanceStatus = "OPEN" | "ASSIGNED" | "IN_PROGRESS" | "RESOLVED" | "CLOSED" | "CANCELLED";
export type Priority = "LOW" | "MEDIUM" | "HIGH" | "CRITICAL";
export type MaintenanceSource = "MANUAL" | "ALERT" | "PREVENTIVE";
export type ServiceBasis = "DATE" | "OPERATING_HOURS";

export type LoanStatus = "DRAFT" | "SUBMITTED" | "UNDER_REVIEW" | "APPROVED" | "REJECTED";
export type PaymentFrequency = "MONTHLY" | "QUARTERLY";
export type RepaymentStatus = "PENDING" | "PARTIALLY_PAID" | "PAID" | "OVERDUE";
export type PaymentMethod = "CASH" | "UPI" | "BANK_TRANSFER" | "CHEQUE" | "SIMULATED";
export type SubsidyStatus = "PENDING" | "APPROVED" | "REJECTED";

export type NotificationCategory =
  | "ALERT"
  | "MAINTENANCE"
  | "ASSIGNMENT"
  | "FINANCE"
  | "REPAYMENT"
  | "PREVENTIVE"
  | "SYSTEM";
export type NotificationSeverity = "INFO" | "SUCCESS" | "WARNING" | "CRITICAL";

export type HealthCategory = "EXCELLENT" | "GOOD" | "ATTENTION" | "CRITICAL";

export interface PaginationMeta {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
  [key: string]: unknown;
}

export interface Address {
  village?: string | null;
  district?: string | null;
  state?: string | null;
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
  phone?: string | null;
  address?: Address | null;
  active: boolean;
  lastLoginAt?: string | null;
  createdAt?: string | null;
}

export interface Location {
  village?: string | null;
  district?: string | null;
  state?: string | null;
  latitude: number;
  longitude: number;
}

export interface ColdStorageDetails {
  capacityTonnes?: number | null;
  product?: string | null;
  minTemperature?: number | null;
  maxTemperature?: number | null;
  minHumidity?: number | null;
  maxHumidity?: number | null;
  coolingUnitModel?: string | null;
}

export interface WaterPumpDetails {
  pumpModel?: string | null;
  ratedFlowLpm?: number | null;
  headMeters?: number | null;
  motorRatedKw?: number | null;
  totalOperatingHours?: number | null;
  totalWaterPumpedLitres?: number | null;
  serviceIntervalHours?: number | null;
}

export interface Thresholds {
  minTemperature?: number;
  maxTemperature?: number;
  maxTemperatureRisePerMin?: number;
  minHumidity?: number;
  maxHumidity?: number;
  minBattery?: number;
  minFlowLpm?: number;
  maxMotorTempC?: number;
  maxDoorOpenSeconds?: number;
  maxContinuousRunHours?: number;
  maxSensorSilenceSeconds?: number;
}

export interface SimulationState {
  enabled: boolean;
  scenario: SimulationScenario;
  intervalMs: number;
  seed: number;
}

export interface Installation {
  id: string;
  _id?: string;
  code: string;
  name: string;
  type: InstallationType;
  owner: UserRef;
  farmer?: UserRef | null;
  location: Location;
  installedAt?: string | null;
  manufacturer?: string | null;
  capacityKwp?: number | null;
  operationalStatus: OperationalStatus;
  active: boolean;
  warranty?: { startDate?: string | null; endDate?: string | null; provider?: string | null } | null;
  coldStorage?: ColdStorageDetails | null;
  waterPump?: WaterPumpDetails | null;
  thresholds?: Thresholds;
  simulation?: SimulationState;
  notes?: string | null;
  lastEvaluatedAt?: string | null;
  lastHealthScore?: number | null;
  createdAt?: string | null;
  updatedAt?: string | null;
}

export type UserRef =
  | string
  | {
      id?: string;
      _id?: string;
      name?: string;
      email?: string;
      role?: Role;
      phone?: string | null;
    };

export type InstallationRef =
  | string
  | {
      id?: string;
      _id?: string;
      code?: string;
      name?: string;
      type?: InstallationType;
      location?: Location;
      operationalStatus?: OperationalStatus;
      owner?: UserRef;
      farmer?: UserRef | null;
    };

export interface Sensor {
  id: string;
  _id?: string;
  installation: string;
  type: SensorType;
  code: string;
  unit: string;
  status: SensorStatus;
  lastValue?: number | null;
  lastSeenAt?: string | null;
  source?: "SIMULATED" | "HARDWARE";
}

export interface LatestReading {
  sensorType: SensorType;
  value: number;
  unit: string;
  recordedAt: string;
  source: "SIMULATED" | "HARDWARE";
  simulated: boolean;
}

export interface ReadingPoint {
  sensorType: SensorType;
  value: number;
  unit: string;
  recordedAt: string;
  simulated?: boolean;
  source?: "SIMULATED" | "HARDWARE";
  min?: number;
  max?: number;
}

export interface HealthFactor {
  key: string;
  label: string;
  score: number;
  weight: number;
  detail?: string | null;
}

export interface EquipmentHealth {
  id: string;
  _id?: string;
  installation: string;
  score: number;
  category: HealthCategory;
  factors: HealthFactor[];
  summary?: string | null;
  suggestedActions?: string[];
  calculatedAt: string;
  source: "AUTO" | "MANUAL";
}

export interface Alert {
  id: string;
  _id?: string;
  installation: InstallationRef;
  ruleKey: string;
  severity: AlertSeverity;
  status: AlertStatus;
  title: string;
  message: string;
  sensorType?: SensorType | null;
  value?: number | null;
  threshold?: number | null;
  firstSeenAt: string;
  lastSeenAt: string;
  acknowledgedAt?: string | null;
  acknowledgedBy?: UserRef | null;
  resolvedAt?: string | null;
  resolvedBy?: UserRef | null;
  maintenanceRequest?: string | null;
  occurrenceCount?: number;
  meta?: Record<string, unknown> | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface TimelineEntry {
  status: MaintenanceStatus;
  at: string;
  by?: UserRef | null;
  note?: string | null;
}

export interface MaintenanceRequest {
  id: string;
  _id?: string;
  code: string;
  installation: InstallationRef;
  raisedBy?: UserRef | null;
  source: MaintenanceSource;
  title: string;
  description?: string | null;
  priority: Priority;
  status: MaintenanceStatus;
  dueDate?: string | null;
  assignedTechnician?: UserRef | null;
  assignedBy?: UserRef | null;
  assignedAt?: string | null;
  alert?: string | null;
  schedule?: string | null;
  diagnosis?: string | null;
  resolutionNotes?: string | null;
  cancelReason?: string | null;
  resolvedAt?: string | null;
  closedAt?: string | null;
  timeline: TimelineEntry[];
  totalCostPaise: number;
  createdAt?: string;
  updatedAt?: string;
}

export interface MaintenanceActivity {
  description: string;
  performedAt: string;
  by?: UserRef | null;
}

export interface ReplacedComponent {
  name: string;
  quantity: number;
  unitCostPaise: number;
}

export interface MaintenanceExpense {
  label: string;
  amountPaise: number;
  note?: string | null;
}

export interface MaintenanceRecord {
  id: string;
  _id?: string;
  request: string;
  installation: string;
  technician: UserRef;
  diagnosis?: string | null;
  notes?: string | null;
  labourCostPaise?: number;
  activities: MaintenanceActivity[];
  componentsReplaced: ReplacedComponent[];
  expenses: MaintenanceExpense[];
  totalCostPaise: number;
  startedAt?: string | null;
  completedAt?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface TechnicianAssignment {
  id: string;
  _id?: string;
  request: string;
  technician: UserRef;
  assignedBy?: UserRef | null;
  assignedAt: string;
  notes?: string | null;
}

export interface MaintenanceDetail {
  request: MaintenanceRequest;
  record: MaintenanceRecord | null;
  assignments: TechnicianAssignment[];
}

export interface ServiceSchedule {
  id: string;
  _id?: string;
  installation: InstallationRef;
  name: string;
  basis: ServiceBasis;
  intervalDays?: number;
  intervalHours?: number;
  lastServicedAt?: string | null;
  lastServiceHours?: number;
  nextDueDate?: string | null;
  nextDueHours?: number | null;
  active: boolean;
  autoCreateRequest: boolean;
  currentHours?: number;
  remainingHours?: number | null;
  remainingDays?: number | null;
  overdue?: boolean;
}

export interface FinancingPlan {
  id: string;
  _id?: string;
  name: string;
  description?: string | null;
  annualInterestRate: number;
  tenureMonths: number;
  frequency: PaymentFrequency;
  subsidyPercent: number;
  minAmountPaise: number;
  maxAmountPaise: number;
  minDownPaymentPercent: number;
  processingFeePercent: number;
  active: boolean;
  createdAt?: string;
  updatedAt?: string;
}

export interface LoanDocument {
  name: string;
  note?: string | null;
  url?: string | null;
}

export interface LoanApplication {
  id: string;
  _id?: string;
  code: string;
  farmer: UserRef;
  installation: InstallationRef;
  plan: FinancingPlan | string;
  equipmentCostPaise: number;
  downPaymentPaise: number;
  requestedAmountPaise: number;
  approvedAmountPaise: number;
  subsidyPaise: number;
  principalPaise: number;
  annualInterestRate: number;
  tenureMonths: number;
  frequency: PaymentFrequency;
  status: LoanStatus;
  documents: LoanDocument[];
  purpose?: string | null;
  appliedAt: string;
  reviewedBy?: UserRef | null;
  reviewedAt?: string | null;
  rejectionReason?: string | null;
  totalPayablePaise: number;
  outstandingBalancePaise: number;
  repaymentSchedule?: string | null;
  notes?: string | null;
  createdAt?: string;
  updatedAt?: string;
}

export interface Instalment {
  no: number;
  dueDate: string;
  principalPaise: number;
  interestPaise: number;
  totalPaise: number;
  paidPaise: number;
  status: RepaymentStatus;
  paidAt?: string | null;
}

export interface RepaymentSchedule {
  id: string;
  _id?: string;
  loan: string;
  frequency: PaymentFrequency;
  instalments: Instalment[];
  totals: { principalPaise: number; interestPaise: number; totalPaise: number };
  generatedAt: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface Payment {
  id: string;
  _id?: string;
  loan: { id?: string; _id?: string; code?: string } | string;
  schedule?: string | null;
  instalmentNo?: number | null;
  amountPaise: number;
  paidAt: string;
  method: PaymentMethod;
  reference?: string | null;
  recordedBy?: UserRef | null;
  note?: string | null;
  createdAt?: string;
}

export interface Subsidy {
  id: string;
  _id?: string;
  loan: { id?: string; _id?: string; code?: string; status?: LoanStatus } | string;
  farmer: UserRef;
  percent: number;
  amountPaise: number;
  status: SubsidyStatus;
  approvedBy?: UserRef | null;
  approvedAt?: string | null;
  note?: string | null;
  createdAt?: string;
}

export interface LoanDetail {
  loan: LoanApplication;
  schedule: RepaymentSchedule | null;
  payments: Payment[];
  subsidy: Subsidy | null;
}

export interface Notification {
  id: string;
  _id?: string;
  user: string;
  category: NotificationCategory;
  severity: NotificationSeverity;
  title: string;
  message: string;
  link?: string | null;
  readAt?: string | null;
  meta?: Record<string, unknown> | null;
  createdAt: string;
  updatedAt?: string;
}

export interface SystemSetting {
  key: string;
  value: unknown;
  description: string;
  group: string;
  editable: boolean;
  updatedAt?: string | null;
}

export interface FaultRule {
  key: string;
  name?: string;
  description?: string;
  installationType?: InstallationType;
  sensorType?: SensorType;
  operator?: string;
  appliesTo?: InstallationType[];
  severity?: AlertSeverity;
  thresholdOverride?: number | null;
  durationSeconds?: number;
  threshold?: number;
  enabled?: boolean;
  autoMaintenance?: boolean;
  maintenancePriority?: Priority;
  updatedAt?: string | null;
  [key: string]: unknown;
}

export interface AuditLog {
  id: string;
  _id?: string;
  user?: UserRef | null;
  userName?: string | null;
  action: string;
  entityType: string;
  entityId?: string | null;
  changes?: Record<string, unknown> | null;
  ip?: string | null;
  at: string;
}

export interface SystemStatus {
  app: { name: string; version: string; environment: string; uptimeSeconds: number };
  database: { readyState: number; name: string; host: string };
  counts: { users: number; installations: number; readings: number; openAlerts: number };
  simulator: { running?: boolean; intervalMs?: number; lastTickAt?: string | null; mqttConnected?: boolean; [key: string]: unknown };
  mqtt: { enabled: boolean; connected: boolean; url: string | null };
  memory: { rss: number; heapTotal: number; heapUsed: number; [key: string]: number };
  node: string;
}

export interface DashboardInstallationCard {
  id: string;
  code: string;
  name: string;
  type: InstallationType;
  status: OperationalStatus;
  location: Location;
  capacityKwp?: number | null;
  healthScore?: number | null;
  temperature?: number | null;
  battery?: number | null;
  solarPowerW?: number | null;
  flowLpm?: number | null;
  activeAlerts: number;
}

export interface DashboardFinanceSummary {
  loans: { total: number; submitted: number; underReview: number; approved: number; rejected: number };
  approvedTotalPaise: number;
  outstandingPaise: number;
  collectionsThisMonthPaise: number;
  paymentsThisMonth: number;
  overdueInstalments: number;
  overduePaise: number;
  subsidyPaise: number;
  subsidyCount: number;
}

export interface UsageBucket {
  bucket: string;
  energyKwh?: number;
  waterLitres?: number;
  peakSolarKw?: number;
}

export interface DashboardData {
  generatedAt: string;
  kpis: {
    installations: number;
    activeInstallations: number;
    energyTodayKwh: number;
    waterTodayLitres: number;
    currentSolarKw: number;
    batteryAvg: number | null;
    openAlerts: number;
    criticalAlerts: number;
    openMaintenance: number;
    overdueMaintenance: number;
    avgHealth: number | null;
    peakSolarKwToday?: number;
  };
  installations: DashboardInstallationCard[];
  byStatus: Record<string, number>;
  alertBreakdown: { WARNING: number; CRITICAL: number };
  maintenanceBreakdown: Record<string, number>;
  usageToday: UsageBucket[];
  recentAlerts: Alert[];
  upcomingMaintenance: MaintenanceRequest[];
  finance: DashboardFinanceSummary | null;
  users: Record<string, number> | null;
}

export interface EnergyAnalytics {
  from: string;
  to: string;
  granularity: string;
  totals: { energyKwh: number; waterLitres: number; peakSolarKw: number };
  buckets: UsageBucket[];
  installations: number;
  byType: { coldStorage: number; waterPump: number };
}

export interface WaterAnalytics {
  from: string;
  to: string;
  granularity: string;
  totals: { energyKwh: number; waterLitres: number; peakSolarKw: number };
  buckets: { bucket: string; waterLitres: number }[];
  installations: number;
}

export interface MaintenanceAnalytics {
  from: string;
  to: string;
  byStatus: Record<string, number>;
  byPriority: Record<string, number>;
  avgResolutionHours: number | null;
  resolvedCount: number;
  trend: { month: string; count: number }[];
  technicians: { technicianId: string; name: string; assigned: number; resolved: number }[];
}

export interface FinanceAnalytics {
  summary: DashboardFinanceSummary;
  collections: { month: string; amountPaise: number; count: number }[];
  byMethod: Record<string, { count: number; amountPaise: number }>;
  byPlan: { plan: string; count: number; approvedPaise: number }[];
}

export interface InstallationAnalytics {
  from: string;
  to: string;
  items: {
    id: string;
    code: string;
    name: string;
    type: InstallationType;
    capacityKwp?: number | null;
    status: OperationalStatus;
    healthScore?: number | null;
    location: Location;
    totalOperatingHours?: number | null;
    totalWaterLitres?: number | null;
    activeAlerts: number;
    openMaintenance: number;
  }[];
  aggregateUsage: { energyKwh: number; waterLitres: number; peakSolarKw: number };
}

export interface SimulationCatalogItem {
  key: SimulationScenario;
  label: string;
  description: string;
  appliesTo: InstallationType[];
}

export interface SimulationStatus {
  engine: { running?: boolean; intervalMs?: number; lastTickAt?: string | null; [key: string]: unknown };
  enabledInstallations: number;
  scenarios: Record<string, number>;
  catalog: SimulationCatalogItem[];
}

export interface InstallationDetail {
  installation: Installation;
  sensors: Sensor[];
  health: EquipmentHealth | null;
  openAlerts: Alert[];
  schedules: ServiceSchedule[];
  latestReadings: LatestReading[];
}

export interface ReadingsPayload {
  installationId: string;
  readings: ReadingPoint[];
  values: Partial<Record<SensorType, number>>;
  at: string;
  status: OperationalStatus;
  simulated: boolean;
}

export interface AuthResult {
  user: User;
}
