'use strict';

// --- Individual Enum Modules ---
const WorkflowState = require('@modules/workflow/enums/workflow-state.enum');
const WorkflowActionStatus = require('@modules/workflow/enums/workflow-action-status.enum');
const RiskLevel = require('@shared/enums/risk-level.enum');
const ApprovalStatus = require('@modules/approval/enums/approval-status.enum');
const DeadLetterStatus = require('@modules/operator/enums/dead-letter-status.enum');
const OutboxStatus = require('@modules/operator/enums/outbox-status.enum');
const AgentLifecycleState = require('@modules/agent/enums/agent-lifecycle-state.enum');
const AgentMemoryScope = require('@modules/agent/enums/agent-memory-scope.enum');
const {
  ActorType,
  GoalOwnerType,
  ExceptionSourceType,
  DeadLetterSourceType,
} = require('@modules/agent/enums/morph-type.enum');
const CeoExceptionStatus = require('@modules/ceo/enums/ceo-exception-status.enum');
const GoalStatus = require('@modules/ceo/enums/goal-status.enum');
const GoalHorizon = require('@modules/ceo/enums/goal-horizon.enum');
const CircuitBreakerState = require('@shared/enums/circuit-breaker-state.enum');
const ApprovalMode = require('@modules/approval/enums/approval-mode.enum');
const PolicyDecision = require('@modules/approval/enums/policy-decision.enum');
const AgentAutonomyLevel = require('@modules/agent/enums/agent-autonomy-level.enum');
const { TaskStatus, TaskAggregateStatus } = require('@modules/workflow/enums/task-status.enum');
const SopExecutionStatus = require('@modules/workflow/enums/sop-execution-status.enum');
const WebAction = require('@modules/web/enums/web-action.enum');
const ReportHealthStatus = require('@modules/reporting/enums/report-health-status.enum');

const ArbitrationStatus = require('@modules/ceo/enums/arbitration-status.enum');
const AutonomyLevel = require('@modules/agent/enums/autonomy-level.enum');
const BcgQuadrant = require('@modules/ceo/enums/bcg-quadrant.enum');
const CeoPolicy = require('@modules/ceo/enums/ceo-policy.enum');
const ConflictType = require('@modules/ceo/enums/conflict-type.enum');
const ContingencyStrategy = require('@modules/ceo/enums/contingency-strategy.enum');
const Currency = require('@shared/enums/currency.enum');
const DomainAgent = require('@modules/agent/enums/domain-agent.enum');
const GovernanceAuditEvent = require('@modules/ceo/enums/governance-audit-event.enum');
const GovernanceRole = require('@modules/ceo/enums/governance-role.enum');
const GovernanceSystemStatus = require('@modules/ceo/enums/governance-system-status.enum');
const MultiSigStatus = require('@modules/approval/enums/multi-sig-status.enum');
const OkrStatus = require('@modules/ceo/enums/okr-status.enum');
const PlanExecutionStatus = require('@modules/ceo/enums/plan-execution-status.enum');
const PlanHorizon = require('@modules/ceo/enums/plan-horizon.enum');
const PlanStatus = require('@modules/ceo/enums/plan-status.enum');
const PositioningStatus = require('@modules/ceo/enums/positioning-status.enum');
const PostMortemOutcome = require('@modules/ceo/enums/post-mortem-outcome.enum');
const RePlanSeverity = require('@modules/ceo/enums/replan-severity.enum');
const RePlanStatus = require('@modules/ceo/enums/replan-status.enum');
const ScenarioType = require('@modules/ceo/enums/scenario-type.enum');
const SentimentType = require('@shared/enums/sentiment-type.enum');
const ThreatSeverity = require('@shared/enums/threat-severity.enum');
const ThreatType = require('@shared/enums/threat-type.enum');
const UrgencyLevel = require('@shared/enums/urgency-level.enum');

// --- Domain Namespaces ---
const Workflow = Object.freeze({
  State: WorkflowState,
  ActionStatus: WorkflowActionStatus,
  TaskStatus,
  TaskAggregateStatus,
  SopExecutionStatus,
});

const Agent = Object.freeze({
  LifecycleState: AgentLifecycleState,
  AutonomyLevel: AgentAutonomyLevel,
  TieredAutonomyLevel: AutonomyLevel,
  MemoryScope: AgentMemoryScope,
  Domain: DomainAgent,
});

const Approval = Object.freeze({
  Status: ApprovalStatus,
  Mode: ApprovalMode,
  MultiSigStatus,
});

const Policy = Object.freeze({
  Decision: PolicyDecision,
  RiskLevel,
  CeoPolicy,
});

const Goal = Object.freeze({
  Status: GoalStatus,
  Horizon: GoalHorizon,
  OwnerType: GoalOwnerType,
  OkrStatus,
});

const Morph = Object.freeze({
  ActorType,
  GoalOwnerType,
  ExceptionSourceType,
  DeadLetterSourceType,
});

const Ceo = Object.freeze({
  Policy: CeoPolicy,
  ExceptionStatus: CeoExceptionStatus,
  ArbitrationStatus,
  ConflictType,
  ContingencyStrategy,
  PlanStatus,
  PlanExecutionStatus,
  PlanHorizon,
  RePlanSeverity,
  RePlanStatus,
  PostMortemOutcome,
  PositioningStatus,
  BcgQuadrant,
  ScenarioType,
  ThreatType,
  ThreatSeverity,
  UrgencyLevel,
  SentimentType,
});

const Governance = Object.freeze({
  AuditEvent: GovernanceAuditEvent,
  Role: GovernanceRole,
  SystemStatus: GovernanceSystemStatus,
  MultiSigStatus,
  AutonomyLevel,
});

const Queue = Object.freeze({
  OutboxStatus,
  DeadLetterStatus,
  DeadLetterSourceType,
});

const System = Object.freeze({
  CircuitBreakerState,
  Currency,
  WebAction,
  ReportHealthStatus,
});

module.exports = Object.freeze({
  // Domain Namespaces
  Workflow,
  Agent,
  Approval,
  Policy,
  Goal,
  Morph,
  Ceo,
  Governance,
  Queue,
  System,

  // Flat exports for 100% backward compatibility
  WorkflowState,
  WorkflowActionStatus,
  RiskLevel,
  ApprovalStatus,
  DeadLetterStatus,
  OutboxStatus,
  AgentLifecycleState,
  AgentMemoryScope,
  ActorType,
  GoalOwnerType,
  ExceptionSourceType,
  DeadLetterSourceType,
  CeoExceptionStatus,
  GoalStatus,
  GoalHorizon,
  CircuitBreakerState,
  ApprovalMode,
  PolicyDecision,
  AgentAutonomyLevel,
  TaskStatus,
  TaskAggregateStatus,
  SopExecutionStatus,
  WebAction,
  ReportHealthStatus,
  ArbitrationStatus,
  AutonomyLevel,
  BcgQuadrant,
  CeoPolicy,
  ConflictType,
  ContingencyStrategy,
  Currency,
  DomainAgent,
  GovernanceAuditEvent,
  GovernanceRole,
  GovernanceSystemStatus,
  MultiSigStatus,
  OkrStatus,
  PlanExecutionStatus,
  PlanHorizon,
  PlanStatus,
  PositioningStatus,
  PostMortemOutcome,
  RePlanSeverity,
  RePlanStatus,
  ScenarioType,
  SentimentType,
  ThreatSeverity,
  ThreatType,
  UrgencyLevel,
});
