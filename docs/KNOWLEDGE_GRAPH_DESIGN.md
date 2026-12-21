# Resume Knowledge Graph Design

**Implementation:** [backend/app/services/resume/knowledge_graph.py](../backend/app/services/resume/knowledge_graph.py)  
**Storage Strategy:** Typed Pydantic v2 JSON graph stored inside existing MySQL JSON columns — **no Neo4j required**.

## Entity & Relationship Schema

```mermaid
flowchart LR
    Person -->|HAS_CONTACT| Contact
    Person -->|LOCATED_AT| Location
    Person -->|EMPLOYED_BY| Employer
    Person -->|HELD_POSITION| Position
    Position -->|AT_EMPLOYER| Employer
    Position -->|DURING_PERIOD| EmploymentPeriod
    Position -->|PERFORMED| Responsibility
    Person -->|BUILT| Project
    Project -->|USED_SKILL| Skill
    Person -->|HAS_SKILL| Skill
    Person -->|HAS_EDUCATION| Education
    Education -->|STUDIED_AT| Institution
    Person -->|HOLDS_CERTIFICATION| Certification
```

## Key Properties
- **Stable SHA-1 IDs:** `_stable_id(node_type, key)` guarantees deterministic deduplication (e.g., 2 promotions at `Brillio` produce **1 `Employer` node** and **2 `Position` nodes**).
- **Source Provenance:** Every node and edge retains `source_page` and `source_evidence`.
- **Zero External Infrastructure:** Serializes directly via `.model_dump()`.
