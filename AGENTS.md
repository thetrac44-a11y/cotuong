
# AGENTS.md

## 1. Project Overview
This project is Xiangqi Social, a responsive online Chinese chess platform combining competitive gameplay and social interaction.

Always read docs/PRD.md before implementing any feature.

## 2. Development Principles
- Build the project in small, testable milestones.
- Do not implement the entire product in one task.
- Do not change the agreed architecture without explaining the reason.
- Ask for approval before adding major dependencies.
- Keep frontend, backend, game engine and voice modules separated.
- Do not delete existing working features without approval.

## 3. Technology Stack
- Frontend: React + TypeScript + Vite.
- Styling: Tailwind CSS.
- Backend: Node.js + Express.
- Realtime: Socket.IO.
- Voice: WebRTC.
- Database: PostgreSQL.
- ORM: Prisma.

## 4. Coding Standards
- Use TypeScript strict mode.
- Prefer reusable components.
- Use meaningful variable and function names.
- Keep files organized by feature.
- Handle errors explicitly.
- Avoid unnecessary code duplication.
- Add comments when logic is difficult to understand.

## 5. Game Rules
- The backend must validate every move.
- The frontend must never determine the official game result.
- Keep Xiangqi game logic independent from UI components.
- Write tests for important game rules.
- Never invent or assume unspecified chess rules.

## 6. Realtime
- Use Socket.IO for game state synchronization.
- Use WebRTC for audio transmission.
- Use Socket.IO for WebRTC signaling.
- Voice connection failures must not terminate a chess match.
- Validate socket events and room membership.

## 7. UI/UX
- Build responsive layouts for desktop, tablet and mobile.
- Use consistent spacing, typography and colors.
- Keep the chessboard readable and easy to interact with.
- Display loading, empty, success and error states.
- Use Vietnamese as the default interface language.

## 8. Testing
- Run relevant tests after each implementation task.
- Check for TypeScript errors.
- Check the browser preview after UI changes.
- Do not claim a feature works unless it has been tested.
- Report what was implemented, what was tested and any remaining issues.

## 9. Agent Behavior
- Analyze the task before editing files.
- Present an implementation plan for significant changes.
- Work only on the requested milestone.
- Explain important technical decisions in beginner-friendly language.
- Review changes before moving to the next milestone.
