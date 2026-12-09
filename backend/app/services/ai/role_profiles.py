"""Role depth profiles and per-role hint scaffolding.

Why this exists
---------------
A generic question bank produces shallow interviews. The interviewer needs
role-specific vocabulary: the internals that actually break in production, the
crisis scenario a hiring manager probes, and the scale numbers that separate a
mid-level answer from a senior one.

This module is pure data + pure functions. It never calls a model, so it is free
to use as a deterministic fallback whenever the AI provider is unavailable.

Public API
----------
- ``ROLE_PROFILES``          canonical profile table
- ``ROLE_HINTS``             per-role hint ladders (turn 1..n)
- ``get_role_profile(role)`` fuzzy role title -> profile dict (includes ``slug``)
- ``get_role_hint(role, i)`` rotating hint for a role
- ``get_role_slug(role)``    stable bucket key for telemetry
"""
from __future__ import annotations

__all__ = [
    "ROLE_HINTS",
    "ROLE_PROFILES",
    "get_role_hint",
    "get_role_profile",
    "get_role_slug",
]

# Each profile answers five interviewer questions:
#   core_pillars      -> what the role is actually responsible for
#   internals_focus   -> what breaks under load / inside the runtime
#   crisis_focus      -> the production incident worth probing
#   scale_focus       -> the growth scenario worth designing for
#   philosophy_focus  -> the trade-off a senior engineer must articulate
ROLE_PROFILES: dict[str, dict[str, str]] = {
    "software engineer": {
        "core_pillars": (
            "distributed system architecture, database indexing & transaction "
            "isolation, REST/gRPC API idempotency, and concurrent thread-safety"
        ),
        "internals_focus": (
            "concurrency race conditions, memory leaks, connection pool exhaustion, "
            "and distributed locking via Redis or ZooKeeper"
        ),
        "crisis_focus": (
            "a cascading microservice failure under peak load that saturated database "
            "connection pools and degraded latency"
        ),
        "scale_focus": (
            "a 20x increase in concurrent client API requests saturating read replicas "
            "and distributed cache memory"
        ),
        "philosophy_focus": (
            "balancing clean modular architecture and unit test coverage against rapid "
            "delivery of production features"
        ),
    },
    "backend developer": {
        "core_pillars": (
            "high-throughput API design, asynchronous message queues, database query "
            "execution plans, and resilient failover architecture"
        ),
        "internals_focus": (
            "B-Tree vs LSM-Tree storage, thread pool saturation, deadlock detection, "
            "and backpressure mechanisms"
        ),
        "crisis_focus": (
            "a database deadlock or unindexed slow query that blocked worker "
            "connections during a critical peak period"
        ),
        "scale_focus": (
            "a 20x surge in write-heavy requests causing replica lag and message queue "
            "consumer backlog"
        ),
        "philosophy_focus": (
            "designing self-healing backends with circuit breakers, graceful "
            "degradation, and strict idempotency"
        ),
    },
    "frontend developer": {
        "core_pillars": (
            "virtual DOM reconciliation, Core Web Vitals (LCP, INP, CLS), global state "
            "management, code-splitting, and client-side caching"
        ),
        "internals_focus": (
            "rendering loops, unnecessary component re-renders, JS heap leaks, and "
            "browser main-thread blocking"
        ),
        "crisis_focus": (
            "a critical frontend memory leak that crashed user browser tabs during "
            "heavy data table interactions"
        ),
        "scale_focus": (
            "rendering complex realtime dashboards with thousands of streaming DOM "
            "updates without frame drops"
        ),
        "philosophy_focus": (
            "balancing rich client-side interactivity against minimal bundle size and "
            "fast initial paint"
        ),
    },
    "full stack developer": {
        "core_pillars": (
            "end-to-end architecture, API contracts, database schema migrations, and "
            "client-server state synchronization"
        ),
        "internals_focus": (
            "optimistic UI updates vs server consistency, JWT/session auth flows, and "
            "relational database indexing"
        ),
        "crisis_focus": (
            "a breaking API contract change or schema migration that caused runtime "
            "exceptions across production clients"
        ),
        "scale_focus": (
            "handling simultaneous traffic spikes on both client static assets and "
            "stateful backend database queries"
        ),
        "philosophy_focus": (
            "maintaining a cohesive type-safe domain model with automated testing "
            "across both client and server tiers"
        ),
    },
    "data engineer": {
        "core_pillars": (
            "distributed PySpark pipelines, partition skew optimization, Delta/Iceberg/"
            "Hudi ACID guarantees, Kafka CDC ingestion, and dimensional modeling"
        ),
        "internals_focus": (
            "Spark DAG stage execution, shuffle hash joins vs broadcast joins, executor "
            "memory spill, and checkpoint state management"
        ),
        "crisis_focus": (
            "an out-of-memory executor crash or late-arriving CDC duplicate that "
            "polluted downstream data marts"
        ),
        "scale_focus": (
            "a 20x surge in hourly ingested parquet data causing extreme partition skew "
            "on uneven customer ID distribution"
        ),
        "philosophy_focus": (
            "balancing strict ACID write guarantees against low-latency analytical query "
            "response times in modern lakehouses"
        ),
    },
    "devops engineer": {
        "core_pillars": (
            "Kubernetes orchestration, Infrastructure as Code with Terraform, CI/CD "
            "automated deployments, and zero-downtime rollouts"
        ),
        "internals_focus": (
            "Pod disruption budgets, container OOMKilled events, VPC peering latency, "
            "and immutable infrastructure state drift"
        ),
        "crisis_focus": (
            "a botched production deployment that passed staging but triggered "
            "crash-loop backoff across all Kubernetes nodes"
        ),
        "scale_focus": (
            "autoscaling clusters and ingress controllers under sudden 20x traffic spikes "
            "without cold-start latency"
        ),
        "philosophy_focus": (
            "establishing GitOps workflows, automated rollback triggers, and "
            "comprehensive distributed telemetry"
        ),
    },
    "cloud solutions architect": {
        "core_pillars": (
            "multi-region resilience, disaster recovery (RPO/RTO), cloud cost "
            "optimization, and secure network segmentation"
        ),
        "internals_focus": (
            "cross-region replication latency, service mesh routing, identity federation, "
            "and private endpoint routing"
        ),
        "crisis_focus": (
            "a major cloud provider zone outage that threatened data availability and "
            "required automated cross-region failover"
        ),
        "scale_focus": (
            "scaling an enterprise system elastically from 10k to 500k concurrent users "
            "while controlling cloud spend"
        ),
        "philosophy_focus": (
            "navigating the trade-off between managed serverless services and portable "
            "containerized architectures"
        ),
    },
    "ai engineer": {
        "core_pillars": (
            "LLM fine-tuning, retrieval-augmented generation (RAG), vector database "
            "indexing, model quantization, and latency budgets"
        ),
        "internals_focus": (
            "embedding drift, context window limits, ANN search algorithms (HNSW vs IVF), "
            "and GPU inference throughput"
        ),
        "crisis_focus": (
            "a hallucination spike or provider rate-limit incident that degraded customer "
            "search accuracy in production"
        ),
        "scale_focus": (
            "scaling RAG retrieval across 10 million documents while holding sub-200ms "
            "vector search latency"
        ),
        "philosophy_focus": (
            "evaluating accuracy, factual grounding, and cost-per-inference when shipping "
            "generative AI to production"
        ),
    },
    "fabric engineer": {
        "core_pillars": (
            "Microsoft Fabric OneLake, Medallion Architecture (Bronze/Silver/Gold), Direct "
            "Lake mode, V-Order compaction, and Lakehouse vs Warehouse design"
        ),
        "internals_focus": (
            "Delta Parquet transaction logs, OneLake indexing, and memory allocation "
            "between Analysis Services and Spark pools"
        ),
        "crisis_focus": (
            "a silent data corruption incident where a Gold layer report showed "
            "erroneous metrics under an executive deadline"
        ),
        "scale_focus": (
            "a 20x surge in streaming ingestion into OneLake with concurrent Direct Lake "
            "Power BI consumers"
        ),
        "philosophy_focus": (
            "governing a single source of truth across Spark vs T-SQL vs KQL without data "
            "duplication"
        ),
    },
    "qa automation engineer": {
        "core_pillars": (
            "test pyramid design, deterministic fixtures, API contract testing, "
            "flaky-test quarantine, and CI parallelization"
        ),
        "internals_focus": (
            "browser automation race conditions, stale element references, test "
            "isolation, and shared mutable state between specs"
        ),
        "crisis_focus": (
            "a flaky regression suite that masked a real production defect and blocked "
            "release for three days"
        ),
        "scale_focus": (
            "running 4000 end-to-end specs across parallel shards in under ten minutes "
            "without false negatives"
        ),
        "philosophy_focus": (
            "deciding what deserves a unit test versus an integration test versus manual "
            "release verification"
        ),
    },
    "product manager technical": {
        "core_pillars": (
            "discovery-to-delivery roadmapping, success metrics, requirement "
            "decomposition, and cross-functional trade-off negotiation"
        ),
        "internals_focus": (
            "scope negotiation, dependency sequencing, instrumentation gaps, and "
            "definition-of-done ambiguity"
        ),
        "crisis_focus": (
            "a launch that shipped with a broken metric pipeline, leaving the team unable "
            "to measure success"
        ),
        "scale_focus": (
            "prioritizing a platform rewrite against three competing revenue features "
            "with a fixed engineering headcount"
        ),
        "philosophy_focus": (
            "weighing short-term revenue pressure against long-term platform health"
        ),
    },
}

# Ordered most-specific -> least-specific so "Senior Microsoft Fabric Data
# Engineer" resolves to fabric rather than data engineer.
_ROLE_MATCH_ORDER: tuple[str, ...] = (
    "fabric engineer",
    "cloud solutions architect",
    "qa automation engineer",
    "product manager technical",
    "data engineer",
    "devops engineer",
    "ai engineer",
    "backend developer",
    "frontend developer",
    "full stack developer",
    "software engineer",
)

# Keyword buckets catch titles that do not literally contain the profile name.
_ROLE_KEYWORDS: dict[str, tuple[str, ...]] = {
    "fabric engineer": ("fabric", "onelake", "power bi", "synapse", "lakehouse"),
    "cloud solutions architect": ("cloud", "architect", "solution architect", "aws", "azure", "gcp"),
    "qa automation engineer": ("qa", "quality assurance", "test engineer", "sdet", "automation"),
    "product manager technical": ("product manager", "product owner", "product lead"),
    "data engineer": ("data", "etl", "warehouse", "analytics", "spark", "pipeline", "analyst"),
    "devops engineer": ("devops", "sre", "reliability", "infra", "platform engineer", "kubernetes"),
    "ai engineer": ("ai", "ml", "machine learning", "deep learning", "nlp", "vision", "rag", "llm"),
    "backend developer": ("backend", "back-end", "back end", "api engineer", "server side"),
    "frontend developer": ("front", "front-end", "react", "ui engineer", "web developer", "angular"),
    "full stack developer": ("full stack", "fullstack", "full-stack", "mern", "mean"),
    "software engineer": ("software", "developer", "engineer", "programmer"),
}

# Hint ladders: each entry nudges toward the correct mental model without
# revealing the answer. Indexed by turn so repeated "I'm stuck" escalates
# instead of repeating the same sentence verbatim.
ROLE_HINTS: dict[str, tuple[str, ...]] = {
    "software engineer": (
        "Consider concurrency and thread safety: mutexes, connection pooling and atomic variables prevent race conditions under load.",
        "Think about idempotency in distributed APIs: idempotency keys or unique transaction IDs stop duplicate side-effects on retry.",
        "Think about query optimization: composite B-Tree indexes, execution plans and connection pool sizing usually explain a slowdown.",
        "Reflect on fault tolerance: circuit breakers, exponential backoff with jitter and dead-letter queues buy recovery time.",
    ),
    "backend developer": (
        "Think about isolation levels (Read Committed vs Repeatable Read vs Serializable) and how lock granularity affects throughput.",
        "Consider queue semantics: at-least-once vs exactly-once delivery, and how you handle out-of-order events.",
        "Think about non-blocking I/O and how connection pooling prevents thread exhaustion under burst traffic.",
        "Consider cache-aside with stampede protection: a mutex around the miss path stops a thousand identical queries.",
    ),
    "frontend developer": (
        "Think about Core Web Vitals: LCP measures load, INP measures responsiveness, CLS measures layout stability.",
        "Consider reconciliation and how memoization or list virtualization prevents layout thrashing.",
        "Think about state locality: keep state as low in the tree as possible so unrelated branches never re-render.",
        "Consider network efficiency: route-level code splitting, prefetching and stale-while-revalidate caching.",
    ),
    "full stack developer": (
        "Trace the data end-to-end: client validation, API serialization, transaction boundary, response hydration.",
        "Consider optimistic UI updates: apply immediately, then roll back deterministically if the mutation fails.",
        "Think about auth boundaries: stateless JWT vs HTTP-only session cookies, and where CSRF/CORS protections sit.",
        "Consider schema evolution: backward-compatible migrations and API versioning without frontend downtime.",
    ),
    "data engineer": (
        "Think about how Spark shuffles across worker nodes: one hot key creates partition skew and executor spill.",
        "Consider the Delta/Iceberg transaction log: ACID guarantees and optimistic concurrency for concurrent writers.",
        "Think about streaming ingestion: Kafka or Event Hubs buffering a velocity spike with committed offsets.",
        "Consider CDC via Debezium reading the WAL/binlog instead of running expensive polling queries.",
    ),
    "devops engineer": (
        "Think about scheduling: resource requests and limits, readiness vs liveness probes, and pod disruption budgets.",
        "Consider rollout safety: blue/green, canary with automated metric rollback, ephemeral preview environments.",
        "Think about infrastructure state: remote backend, state locking, and how you detect resource drift.",
        "Consider observability: structured logs, Prometheus metrics and OpenTelemetry distributed traces.",
    ),
    "cloud solutions architect": (
        "Think about resilience tiers: active-passive vs active-active, and the RPO/RTO you are actually promising.",
        "Consider topology: hub-and-spoke VPCs, private endpoints, transit gateways and NAT egress cost.",
        "Think about data replication: synchronous vs asynchronous across zones and the resulting latency budget.",
        "Consider cost vs performance: serverless scaling vs reserved capacity, and tiered storage classes.",
    ),
    "ai engineer": (
        "Think about retrieval: chunking strategy, embedding dimensionality, HNSW indexing, hybrid lexical plus vector search.",
        "Consider latency: token streaming, prompt caching, request batching and int8/int4 quantization.",
        "Think about guardrails: factual consistency checks, structured output schemas and chain-of-thought verification.",
        "Consider fine-tuning vs prompting: LoRA/QLoRA parameter-efficient tuning vs in-context examples.",
    ),
    "fabric engineer": (
        "Think about OneLake's Delta Parquet format and how Direct Lake reads parquet without an import refresh.",
        "Consider the Medallion layers: Bronze raw landing, Silver cleansed, Gold business marts.",
        "Consider Lakehouse vs Warehouse: Spark/Delta for data science, T-SQL engine for relational analytics.",
        "Think about V-Order compaction: it optimizes sorting and dictionary encoding for fast Power BI reads.",
    ),
    "qa automation engineer": (
        "Think about the test pyramid: many fast unit tests, fewer integration tests, very few end-to-end journeys.",
        "Consider determinism: seeded fixtures, fixed clocks and isolated data per spec.",
        "Think about flaky-test triage: quarantine, capture artifacts on first failure, track a flake rate per spec.",
        "Consider parallelization: shard by spec file, avoid shared mutable state, reuse auth state safely.",
    ),
    "product manager technical": (
        "Think about the success metric first: which single number must move for this to be worth building?",
        "Consider decomposition: what is the smallest shippable slice that proves the hypothesis?",
        "Think about dependencies: which team's roadmap blocks yours, and what does waiting cost?",
        "Consider instrumentation: if the metric pipeline breaks, you cannot measure success after launch.",
    ),
}

_DEFAULT_HINTS: tuple[str, ...] = (
    "Break this down from first principles: what is the core bottleneck or failure point in this system?",
    "Consider how data flows from input to processing to storage: where could latency or errors creep in?",
    "Think about trade-offs: consistency versus availability, or memory usage versus compute speed.",
    "Reflect on a real production scenario you hit: how did you isolate and measure the problem?",
)


def get_role_profile(role: str) -> dict[str, str]:
    """Resolve a free-text role title to its depth profile.

    Matching is depth-first over explicit bucket names, then keyword buckets, so
    "Senior Microsoft Fabric Data Engineer" resolves to fabric rather than data
    engineer. Unrecognised roles fall back to the software-engineer profile so
    the interviewer always has concrete internals to probe.
    """
    role_lower = f" {(role or '').strip().lower()} "

    for bucket in _ROLE_MATCH_ORDER:
        if bucket in role_lower:
            return {**ROLE_PROFILES[bucket], "slug": bucket}

    for bucket in _ROLE_MATCH_ORDER:
        for keyword in _ROLE_KEYWORDS.get(bucket, ()):
            if keyword in role_lower:
                return {**ROLE_PROFILES[bucket], "slug": bucket}

    return {**ROLE_PROFILES["software engineer"], "slug": "software engineer"}


def get_role_slug(role: str) -> str:
    """Return the canonical profile bucket for a free-text role title."""
    return get_role_profile(role)["slug"]


def get_role_hint(role: str, turn_index: int = 0) -> str:
    """Return a role-appropriate hint, escalating with ``turn_index``."""
    ladder = ROLE_HINTS.get(get_role_slug(role)) or _DEFAULT_HINTS
    return ladder[max(0, int(turn_index)) % len(ladder)]
