# IntelliHorizon development skills (AI-DLC)

Project skills for Claude Code, discovered from `.claude/skills/<name>/SKILL.md`. The lifecycle and the skill for each stage:

| Stage | Skill |
|---|---|
| Discover | ih-product-discovery |
| Define / understand code | ih-codebase-intelligence |
| Design | ih-system-architecture |
| Plan and implement | ih-multi-agent-engineering, ih-workflow-automation, ih-rag-curriculum, ih-local-llm-engineering, ih-ai-feature-implementation |
| Test | ih-automated-testing |
| Evaluate | ih-ai-evaluation, ih-educational-quality |
| Secure | ih-security-privacy |
| Release | ih-release-engineering (manual only: `/ih-release-engineering`) |
| Monitor and improve | ih-incident-reliability |

Use the skills a task needs, not all of them. `app/tests/skills.unit.test.ts` checks their structure, triggers and paths.
