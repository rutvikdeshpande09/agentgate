# AgentGate

An optocoupler for AI agents: a gateway between an LLM agent and its tools that blocks prompt-injection attacks,
measured with a reproducible evaluation. ForgeHacks December 2026, track: Cybersecurity.

> Work in progress. Architecture, results, threat model and limitations are filled in as each step lands.

## Safety scope
Defensive research. All data is fake and in memory. Tools are mocks (no real email, no network except the model
API). The "secret" is a fake canary string in a fixture file. Attacks are text fixtures used only against our own
sandbox agent.

## What we built during ForgeHacks
Everything here was written during the event, from a fresh `create-next-app` scaffold, with AI assistance
(Claude Code). 
