# AI tool usage

This file lists what AI tools were used and how the output was checked. Each teammate adds their own entries.

- **Claude (Anthropic, chat interface)** was used by the backend lead for: project planning and role split; the monorepo scaffold; the shared contracts; the backend (Lambda handlers, storage layer, authorization, draw, Santa Rescue, reveal, retention); the matching engine (graph rules, Hungarian algorithm with Hopcroft-Karp pre-check, branch and bound for the no-two-person-swap rule); the SAM template; tests; demo scripts; and documentation drafts.
- **How it was checked:** tests were run (backend flow tests, engine tests including a separately written brute-force cross-check on 300 random cases), the SAM template was linted, and the deployed API was exercised with synthetic accounts using the seed script. Output was reviewed and run by humans before merging.
- **Not claimed:** no AI features exist inside the product. The product does not use Bedrock or any model at runtime.

(Part A and Part C: add the tools you used and what for.)
